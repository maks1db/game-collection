import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createReadStream, existsSync } from 'node:fs'
import { mkdtemp, mkdir, open, readFile, rm, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, resolve, sep } from 'node:path'

import sharp from 'sharp'

const root = resolve('dist')
const outputDirectory = resolve(root, 'pdf')
const views = ['grid', 'compact', 'table']
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}
const chromeCandidates = [
  process.env.CHROME_BIN,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/google/chrome/chrome',
].filter(Boolean)
const chromePath = chromeCandidates.find((candidate) => existsSync(candidate))
if (!chromePath) throw new Error('Для формирования PDF установите Chrome или задайте CHROME_BIN')

const catalogIndex = JSON.parse(await readFile(resolve(root, 'board-games/index.json'), 'utf8'))
for (const gamePath of catalogIndex.games) {
  const game = JSON.parse(await readFile(resolve(root, 'board-games', gamePath), 'utf8'))
  if (!game.cover) continue
  const source = resolve(root, 'board-games', game.cover)
  const output = resolve(root, 'board-games', game.cover.replace(/\/cover\.jpg$/, '/cover-pdf.jpg'))
  await sharp(source)
    .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(output)
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    const pathname = decodeURIComponent(url.pathname)
    const filePath = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`)
    if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
      response.writeHead(403).end()
      return
    }
    if (!(await stat(filePath)).isFile()) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(filePath)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    })
    createReadStream(filePath).pipe(response)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
const address = server.address()
if (!address || typeof address === 'string') throw new Error('Не удалось запустить сервер PDF')

const profile = await mkdtemp(resolve(tmpdir(), 'game-collection-pdf-'))
const diagnostics = []
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-address=127.0.0.1',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
chrome.stderr.on('data', (chunk) => diagnostics.push(String(chunk)))

let socket
try {
  const devToolsFile = resolve(profile, 'DevToolsActivePort')
  let devToolsPort
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (existsSync(devToolsFile)) {
      devToolsPort = (await readFile(devToolsFile, 'utf8')).split('\n')[0]
      break
    }
    if (chrome.exitCode !== null || chrome.signalCode !== null) {
      throw new Error(`Chrome завершился до формирования PDF\n${diagnostics.join('')}`)
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100))
  }
  if (!devToolsPort) throw new Error('Chrome не открыл порт отладки')

  const targets = await fetch(`http://127.0.0.1:${devToolsPort}/json/list`).then((response) =>
    response.json(),
  )
  const target = targets.find((item) => item.type === 'page')
  if (!target) throw new Error('Не найдена страница Chrome для PDF')

  socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener('open', resolveOpen, { once: true })
    socket.addEventListener('error', rejectOpen, { once: true })
  })
  let nextId = 0
  const pending = new Map()
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (!message.id || !pending.has(message.id)) return
    const handlers = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) handlers.reject(new Error(JSON.stringify(message.error)))
    else handlers.resolve(message.result)
  })
  const send = (method, params = {}) =>
    new Promise((resolveCommand, rejectCommand) => {
      const id = ++nextId
      pending.set(id, { resolve: resolveCommand, reject: rejectCommand })
      socket.send(JSON.stringify({ id, method, params }))
    })
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true })
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
    return result.result.value
  }

  await send('Page.enable')
  await mkdir(outputDirectory, { recursive: true })
  for (const view of views) {
    const url = `http://127.0.0.1:${address.port}/pdf.html?view=${view}`
    await send('Page.navigate', { url })
    let ready = false
    const deadline = Date.now() + 120000
    while (Date.now() < deadline && !ready) {
      await new Promise((resolveWait) => setTimeout(resolveWait, 250))
      const state = JSON.parse(
        await evaluate(
          `JSON.stringify({href:location.href,ready:document.documentElement.dataset.pdfReady,error:document.documentElement.dataset.pdfError})`,
        ),
      )
      if (state.error) throw new Error(state.error)
      ready = state.href === url && state.ready === 'true'
    }
    if (!ready) throw new Error(`Страница ${view} не подготовилась к печати за 120 секунд`)

    let printTimer
    const result = await Promise.race([
      send('Page.printToPDF', {
        displayHeaderFooter: false,
        preferCSSPageSize: true,
        printBackground: true,
        transferMode: 'ReturnAsStream',
      }),
      new Promise((_, reject) => {
        printTimer = setTimeout(
          () => reject(new Error(`Печать ${view} превысила 120 секунд`)),
          120000,
        )
      }),
    ]).finally(() => clearTimeout(printTimer))
    const output = resolve(outputDirectory, `collection-${view}.pdf`)
    const file = await open(output, 'w')
    try {
      if (result.stream) {
        let eof = false
        while (!eof) {
          const chunk = await send('IO.read', {
            handle: result.stream,
            size: 1024 * 1024,
            base64Encoded: true,
          })
          if (chunk.data) await file.write(Buffer.from(chunk.data, 'base64'))
          eof = chunk.eof
        }
        await send('IO.close', { handle: result.stream })
      } else {
        await file.writeFile(Buffer.from(result.data, 'base64'))
      }
    } finally {
      await file.close()
    }
    const size = (await stat(output)).size
    console.log(`PDF ${view}: ${output} (${Math.round(size / 1024)} КБ)`)
  }
} catch (error) {
  throw new Error(
    `${error instanceof Error ? error.message : String(error)}\n${diagnostics.join('')}`,
  )
} finally {
  socket?.close()
  if (chrome.exitCode === null && chrome.signalCode === null) {
    const exited = once(chrome, 'exit')
    chrome.kill('SIGTERM')
    await exited
  }
  server.closeAllConnections()
  await new Promise((resolveClose) => server.close(resolveClose))
  await new Promise((resolveWait) => setTimeout(resolveWait, 300))
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 200,
  }).catch((error) => {
    console.warn(`Не удалось удалить временный профиль ${profile}: ${error}`)
  })
}
