import { createLmStudioClient, DEFAULT_LM_STUDIO_URL, recognizeImageTitles } from './lm-studio.js'

interface CliOptions {
  path: string
  model?: string
}

function usage() {
  return `Использование:
  npm run image:read -- raw-images/photo.jpg [--model MODEL_ID]

Переменные окружения:
  LM_STUDIO_URL    API LM Studio (по умолчанию ${DEFAULT_LM_STUDIO_URL})
  LM_STUDIO_MODEL  Модель (по умолчанию первая не embedding-модель из /v1/models)`
}

function parseArgs(args: string[]): CliOptions | undefined {
  if (args.includes('--help') || args.includes('-h')) return undefined

  let path: string | undefined
  let model = process.env.LM_STUDIO_MODEL

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--model') {
      const value = args[index + 1]
      if (!value) throw new Error('После --model укажите идентификатор модели')
      model = value
      index += 1
    } else if (arg.startsWith('-')) {
      throw new Error(`Неизвестный аргумент: ${arg}`)
    } else if (path) {
      throw new Error('Укажите только одно изображение')
    } else {
      path = arg
    }
  }

  if (!path) throw new Error('Укажите путь к изображению в raw-images')
  return { path, model }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (!options) {
    console.log(usage())
    return
  }

  const client = await createLmStudioClient(options.model)
  const titles = await recognizeImageTitles(client, options.path)
  console.log(titles.length ? titles.join('\n') : 'Названия не читаются')
}

main().catch((error: unknown) => {
  console.error(`Ошибка: ${error instanceof Error ? error.message : String(error)}`)
  console.error(`\n${usage()}`)
  process.exitCode = 1
})
