import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const catalogRoot = resolve(root, 'public/board-games')
const indexPath = resolve(catalogRoot, 'index.json')

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`Не удалось прочитать ${path}: ${error.message}`, { cause: error })
  }
}

function isNullableInteger(value, minimum = 0) {
  return value === null || (Number.isInteger(value) && value >= minimum)
}

function validateLocalPath(value, field, slug) {
  assert(typeof value === 'string' && value.length > 0, `${slug}: ${field} должен быть строкой`)
  assert(!value.startsWith('/') && !value.includes('..'), `${slug}: небезопасный путь ${field}`)
  assert(existsSync(resolve(catalogRoot, value)), `${slug}: файл не найден: ${value}`)
}

const index = readJson(indexPath)
assert(index.version === 1, 'index.json: ожидается version: 1')
assert(Array.isArray(index.games), 'index.json: games должен быть массивом')
assert(new Set(index.games).size === index.games.length, 'index.json: есть повторяющиеся записи')

const slugs = new Set()
for (const entryPath of index.games) {
  assert(
    typeof entryPath === 'string' && /^[a-z0-9-]+\/game\.json$/.test(entryPath),
    `index.json: некорректный путь ${entryPath}`,
  )
  const game = readJson(resolve(catalogRoot, entryPath))
  const slug = game.slug
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug), `${entryPath}: некорректный slug`)
  assert(entryPath === `${slug}/game.json`, `${entryPath}: путь не совпадает со slug`)
  assert(!slugs.has(slug), `Повторяющийся slug: ${slug}`)
  slugs.add(slug)

  assert(typeof game.title === 'string' && game.title.trim(), `${slug}: укажите title`)
  assert(
    game.originalTitle === null || typeof game.originalTitle === 'string',
    `${slug}: originalTitle`,
  )
  assert(typeof game.description === 'string', `${slug}: description должен быть строкой`)
  assert(Array.isArray(game.authors), `${slug}: authors должен быть массивом`)
  assert(
    game.authors.every((author) => typeof author === 'string' && author.trim()),
    `${slug}: authors`,
  )
  assert(Array.isArray(game.gallery), `${slug}: gallery должен быть массивом`)
  assert(Array.isArray(game.categories), `${slug}: categories должен быть массивом`)
  if (game.mechanics !== undefined) {
    assert(Array.isArray(game.mechanics), `${slug}: mechanics должен быть массивом`)
  }
  assert(Array.isArray(game.importedFrom), `${slug}: importedFrom должен быть массивом`)
  assert(['high', 'medium', 'low'].includes(game.confidence), `${slug}: некорректный confidence`)
  if (game.complexity !== undefined && game.complexity !== null) {
    assert(
      Number.isFinite(game.complexity) && game.complexity >= 0 && game.complexity <= 5,
      `${slug}: некорректное поле complexity`,
    )
  }
  if (game.bggEnrichedAt !== undefined && game.bggEnrichedAt !== null) {
    assert(
      typeof game.bggEnrichedAt === 'string' && Number.isFinite(Date.parse(game.bggEnrichedAt)),
      `${slug}: некорректное поле bggEnrichedAt`,
    )
  }
  if (game.bgaSearchedAt !== undefined && game.bgaSearchedAt !== null) {
    assert(
      typeof game.bgaSearchedAt === 'string' && Number.isFinite(Date.parse(game.bgaSearchedAt)),
      `${slug}: некорректное поле bgaSearchedAt`,
    )
  }

  for (const [field, minimum] of [
    ['minPlayers', 1],
    ['maxPlayers', 1],
    ['playTime', 1],
    ['playTimeMax', 1],
    ['minAge', 0],
    ['year', 1900],
  ]) {
    assert(isNullableInteger(game[field], minimum), `${slug}: некорректное поле ${field}`)
  }
  if (game.minPlayers !== null && game.maxPlayers !== null) {
    assert(game.maxPlayers >= game.minPlayers, `${slug}: maxPlayers меньше minPlayers`)
  }
  if (game.playTime !== null && game.playTimeMax !== null) {
    assert(game.playTimeMax >= game.playTime, `${slug}: playTimeMax меньше playTime`)
  }

  if (game.cover !== null) validateLocalPath(game.cover, 'cover', slug)
  for (const image of game.gallery) validateLocalPath(image, 'gallery', slug)

  assert(Array.isArray(game.ratings), `${slug}: ratings должен быть массивом`)
  for (const rating of game.ratings) {
    assert(typeof rating.source === 'string' && rating.source, `${slug}: ratings.source`)
    assert(Number.isFinite(rating.value) && rating.value >= 0, `${slug}: ratings.value`)
    assert(Number.isFinite(rating.scale) && rating.scale > 0, `${slug}: ratings.scale`)
    assert(rating.value <= rating.scale, `${slug}: рейтинг больше шкалы`)
    assert(isNullableInteger(rating.votes), `${slug}: ratings.votes`)
    assert(URL.canParse(rating.url), `${slug}: ratings.url`)
  }

  assert(Array.isArray(game.sources), `${slug}: sources должен быть массивом`)
  for (const source of game.sources) {
    assert(typeof source.site === 'string' && source.site, `${slug}: sources.site`)
    assert(URL.canParse(source.url), `${slug}: sources.url`)
  }
}

console.log(`Каталог корректен: ${slugs.size} игр`)
