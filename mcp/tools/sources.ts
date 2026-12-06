import { z } from 'zod'

import { errorResult, jsonResult } from '../results.js'
import { bggSearchUrl, getBggGame } from '../sources/bgg.js'
import { getNastolioGame, searchNastolio } from '../sources/nastolio.js'
import { getTeseraGame, searchTesera } from '../sources/tesera.js'
import type { SourceName } from '../types.js'

const sourceSchema = z.enum(['nastolio', 'tesera', 'bgg'])
export const searchSourceSchema = {
  source: sourceSchema,
  query: z
    .union([z.string().min(2), z.array(z.string().min(2)).min(1).max(50)])
    .describe('Название игры или до 50 названий для последовательного поиска'),
}
export const getSourceGameSchema = { source: sourceSchema, url: z.url() }

interface SourceArgs {
  source: SourceName
}

async function searchOne(source: SourceName, query: string) {
  if (source === 'nastolio') return { results: await searchNastolio(query) }
  if (source === 'tesera') return { results: await searchTesera(query) }
  return {
    status: 'manual_browser_required',
    searchUrl: bggSearchUrl(query),
    message:
      'Откройте searchUrl через chrome-devtools. При проверке безопасности попросите пользователя пройти её вручную.',
  }
}

export async function searchSource({ source, query }: SourceArgs & { query: string | string[] }) {
  if (Array.isArray(query)) {
    const results = []
    for (const item of query) {
      try {
        results.push({ query: item, ...(await searchOne(source, item)) })
      } catch (error) {
        results.push({
          query: item,
          error: error instanceof Error ? error.message : 'Неизвестная ошибка поиска',
        })
      }
    }
    return jsonResult({ source, results })
  }

  try {
    return jsonResult({ source, ...(await searchOne(source, query)) })
  } catch (error) {
    return errorResult(error)
  }
}

export async function getSourceGame({ source, url }: SourceArgs & { url: string }) {
  try {
    if (source === 'nastolio') return jsonResult({ source, url, game: await getNastolioGame(url) })
    if (source === 'tesera') return jsonResult({ source, url, game: await getTeseraGame(url) })
    try {
      return jsonResult({ source, url, game: await getBggGame(url) })
    } catch (error) {
      const status = (error as { status?: number }).status
      if (status === 401 || status === 403 || (error as { status?: number }).status === undefined) {
        return jsonResult({
          source,
          url,
          status: 'manual_browser_required',
          message:
            'Откройте эту страницу через chrome-devtools. При Cloudflare пользователь проходит проверку вручную. Не запрашивайте cookie или пароль.',
        })
      }
      throw error
    }
  } catch (error) {
    return errorResult(error)
  }
}
