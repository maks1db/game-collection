import * as cheerio from 'cheerio'

import type { GameRatingInput, SourceGame } from '../types.js'
import { fetchHtml, sourceUrl } from './http.js'
import { decimal, gameJsonLd, integer, range } from './parse.js'

export function bggSearchUrl(query: string): string {
  return `https://boardgamegeek.com/geeksearch.php?action=search&objecttype=boardgame&q=${encodeURIComponent(query)}`
}

function linkedNames($: cheerio.CheerioAPI, path: string): string[] {
  return [
    ...new Set(
      $(`a[href*="${path}"]`)
        .map((_, element) => $(element).text().trim())
        .get()
        .filter(Boolean),
    ),
  ]
}

export async function getBggGame(url: string, html?: string): Promise<SourceGame> {
  sourceUrl(url, 'bgg')
  const $ = cheerio.load(html ?? (await fetchHtml(url, 'bgg')))
  const bggId = url.match(/\/boardgame\/(\d+)(?:[/?#]|$)/)?.[1]
  const canonicalUrl = bggId ? `https://boardgamegeek.com/boardgame/${bggId}` : url
  const document = gameJsonLd($)
  const title =
    (typeof document?.name === 'string' ? document.name : null) ??
    $('meta[property="og:title"]').attr('content')?.trim()
  if (!title) throw new Error('BGG не вернул карточку игры')

  const aggregate = document?.aggregateRating as
    { ratingValue?: unknown; ratingCount?: unknown; bestRating?: unknown } | undefined
  const rawRating =
    decimal(String(aggregate?.ratingValue ?? '')) ??
    decimal($('[itemprop="ratingValue"]').attr('content') ?? '')
  const rating = rawRating === null ? null : Math.round(rawRating * 100) / 100
  const ratings: GameRatingInput[] =
    rating === null
      ? []
      : [
          {
            source: 'BoardGameGeek',
            value: rating,
            scale:
              decimal(String(aggregate?.bestRating ?? '')) ??
              decimal($('meta[itemprop="bestRating"]').attr('content') ?? '') ??
              10,
            votes:
              integer(String(aggregate?.ratingCount ?? '')) ??
              integer($('meta[itemprop="reviewCount"]').attr('content') ?? ''),
            url: canonicalUrl,
          },
        ]
  const players = document?.numberOfPlayers as
    { minValue?: unknown; maxValue?: unknown } | undefined
  const bodyText = $('body').text().replace(/\s+/g, ' ')
  const alternateTitles =
    bodyText
      .match(/Alternate Names\s*(.+?)\s*(?:Designer|Artist|Publisher)\b/i)?.[1]
      .replace(/\s*\+\s*\d+\s*more\s*$/i, '')
      .split(',')
      .map((title) => title.trim())
      .filter(Boolean) ?? []
  const descriptions = $('[itemprop="description"]')
    .map((_, element) => $(element).text().trim())
    .get()
    .filter(Boolean)
  const articleDescription = $('.game-description-body [ng-bind-html]')
    .first()
    .find('p')
    .map((_, element) => $(element).text().trim())
    .get()
    .filter(Boolean)
    .join('\n\n')
  const fullDescription = articleDescription || descriptions.sort((a, b) => b.length - a.length)[0]
  const playTimeText =
    bodyText.match(/(?:Playing Time|Play Time)\s*:?\s*(\d+(?:\s*[–—-]\s*\d+)?)/i)?.[1] ??
    bodyText.match(/(\d+(?:\s*[–—-]\s*\d+)?)\s*Min(?:utes)?\s*(?:Playing Time|Play Time)/i)?.[1] ??
    ''
  const playTime = range(playTimeText)
  const minAge = integer(
    bodyText.match(/(?:Age|Ages)\s*:?\s*(\d+)\s*(?:\+|and up|& up)/i)?.[1] ?? '',
  )
  const weight = decimal(
    bodyText.match(
      /(?:Avg\.?\s*Game\s*Weight|Weight|Complexity)\s*:?\s*(?:[–—-]{1,2}\s*)?(\d+(?:[.,]\d+)?)/i,
    )?.[1] ?? '',
  )
  const complexity = weight !== null && weight <= 5 ? weight : null

  return {
    title,
    originalTitle: title,
    alternateTitles,
    description:
      fullDescription ||
      (typeof document?.description === 'string' ? document.description : null) ||
      $('meta[property="og:description"]').attr('content') ||
      '',
    authors: linkedNames($, '/boardgamedesigner/'),
    minPlayers:
      integer(String(players?.minValue ?? '')) ??
      integer($('meta[itemprop="minValue"]').attr('content') ?? ''),
    maxPlayers:
      integer(String(players?.maxValue ?? '')) ??
      integer($('meta[itemprop="maxValue"]').attr('content') ?? ''),
    playTime: playTime.min,
    playTimeMax: playTime.max,
    minAge,
    year: integer(String(document?.datePublished ?? '')) ?? integer($('h1 .game-year').text()),
    complexity,
    categories: linkedNames($, '/boardgamecategory/'),
    mechanics: linkedNames($, '/boardgamemechanic/'),
    ratings,
    sources: [{ site: 'BoardGameGeek', url: canonicalUrl }],
    coverUrl: null,
    galleryUrls: [],
  }
}
