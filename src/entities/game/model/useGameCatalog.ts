import { useEffect, useState } from 'react'

import { loadGames } from '../api/loadGames'
import type { Game } from './types'

type CatalogState =
  | { status: 'loading'; games: Game[]; error: null }
  | { status: 'ready'; games: Game[]; error: null }
  | { status: 'error'; games: Game[]; error: string }

export function useGameCatalog() {
  const [requestVersion, setRequestVersion] = useState(0)
  const [state, setState] = useState<CatalogState>({ status: 'loading', games: [], error: null })

  useEffect(() => {
    const controller = new AbortController()
    loadGames(controller.signal)
      .then((games) => setState({ status: 'ready', games, error: null }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState({
          status: 'error',
          games: [],
          error: error instanceof Error ? error.message : 'Не удалось прочитать каталог',
        })
      })
    return () => controller.abort()
  }, [requestVersion])

  const reload = () => {
    setState((current) => ({ ...current, status: 'loading', error: null }))
    setRequestVersion((version) => version + 1)
  }

  return { ...state, reload }
}

export type GameCatalog = ReturnType<typeof useGameCatalog>
