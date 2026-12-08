export type RecognitionConfidence = 'high' | 'medium' | 'low'

export interface GameRating {
  source: string
  value: number
  scale: number
  votes: number | null
  url: string
}

export interface GameSource {
  site: string
  url: string
}

export interface Game {
  slug: string
  title: string
  originalTitle: string | null
  description: string
  authors: string[]
  cover: string | null
  gallery: string[]
  minPlayers: number | null
  maxPlayers: number | null
  playTime: number | null
  playTimeMax: number | null
  minAge: number | null
  year: number | null
  complexity?: number | null
  categories: string[]
  mechanics?: string[]
  ratings: GameRating[]
  sources: GameSource[]
  confidence: RecognitionConfidence
  importedFrom: string[]
  bggEnrichedAt?: string | null
  bgaSearchedAt?: string | null
}

export function getGameAssetUrl(path: string): string {
  return `./board-games/${path}`
}

export function getRatingScore(game: Game): number | null {
  const bggRating = game.ratings.find((rating) => rating.source === 'BoardGameGeek')
  if (bggRating) return (bggRating.value / bggRating.scale) * 10
  if (game.ratings.length === 0) return null
  return Math.max(...game.ratings.map((rating) => (rating.value / rating.scale) * 10))
}
