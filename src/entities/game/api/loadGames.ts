import type { Game } from '../model/types'

interface CatalogIndex {
  version: number
  games: string[]
}

async function fetchJson(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(path, { signal, cache: 'no-cache' })
  if (!response.ok) {
    throw new Error(`Не удалось загрузить ${path}: HTTP ${response.status}`)
  }
  return response.json()
}

function parseGame(value: unknown, path: string): Game {
  if (typeof value !== 'object' || value === null) {
    throw new Error(`${path}: ожидался объект игры`)
  }
  const game = value as Partial<Game>
  if (typeof game.slug !== 'string' || typeof game.title !== 'string' || !game.title.trim()) {
    throw new Error(`${path}: проверьте slug и title`)
  }
  if (
    !Array.isArray(game.authors) ||
    !Array.isArray(game.categories) ||
    !Array.isArray(game.ratings) ||
    !Array.isArray(game.sources) ||
    !Array.isArray(game.gallery) ||
    !Array.isArray(game.importedFrom)
  ) {
    throw new Error(`${path}: проверьте обязательные массивы по схеме каталога`)
  }
  return game as Game
}

export async function loadGames(signal: AbortSignal): Promise<Game[]> {
  const value = await fetchJson('./board-games/index.json', signal)
  if (
    typeof value !== 'object' ||
    value === null ||
    !('version' in value) ||
    value.version !== 1 ||
    !('games' in value) ||
    !Array.isArray(value.games)
  ) {
    throw new Error('board-games/index.json имеет некорректный формат')
  }

  const index = value as CatalogIndex
  return Promise.all(
    index.games.map(async (path) => {
      if (typeof path !== 'string' || !/^[a-z0-9-]+\/game\.json$/.test(path)) {
        throw new Error(`index.json: некорректный путь ${String(path)}`)
      }
      return parseGame(await fetchJson(`./board-games/${path}`, signal), path)
    }),
  )
}
