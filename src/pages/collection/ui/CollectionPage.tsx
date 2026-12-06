import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpRight,
  Dices,
  FolderOpen,
  FolderPlus,
  ImagePlus,
  LoaderCircle,
  RefreshCw,
  Search,
  Sparkles,
  UsersRound,
} from 'lucide-react'

import { GameCard, getRatingScore, useGameCatalog, type Game } from '@/entities/game'
import { downloadJson } from '@/shared/lib/download'
import { formatGameCount, formatGameWord } from '@/shared/lib/format'
import { Button } from '@/shared/ui/Button'
import { AppHeader } from '@/widgets/app-header/ui/AppHeader'
import { GameDetailsDialog } from '@/widgets/game-details/ui/GameDetailsDialog'
import { ImportGuideDialog } from '@/widgets/import-guide/ui/ImportGuideDialog'

type SortMode = 'title' | 'rating' | 'year' | 'players'

export function CollectionPage() {
  const { games, status, error, reload } = useGameCatalog()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortMode>('title')
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [isGuideOpen, setIsGuideOpen] = useState(false)

  const visibleGames = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('ru')
    return games
      .filter((game) =>
        [
          game.title,
          game.originalTitle,
          game.description,
          ...game.authors,
          ...game.categories,
          ...(game.mechanics ?? []),
        ].some((value) => value?.toLocaleLowerCase('ru').includes(normalizedQuery)),
      )
      .sort((a, b) => {
        if (sort === 'rating') return (getRatingScore(b) ?? -1) - (getRatingScore(a) ?? -1)
        if (sort === 'year') return (b.year ?? 0) - (a.year ?? 0)
        if (sort === 'players') return (a.minPlayers ?? 99) - (b.minPlayers ?? 99)
        return a.title.localeCompare(b.title, 'ru')
      })
  }, [games, query, sort])

  const uniqueAuthors = new Set(games.flatMap((game) => game.authors)).size

  return (
    <>
      <AppHeader onOpenGuide={() => setIsGuideOpen(true)} />
      <main className="page-shell" id="top">
        <section className="hero">
          <div>
            <p className="eyebrow">
              <span /> Личная библиотека настолок
            </p>
            <h1>
              Моя коллекция<span>.</span>
            </h1>
            <p className="hero__description">Всё, во что вы любите играть, — на одной полке.</p>
          </div>
          <div className="hero__side">
            <div className="hero__stats">
              <div>
                <strong>{games.length}</strong>
                <span>{formatGameWord(games.length)}</span>
              </div>
              <i />
              <div>
                <strong>{uniqueAuthors}</strong>
                <span>авторов</span>
              </div>
            </div>
            <Button icon={<FolderPlus size={18} />} onClick={() => setIsGuideOpen(true)}>
              Добавить по фото <ArrowUpRight size={16} />
            </Button>
          </div>
        </section>

        <section className="collection" id="collection">
          <div className="collection__heading">
            <div>
              <h2>На полке</h2>
              <span>{formatGameCount(games.length)}</span>
            </div>
            <span className="catalog-path">
              <FolderOpen size={14} /> public/board-games
            </span>
          </div>

          <div className="collection-toolbar">
            <label className="search-field">
              <Search size={18} />
              <input
                type="search"
                name="query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Название, автор, категория или механика…"
                aria-label="Поиск по коллекции"
              />
            </label>
            <select
              className="sort-select"
              name="sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortMode)}
              aria-label="Сортировка"
            >
              <option value="title">По названию</option>
              <option value="rating">По рейтингу</option>
              <option value="year">По году выхода</option>
              <option value="players">По числу игроков</option>
            </select>
            <button
              type="button"
              className="icon-button"
              title="Перечитать каталог"
              aria-label="Перечитать каталог"
              disabled={status === 'loading'}
              onClick={reload}
            >
              <RefreshCw size={18} className={status === 'loading' ? 'spin' : ''} />
            </button>
            <button
              type="button"
              className="icon-button"
              title="Экспортировать в JSON"
              aria-label="Экспортировать коллекцию в JSON"
              disabled={games.length === 0}
              onClick={() => downloadJson(games, 'moya-kollektsiya.json')}
            >
              <ArrowDownToLine size={18} />
            </button>
          </div>

          {status === 'loading' ? (
            <div className="catalog-state">
              <LoaderCircle className="spin" size={32} />
              <h3>Читаем вашу коллекцию</h3>
              <p>Загружаем карточки из public/board-games…</p>
            </div>
          ) : status === 'error' ? (
            <div className="catalog-state catalog-state--error">
              <AlertCircle size={32} />
              <h3>Не удалось прочитать каталог</h3>
              <p>{error}</p>
              <Button variant="secondary" icon={<RefreshCw size={17} />} onClick={reload}>
                Попробовать снова
              </Button>
            </div>
          ) : visibleGames.length > 0 ? (
            <div className="games-grid">
              {visibleGames.map((game) => (
                <GameCard key={game.slug} game={game} onSelect={setSelectedGame} />
              ))}
            </div>
          ) : query ? (
            <div className="catalog-state catalog-state--search">
              <Search size={30} />
              <h3>Ничего не нашлось</h3>
              <p>Попробуйте изменить запрос или очистить поиск.</p>
              <Button variant="secondary" size="small" onClick={() => setQuery('')}>
                Сбросить поиск
              </Button>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state__art" aria-hidden="true">
                <div className="empty-box empty-box--back">
                  <Dices size={31} />
                </div>
                <div className="empty-box empty-box--middle">
                  <UsersRound size={28} />
                </div>
                <div className="empty-box empty-box--front">
                  <ImagePlus size={34} />
                </div>
                <span className="empty-spark empty-spark--one">✦</span>
                <span className="empty-spark empty-spark--two">✦</span>
              </div>
              <h3>Пополним вашу полку?</h3>
              <p>
                Добавьте фотографии в <code>raw-images</code>,<br className="desktop-only" /> а
                остальное сделает project-skill.
              </p>
              <Button icon={<Sparkles size={17} />} onClick={() => setIsGuideOpen(true)}>
                Как импортировать игры
              </Button>
            </div>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <span>полка.</span>
        <p>Локальный каталог. Проверенные источники. Ваши игры.</p>
      </footer>

      {selectedGame && (
        <GameDetailsDialog game={selectedGame} onClose={() => setSelectedGame(null)} />
      )}
      {isGuideOpen && <ImportGuideDialog onClose={() => setIsGuideOpen(false)} />}
    </>
  )
}
