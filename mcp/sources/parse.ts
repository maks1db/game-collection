import type { CheerioAPI } from 'cheerio'

export function decimal(value: string): number | null {
  const match = value
    .replace(/\s| /g, '')
    .replace(',', '.')
    .match(/\d+(?:\.\d+)?/)
  if (!match) return null
  const number = Number(match[0])
  return Number.isFinite(number) ? number : null
}

export function integer(value: string): number | null {
  const number = decimal(value)
  return number === null ? null : Math.round(number)
}

export function range(value: string): { min: number | null; max: number | null } {
  const numbers = value.match(/\d+/g)?.map(Number) ?? []
  return { min: numbers[0] ?? null, max: numbers[1] ?? numbers[0] ?? null }
}

export function absoluteUrl(value: string | undefined, base: string): string | null {
  if (!value) return null
  try {
    return new URL(value, base).toString()
  } catch {
    return null
  }
}

export function jsonLdDocuments($: CheerioAPI): Array<Record<string, unknown>> {
  const result: Array<Record<string, unknown>> = []
  $('script[type="application/ld+json"]').each((_, element) => {
    try {
      const value = JSON.parse($(element).text()) as unknown
      const documents = Array.isArray(value) ? value : [value]
      for (const document of documents) {
        if (typeof document !== 'object' || document === null) continue
        const record = document as Record<string, unknown>
        result.push(record)
        if (Array.isArray(record['@graph'])) {
          result.push(
            ...record['@graph'].filter(
              (item): item is Record<string, unknown> => typeof item === 'object' && item !== null,
            ),
          )
        }
      }
    } catch {
      return
    }
  })
  return result
}

export function gameJsonLd($: CheerioAPI): Record<string, unknown> | null {
  return (
    jsonLdDocuments($).find((document) => {
      const type = document['@type']
      return type === 'Game' || (Array.isArray(type) && type.includes('Game'))
    }) ?? null
  )
}
