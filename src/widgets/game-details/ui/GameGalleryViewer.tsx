import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

import { getGameAssetUrl, type Game } from '@/entities/game'

interface GameGalleryViewerProps {
  game: Game
  initialIndex: number
  onClose: () => void
}

export function GameGalleryViewer({ game, initialIndex, onClose }: GameGalleryViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const currentImage = game.gallery[currentIndex]

  useEffect(() => {
    const previousFocus = document.activeElement
    closeButtonRef.current?.focus()
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
      if (event.key === 'ArrowLeft' && game.gallery.length > 1) {
        event.preventDefault()
        setCurrentIndex((index) => (index - 1 + game.gallery.length) % game.gallery.length)
      }
      if (event.key === 'ArrowRight' && game.gallery.length > 1) {
        event.preventDefault()
        setCurrentIndex((index) => (index + 1) % game.gallery.length)
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [game.gallery.length, onClose])

  function showPrevious() {
    setCurrentIndex((index) => (index - 1 + game.gallery.length) % game.gallery.length)
  }

  function showNext() {
    setCurrentIndex((index) => (index + 1) % game.gallery.length)
  }

  return createPortal(
    <div
      className="gallery-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`Галерея игры «${game.title}»`}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <header className="gallery-viewer__header">
        <div>
          <h2>{game.title}</h2>
          <p>
            Фотография {currentIndex + 1} из {game.gallery.length}
          </p>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          className="gallery-viewer__close"
          onClick={onClose}
          aria-label="Закрыть галерею"
        >
          <X size={23} />
        </button>
      </header>

      <div
        className="gallery-viewer__stage"
        onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      >
        {game.gallery.length > 1 && (
          <button
            type="button"
            className="gallery-viewer__arrow gallery-viewer__arrow--previous"
            onClick={showPrevious}
            aria-label="Предыдущая фотография"
          >
            <ChevronLeft size={28} />
          </button>
        )}
        <img
          key={currentImage}
          src={getGameAssetUrl(currentImage)}
          alt={`Фотография ${currentIndex + 1} игры «${game.title}»`}
        />
        {game.gallery.length > 1 && (
          <button
            type="button"
            className="gallery-viewer__arrow gallery-viewer__arrow--next"
            onClick={showNext}
            aria-label="Следующая фотография"
          >
            <ChevronRight size={28} />
          </button>
        )}
      </div>

      {game.gallery.length > 1 && (
        <div className="gallery-viewer__thumbnails" aria-label="Выбор фотографии">
          {game.gallery.map((image, index) => (
            <button
              type="button"
              className={index === currentIndex ? 'is-active' : ''}
              key={image}
              onClick={() => setCurrentIndex(index)}
              aria-label={`Открыть фотографию ${index + 1}`}
              aria-pressed={index === currentIndex}
            >
              <img src={getGameAssetUrl(image)} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  )
}
