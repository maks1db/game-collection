import { Layers3 } from 'lucide-react'

interface AppHeaderProps {
  activePage: 'collection' | 'game-night' | 'week-plan'
}

export function AppHeader({ activePage }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <a className="brand" href="#top" aria-label="Полка — на главную">
          <span className="brand__mark">
            <Layers3 size={24} strokeWidth={1.8} />
          </span>
          <span>
            полка<span className="brand__dot">.</span>
          </span>
        </a>
        <nav className="app-nav" aria-label="Основная навигация">
          <a
            className={activePage === 'collection' ? 'is-active' : ''}
            href="#collection"
            aria-current={activePage === 'collection' ? 'page' : undefined}
          >
            Моя коллекция
          </a>
          <a
            className={activePage === 'game-night' ? 'is-active' : ''}
            href="#game-night"
            aria-current={activePage === 'game-night' ? 'page' : undefined}
          >
            Игра на вечер
          </a>
          <a
            className={activePage === 'week-plan' ? 'is-active' : ''}
            href="#week-plan"
            aria-current={activePage === 'week-plan' ? 'page' : undefined}
          >
            Игры на неделю
          </a>
        </nav>
      </div>
    </header>
  )
}
