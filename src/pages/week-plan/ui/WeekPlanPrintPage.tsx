import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, LoaderCircle, Printer, RefreshCw } from 'lucide-react'

import type { GameCatalog } from '@/entities/game'
import { formatPlayTime } from '@/shared/lib/format'
import { Button } from '@/shared/ui/Button'

import {
  createEmptyWeekPlan,
  readWeekPlanFromHash,
  readWeekPlanPrintDays,
  WEEK_DAYS,
} from '../model/weekPlan'

export function WeekPlanPrintPage({ games, status, error, reload }: GameCatalog) {
  const [plan] = useState(
    () => readWeekPlanFromHash(window.location.hash, 'week-plan-print') ?? createEmptyWeekPlan(),
  )
  const [selectedDayIds] = useState(() => readWeekPlanPrintDays(window.location.hash))
  const days = WEEK_DAYS.filter((day) => selectedDayIds.includes(day.id))
  const gameBySlug = useMemo(() => new Map(games.map((game) => [game.slug, game])), [games])

  useEffect(() => {
    document.title = 'План игр — печать'
  }, [])

  useEffect(() => {
    if (status !== 'ready') return
    const timer = window.setTimeout(() => window.print(), 150)
    return () => window.clearTimeout(timer)
  }, [status])

  return (
    <main className="week-plan-print-page">
      <div className="week-plan-print-page__toolbar">
        <Button size="small" icon={<Printer size={15} />} onClick={() => window.print()}>
          Печать
        </Button>
      </div>

      {status === 'loading' ? (
        <div className="week-plan-print-page__state">
          <LoaderCircle className="spin" size={26} />
          <p>Подготавливаем план к печати…</p>
        </div>
      ) : status === 'error' ? (
        <div className="week-plan-print-page__state">
          <AlertCircle size={26} />
          <p>{error}</p>
          <Button variant="secondary" size="small" icon={<RefreshCw size={15} />} onClick={reload}>
            Попробовать снова
          </Button>
        </div>
      ) : (
        <section className="week-plan-print" aria-label="План игр">
          <h1>План игр</h1>
          {days.map((day) => (
            <section className="week-plan-print__day" key={day.id}>
              <h2>{day.label}</h2>
              {plan[day.id].length > 0 ? (
                <ul>
                  {plan[day.id].map((slug) => {
                    const game = gameBySlug.get(slug)
                    return (
                      <li key={slug}>
                        <strong className="week-plan-print__game">{game?.title ?? slug}</strong>
                        <span className="week-plan-print__time">
                          {game ? formatPlayTime(game) : 'Время не указано'}
                        </span>
                        <span className="week-plan-print__checkbox" aria-hidden="true" />
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="week-plan-print__empty">Свободно</p>
              )}
            </section>
          ))}
        </section>
      )}
    </main>
  )
}
