import { cp, mkdir, rm } from 'node:fs/promises'
import { resolve } from 'node:path'

const source = resolve('dist')
const target = resolve('..', 'bgcollection')
const includePdf = !process.argv.includes('--no-pdf')

await mkdir(target, { recursive: true })
await Promise.all(
  ['assets', 'board-games', 'pdf'].map((directory) =>
    rm(resolve(target, directory), { recursive: true, force: true }),
  ),
)
await cp(source, target, { recursive: true, force: true })
console.log(`Статика скопирована${includePdf ? '' : ' без PDF'}: ${source} -> ${target}`)
