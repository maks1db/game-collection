import { isIP } from 'node:net'

import type { SourceName } from '../types.js'

const SOURCE_HOSTS: Record<SourceName, string[]> = {
  nastolio: ['nastolio.ru', 'www.nastolio.ru'],
  tesera: ['tesera.ru', 'www.tesera.ru', 'm.tesera.ru', 'teseraru.com', 'www.teseraru.com'],
  bgg: ['boardgamegeek.com', 'www.boardgamegeek.com'],
}

export function sourceUrl(value: string, source: SourceName): URL {
  const url = new URL(value)
  if (url.protocol !== 'https:' || !SOURCE_HOSTS[source].includes(url.hostname)) {
    throw new Error(`Недопустимый URL для ${source}: ${value}`)
  }
  return url
}

function assertPublicImageUrl(value: string): URL {
  const url = new URL(value)
  const blockedHost =
    ['localhost', 'localhost.localdomain'].includes(url.hostname) ||
    url.hostname.endsWith('.local') ||
    (isIP(url.hostname) > 0 &&
      /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80)/i.test(
        url.hostname,
      ))
  if (url.protocol !== 'https:' || blockedHost) {
    throw new Error(`Недопустимый адрес изображения: ${value}`)
  }
  return url
}

async function fetchBytes(url: URL, maxBytes: number): Promise<Uint8Array> {
  const response = await fetch(url, {
    headers: {
      Accept:
        'text/html,application/xhtml+xml,image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5',
      'User-Agent': 'game-collection-mcp/1.0 (personal board-game catalog)',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status} для ${url.toString()}`) as Error & {
      status?: number
      url?: string
    }
    error.status = response.status
    error.url = url.toString()
    throw error
  }

  const contentLength = Number(response.headers.get('content-length') ?? 0)
  if (contentLength > maxBytes) throw new Error(`Ответ больше ${maxBytes} байт: ${url}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.byteLength > maxBytes) throw new Error(`Ответ больше ${maxBytes} байт: ${url}`)
  return bytes
}

export async function fetchHtml(value: string, source: SourceName): Promise<string> {
  const bytes = await fetchBytes(sourceUrl(value, source), 6 * 1024 * 1024)
  return new TextDecoder().decode(bytes)
}

export function downloadImage(value: string): Promise<Uint8Array> {
  return fetchBytes(assertPublicImageUrl(value), 15 * 1024 * 1024)
}
