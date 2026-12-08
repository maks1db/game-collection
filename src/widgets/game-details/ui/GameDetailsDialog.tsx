import { useState } from 'react'
import {
  CalendarDays,
  Clock3,
  Dices,
  ExternalLink,
  Gamepad2,
  Maximize2,
  Star,
  UserRound,
  UsersRound,
} from 'lucide-react'

import { getBoardGameArenaUrl, getGameAssetUrl, type Game } from '@/entities/game'
import { formatPlayers, formatPlayTime } from '@/shared/lib/format'
import { Modal } from '@/shared/ui/Modal'

import { GameGalleryViewer } from './GameGalleryViewer'

interface GameDetailsDialogProps {
  game: Game
  onClose: () => void
}

export function GameDetailsDialog({ game, onClose }: GameDetailsDialogProps) {
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null)
  const boardGameArenaUrl = getBoardGameArenaUrl(game)

  return (
    <>
      <Modal
        title={game.title}
        description={
          game.originalTitle && game.originalTitle !== game.title ? game.originalTitle : undefined
        }
        onClose={onClose}
        wide
      >
        <div className="modal__body game-details">
          <div className="game-details__visual">
            {game.cover ? (
              <img src={getGameAssetUrl(game.cover)} alt={`Обложка игры «${game.title}»`} />
            ) : (
              <div>
                <Dices size={64} strokeWidth={1.2} />
                <span>Обложка не добавлена</span>
              </div>
            )}
            {game.confidence === 'low' && <p>Название и сведения об игре стоит проверить.</p>}
          </div>
          <div className="game-details__content">
            <div className="game-details__facts">
              <div>
                <UsersRound size={18} />
                <span>Игроки</span>
                <strong>{formatPlayers(game)}</strong>
              </div>
              <div>
                <Clock3 size={18} />
                <span>Время</span>
                <strong>{formatPlayTime(game)}</strong>
              </div>
              <div>
                <span className="age-icon">{game.minAge !== null ? `${game.minAge}+` : '—'}</span>
                <span>Возраст</span>
                <strong>{game.minAge !== null ? `от ${game.minAge} лет` : 'Не указан'}</strong>
              </div>
              <div>
                <CalendarDays size={18} />
                <span>Год</span>
                <strong>{game.year ?? 'Не указан'}</strong>
              </div>
              {typeof game.complexity === 'number' && (
                <div>
                  <Star size={18} />
                  <span>Сложность BGG</span>
                  <strong>{game.complexity.toLocaleString('ru')} / 5</strong>
                </div>
              )}
            </div>

            {boardGameArenaUrl && (
              <a
                className="game-details__bga"
                href={boardGameArenaUrl}
                target="_blank"
                rel="noreferrer"
              >
                <Gamepad2 size={20} />
                <span>Доступна на Board Game Arena</span>
                <strong>Открыть игру</strong>
                <ExternalLink size={15} />
              </a>
            )}

            {game.ratings.length > 0 && (
              <section className="game-details__section">
                <h3>Рейтинги</h3>
                <div className="rating-list">
                  {game.ratings.map((rating) => (
                    <a
                      href={rating.url}
                      target="_blank"
                      rel="noreferrer"
                      key={`${rating.source}-${rating.url}`}
                    >
                      <Star size={16} fill="currentColor" />
                      <strong>{rating.value.toLocaleString('ru')}</strong>
                      <span>
                        / {rating.scale} · {rating.source}
                      </span>
                      <ExternalLink size={13} />
                    </a>
                  ))}
                </div>
              </section>
            )}

            <section className="game-details__section">
              <h3>Об игре</h3>
              <p className="game-details__description">
                {game.description || 'Описание пока не добавлено.'}
              </p>
            </section>

            <section className="game-details__section">
              <h3>Авторы</h3>
              <p className="game-details__authors">
                <UserRound size={16} />{' '}
                {game.authors.length > 0 ? game.authors.join(', ') : 'Не указаны'}
              </p>
            </section>

            {game.categories.length > 0 && (
              <div className="category-list">
                {game.categories.map((category) => (
                  <span key={category}>{category}</span>
                ))}
              </div>
            )}

            {game.mechanics && game.mechanics.length > 0 && (
              <section className="game-details__section">
                <h3>Механики</h3>
                <div className="category-list">
                  {game.mechanics.map((mechanic) => (
                    <span key={mechanic}>{mechanic}</span>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
        {game.gallery.length > 0 && (
          <div className="game-gallery" aria-label={`Галерея игры «${game.title}»`}>
            {game.gallery.map((image, index) => (
              <button
                type="button"
                key={image}
                onClick={() => setGalleryIndex(index)}
                aria-label={`Открыть фотографию ${index + 1}`}
              >
                <img
                  src={getGameAssetUrl(image)}
                  alt={`Фотография ${index + 1} игры «${game.title}»`}
                  loading="lazy"
                />
                <span>
                  <Maximize2 size={17} />
                </span>
              </button>
            ))}
          </div>
        )}
        <footer className="modal__footer game-details__sources">
          <span>Источники</span>
          <div>
            {game.sources.length > 0 ? (
              game.sources.map((source) => (
                <a href={source.url} target="_blank" rel="noreferrer" key={source.url}>
                  {source.site} <ExternalLink size={13} />
                </a>
              ))
            ) : (
              <span>Не указаны</span>
            )}
          </div>
        </footer>
      </Modal>
      {galleryIndex !== null && (
        <GameGalleryViewer
          game={game}
          initialIndex={galleryIndex}
          onClose={() => setGalleryIndex(null)}
        />
      )}
    </>
  )
}
