import * as cheerio from 'cheerio'

import type { GameRatingInput, SearchResult, SourceGame } from '../types.js'
import { fetchHtml } from './http.js'
import { absoluteUrl, decimal, integer, range } from './parse.js'

function field($: cheerio.CheerioAPI, name: string): string {
  return (
    $('dl.game-one-info__list')
      .filter((_, element) => $(element).find('dt').first().text().trim() === name)
      .find('dd')
      .first()
      .text()
      .replace(/\s+/g, ' ')
      .trim() || ''
  )
}

export async function searchNastolio(query: string): Promise<SearchResult[]> {
  const url = `https://nastolio.ru/search?query=${encodeURIComponent(query)}`
  const $ = cheerio.load(await fetchHtml(url, 'nastolio'))
  const results = new Map<string, SearchResult>()

  $('.games-list a.hexagon-list-item[href]').each((_, element) => {
    const link = $(element)
    const href = absoluteUrl(link.attr('href'), url)
    if (!href) return
    const target = new URL(href)
    const path = target.pathname.replace(/^\/|\/$/g, '')
    if (
      target.hostname !== 'nastolio.ru' ||
      !/^[a-z0-9_+-]+$/.test(path) ||
      ['search', 'games', 'premium', 'login'].includes(path)
    ) {
      return
    }
    const title = link.find('.hexagon-list-item__title').text().replace(/\s+/g, ' ').trim()
    if (!title) return
    results.set(href, {
      title,
      url: href,
      description: link.find('img').attr('alt')?.replace(/\s+/g, ' ').trim() ?? '',
    })
  })
  return [...results.values()].slice(0, 10)
}

export async function getNastolioBggUrl(url: string): Promise<string | null> {
  const $ = cheerio.load(await fetchHtml(url, 'nastolio'))
  const href =
    $('.games-one-scores__other._bgg').first().closest('a').attr('href') ??
    $('a[href*="boardgamegeek.com"]').first().attr('href')
  return absoluteUrl(href, url)
}

export async function getNastolioGame(url: string): Promise<SourceGame> {
  const $ = cheerio.load(await fetchHtml(url, 'nastolio'))
  const heading = $('h1.games-one-info__title').first().text().replace(/\s+/g, ' ').trim()
  const title = heading.replace(/\s*\(\d{4}\)\s*$/, '')
  if (!title) throw new Error('На странице Nastolio не найдена карточка игры')

  const ratings: GameRatingInput[] = []
  const services = [
    { selector: '.games-one-scores__nastolio-text', source: 'Nastolio' },
    { selector: '.games-one-scores__other._bgg', source: 'BoardGameGeek' },
    { selector: '.games-one-scores__other._tesera', source: 'Tesera' },
  ]
  for (const service of services) {
    const element = $(service.selector).first()
    const container = element.closest('a')
    const value = decimal(element.text())
    const ratingUrl = absoluteUrl(container.attr('href'), url) ?? url
    if (value !== null)
      ratings.push({ source: service.source, value, scale: 10, votes: null, url: ratingUrl })
  }

  const players = range(field($, 'Количество игроков'))
  const playTime = range(field($, 'Время игры'))
  const coverCandidate = absoluteUrl($('meta[property="og:image"]').attr('content'), url)
  const coverUrl = coverCandidate?.endsWith('/share_vk.jpg') ? null : coverCandidate
  const galleryUrls: string[] = []
  const imagesAttribute = $('games-main-image').first().attr(':images')
  if (imagesAttribute) {
    try {
      const images = JSON.parse(imagesAttribute) as Array<{
        logo?: number
        urls?: { original?: string }
      }>
      for (const image of images) {
        const imageUrl = absoluteUrl(image.urls?.original, url)
        if (imageUrl && imageUrl !== coverUrl && !image.logo) galleryUrls.push(imageUrl)
      }
    } catch {
      galleryUrls.length = 0
    }
  }

  return {
    title,
    originalTitle:
      $('.games-one-info__original-name').first().text().replace(/\s+/g, ' ').trim() || null,
    description: $('main[itemprop="about"] .content-block p')
      .map((_, element) => $(element).text().replace(/\s+/g, ' ').trim())
      .get()
      .filter(Boolean)
      .join('\n\n'),
    authors: field($, 'Авторы')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
    minPlayers: players.min,
    maxPlayers: players.max,
    playTime: playTime.min,
    playTimeMax: playTime.max,
    minAge: integer(field($, 'Возраст игроков')),
    year: integer(heading.match(/\((\d{4})\)/)?.[1] ?? ''),
    complexity: null,
    categories: field($, 'Категории')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
    mechanics: [],
    ratings,
    sources: [{ site: 'Nastolio', url }],
    coverUrl,
    galleryUrls: [...new Set(galleryUrls)].slice(0, 8),
  }
}
