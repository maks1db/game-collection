import { useEffect, useState } from 'react'

import { useGameCatalog } from '@/entities/game'
import { CollectionPage } from '@/pages/collection/ui/CollectionPage'
import { GameNightPage } from '@/pages/game-night/ui/GameNightPage'
import { WeekPlanPage } from '@/pages/week-plan/ui/WeekPlanPage'

type AppPage = 'collection' | 'game-night' | 'week-plan'

function getCurrentPage(): AppPage {
  const route = window.location.hash.slice(1).split('?')[0]
  if (route === 'game-night') return 'game-night'
  if (route === 'week-plan') return 'week-plan'
  return 'collection'
}

export default function App() {
  const [page, setPage] = useState<AppPage>(getCurrentPage)
  const catalog = useGameCatalog()

  useEffect(() => {
    const handleHashChange = () => setPage(getCurrentPage())
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  if (page === 'game-night') return <GameNightPage {...catalog} />
  if (page === 'week-plan') return <WeekPlanPage {...catalog} />
  return <CollectionPage {...catalog} />
}
