import { FolderPlus, Layers3 } from 'lucide-react'

interface AppHeaderProps {
  onOpenGuide: () => void
}

export function AppHeader({ onOpenGuide }: AppHeaderProps) {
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
          <a className="is-active" href="#collection">
            Моя коллекция
          </a>
          <button type="button" onClick={onOpenGuide}>
            Как добавить игры
          </button>
        </nav>
        <button
          type="button"
          className="header-import"
          onClick={onOpenGuide}
          aria-label="Импорт из фото"
        >
          <FolderPlus size={17} />
          <span>Импорт из фото</span>
        </button>
      </div>
    </header>
  )
}
