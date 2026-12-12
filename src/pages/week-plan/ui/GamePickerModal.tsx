import { useMemo, useState } from 'react'
import { Clock3, Dices, Plus, Search, UsersRound, X } from 'lucide-react'

import { getGameAssetUrl, type Game } from '@/entities/game'
import { formatPlayers, formatPlayTime } from '@/shared/lib/format'
import { Modal } from '@/shared/ui/Modal'

interface GamePickerModalProps {
  dayLabel: string
  games: Game[]
  onClose: () => void
  onSelect: (game: Game) => void
}

export function GamePickerModal({ dayLabel, games, onClose, onSelect }: GamePickerModalProps) {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLocaleLowerCase('ru')
  const filteredGames = useMemo(
    () =>
      games.filter((game) =>
        [game.title, game.originalTitle ?? '', ...game.authors]
          .join(' ')
          .toLocaleLowerCase('ru')
          .includes(normalizedQuery),
      ),
    [games, normalizedQuery],
  )

  return (
    <Modal title="Добавить игру" description={dayLabel} onClose={onClose} wide placement="top">
      <div className="modal__body game-picker">
        <label className="game-picker__search">
          <Search size={18} />
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Название или автор…"
            aria-label="Найти игру"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Очистить поиск">
              <X size={16} />
            </button>
          )}
        </label>

        <div className="game-picker__summary" aria-live="polite">
          {normalizedQuery ? `Найдено: ${filteredGames.length}` : `В коллекции: ${games.length}`}
        </div>

        <div className="game-picker__list">
          {filteredGames.length > 0 ? (
            filteredGames.map((game) => (
              <button
                className="game-picker__game"
                type="button"
                key={game.slug}
                onClick={() => onSelect(game)}
                aria-label={`Добавить «${game.title}»`}
              >
                <span className="game-picker__cover">
                  {game.cover ? (
                    <img src={getGameAssetUrl(game.cover)} alt="" loading="lazy" />
                  ) : (
                    <Dices size={28} strokeWidth={1.3} />
                  )}
                </span>
                <span className="game-picker__info">
                  <strong>{game.title}</strong>
                  {game.originalTitle && game.originalTitle !== game.title && (
                    <small>{game.originalTitle}</small>
                  )}
                  <span>
                    <small>
                      <UsersRound size={13} /> {formatPlayers(game)}
                    </small>
                    <small>
                      <Clock3 size={13} /> {formatPlayTime(game)}
                    </small>
                  </span>
                </span>
                <Plus className="game-picker__add-icon" size={18} />
              </button>
            ))
          ) : (
            <div className="game-picker__empty">
              <Search size={25} />
              <strong>Ничего не найдено</strong>
              <p>Попробуйте изменить запрос или очистить поиск.</p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
