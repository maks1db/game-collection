interface PlayersRange {
  minPlayers: number | null
  maxPlayers: number | null
}

export function formatPlayers(game: PlayersRange): string {
  const { minPlayers: min, maxPlayers: max } = game
  if (min === null && max === null) return 'Не указано'
  if (min !== null && max !== null && min !== max) return `${min}–${max}`
  return String(min ?? max)
}

interface PlayTimeRange {
  playTime: number | null
  playTimeMax: number | null
}

export function formatPlayTime(game: PlayTimeRange): string {
  if (game.playTime === null) return '—'
  if (game.playTimeMax !== null && game.playTimeMax !== game.playTime) {
    return `${game.playTime}–${game.playTimeMax} мин`
  }
  return `${game.playTime} мин`
}

export function formatGameWord(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return 'игра'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'игры'
  return 'игр'
}

export function formatGameCount(count: number): string {
  return `${count} ${formatGameWord(count)}`
}
