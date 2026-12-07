import { Dices, Star } from 'lucide-react'

import { formatPlayers, formatPlayTime } from '@/shared/lib/format'

import { getGameAssetUrl, getRatingScore, type Game } from '../model/types'

export type GameSortMode =
  'title' | 'authors' | 'year' | 'players' | 'playTime' | 'minAge' | 'complexity' | 'rating'
export type GameSortDirection = 'asc' | 'desc'

interface GameTableProps {
  games: Game[]
  sort: GameSortMode
  direction: GameSortDirection
  onSort: (sort: GameSortMode) => void
  onSelect: (game: Game) => void
  eagerImages?: boolean
}

const columns: Array<{ key: GameSortMode; label: string }> = [
  { key: 'title', label: 'Игра' },
  { key: 'authors', label: 'Авторы' },
  { key: 'year', label: 'Год' },
  { key: 'players', label: 'Игроки' },
  { key: 'playTime', label: 'Время' },
  { key: 'minAge', label: 'Возраст' },
  { key: 'complexity', label: 'Сложность' },
  { key: 'rating', label: 'Рейтинг' },
]

export function GameTable({
  games,
  sort,
  direction,
  onSort,
  onSelect,
  eagerImages = false,
}: GameTableProps) {
  return (
    <div className="game-table-wrapper">
      <table className="game-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                aria-sort={
                  sort === column.key ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'
                }
              >
                <button
                  type="button"
                  className="game-table__sort"
                  onClick={() => onSort(column.key)}
                >
                  {column.label}
                  <span aria-hidden="true">
                    {sort === column.key ? (direction === 'asc' ? '↑' : '↓') : '↕'}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {games.map((game) => {
            const rating = getRatingScore(game)
            return (
              <tr
                key={game.slug}
                className="game-table__row"
                tabIndex={0}
                onClick={() => onSelect(game)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(game)
                  }
                }}
              >
                <td>
                  <div className="game-table__game">
                    <span className="game-table__cover">
                      {game.cover ? (
                        <img
                          src={getGameAssetUrl(game.cover)}
                          alt=""
                          loading={eagerImages ? 'eager' : 'lazy'}
                        />
                      ) : (
                        <Dices size={22} strokeWidth={1.25} />
                      )}
                    </span>
                    <span>
                      <button
                        type="button"
                        className="game-table__title"
                        onClick={(event) => {
                          event.stopPropagation()
                          onSelect(game)
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        {game.title}
                      </button>
                      {game.originalTitle && game.originalTitle !== game.title && (
                        <small>{game.originalTitle}</small>
                      )}
                    </span>
                  </div>
                </td>
                <td>{game.authors.join(', ') || '—'}</td>
                <td>{game.year ?? '—'}</td>
                <td>{formatPlayers(game)}</td>
                <td>{formatPlayTime(game)}</td>
                <td>{game.minAge !== null ? `${game.minAge}+` : '—'}</td>
                <td>
                  {typeof game.complexity === 'number' ? game.complexity.toLocaleString('ru') : '—'}
                </td>
                <td>
                  {rating !== null ? (
                    <span className="game-table__rating">
                      <Star size={13} fill="currentColor" /> {rating.toFixed(1)}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
