import {
  chatCompletion,
  createLmStudioClient,
  DEFAULT_LM_STUDIO_URL,
  recognizeImageTitles,
  type LmStudioClient,
} from './lm-studio.js'
import { getNastolioGame, searchNastolio } from './sources/nastolio.js'
import { getTeseraGame, searchTesera } from './sources/tesera.js'
import { getCatalogGame, saveCatalogGame, validateCatalog } from './tools/catalog.js'
import type { CatalogGame, SearchResult, SourceGame } from './types.js'

interface CliOptions {
  path: string
  model?: string
  dryRun: boolean
}

type GameInput = Parameters<typeof saveCatalogGame>[0]['game']

interface LocatedGame {
  game: SourceGame
  matchScore: number
}

interface ImportedGame {
  recognizedTitle: string
  title: string
  slug: string
  status: 'created' | 'updated' | 'would-create' | 'would-update'
  source: string
  confidence: 'high' | 'medium' | 'low'
}

interface ImportReport {
  image: string
  model: string
  dryRun: boolean
  recognizedTitles: string[]
  imported: ImportedGame[]
  unresolved: Array<{ title: string; reason: string }>
  warnings: string[]
  catalog: string
  note: string
}

const TRANSLITERATION: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'iu',
  я: 'ia',
}

function usage() {
  return `Использование:
  npm run image:import -- raw-images/photo.jpg [--model MODEL_ID] [--dry-run]

Опции:
  --model MODEL_ID  Vision-модель LM Studio
  --dry-run         Найти данные и показать план без изменения public

Переменные окружения:
  LM_STUDIO_URL     API LM Studio (по умолчанию ${DEFAULT_LM_STUDIO_URL})
  LM_STUDIO_MODEL   Модель (по умолчанию первая не embedding-модель из /v1/models)`
}

function parseArgs(args: string[]): CliOptions | undefined {
  if (args.includes('--help') || args.includes('-h')) return undefined

  let path: string | undefined
  let model = process.env.LM_STUDIO_MODEL
  let dryRun = false

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--model') {
      const value = args[index + 1]
      if (!value) throw new Error('После --model укажите идентификатор модели')
      model = value
      index += 1
    } else if (arg === '--dry-run') {
      dryRun = true
    } else if (arg.startsWith('-')) {
      throw new Error(`Неизвестный аргумент: ${arg}`)
    } else if (path) {
      throw new Error('Укажите только одно изображение')
    } else {
      path = arg
    }
  }

  if (!path) throw new Error('Укажите путь к изображению в raw-images')
  return { path, model, dryRun }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function confirmedStrings(values: string[]): string[] {
  return values.filter((value) => !/ещ[её]\s+не\s+указан/i.test(value))
}

function normalizeTitle(value: string): string {
  return value
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(\d{4}\)/g, '')
    .replace(/[^a-zа-я0-9]+/gi, ' ')
    .trim()
}

function bigramSimilarity(left: string, right: string): number {
  if (left.length < 2 || right.length < 2) return 0
  const grams = (value: string) => {
    const counts = new Map<string, number>()
    for (let index = 0; index < value.length - 1; index += 1) {
      const gram = value.slice(index, index + 2)
      counts.set(gram, (counts.get(gram) ?? 0) + 1)
    }
    return counts
  }
  const leftGrams = grams(left)
  const rightGrams = grams(right)
  let common = 0
  for (const [gram, count] of leftGrams) {
    common += Math.min(count, rightGrams.get(gram) ?? 0)
  }
  return (2 * common) / (left.length - 1 + right.length - 1)
}

function titleSimilarity(left: string, right: string): number {
  const normalizedLeft = normalizeTitle(left)
  const normalizedRight = normalizeTitle(right)
  if (!normalizedLeft || !normalizedRight) return 0
  if (normalizedLeft === normalizedRight) return 1

  let score = bigramSimilarity(normalizedLeft, normalizedRight)
  if (normalizedLeft.includes(normalizedRight) || normalizedRight.includes(normalizedLeft)) {
    const ratio =
      Math.min(normalizedLeft.length, normalizedRight.length) /
      Math.max(normalizedLeft.length, normalizedRight.length)
    score = Math.max(score, 0.6 + 0.4 * ratio)
  }
  return score
}

function isExpansion(result: SearchResult): boolean {
  const words = new Set(normalizeTitle(`${result.title} ${result.description}`).split(' '))
  return [
    'дополнение',
    'дополнения',
    'расширение',
    'expansion',
    'промо',
    'промонабор',
    'promo',
  ].some((word) => words.has(word))
}

function bestSearchMatch(query: string, results: SearchResult[]) {
  const matches = results
    .filter((result) => !isExpansion(result))
    .map((result) => ({ result, score: titleSimilarity(query, result.title) }))
    .sort((left, right) => right.score - left.score)
  const [best, second] = matches
  if (
    best &&
    second &&
    best.score >= 0.6 &&
    second.score >= 0.6 &&
    best.score - second.score < 0.05
  ) {
    return undefined
  }
  return best
}

async function locateSourceGame(recognizedTitle: string): Promise<LocatedGame> {
  const errors: string[] = []
  const sources = [
    {
      name: 'Nastolio',
      search: searchNastolio,
      getGame: getNastolioGame,
    },
    {
      name: 'Tesera',
      search: searchTesera,
      getGame: getTeseraGame,
    },
  ]

  for (const source of sources) {
    let match: ReturnType<typeof bestSearchMatch>
    try {
      match = bestSearchMatch(recognizedTitle, await source.search(recognizedTitle))
    } catch (error) {
      errors.push(`${source.name}: ${errorMessage(error)}`)
      continue
    }

    if (!match || match.score < 0.6) {
      errors.push(`${source.name}: нет достаточно похожей базовой игры`)
      continue
    }

    try {
      return { game: await source.getGame(match.result.url), matchScore: match.score }
    } catch (error) {
      errors.push(`${source.name}: ${errorMessage(error)}`)
    }
  }

  throw new Error(errors.join('; '))
}

function slugify(game: SourceGame): string {
  const value = (game.originalTitle || game.title).toLocaleLowerCase('ru').normalize('NFKD')
  const slug = [...value]
    .map((character) => TRANSLITERATION[character] ?? character)
    .join('')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  if (!slug) throw new Error(`Не удалось создать slug для «${game.title}»`)
  return slug
}

async function getExistingGame(slug: string): Promise<CatalogGame | null> {
  const result = await getCatalogGame({ slug })
  if ('isError' in result) {
    throw new Error(result.content[0]?.text ?? `Не удалось прочитать каталог: ${slug}`)
  }
  return (result.structuredContent.game as CatalogGame | null) ?? null
}

function assertSameEdition(existing: CatalogGame | null, incoming: SourceGame) {
  if (!existing) return
  if (existing.year !== null && incoming.year !== null && existing.year !== incoming.year) {
    throw new Error(
      `Разные издания с slug ${existing.slug}: в каталоге ${existing.year}, в источнике ${incoming.year}`,
    )
  }
  const existingTitles = [existing.title, existing.originalTitle].filter((title): title is string =>
    Boolean(title),
  )
  const incomingTitles = [incoming.title, incoming.originalTitle].filter((title): title is string =>
    Boolean(title),
  )
  const score = Math.max(
    ...existingTitles.flatMap((left) =>
      incomingTitles.map((right) => titleSimilarity(left, right)),
    ),
  )
  if (score < 0.6) {
    throw new Error(
      `Slug уже занят другой игрой: ${existing.slug} (${existing.title} ≠ ${incoming.title})`,
    )
  }
}

async function writeDescription(client: LmStudioClient, game: SourceGame): Promise<string> {
  if (!game.description) return ''
  const content = await chatCompletion(client, [
    {
      role: 'system',
      content:
        'Ты редактор русскоязычного каталога настольных игр. Отвечай только текстом описания, без заголовков и вступлений.',
    },
    {
      role: 'user',
      content: `Напиши самостоятельный краткий пересказ описания игры «${game.title}» на русском языке, в одном или двух предложениях.
Используй только сведения ниже, ничего не выдумывай и не копируй длинные фрагменты.

${game.description.slice(0, 6000)}`,
    },
  ])
  return content.replace(/\s*\n+\s*/g, ' ').trim()
}

async function prepareGameInput(
  client: LmStudioClient,
  recognizedTitle: string,
  imagePath: string,
  located: LocatedGame,
): Promise<{ input: GameInput; existing: CatalogGame | null }> {
  const { game, matchScore } = located
  const slug = slugify(game)
  const existing = await getExistingGame(slug)
  assertSameEdition(existing, game)

  const input: GameInput = {
    slug,
    title: existing?.title ?? game.title,
    originalTitle: existing?.originalTitle ?? game.originalTitle,
    description: existing?.description || (await writeDescription(client, game)),
    authors: confirmedStrings(game.authors),
    minPlayers: game.minPlayers ?? existing?.minPlayers ?? null,
    maxPlayers: game.maxPlayers ?? existing?.maxPlayers ?? null,
    playTime: game.playTime ?? existing?.playTime ?? null,
    playTimeMax: game.playTimeMax ?? existing?.playTimeMax ?? null,
    minAge: game.minAge ?? existing?.minAge ?? null,
    year: game.year ?? existing?.year ?? null,
    categories: confirmedStrings(game.categories),
    ratings: game.ratings,
    sources: game.sources,
    confidence: existing?.confidence ?? (matchScore === 1 ? 'high' : 'medium'),
    importedFrom: [imagePath],
    coverUrl: existing?.cover ? null : game.coverUrl,
    galleryUrls: existing ? [] : game.galleryUrls,
  }

  console.error(
    `«${recognizedTitle}» → «${input.title}» (${game.sources[0]?.url ?? 'источник не указан'})`,
  )
  return { input, existing }
}

async function importImage(options: CliOptions): Promise<ImportReport> {
  const client = await createLmStudioClient(options.model)
  const recognizedTitles = await recognizeImageTitles(client, options.path)
  const report: ImportReport = {
    image: options.path,
    model: client.model,
    dryRun: options.dryRun,
    recognizedTitles,
    imported: [],
    unresolved: [],
    warnings: [],
    catalog: '',
    note: 'BGG отдельно не запрашивался; использованы рейтинги и ссылки BGG, опубликованные на Nastolio или Tesera.',
  }

  for (const [index, recognizedTitle] of recognizedTitles.entries()) {
    console.error(`\n[${index + 1}/${recognizedTitles.length}] Поиск: ${recognizedTitle}`)
    try {
      const located = await locateSourceGame(recognizedTitle)
      const { input, existing } = await prepareGameInput(
        client,
        recognizedTitle,
        options.path,
        located,
      )
      const source = input.sources?.[0]

      if (options.dryRun) {
        report.imported.push({
          recognizedTitle,
          title: input.title,
          slug: input.slug,
          status: existing ? 'would-update' : 'would-create',
          source: source?.url ?? '',
          confidence: input.confidence,
        })
        continue
      }

      const saved = await saveCatalogGame({ game: input })
      if ('isError' in saved) {
        throw new Error(saved.content[0]?.text ?? 'Не удалось сохранить игру')
      }
      const savedResult = saved.structuredContent as unknown as {
        status: 'created' | 'updated'
        warnings: string[]
      }
      report.imported.push({
        recognizedTitle,
        title: input.title,
        slug: input.slug,
        status: savedResult.status,
        source: source?.url ?? '',
        confidence: input.confidence,
      })
      report.warnings.push(...savedResult.warnings.map((warning) => `${input.slug}: ${warning}`))
    } catch (error) {
      const reason = errorMessage(error)
      console.error(`Пропущено: ${reason}`)
      report.unresolved.push({ title: recognizedTitle, reason })
    }
  }

  const validation = await validateCatalog()
  if ('isError' in validation) {
    throw new Error(validation.content[0]?.text ?? 'Каталог не прошёл проверку')
  }
  report.catalog = String(validation.structuredContent.message ?? 'Каталог проверен')
  return report
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (!options) {
    console.log(usage())
    return
  }
  const report = await importImage(options)
  console.log(`\n${JSON.stringify(report, null, 2)}`)
}

main().catch((error: unknown) => {
  console.error(`Ошибка: ${errorMessage(error)}`)
  console.error(`\n${usage()}`)
  process.exitCode = 1
})
