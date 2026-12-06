import { realpath } from 'node:fs/promises'
import { isAbsolute, relative, resolve } from 'node:path'

export function resolveInside(root: string, path: string): string {
  if (isAbsolute(path)) throw new Error('Используйте путь относительно корня проекта')
  const candidate = resolve(root, path)
  const relation = relative(root, candidate)
  if (relation === '..' || relation.startsWith('../') || isAbsolute(relation)) {
    throw new Error(`Путь выходит за разрешённый каталог: ${path}`)
  }
  return candidate
}

export async function resolveExistingInside(root: string, path: string): Promise<string> {
  const [realRoot, candidate] = await Promise.all([
    realpath(root),
    realpath(resolveInside(root, path)),
  ])
  const relation = relative(realRoot, candidate)
  if (relation === '..' || relation.startsWith('../') || isAbsolute(relation)) {
    throw new Error(`Символическая ссылка выходит за разрешённый каталог: ${path}`)
  }
  return candidate
}
