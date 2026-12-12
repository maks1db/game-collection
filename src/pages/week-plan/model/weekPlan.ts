export const WEEK_DAYS = [
  { id: 'mon', label: 'Понедельник', shortLabel: 'Пн' },
  { id: 'tue', label: 'Вторник', shortLabel: 'Вт' },
  { id: 'wed', label: 'Среда', shortLabel: 'Ср' },
  { id: 'thu', label: 'Четверг', shortLabel: 'Чт' },
  { id: 'fri', label: 'Пятница', shortLabel: 'Пт' },
  { id: 'sat', label: 'Суббота', shortLabel: 'Сб' },
  { id: 'sun', label: 'Воскресенье', shortLabel: 'Вс' },
] as const

export type WeekDayId = (typeof WEEK_DAYS)[number]['id']
export type WeekPlan = Record<WeekDayId, string[]>

const STORAGE_KEY = 'game-collection-week-plan'
const GAME_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_GAMES_PER_DAY = 20

export function createEmptyWeekPlan(): WeekPlan {
  return { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] }
}

function sanitizeGameSlugs(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [
    ...new Set(
      value.filter(
        (item): item is string => typeof item === 'string' && GAME_SLUG_PATTERN.test(item),
      ),
    ),
  ].slice(0, MAX_GAMES_PER_DAY)
}

function normalizeWeekPlan(value: unknown): WeekPlan {
  const plan = createEmptyWeekPlan()
  if (typeof value !== 'object' || value === null) return plan

  for (const day of WEEK_DAYS) {
    if (day.id in value) {
      plan[day.id] = sanitizeGameSlugs((value as Record<string, unknown>)[day.id])
    }
  }
  return plan
}

export function readWeekPlanFromHash(hash: string): WeekPlan | null {
  const [route, query = ''] = hash.replace(/^#/, '').split('?')
  if (route !== 'week-plan') return null

  const params = new URLSearchParams(query)
  if (!WEEK_DAYS.some((day) => params.has(day.id))) return null

  const plan = createEmptyWeekPlan()
  for (const day of WEEK_DAYS) {
    plan[day.id] = sanitizeGameSlugs(
      params
        .getAll(day.id)
        .flatMap((value) => value.split(','))
        .filter(Boolean),
    )
  }
  return plan
}

export function loadWeekPlan(): WeekPlan {
  const sharedPlan = readWeekPlanFromHash(window.location.hash)
  if (sharedPlan) return sharedPlan

  try {
    const storedPlan = window.localStorage.getItem(STORAGE_KEY)
    return storedPlan ? normalizeWeekPlan(JSON.parse(storedPlan)) : createEmptyWeekPlan()
  } catch {
    return createEmptyWeekPlan()
  }
}

export function saveWeekPlan(plan: WeekPlan) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
  } catch {
    return
  }
}

export function buildWeekPlanHash(plan: WeekPlan): string {
  const params = new URLSearchParams()
  for (const day of WEEK_DAYS) {
    const gameSlugs = sanitizeGameSlugs(plan[day.id])
    if (gameSlugs.length > 0) params.set(day.id, gameSlugs.join(','))
  }
  const query = params.toString()
  return `week-plan${query ? `?${query}` : ''}`
}

export function buildWeekPlanShareUrl(plan: WeekPlan, href = window.location.href): string {
  const url = new URL(href)
  url.hash = buildWeekPlanHash(plan)
  return url.toString()
}
