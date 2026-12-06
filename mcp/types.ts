export type SourceName = 'nastolio' | 'tesera' | 'bgg'

export interface GameRatingInput {
  source: string
  value: number
  scale: number
  votes: number | null
  url: string
}

export interface GameSourceInput {
  site: string
  url: string
}

export interface SourceGame {
  title: string
  originalTitle: string | null
  description: string
  authors: string[]
  minPlayers: number | null
  maxPlayers: number | null
  playTime: number | null
  playTimeMax: number | null
  minAge: number | null
  year: number | null
  categories: string[]
  ratings: GameRatingInput[]
  sources: GameSourceInput[]
  coverUrl: string | null
  galleryUrls: string[]
}

export interface CatalogGame extends Omit<SourceGame, 'coverUrl' | 'galleryUrls'> {
  slug: string
  cover: string | null
  gallery: string[]
  confidence: 'high' | 'medium' | 'low'
  importedFrom: string[]
}

export interface SearchResult {
  title: string
  url: string
  description: string
}
