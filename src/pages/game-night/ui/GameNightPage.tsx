import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ChevronDown,
  Dices,
  ListFilter,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react'

import { GameCard, useGameCatalog, type Game } from '@/entities/game'
import { formatGameCount } from '@/shared/lib/format'
import { Button } from '@/shared/ui/Button'
import { AppHeader } from '@/widgets/app-header/ui/AppHeader'
import { GameDetailsDialog } from '@/widgets/game-details/ui/GameDetailsDialog'

import {
  createEmptyGameNightFilters,
  filterGameNightGames,
  loadGameNightFilters,
  saveGameNightFilters,
  type GameNightFilters,
} from '../model/filters'

interface SelectOption {
  value: string
  label: string
  searchText?: string
}

interface MultiSelectProps {
  label: string
  options: SelectOption[]
  values: string[]
  placeholder: string
  searchable?: boolean
  onChange: (values: string[]) => void
}

function MultiSelect({
  label,
  options,
  values,
  placeholder,
  searchable = false,
  onChange,
}: MultiSelectProps) {
  const [query, setQuery] = useState('')
  const detailsRef = useRef<HTMLDetailsElement>(null)
  const selectedLabels = options
    .filter((option) => values.includes(option.value))
    .map((option) => option.label)
  const visibleOptions = options.filter((option) =>
    `${option.label} ${option.searchText ?? ''}`
      .toLocaleLowerCase('ru')
      .includes(query.trim().toLocaleLowerCase('ru')),
  )

  function toggle(value: string) {
    onChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value])
  }

  useEffect(() => {
    const details = detailsRef.current
    if (!details) return

    const handleOutsideClick = (event: PointerEvent) => {
      if (details.open && event.target instanceof Node && !details.contains(event.target)) {
        details.open = false
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick)
    return () => document.removeEventListener('pointerdown', handleOutsideClick)
  }, [])

  function clearSelection() {
    onChange([])
    setQuery('')
  }

  return (
    <div className="filter-field multi-select">
      <span className="filter-field__label">{label}</span>
      <details ref={detailsRef}>
        <summary title={selectedLabels.join(', ') || placeholder}>
          <span className={selectedLabels.length > 0 ? '' : 'multi-select__placeholder'}>
            {selectedLabels.length > 0
              ? `${selectedLabels.length} · ${selectedLabels.join(', ')}`
              : placeholder}
          </span>
          <ChevronDown size={16} />
        </summary>
        <div className="multi-select__dropdown">
          <div className="multi-select__dropdown-heading">
            <span>{values.length > 0 ? `Выбрано: ${values.length}` : 'Ничего не выбрано'}</span>
            <button type="button" disabled={values.length === 0} onClick={clearSelection}>
              <RotateCcw size={13} /> Очистить
            </button>
          </div>
          {searchable && (
            <label className="multi-select__search">
              <Search size={15} />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Найти в списке…"
                aria-label={`Найти: ${label}`}
              />
            </label>
          )}
          <div className="multi-select__options">
            {visibleOptions.length > 0 ? (
              visibleOptions.map((option) => (
                <label key={option.value}>
                  <input
                    type="checkbox"
                    checked={values.includes(option.value)}
                    onChange={() => toggle(option.value)}
                  />
                  <span>{option.label}</span>
                </label>
              ))
            ) : (
              <p>Ничего не найдено</p>
            )}
          </div>
        </div>
      </details>
    </div>
  )
}

interface RangeFilterProps {
  label: string
  min: number
  max: number
  step?: number
  minValue: string
  maxValue: string
  onMinChange: (value: string) => void
  onMaxChange: (value: string) => void
}

function RangeFilter({
  label,
  min,
  max,
  step = 0.1,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
}: RangeFilterProps) {
  return (
    <fieldset className="filter-field filter-range">
      <legend>{label}</legend>
      <div>
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={minValue}
          onChange={(event) => onMinChange(event.target.value)}
          placeholder={String(min)}
          aria-label={`${label}, от`}
        />
        <span>—</span>
        <input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={maxValue}
          onChange={(event) => onMaxChange(event.target.value)}
          placeholder={String(max)}
          aria-label={`${label}, до`}
        />
      </div>
    </fieldset>
  )
}

export function GameNightPage() {
  const { games, status, error, reload } = useGameCatalog()
  const [filters, setFilters] = useState<GameNightFilters>(loadGameNightFilters)
  const [pickedGame, setPickedGame] = useState<Game | null>(null)
  const [previewGame, setPreviewGame] = useState<Game | null>(null)
  const [isPicking, setIsPicking] = useState(false)
  const [detailsGame, setDetailsGame] = useState<Game | null>(null)
  const [hasPicked, setHasPicked] = useState(false)
  const intervalRef = useRef<number | null>(null)
  const timeoutRef = useRef<number | null>(null)

  useEffect(() => {
    saveGameNightFilters(filters)
  }, [filters])

  useEffect(
    () => () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current)
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
    },
    [],
  )

  const gameOptions = useMemo<SelectOption[]>(
    () =>
      [...games]
        .sort((a, b) => a.title.localeCompare(b.title, 'ru'))
        .map((game) => ({
          value: game.slug,
          label: game.title,
          searchText: game.originalTitle ?? '',
        })),
    [games],
  )
  const authorOptions = useMemo<SelectOption[]>(
    () =>
      [...new Set(games.flatMap((game) => game.authors))]
        .sort((a, b) => a.localeCompare(b, 'ru'))
        .map((author) => ({ value: author, label: author })),
    [games],
  )
  const mechanicOptions = useMemo<SelectOption[]>(
    () =>
      [...new Set(games.flatMap((game) => game.mechanics ?? []))]
        .sort((a, b) => a.localeCompare(b, 'ru'))
        .map((mechanic) => ({ value: mechanic, label: mechanic })),
    [games],
  )
  const matchingGames = useMemo(() => filterGameNightGames(games, filters), [games, filters])
  const hasActiveFilters =
    filters.gameSlugs.length > 0 ||
    filters.authors.length > 0 ||
    filters.mechanics.length > 0 ||
    Boolean(
      filters.complexityMin ||
      filters.complexityMax ||
      filters.ratingMin ||
      filters.ratingMax ||
      filters.playTimeMin ||
      filters.playTimeMax,
    )

  function stopPicking() {
    if (intervalRef.current !== null) window.clearInterval(intervalRef.current)
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
    intervalRef.current = null
    timeoutRef.current = null
    setIsPicking(false)
    setPreviewGame(null)
  }

  function updateFilters(patch: Partial<GameNightFilters>) {
    stopPicking()
    setFilters((current) => ({ ...current, ...patch }))
    setPickedGame(null)
    setHasPicked(false)
  }

  function clearFilters() {
    stopPicking()
    setFilters(createEmptyGameNightFilters())
    setPickedGame(null)
    setHasPicked(false)
  }

  function pickGame() {
    if (isPicking) return
    if (matchingGames.length === 0) {
      setPickedGame(null)
      setHasPicked(true)
      return
    }

    const previousGame = pickedGame
    const finalPool =
      previousGame && matchingGames.length > 1
        ? matchingGames.filter((game) => game.slug !== previousGame.slug)
        : matchingGames
    const finish = () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current)
      intervalRef.current = null
      timeoutRef.current = null
      setPreviewGame(null)
      setPickedGame(finalPool[Math.floor(Math.random() * finalPool.length)])
      setIsPicking(false)
    }

    setPickedGame(null)
    setHasPicked(true)
    setIsPicking(true)
    setPreviewGame(matchingGames[Math.floor(Math.random() * matchingGames.length)])

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }

    intervalRef.current = window.setInterval(() => {
      setPreviewGame(matchingGames[Math.floor(Math.random() * matchingGames.length)])
    }, 90)
    timeoutRef.current = window.setTimeout(finish, 1700)
  }

  return (
    <>
      <AppHeader activePage="game-night" />
      <main className="page-shell" id="top">
        <section className="hero">
          <div>
            <p className="eyebrow">
              <span /> Случайный выбор из вашей коллекции
            </p>
            <h1>
              Что сыграем<span>?</span>
            </h1>
            <p className="hero__description">
              Задайте предпочтения или доверьте выбор случаю — все параметры необязательны.
            </p>
          </div>
        </section>

        <section className="game-night" aria-label="Подбор игры на вечер">
          <div className="game-night__filters">
            <div className="game-night__filters-heading">
              <div>
                <ListFilter size={18} />
                <h2>Параметры подбора</h2>
                <span>необязательно</span>
              </div>
              <Button
                variant="ghost"
                size="small"
                icon={<RotateCcw size={15} />}
                disabled={!hasActiveFilters}
                onClick={clearFilters}
              >
                Очистить
              </Button>
            </div>

            <div className="game-night__filter-grid">
              <MultiSelect
                label="Предпочитаемые игры"
                options={gameOptions}
                values={filters.gameSlugs}
                placeholder="Любые игры"
                searchable
                onChange={(gameSlugs) => updateFilters({ gameSlugs })}
              />
              <MultiSelect
                label="Авторы"
                options={authorOptions}
                values={filters.authors}
                placeholder="Любые авторы"
                searchable
                onChange={(authors) => updateFilters({ authors })}
              />
              <MultiSelect
                label="Механики"
                options={mechanicOptions}
                values={filters.mechanics}
                placeholder="Любые механики"
                searchable
                onChange={(mechanics) => updateFilters({ mechanics })}
              />
              <RangeFilter
                label="Сложность BGG"
                min={1}
                max={5}
                minValue={filters.complexityMin}
                maxValue={filters.complexityMax}
                onMinChange={(complexityMin) => updateFilters({ complexityMin })}
                onMaxChange={(complexityMax) => updateFilters({ complexityMax })}
              />
              <RangeFilter
                label="Рейтинг BGG"
                min={0}
                max={10}
                minValue={filters.ratingMin}
                maxValue={filters.ratingMax}
                onMinChange={(ratingMin) => updateFilters({ ratingMin })}
                onMaxChange={(ratingMax) => updateFilters({ ratingMax })}
              />
              <RangeFilter
                label="Время игры, мин"
                min={0}
                max={600}
                step={1}
                minValue={filters.playTimeMin}
                maxValue={filters.playTimeMax}
                onMinChange={(playTimeMin) => updateFilters({ playTimeMin })}
                onMaxChange={(playTimeMax) => updateFilters({ playTimeMax })}
              />
            </div>
            <p className="game-night__filter-hint">
              Для авторов и механик достаточно хотя бы одного совпадения. Если задан диапазон, игры
              без соответствующего значения не участвуют в подборе.
            </p>
          </div>

          <aside className="game-night__picker">
            <div className="game-night__picker-action">
              <Dices size={30} strokeWidth={1.5} />
              <h2>Ваша игра на вечер</h2>
              <p>
                {status === 'ready'
                  ? `По текущим параметрам подходит ${formatGameCount(matchingGames.length)}.`
                  : 'Загружаем коллекцию и доступные параметры.'}
              </p>
              <Button
                className="game-night__pick-button"
                icon={<Dices size={19} className={isPicking ? 'spin' : ''} />}
                disabled={status !== 'ready' || games.length === 0 || isPicking}
                onClick={pickGame}
              >
                {isPicking ? 'Выбираем…' : 'Выбрать игру'}
              </Button>
            </div>

            <div className="game-night__result" aria-live="polite">
              {status === 'loading' ? (
                <div className="game-night__result-state">
                  <LoaderCircle className="spin" size={25} />
                  <p>Читаем коллекцию…</p>
                </div>
              ) : status === 'error' ? (
                <div className="game-night__result-state game-night__result-state--error">
                  <AlertCircle size={25} />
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
              ) : isPicking && previewGame ? (
                <div className="game-night__shuffle">
                  <Dices size={34} strokeWidth={1.5} />
                  <span>Перемешиваем коллекцию…</span>
                  <strong key={previewGame.slug}>{previewGame.title}</strong>
                  <div aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                </div>
              ) : pickedGame ? (
                <div className="game-night__picked">
                  <span>Сегодня играем в</span>
                  <GameCard game={pickedGame} onSelect={setDetailsGame} eagerImage />
                </div>
              ) : hasPicked ? (
                <div className="game-night__result-state">
                  <Search size={25} />
                  <h3>Подходящих игр нет</h3>
                  <p>Измените параметры или очистите их и попробуйте снова.</p>
                </div>
              ) : (
                <div className="game-night__result-state">
                  <Dices size={25} />
                  <p>Нажмите «Выбрать игру», когда будете готовы.</p>
                </div>
              )}
            </div>
          </aside>
        </section>
      </main>

      <footer className="app-footer">
        <span>полка.</span>
        <p>Локальный каталог. Проверенные источники. Ваши игры.</p>
      </footer>

      {detailsGame && <GameDetailsDialog game={detailsGame} onClose={() => setDetailsGame(null)} />}
    </>
  )
}
