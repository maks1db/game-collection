import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('..', import.meta.url))
const distDir = path.join(projectRoot, 'dist')
const deployDir = path.resolve(projectRoot, '../bgcollection')

function run(command, args) {
  execFileSync(command, args, { cwd: projectRoot, stdio: 'inherit' })
}

if (!existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('Сначала выполните production-сборку')
}
if (!existsSync(path.join(deployDir, '.git'))) {
  throw new Error(`В ${deployDir} не найден git-репозиторий`)
}

run('git', ['-C', deployDir, 'remote', 'get-url', 'origin'])
run('node', ['scripts/copy-pages.mjs'])
copyFileSync(path.join(distDir, 'index.html'), path.join(deployDir, '404.html'))
writeFileSync(path.join(deployDir, '.nojekyll'), '')
run('git', ['-C', deployDir, 'add', '-A'])

const status = execFileSync('git', ['-C', deployDir, 'status', '--porcelain'], {
  encoding: 'utf8',
}).trim()

if (status) {
  run('git', ['-C', deployDir, 'commit', '-m', 'Deploy game collection app'])
} else {
  console.log('Изменений нет, коммит не требуется.')
}

run('git', ['-C', deployDir, 'push', '-u', 'origin', 'HEAD'])
console.log('Сайт опубликован: https://maks1db.github.io/bgcollection/')
