import { createReadStream, existsSync, statSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

function serveGeneratedPdfs(): Plugin {
  return {
    name: 'serve-generated-pdfs',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
        const match = /^\/pdf\/collection-(grid|compact|table)\.pdf$/.exec(pathname)
        if (!match) {
          next()
          return
        }

        const file = fileURLToPath(new URL(`./dist${pathname}`, import.meta.url))
        if (!existsSync(file)) {
          response.statusCode = 404
          response.setHeader('Content-Type', 'text/plain; charset=utf-8')
          response.end('PDF не найден. Выполните npm run build.')
          return
        }

        response.setHeader('Content-Type', 'application/pdf')
        response.setHeader('Content-Length', statSync(file).size)
        response.setHeader(
          'Content-Disposition',
          `attachment; filename="collection-${match[1]}.pdf"`,
        )
        response.setHeader('Cache-Control', 'no-store')
        createReadStream(file).pipe(response)
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [serveGeneratedPdfs(), react()],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        pdf: fileURLToPath(new URL('./pdf.html', import.meta.url)),
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
