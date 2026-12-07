import type { Game } from '@/entities/game'

export interface GameNightFilters {
  gameSlugs: string[]
  authors: string[]
  mechanics: string[]
  complexityMin: string
  complexityMax: string
  ratingMin: string
  ratingMax: string
  playTimeMin: string
  playTimeMax: string
}

const STORAGE_KEY = 'shelf.game-night.filters.v1'

export function createEmptyGameNightFilters(): GameNightFilters {
  return {
    gameSlugs: [],
    authors: [],
    mechanics: [],
    complexityMin: '',
    complexityMax: '',
    ratingMin: '',
    ratingMax: '',
    playTimeMin: '',
    playTimeMax: '',
  }
}

function readStringList(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === 'string'))]
    : []
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function loadGameNightFilters(): GameNightFilters {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (typeof stored !== 'object' || stored === null) return createEmptyGameNightFilters()
    const value = stored as Partial<GameNightFilters> & { author?: unknown }
    const savedAuthors = readStringList(value.authors)
    const legacyAuthor = readString(value.author)
    return {
      gameSlugs: readStringList(value.gameSlugs),
      authors: savedAuthors.length > 0 ? savedAuthors : legacyAuthor ? [legacyAuthor] : [],
      mechanics: readStringList(value.mechanics),
      complexityMin: readString(value.complexityMin),
      complexityMax: readString(value.complexityMax),
      ratingMin: readString(value.ratingMin),
      ratingMax: readString(value.ratingMax),
      playTimeMin: readString(value.playTimeMin),
      playTimeMax: readString(value.playTimeMax),
    }
  } catch {
    return createEmptyGameNightFilters()
  }
}

export function saveGameNightFilters(filters: GameNightFilters): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(filters))
    return true
  } catch {
    return false
  }
}

function readBoundary(value: string): number | null {
  if (!value.trim()) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function getBggRating(game: Game): number | null {
  const rating = game.ratings.find((item) => item.source === 'BoardGameGeek')
  return rating ? (rating.value / rating.scale) * 10 : null
}

export function filterGameNightGames(games: Game[], filters: GameNightFilters): Game[] {
  const complexityMin = readBoundary(filters.complexityMin)
  const complexityMax = readBoundary(filters.complexityMax)
  const ratingMin = readBoundary(filters.ratingMin)
  const ratingMax = readBoundary(filters.ratingMax)
  const playTimeMin = readBoundary(filters.playTimeMin)
  const playTimeMax = readBoundary(filters.playTimeMax)

  return games.filter((game) => {
    if (filters.gameSlugs.length > 0 && !filters.gameSlugs.includes(game.slug)) return false
    if (
      filters.authors.length > 0 &&
      !filters.authors.some((author) => game.authors.includes(author))
    ) {
      return false
    }
    if (
      filters.mechanics.length > 0 &&
      !filters.mechanics.some((mechanic) => game.mechanics?.includes(mechanic))
    ) {
      return false
    }

    if (complexityMin !== null || complexityMax !== null) {
      if (typeof game.complexity !== 'number') return false
      if (complexityMin !== null && game.complexity < complexityMin) return false
      if (complexityMax !== null && game.complexity > complexityMax) return false
    }

    if (ratingMin !== null || ratingMax !== null) {
      const rating = getBggRating(game)
      if (rating === null) return false
      if (ratingMin !== null && rating < ratingMin) return false
      if (ratingMax !== null && rating > ratingMax) return false
    }

    if (playTimeMin !== null || playTimeMax !== null) {
      if (game.playTime === null) return false
      const gamePlayTimeMax = game.playTimeMax ?? game.playTime
      if (playTimeMin !== null && gamePlayTimeMax < playTimeMin) return false
      if (playTimeMax !== null && game.playTime > playTimeMax) return false
    }

    return true
  })
}
