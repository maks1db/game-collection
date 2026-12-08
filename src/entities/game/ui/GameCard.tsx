import { Clock3, Dices, Gamepad2, Star, UsersRound } from 'lucide-react'

import { formatPlayers, formatPlayTime } from '@/shared/lib/format'

import { getBoardGameArenaUrl, getGameAssetUrl, getRatingScore, type Game } from '../model/types'

interface GameCardProps {
  game: Game
  onSelect: (game: Game) => void
  eagerImage?: boolean
}

export function GameCard({ game, onSelect, eagerImage = false }: GameCardProps) {
  const rating = getRatingScore(game)
  const boardGameArenaUrl = getBoardGameArenaUrl(game)

  return (
    <article className="game-card">
      <div className="game-card__cover">
        <button
          type="button"
          className={`game-card__cover-open ${game.cover ? '' : 'game-card__cover-open--empty'}`}
          onClick={() => onSelect(game)}
          aria-label={`Открыть «${game.title}»`}
        >
          {game.cover ? (
            <img
              src={getGameAssetUrl(game.cover)}
              alt={`Обложка игры «${game.title}»`}
              loading={eagerImage ? 'eager' : 'lazy'}
            />
          ) : (
            <Dices size={54} strokeWidth={1.25} />
          )}
        </button>
        {boardGameArenaUrl && (
          <span className="game-card__bga" title="Доступна на Board Game Arena">
            <Gamepad2 size={13} /> BGA
          </span>
        )}
        {rating !== null && (
          <span
            className="game-card__rating"
            title="Рейтинг BoardGameGeek или наивысший из доступных источников"
          >
            <Star size={14} fill="currentColor" /> {rating.toFixed(1)}
          </span>
        )}
        {game.confidence === 'low' && <span className="game-card__check">Стоит проверить</span>}
      </div>
      <div className="game-card__body">
        <div className="game-card__title-row">
          <div>
            <button type="button" className="game-card__title" onClick={() => onSelect(game)}>
              {game.title}
            </button>
            {game.originalTitle && game.originalTitle !== game.title && (
              <p className="game-card__original">{game.originalTitle}</p>
            )}
          </div>
          {game.year && <span className="game-card__year">{game.year}</span>}
        </div>
        <p className="game-card__authors">
          {game.authors.length > 0 ? game.authors.join(', ') : 'Автор не указан'}
        </p>
        <div className="game-card__meta">
          <span title="Количество игроков">
            <UsersRound size={15} /> {formatPlayers(game)}
          </span>
          <span title="Время партии">
            <Clock3 size={15} /> {formatPlayTime(game)}
          </span>
          {game.minAge !== null && <span className="game-card__age">{game.minAge}+</span>}
        </div>
      </div>
    </article>
  )
}
