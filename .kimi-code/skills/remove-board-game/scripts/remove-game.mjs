import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const [slug, confirmation, ...extraArguments] = process.argv.slice(2)

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    throw new Error(`Не удалось прочитать ${path}: ${error.message}`, { cause: error })
  }
}

async function main() {
  assert(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug ?? '') &&
      confirmation === '--yes' &&
      !extraArguments.length,
    'Использование: node remove-game.mjs <slug> --yes',
  )

  const catalogRoot = resolve(process.cwd(), 'public/board-games')
  const indexPath = resolve(catalogRoot, 'index.json')
  const gameDirectory = resolve(catalogRoot, slug)
  const gamePath = resolve(gameDirectory, 'game.json')
  const entryPath = `${slug}/game.json`
  const [index, game] = await Promise.all([readJson(indexPath), readJson(gamePath)])

  assert(game.slug === slug, `${entryPath}: slug не совпадает с каталогом`)
  assert(index.version === 1 && Array.isArray(index.games), 'index.json: некорректный формат')
  assert(
    index.games.filter((entry) => entry === entryPath).length === 1,
    `index.json: ожидалась одна запись ${entryPath}`,
  )

  const stagedPath = resolve(catalogRoot, `.remove-${slug}-${process.pid}`)
  const temporaryIndexPath = resolve(catalogRoot, `.index-${process.pid}.tmp`)
  const nextIndex = { ...index, games: index.games.filter((entry) => entry !== entryPath) }

  await rename(gameDirectory, stagedPath)
  try {
    await writeFile(temporaryIndexPath, `${JSON.stringify(nextIndex, null, 2)}\n`, 'utf8')
    await rename(temporaryIndexPath, indexPath)
  } catch (error) {
    await rm(temporaryIndexPath, { force: true })
    await rename(stagedPath, gameDirectory)
    throw error
  }
  await rm(stagedPath, { recursive: true })

  console.log(`Удалена игра: ${game.title} (${slug})`)
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
