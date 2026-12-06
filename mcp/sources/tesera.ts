import * as cheerio from 'cheerio'

import type { GameRatingInput, SearchResult, SourceGame } from '../types.js'
import { fetchHtml } from './http.js'
import { absoluteUrl, decimal, gameJsonLd, integer, range } from './parse.js'

export async function searchTesera(query: string): Promise<SearchResult[]> {
  const url = `https://tesera.ru/search/?q=${encodeURIComponent(query)}`
  const $ = cheerio.load(await fetchHtml(url, 'tesera'))
  const results = new Map<string, SearchResult>()

  $('a[href]').each((_, element) => {
    const link = $(element)
    const href = absoluteUrl(link.attr('href'), url)
    if (!href || !/^\/game\/[^/]+\/?$/.test(new URL(href).pathname)) return
    const title = link.text().replace(/\s+/g, ' ').trim()
    if (!title) return
    results.set(href, {
      title,
      url: href,
      description: link.parent().text().replace(/\s+/g, ' ').trim(),
    })
  })
  return [...results.values()].slice(0, 10)
}

export async function getTeseraGame(url: string): Promise<SourceGame> {
  const $ = cheerio.load(await fetchHtml(url, 'tesera'))
  const document = gameJsonLd($)
  if (!document || typeof document.name !== 'string') {
    throw new Error('На странице Tesera не найдена карточка игры')
  }

  const players = document.numberOfPlayers as { minValue?: unknown; maxValue?: unknown } | undefined
  const aggregate = document.aggregateRating as
    { ratingValue?: unknown; ratingCount?: unknown; bestRating?: unknown } | undefined
  const ratings: GameRatingInput[] = []
  const teseraRating = decimal(String(aggregate?.ratingValue ?? ''))
  if (teseraRating !== null) {
    ratings.push({
      source: 'Tesera',
      value: teseraRating,
      scale: decimal(String(aggregate?.bestRating ?? '')) ?? 10,
      votes: integer(String(aggregate?.ratingCount ?? '')),
      url,
    })
  }

  const bggLink = $('a[href*="boardgamegeek.com/boardgame/"]')
    .filter((_, element) => $(element).find('[data-rating="bgg"]').length > 0)
    .first()
  const bggUrl = absoluteUrl(bggLink.attr('href'), url)
  const bggRating = decimal(bggLink.find('[data-rating="bgg"]').first().text())
  if (bggUrl && bggRating !== null) {
    const votesText = bggLink.text().split('·')[1] ?? ''
    ratings.push({
      source: 'BoardGameGeek',
      value: bggRating,
      scale: 10,
      votes: integer(votesText),
      url: bggUrl,
    })
  }

  const facts = $('dt')
  const fact = (name: string) =>
    facts
      .filter((_, element) => $(element).text().trim() === name)
      .first()
      .next('dd')
      .text()
      .replace(/\s+/g, ' ')
      .trim()
  const playTime = range(fact('Партия'))
  const descriptionSection = $('section')
    .filter((_, element) =>
      /^(Описание|Об игре)$/.test($(element).find('h2').first().text().trim()),
    )
    .first()
  const coverUrl = absoluteUrl($('meta[property="og:image"]').attr('content'), url)
  const galleryUrls = $('a[href*="/images/items/"]')
    .map((_, element) => absoluteUrl($(element).attr('href'), url))
    .get()
    .filter((value): value is string => value !== null && value !== coverUrl)

  return {
    title: document.name,
    originalTitle: typeof document.alternateName === 'string' ? document.alternateName : null,
    description: descriptionSection
      .find('p')
      .map((_, element) => $(element).text().replace(/\s+/g, ' ').trim())
      .get()
      .filter(Boolean)
      .join('\n\n'),
    authors: $('main header a[href^="/person/"]')
      .map((_, element) => $(element).text().trim())
      .get()
      .filter(Boolean),
    minPlayers: integer(String(players?.minValue ?? '')),
    maxPlayers: integer(String(players?.maxValue ?? '')),
    playTime: playTime.min,
    playTimeMax: playTime.max,
    minAge: integer(fact('Возраст')),
    year: integer(String(document.datePublished ?? '')),
    complexity: null,
    categories: $('ul[aria-label="Тип и тематика"] a')
      .map((_, element) => $(element).text().trim())
      .get()
      .filter(Boolean),
    mechanics: [],
    ratings,
    sources: [{ site: 'Tesera', url }],
    coverUrl: coverUrl?.replace(/\/\d+x\d+x[^/]+\//, '/1600x1200xsxy/') ?? null,
    galleryUrls: [...new Set(galleryUrls)].slice(0, 8),
  }
}
