import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Dices,
  Link2,
  LoaderCircle,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'

import { type Game, type GameCatalog } from '@/entities/game'
import { getGameAssetUrl } from '@/entities/game/model/types'
import { formatGameCount, formatPlayTime } from '@/shared/lib/format'
import { Button } from '@/shared/ui/Button'
import { AppHeader } from '@/widgets/app-header/ui/AppHeader'
import { GameDetailsDialog } from '@/widgets/game-details/ui/GameDetailsDialog'

import { GamePickerModal } from './GamePickerModal'
import { WeekPlanPrintModal } from './WeekPlanPrintModal'

import {
  buildWeekPlanHash,
  buildWeekPlanShareUrl,
  createEmptyWeekPlan,
  loadWeekPlan,
  saveWeekPlan,
  WEEK_DAYS,
  type WeekDayId,
} from '../model/weekPlan'

export function WeekPlanPage({ games, status, error, reload }: GameCatalog) {
  const [plan, setPlan] = useState(loadWeekPlan)
  const [detailsGame, setDetailsGame] = useState<Game | null>(null)
  const [pickerDayId, setPickerDayId] = useState<WeekDayId | null>(null)
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const shareInputRef = useRef<HTMLInputElement>(null)
  const copyTimerRef = useRef<number | null>(null)

  const gameBySlug = useMemo(() => new Map(games.map((game) => [game.slug, game])), [games])
  const sortedGames = useMemo(
    () => [...games].sort((a, b) => a.title.localeCompare(b.title, 'ru')),
    [games],
  )
  const plannedGamesCount = WEEK_DAYS.reduce((total, day) => total + plan[day.id].length, 0)
  const shareUrl = useMemo(() => buildWeekPlanShareUrl(plan), [plan])
  const pickerDay = WEEK_DAYS.find((day) => day.id === pickerDayId) ?? null
  const pickerGames =
    pickerDayId === null ? [] : sortedGames.filter((game) => !plan[pickerDayId].includes(game.slug))

  useEffect(() => {
    saveWeekPlan(plan)
    if (window.location.hash.slice(1).split('?')[0] !== 'week-plan') return

    const nextHash = `#${buildWeekPlanHash(plan)}`
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash)
    }
  }, [plan])

  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash.slice(1).split('?')[0] === 'week-plan') {
        setPlan(loadWeekPlan())
      }
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    },
    [],
  )

  function addGame(day: WeekDayId, slug: string) {
    if (!slug) return
    setPlan((current) => {
      if (current[day].includes(slug) || current[day].length >= 20) return current
      return { ...current, [day]: [...current[day], slug] }
    })
    setCopyState('idle')
  }

  function removeGame(day: WeekDayId, slug: string) {
    setPlan((current) => ({ ...current, [day]: current[day].filter((item) => item !== slug) }))
    setCopyState('idle')
  }

  function clearPlan() {
    setPlan(createEmptyWeekPlan())
    setCopyState('idle')
  }

  function showCopyState(state: 'copied' | 'error') {
    setCopyState(state)
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(() => setCopyState('idle'), 2200)
  }

  async function copyShareUrl() {
    try {
      await navigator.clipboard.writeText(shareUrl)
    } catch {
      const input = shareInputRef.current
      if (!input) {
        showCopyState('error')
        return
      }
      input.focus()
      input.select()
      const copied = document.execCommand('copy')
      showCopyState(copied ? 'copied' : 'error')
      return
    }
    showCopyState('copied')
  }

  return (
    <>
      <AppHeader activePage="week-plan" />
      <main className="page-shell" id="top">
        <section className="hero">
          <div>
            <p className="eyebrow">
              <span /> Расписание на семь дней
            </p>
            <h1>Игры на неделю</h1>
            <p className="hero__description">
              Выберите игры для каждого дня. План сохраняется на этом устройстве и в ссылке.
            </p>
          </div>
        </section>

        <section className="week-plan" aria-label="План игр на неделю">
          <div className="week-plan__toolbar">
            <div className="week-plan__summary">
              <CalendarDays size={19} />
              <div>
                <h2>План на неделю</h2>
                <span>{formatGameCount(plannedGamesCount)}</span>
              </div>
            </div>
            <div className="week-plan__actions">
              <Button
                variant="ghost"
                size="small"
                icon={<Trash2 size={15} />}
                disabled={plannedGamesCount === 0}
                onClick={clearPlan}
              >
                Очистить
              </Button>
              <Button
                variant="secondary"
                size="small"
                icon={<Printer size={15} />}
                onClick={() => setIsPrintModalOpen(true)}
              >
                Печать
              </Button>
              <Button
                size="small"
                icon={copyState === 'copied' ? <Check size={15} /> : <Link2 size={15} />}
                disabled={plannedGamesCount === 0}
                onClick={() => void copyShareUrl()}
              >
                {copyState === 'copied' ? 'Ссылка скопирована' : 'Скопировать ссылку'}
              </Button>
            </div>
          </div>

          {status === 'loading' ? (
            <div className="week-plan__catalog-state">
              <LoaderCircle className="spin" size={26} />
              <p>Загружаем коллекцию…</p>
            </div>
          ) : status === 'error' ? (
            <div className="week-plan__catalog-state week-plan__catalog-state--error">
              <AlertCircle size={26} />
              <p>{error}</p>
              <Button
                variant="secondary"
                size="small"
                icon={<RefreshCw size={15} />}
                onClick={reload}
              >
                Попробовать снова
              </Button>
            </div>
          ) : (
            <div className="week-plan__days">
              {WEEK_DAYS.map((day) => {
                const dayGames = plan[day.id]

                return (
                  <article className="week-day" key={day.id}>
                    <header className="week-day__header">
                      <div>
                        <span>{day.shortLabel}</span>
                        <h2>{day.label}</h2>
                      </div>
                      <small>
                        {dayGames.length > 0 ? formatGameCount(dayGames.length) : 'Свободно'}
                      </small>
                    </header>

                    {dayGames.length > 0 && (
                      <ul className="week-day__games">
                        {dayGames.map((slug) => {
                          const game = gameBySlug.get(slug)
                          return (
                            <li key={slug}>
                              {game ? (
                                <button
                                  className="week-day__game-open"
                                  type="button"
                                  onClick={() => setDetailsGame(game)}
                                  aria-label={`Открыть «${game.title}»`}
                                >
                                  <span className="week-day__game-cover">
                                    {game.cover ? (
                                      <img
                                        src={getGameAssetUrl(game.cover)}
                                        alt=""
                                        loading="lazy"
                                      />
                                    ) : (
                                      <Dices size={23} strokeWidth={1.4} />
                                    )}
                                  </span>
                                  <span className="week-day__game-info">
                                    <strong>{game.title}</strong>
                                    <small>
                                      <Clock3 size={12} /> {formatPlayTime(game)}
                                    </small>
                                  </span>
                                </button>
                              ) : (
                                <span className="week-day__missing">Игра недоступна: {slug}</span>
                              )}
                              <button
                                className="week-day__remove"
                                type="button"
                                onClick={() => removeGame(day.id, slug)}
                                aria-label={`Убрать ${game?.title ?? slug} из дня «${day.label}»`}
                              >
                                <X size={14} />
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}

                    <button
                      className="week-day__add"
                      type="button"
                      disabled={dayGames.length >= 20}
                      onClick={() => setPickerDayId(day.id)}
                    >
                      <Plus size={16} /> Добавить игру
                    </button>
                  </article>
                )
              })}
            </div>
          )}

          <div className="week-plan__share">
            <div className="week-plan__share-heading">
              <Link2 size={18} />
              <div>
                <strong>Ссылка на этот план</strong>
                <span>Все выбранные дни и игры хранятся прямо в ней.</span>
              </div>
            </div>
            <div className="week-plan__share-field">
              <input
                ref={shareInputRef}
                aria-label="Ссылка на план игр"
                readOnly
                value={shareUrl}
                onFocus={(event) => event.target.select()}
              />
              <button
                type="button"
                disabled={plannedGamesCount === 0}
                onClick={() => void copyShareUrl()}
                aria-label="Копировать ссылку на план"
              >
                {copyState === 'copied' ? <Check size={17} /> : <Copy size={17} />}
              </button>
            </div>
            <p className="week-plan__copy-status" aria-live="polite">
              {copyState === 'copied'
                ? 'Ссылка скопирована.'
                : copyState === 'error'
                  ? 'Не удалось скопировать автоматически. Выделите ссылку вручную.'
                  : ''}
            </p>
          </div>
        </section>
      </main>

      <footer className="app-footer">
        <span>полка.</span>
        <p>Личная коллекция настольных игр.</p>
      </footer>

      {detailsGame && <GameDetailsDialog game={detailsGame} onClose={() => setDetailsGame(null)} />}

      {pickerDay && pickerDayId !== null && (
        <GamePickerModal
          dayLabel={pickerDay.label}
          games={pickerGames}
          onClose={() => setPickerDayId(null)}
          onSelect={(game) => {
            addGame(pickerDayId, game.slug)
            setPickerDayId(null)
          }}
        />
      )}

      {isPrintModalOpen && (
        <WeekPlanPrintModal plan={plan} onClose={() => setIsPrintModalOpen(false)} />
      )}
    </>
  )
}
