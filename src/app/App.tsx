import { useEffect, useState } from 'react'

import { CollectionPage } from '@/pages/collection/ui/CollectionPage'
import { GameNightPage } from '@/pages/game-night/ui/GameNightPage'

type AppPage = 'collection' | 'game-night'

function getCurrentPage(): AppPage {
  return window.location.hash === '#game-night' ? 'game-night' : 'collection'
}

export default function App() {
  const [page, setPage] = useState<AppPage>(getCurrentPage)

  useEffect(() => {
    const handleHashChange = () => setPage(getCurrentPage())
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return page === 'game-night' ? <GameNightPage /> : <CollectionPage />
}
