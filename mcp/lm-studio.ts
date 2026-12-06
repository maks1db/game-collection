import { prepareImage } from './tools/images.js'

export const DEFAULT_LM_STUDIO_URL = 'http://127.0.0.1:1234/v1'

const RECOGNITION_PROMPT = `Посмотри на фотографию настольных игр.
Перепиши только названия игр, которые действительно читаются на коробках.
Пиши одно название на строку, без нумерации и пояснений.
Не угадывай названия по рисункам. Если ничего не читается, ответь: Названия не читаются.`

export interface LmStudioClient {
  baseUrl: string
  model: string
}

interface ModelsResponse {
  data?: Array<{ id?: string }>
}

interface ChatCompletionResponse {
  choices?: Array<{
    finish_reason?: string
    message?: { content?: string | null; reasoning_content?: string | null }
  }>
}

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'user'
      content: Array<
        { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
      >
    }

async function request(baseUrl: string, path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${baseUrl}${path}`, init)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(
      `Не удалось подключиться к LM Studio (${baseUrl}). Запустите Local Server в LM Studio. ${reason}`,
      { cause: error },
    )
  }
}

async function resolveModel(baseUrl: string, configuredModel?: string): Promise<string> {
  if (configuredModel) return configuredModel

  const response = await request(baseUrl, '/models')
  if (!response.ok) {
    throw new Error(`LM Studio не вернул список моделей: HTTP ${response.status}`)
  }

  const body = (await response.json()) as ModelsResponse
  const model = body.data?.find(({ id }) => id && !id.toLowerCase().includes('embedding'))?.id
  if (!model) {
    throw new Error('В LM Studio нет доступной модели. Укажите её через --model')
  }
  return model
}

export async function createLmStudioClient(configuredModel?: string): Promise<LmStudioClient> {
  const baseUrl = (process.env.LM_STUDIO_URL ?? DEFAULT_LM_STUDIO_URL).replace(/\/$/, '')
  return { baseUrl, model: await resolveModel(baseUrl, configuredModel) }
}

export async function chatCompletion(
  client: LmStudioClient,
  messages: ChatMessage[],
): Promise<string> {
  const response = await request(client.baseUrl, '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: client.model,
      temperature: 0,
      max_tokens: 10000,
      messages,
    }),
  })

  const responseText = await response.text()
  if (!response.ok) {
    throw new Error(`LM Studio вернул HTTP ${response.status}: ${responseText}`)
  }

  let completion: ChatCompletionResponse
  try {
    completion = JSON.parse(responseText) as ChatCompletionResponse
  } catch {
    throw new Error(`LM Studio вернул не JSON-ответ: ${responseText}`)
  }

  const choice = completion.choices?.[0]
  const content = choice?.message?.content?.trim()
  if (!content) {
    if (choice?.finish_reason === 'length' && choice.message?.reasoning_content) {
      throw new Error(
        'Модель израсходовала лимит токенов на рассуждения и не вернула ответ. Повторите запрос или выберите другую модель через --model',
      )
    }
    throw new Error(`Модель вернула пустой ответ: ${responseText}`)
  }
  return content
}

export function parseRecognizedTitles(content: string): string[] {
  const titles = new Map<string, string>()
  for (const rawLine of content.split('\n')) {
    const title = rawLine
      .replace(/^(?:[-*•]|\d+[.)])\s+/, '')
      .replace(/^\*\*|\*\*$/g, '')
      .trim()
    if (!title || /^```/.test(title) || /названия не читаются/i.test(title)) continue
    const key = title.toLocaleLowerCase('ru')
    if (!titles.has(key)) titles.set(key, title)
  }
  return [...titles.values()]
}

export async function recognizeImageTitles(
  client: LmStudioClient,
  path: string,
): Promise<string[]> {
  const prepared = await prepareImage({ path, maxSize: 1600 })
  if ('isError' in prepared) {
    throw new Error(prepared.content[0]?.text ?? 'Не удалось подготовить изображение')
  }
  const image = prepared.content.find((item) => item.type === 'image')
  if (!image) throw new Error('Не удалось подготовить изображение')

  console.error(`Модель: ${client.model}\nИзображение: ${path}\n`)
  const content = await chatCompletion(client, [
    {
      role: 'user',
      content: [
        { type: 'text', text: RECOGNITION_PROMPT },
        {
          type: 'image_url',
          image_url: { url: `data:image/jpeg;base64,${image.data}` },
        },
      ],
    },
  ])
  return parseRecognizedTitles(content)
}
