import { useEffect, useMemo } from 'react'

import { GameCard, GameTable, useGameCatalog, type Game } from '@/entities/game'
import { formatGameCount } from '@/shared/lib/format'

type PdfView = 'grid' | 'compact' | 'table'

const viewLabels: Record<PdfView, string> = {
  grid: 'Обычная плитка',
  compact: 'Компактная плитка',
  table: 'Таблица',
}
const pageSizes: Record<PdfView, number> = { grid: 8, compact: 12, table: 10 }

function getView(): PdfView {
  const value = new URLSearchParams(window.location.search).get('view')
  return value === 'compact' || value === 'table' ? value : 'grid'
}

function paginate(games: Game[], size: number): Game[][] {
  return Array.from({ length: Math.ceil(games.length / size) }, (_, index) =>
    games.slice(index * size, (index + 1) * size),
  )
}

async function waitForImages(): Promise<void> {
  await Promise.all(
    Array.from(document.images).map(async (image) => {
      if (!image.complete) {
        await new Promise<void>((resolve) => {
          image.addEventListener('load', () => resolve(), { once: true })
          image.addEventListener('error', () => resolve(), { once: true })
        })
      }
      await image.decode().catch(() => undefined)
    }),
  )
}

export function PdfPage() {
  const { games, status, error } = useGameCatalog()
  const view = getView()
  const pages = useMemo(() => {
    const sortedGames = [...games]
      .sort((a, b) => a.title.localeCompare(b.title, 'ru'))
      .map((game) => ({
        ...game,
        cover: game.cover ? game.cover.replace(/\/cover\.jpg$/, '/cover-pdf.jpg') : null,
      }))
    return paginate(sortedGames, pageSizes[view])
  }, [games, view])

  useEffect(() => {
    document.title = `Моя коллекция — ${viewLabels[view]}`
  }, [view])

  useEffect(() => {
    document.documentElement.dataset.pdfReady = 'false'
    if (status === 'error') {
      document.documentElement.dataset.pdfError = error
      return
    }
    if (status !== 'ready') return

    let active = true
    waitForImages()
      .then(() => document.fonts.ready)
      .then(() => {
        if (active) document.documentElement.dataset.pdfReady = 'true'
      })
    return () => {
      active = false
    }
  }, [error, status])

  return (
    <main className={`pdf-page pdf-page--${view}`}>
      {status === 'loading' && <p className="pdf-page__state">Подготовка каталога…</p>}
      {status === 'error' && <p className="pdf-page__state">{error}</p>}
      {status === 'ready' &&
        pages.map((pageGames, pageIndex) => (
          <section className="pdf-sheet" key={pageIndex}>
            <header className="pdf-page__header">
              <div>
                <p className="pdf-page__eyebrow">Личная коллекция настольных игр</p>
                <h1>
                  Моя коллекция<span>.</span>
                </h1>
              </div>
              <div className="pdf-page__meta">
                <strong>{formatGameCount(games.length)}</strong>
                <span>{viewLabels[view]}</span>
                <span>
                  {pageIndex + 1} / {pages.length}
                </span>
              </div>
            </header>

            {view === 'table' ? (
              <GameTable
                games={pageGames}
                sort="title"
                direction="asc"
                onSort={() => undefined}
                onSelect={() => undefined}
                eagerImages
              />
            ) : (
              <div className={`games-grid ${view === 'compact' ? 'games-grid--compact' : ''}`}>
                {pageGames.map((game) => (
                  <GameCard key={game.slug} game={game} onSelect={() => undefined} eagerImage />
                ))}
              </div>
            )}
          </section>
        ))}
    </main>
  )
}
