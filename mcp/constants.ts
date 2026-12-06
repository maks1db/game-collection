import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export const PROJECT_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
export const RAW_IMAGES_ROOT = resolve(PROJECT_ROOT, 'raw-images')
export const CATALOG_ROOT = resolve(PROJECT_ROOT, 'public/board-games')
export const CATALOG_INDEX = resolve(CATALOG_ROOT, 'index.json')
export const VALIDATOR_PATH = resolve(
  PROJECT_ROOT,
  '.kimi-code/skills/import-board-games/scripts/validate-catalog.mjs',
)
