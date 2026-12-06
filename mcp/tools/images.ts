import { readdir, stat } from 'node:fs/promises'
import { relative } from 'node:path'

import sharp from 'sharp'
import { z } from 'zod'

import { PROJECT_ROOT, RAW_IMAGES_ROOT } from '../constants.js'
import { resolveExistingInside } from '../files.js'
import { errorResult, jsonResult } from '../results.js'

const imageExtension = /\.(jpe?g|png|webp|avif)$/i

export const listImagesSchema = {}

export async function listRawImages() {
  try {
    const files = (await readdir(RAW_IMAGES_ROOT, { recursive: true })).filter((path) =>
      imageExtension.test(path),
    )
    const images = await Promise.all(
      files.sort().map(async (path) => {
        const absolutePath = resolveExistingInside(RAW_IMAGES_ROOT, path)
        const info = await stat(await absolutePath)
        return { path: `raw-images/${path}`, bytes: info.size }
      }),
    )
    return jsonResult({ images, count: images.length })
  } catch (error) {
    return errorResult(error)
  }
}

export const prepareImageSchema = {
  path: z.string().describe('Путь вида raw-images/shelf.jpg'),
  maxSize: z.number().int().min(320).max(2400).default(1600),
  region: z
    .object({
      left: z.number().int().nonnegative(),
      top: z.number().int().nonnegative(),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional()
    .describe('Область в пикселях для отдельной коробки'),
}

interface PrepareImageArgs {
  path: string
  maxSize: number
  region?: { left: number; top: number; width: number; height: number }
}

export async function prepareImage({ path, maxSize, region }: PrepareImageArgs) {
  try {
    const projectPath = await resolveExistingInside(PROJECT_ROOT, path)
    const relativePath = relative(PROJECT_ROOT, projectPath)
    if (!relativePath.startsWith('raw-images/') || !imageExtension.test(relativePath)) {
      throw new Error('Можно читать только JPG, PNG, WebP и AVIF из raw-images')
    }
    const source = await resolveExistingInside(
      RAW_IMAGES_ROOT,
      relative(RAW_IMAGES_ROOT, projectPath),
    )
    const info = await stat(source)
    if (info.size > 30 * 1024 * 1024) throw new Error('Изображение больше 30 МБ')

    let pipeline = sharp(source).rotate()
    if (region) pipeline = pipeline.extract(region)
    pipeline = pipeline.resize({
      width: maxSize,
      height: maxSize,
      fit: 'inside',
      withoutEnlargement: true,
    })
    const { data, info: output } = await pipeline
      .jpeg({ quality: 86 })
      .toBuffer({ resolveWithObject: true })

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify({ path: relativePath, width: output.width, height: output.height }),
        },
        { type: 'image' as const, data: data.toString('base64'), mimeType: 'image/jpeg' },
      ],
    }
  } catch (error) {
    return errorResult(error)
  }
}
