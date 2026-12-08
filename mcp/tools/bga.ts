import { z } from 'zod'

import { errorResult } from '../results.js'
import { getGameSchema, readExistingGame, saveCatalogGame } from './catalog.js'

export const recordBgaSearchSchema = {
  slug: getGameSchema.slug,
  url: z.url().optional(),
}

interface RecordBgaSearchArgs {
  slug: string
  url?: string
}

function canonicalBgaUrl(value: string): string {
  const url = new URL(value)
  const isBgaHost =
    url.hostname === 'boardgamearena.com' || url.hostname.endsWith('.boardgamearena.com')
  const game = url.searchParams.get('game')
  if (
    url.protocol !== 'https:' ||
    !isBgaHost ||
    url.pathname.replace(/\/$/, '') !== '/gamepanel' ||
    !game ||
    !/^[a-z0-9][a-z0-9_-]*$/i.test(game)
  ) {
    throw new Error('Ожидается ссылка вида https://boardgamearena.com/gamepanel?game=bigtop')
  }
  return `https://boardgamearena.com/gamepanel?game=${encodeURIComponent(game)}`
}

export async function recordBgaSearch(input: RecordBgaSearchArgs) {
  try {
    const existing = await readExistingGame(input.slug)
    if (!existing) throw new Error(`Игра не найдена: ${input.slug}`)
    const url = input.url ? canonicalBgaUrl(input.url) : undefined

    return await saveCatalogGame(
      {
        game: {
          slug: existing.slug,
          title: existing.title,
          sources: url ? [{ site: 'Board Game Arena', url }] : undefined,
          confidence: existing.confidence,
          importedFrom: [],
        },
      },
      { bgaSearchedAt: new Date().toISOString() },
    )
  } catch (error) {
    return errorResult(error)
  }
}
