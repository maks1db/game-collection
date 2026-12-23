import { spawnSync } from 'node:child_process'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

import sharp from 'sharp'
import { z } from 'zod'

import {
  CATALOG_INDEX,
  CATALOG_ROOT,
  PROJECT_ROOT,
  RAW_IMAGES_ROOT,
  VALIDATOR_PATH,
} from '../constants.js'
import { resolveExistingInside } from '../files.js'
import { errorResult, jsonResult } from '../results.js'
import { downloadImage } from '../sources/http.js'
import type { CatalogGame } from '../types.js'

const nullableInteger = (minimum: number) => z.number().int().min(minimum).nullable()
const ratingSchema = z.object({
  source: z.string().min(1),
  value: z.number().nonnegative(),
  scale: z.number().positive(),
  votes: z.number().int().nonnegative().nullable(),
  url: z.url(),
})
const sourceSchema = z.object({ site: z.string().min(1), url: z.url() })

export const getGameSchema = { slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) }
export const saveGameSchema = {
  game: z.object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: z.string().min(1),
    originalTitle: z.string().nullable().optional(),
    description: z.string().optional(),
    authors: z.array(z.string().min(1)).optional(),
    minPlayers: nullableInteger(1).optional(),
    maxPlayers: nullableInteger(1).optional(),
    playTime: nullableInteger(1).optional(),
    playTimeMax: nullableInteger(1).optional(),
    minAge: nullableInteger(0).optional(),
    year: nullableInteger(1900).optional(),
    complexity: z.number().min(0).max(5).nullable().optional(),
    categories: z.array(z.string()).optional(),
    mechanics: z.array(z.string()).optional(),
    ratings: z.array(ratingSchema).optional(),
    sources: z.array(sourceSchema).optional(),
    confidence: z.enum(['high', 'medium', 'low']),
    importedFrom: z.array(z.string()).default([]),
    coverUrl: z.url().nullable().optional(),
    coverPath: z.string().min(1).nullable().optional(),
    galleryUrls: z.array(z.url()).max(12).optional(),
    galleryPaths: z.array(z.string().min(1)).max(12).optional(),
    replaceGallery: z.boolean().optional(),
  }),
}

type GameInput = z.infer<typeof saveGameSchema.game>

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T
}

async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temporaryPath = `${path}.tmp`
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  await rename(temporaryPath, path)
}

export async function readExistingGame(slug: string): Promise<CatalogGame | null> {
  try {
    return await readJson<CatalogGame>(resolve(CATALOG_ROOT, slug, 'game.json'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

function uniqueStrings(...values: Array<string[] | undefined>): string[] {
  return [
    ...new Set(
      values
        .flatMap((items) => items ?? [])
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ]
}

function canonicalSourceUrl(value: string): string {
  const bggId = value.match(
    /^https:\/\/(?:www\.)?boardgamegeek\.com\/boardgame\/(\d+)(?:[/?#]|$)/,
  )?.[1]
  return bggId ? `https://boardgamegeek.com/boardgame/${bggId}` : value
}

function mergeByUrl<T extends { url: string }>(
  existing: T[] | undefined,
  incoming: T[] | undefined,
): T[] {
  const merged = new Map<string, T>()
  for (const item of [...(existing ?? []), ...(incoming ?? [])]) {
    const url = canonicalSourceUrl(item.url)
    merged.set(url, { ...item, url })
  }
  return [...merged.values()]
}

async function writeImage(bytes: Uint8Array, path: string, maxSize: number): Promise<void> {
  const image = await sharp(bytes)
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 88 })
    .toBuffer()
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, image)
}

async function saveImage(url: string, path: string, maxSize: number): Promise<void> {
  await writeImage(await downloadImage(url), path, maxSize)
}

async function saveRawImage(path: string, destination: string, maxSize: number): Promise<void> {
  const match = path.match(/^raw-images\/(.+\.(?:jpe?g|png|webp|avif))$/i)
  if (!match) throw new Error(`Можно читать только JPG, PNG, WebP и AVIF из raw-images: ${path}`)
  const source = await resolveExistingInside(RAW_IMAGES_ROOT, match[1])
  await writeImage(await readFile(source), destination, maxSize)
}

export async function getCatalogGame({ slug }: { slug: string }) {
  try {
    const game = await readExistingGame(slug)
    return jsonResult({ game, found: game !== null })
  } catch (error) {
    return errorResult(error)
  }
}

export async function saveCatalogGame(
  { game: input }: { game: GameInput },
  enrichment?: { bggEnrichedAt?: string; bgaSearchedAt?: string },
) {
  const warnings: string[] = []
  try {
    if (
      input.minPlayers != null &&
      input.maxPlayers != null &&
      input.maxPlayers < input.minPlayers
    ) {
      throw new Error('maxPlayers не может быть меньше minPlayers')
    }
    if (input.playTime != null && input.playTimeMax != null && input.playTimeMax < input.playTime) {
      throw new Error('playTimeMax не может быть меньше playTime')
    }

    if (input.coverUrl && input.coverPath) {
      throw new Error('Передайте только один источник обложки: coverUrl или coverPath')
    }

    const existing = await readExistingGame(input.slug)
    const gameDirectory = resolve(CATALOG_ROOT, input.slug)
    const previousGallery = existing?.gallery ?? []
    let cover = existing?.cover ?? null
    let gallery = input.replaceGallery ? [] : previousGallery

    if (input.coverUrl || input.coverPath) {
      try {
        const destination = resolve(gameDirectory, 'cover.jpg')
        if (input.coverPath) await saveRawImage(input.coverPath, destination, 1600)
        else if (input.coverUrl) await saveImage(input.coverUrl, destination, 1600)
        cover = `${input.slug}/cover.jpg`
      } catch (error) {
        warnings.push(
          `Обложка не сохранена: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`,
        )
      }
    }

    const galleryImages = [
      ...(input.galleryUrls ?? []).map((value) => ({ type: 'url' as const, value })),
      ...(input.galleryPaths ?? []).map((value) => ({ type: 'path' as const, value })),
    ]
    if (galleryImages.length > 0 || input.replaceGallery) {
      const nextGallery: string[] = []
      for (const [index, image] of galleryImages.entries()) {
        try {
          const filename = `gallery-${index + 1}.jpg`
          const destination = resolve(gameDirectory, filename)
          if (image.type === 'path') await saveRawImage(image.value, destination, 1600)
          else await saveImage(image.value, destination, 1600)
          nextGallery.push(`${input.slug}/${filename}`)
        } catch (error) {
          warnings.push(
            `Фото ${index + 1} не сохранено: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`,
          )
        }
      }
      gallery = uniqueStrings(gallery, nextGallery)
    }

    const game: CatalogGame = {
      slug: input.slug,
      title: input.title.trim(),
      originalTitle:
        input.originalTitle === undefined ? (existing?.originalTitle ?? null) : input.originalTitle,
      description:
        input.description === undefined ? (existing?.description ?? '') : input.description,
      authors: uniqueStrings(existing?.authors, input.authors),
      minPlayers:
        input.minPlayers === undefined ? (existing?.minPlayers ?? null) : input.minPlayers,
      maxPlayers:
        input.maxPlayers === undefined ? (existing?.maxPlayers ?? null) : input.maxPlayers,
      playTime: input.playTime === undefined ? (existing?.playTime ?? null) : input.playTime,
      playTimeMax:
        input.playTimeMax === undefined ? (existing?.playTimeMax ?? null) : input.playTimeMax,
      minAge: input.minAge === undefined ? (existing?.minAge ?? null) : input.minAge,
      year: input.year === undefined ? (existing?.year ?? null) : input.year,
      complexity:
        input.complexity === undefined ? (existing?.complexity ?? null) : input.complexity,
      categories: uniqueStrings(existing?.categories, input.categories),
      mechanics: uniqueStrings(existing?.mechanics, input.mechanics),
      ratings: mergeByUrl(existing?.ratings, input.ratings),
      sources: mergeByUrl(existing?.sources, input.sources),
      confidence: input.confidence,
      importedFrom: uniqueStrings(existing?.importedFrom, input.importedFrom),
      bggEnrichedAt: enrichment?.bggEnrichedAt ?? existing?.bggEnrichedAt ?? null,
      bgaSearchedAt: enrichment?.bgaSearchedAt ?? existing?.bgaSearchedAt ?? null,
      cover,
      gallery,
    }

    await writeJson(resolve(gameDirectory, 'game.json'), game)
    let index: { version: number; games: string[] } = { version: 1, games: [] }
    try {
      index = await readJson(CATALOG_INDEX)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    index.games = [...new Set([...index.games, `${input.slug}/game.json`])].sort()
    await writeJson(CATALOG_INDEX, index)

    for (const path of previousGallery) {
      if (gallery.includes(path) || !path.startsWith(`${input.slug}/`)) continue
      const filename = path.slice(input.slug.length + 1)
      if (!/^gallery-\d+\.jpg$/.test(filename)) continue
      try {
        await unlink(resolve(gameDirectory, filename))
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          warnings.push(
            `Старое фото не удалено: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`,
          )
        }
      }
    }

    return jsonResult({
      status: existing ? 'updated' : 'created',
      game,
      warnings,
    })
  } catch (error) {
    return errorResult(error)
  }
}

export async function validateCatalog() {
  const result = spawnSync(process.execPath, [VALIDATOR_PATH], {
    cwd: PROJECT_ROOT,
    encoding: 'utf8',
    timeout: 30_000,
  })
  if (result.error || result.status !== 0) {
    return errorResult(result.error ?? (result.stderr || 'Каталог не прошёл проверку'))
  }
  return jsonResult({ valid: true, message: result.stdout.trim() })
}
