import { z } from 'zod'

import { errorResult, jsonResult } from '../results.js'
import { bggSearchUrl, getBggGame } from '../sources/bgg.js'
import { getNastolioBggUrl } from '../sources/nastolio.js'
import { getGameSchema, readExistingGame, saveCatalogGame } from './catalog.js'

export const enrichBggGameSchema = {
  slug: getGameSchema.slug,
  url: z.url().optional(),
  html: z.string().min(1).optional(),
  cloudflareConfirmed: z.literal(true).optional(),
}

interface EnrichBggGameArgs {
  slug: string
  url?: string
  html?: string
  cloudflareConfirmed?: true
}

function normalizeTitle(value: string): string {
  return value
    .normalize('NFKD')
    .toLocaleLowerCase()
    .replace(/[^\p{Letter}\p{Number}]/gu, '')
    .replace(/^the/, '')
    .replace(/theboardgame$/, '')
}

function bggId(url: string): string | null {
  return url.match(/boardgamegeek\.com\/boardgame\/(\d+)(?:[/?#]|$)/)?.[1] ?? null
}

function catalogBggUrl(game: NonNullable<Awaited<ReturnType<typeof readExistingGame>>>) {
  return [...game.sources, ...game.ratings].find((item) => {
    try {
      return ['boardgamegeek.com', 'www.boardgamegeek.com'].includes(new URL(item.url).hostname)
    } catch {
      return false
    }
  })?.url
}

export async function enrichBggGame(input: EnrichBggGameArgs) {
  try {
    const existing = await readExistingGame(input.slug)
    if (!existing) throw new Error(`Игра не найдена: ${input.slug}`)
    if (input.html && !input.cloudflareConfirmed) {
      throw new Error(
        'Перед передачей HTML дождитесь подтверждения проверки Cloudflare пользователем',
      )
    }

    const existingBggUrl = catalogBggUrl(existing)
    let url = input.url ?? existingBggUrl
    if (!url) {
      const nastolioUrl = existing.sources.find((source) => {
        try {
          return ['nastolio.ru', 'www.nastolio.ru'].includes(new URL(source.url).hostname)
        } catch {
          return false
        }
      })?.url
      if (nastolioUrl) url = (await getNastolioBggUrl(nastolioUrl)) ?? undefined
    }
    if (!url) {
      return jsonResult({
        slug: input.slug,
        status: 'manual_browser_required',
        searchUrl: bggSearchUrl(existing.originalTitle ?? existing.title),
        message:
          'Откройте поиск BGG через chrome-devtools и выберите точное совпадение. При Cloudflare дождитесь ручного подтверждения пользователя.',
      })
    }

    let sourceGame
    try {
      sourceGame = await getBggGame(url, input.html)
    } catch (error) {
      const status = (error as { status?: number }).status
      if (!input.html && (status === 401 || status === 403)) {
        return jsonResult({
          slug: input.slug,
          url,
          status: 'manual_browser_required',
          message:
            'Откройте страницу через chrome-devtools. После ручного подтверждения Cloudflare передайте HTML открытой страницы и cloudflareConfirmed: true.',
        })
      }
      throw error
    }

    const knownTitles = [existing.title, existing.originalTitle]
      .filter((title): title is string => Boolean(title))
      .map(normalizeTitle)
    const parentheticalTitles = [...sourceGame.title.matchAll(/\(([^)]+)\)/g)].map(
      (match) => match[1],
    )
    const sourceTitles = [
      sourceGame.title,
      ...parentheticalTitles,
      ...(sourceGame.alternateTitles ?? []),
    ].map(normalizeTitle)
    const exactTitleMatch = sourceTitles.some((title) => knownTitles.includes(title))
    const sameYear = existing.year !== null && sourceGame.year === existing.year
    const normalizedSourceTitle = normalizeTitle(sourceGame.title)
    const subtitleMatch =
      sameYear &&
      knownTitles.some(
        (title) =>
          normalizedSourceTitle.startsWith(title) ||
          (input.url !== undefined && title.startsWith(normalizedSourceTitle)),
      )
    const sourceBggId = bggId(url)
    const sameCatalogPage =
      sameYear &&
      sourceBggId !== null &&
      existingBggUrl !== undefined &&
      bggId(existingBggUrl) === sourceBggId
    if (!exactTitleMatch && !subtitleMatch && !sameCatalogPage) {
      throw new Error(
        `BGG вернул другую игру: ${sourceGame.title}. Ожидалась ${existing.originalTitle ?? existing.title}`,
      )
    }
    const hasEnrichment =
      Boolean(sourceGame.description) ||
      sourceGame.mechanics.length > 0 ||
      sourceGame.ratings.length > 0 ||
      sourceGame.playTime !== null ||
      sourceGame.minAge !== null ||
      sourceGame.complexity !== null
    if (!hasEnrichment) {
      throw new Error('На странице BGG не найдены данные для обогащения; отметка не проставлена')
    }

    return await saveCatalogGame(
      {
        game: {
          slug: existing.slug,
          title: existing.title,
          originalTitle: existing.originalTitle ?? sourceGame.originalTitle,
          description: existing.description.trim() ? undefined : sourceGame.description,
          authors: sourceGame.authors,
          minPlayers: sourceGame.minPlayers ?? undefined,
          maxPlayers: sourceGame.maxPlayers ?? undefined,
          playTime: sourceGame.playTime ?? undefined,
          playTimeMax: sourceGame.playTimeMax ?? undefined,
          minAge: sourceGame.minAge ?? undefined,
          year: existing.year ?? sourceGame.year ?? undefined,
          complexity: sourceGame.complexity ?? undefined,
          categories: sourceGame.categories,
          mechanics: sourceGame.mechanics,
          ratings: sourceGame.ratings,
          sources: sourceGame.sources,
          confidence: existing.confidence,
          importedFrom: [],
        },
      },
      { bggEnrichedAt: new Date().toISOString() },
    )
  } catch (error) {
    return errorResult(error)
  }
}
