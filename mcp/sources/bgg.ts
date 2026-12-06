import * as cheerio from 'cheerio'

import type { GameRatingInput, SourceGame } from '../types.js'
import { fetchHtml } from './http.js'
import { absoluteUrl, decimal, gameJsonLd, integer } from './parse.js'

export function bggSearchUrl(query: string): string {
  return `https://boardgamegeek.com/geeksearch.php?action=search&objecttype=boardgame&q=${encodeURIComponent(query)}`
}

export async function getBggGame(url: string): Promise<SourceGame> {
  const $ = cheerio.load(await fetchHtml(url, 'bgg'))
  const document = gameJsonLd($)
  const title =
    (typeof document?.name === 'string' ? document.name : null) ??
    $('meta[property="og:title"]').attr('content')?.trim()
  if (!title) throw new Error('BGG не вернул карточку игры')

  const aggregate = document?.aggregateRating as
    { ratingValue?: unknown; ratingCount?: unknown; bestRating?: unknown } | undefined
  const rating = decimal(String(aggregate?.ratingValue ?? ''))
  const ratings: GameRatingInput[] =
    rating === null
      ? []
      : [
          {
            source: 'BoardGameGeek',
            value: rating,
            scale: decimal(String(aggregate?.bestRating ?? '')) ?? 10,
            votes: integer(String(aggregate?.ratingCount ?? '')),
            url,
          },
        ]
  const players = document?.numberOfPlayers as
    { minValue?: unknown; maxValue?: unknown } | undefined

  return {
    title,
    originalTitle: title,
    description:
      (typeof document?.description === 'string' ? document.description : null) ??
      $('meta[property="og:description"]').attr('content') ??
      '',
    authors: $('a[href*="/boardgamedesigner/"]')
      .map((_, element) => $(element).text().trim())
      .get()
      .filter(Boolean),
    minPlayers: integer(String(players?.minValue ?? '')),
    maxPlayers: integer(String(players?.maxValue ?? '')),
    playTime: null,
    playTimeMax: null,
    minAge: null,
    year: integer(String(document?.datePublished ?? '')),
    categories: $('a[href*="/boardgamecategory/"]')
      .map((_, element) => $(element).text().trim())
      .get()
      .filter(Boolean),
    ratings,
    sources: [{ site: 'BoardGameGeek', url }],
    coverUrl: absoluteUrl($('meta[property="og:image"]').attr('content'), url),
    galleryUrls: [],
  }
}
