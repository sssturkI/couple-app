/* Работа с датами приложения (локальное время, без date-fns — всё локально и офлайн). */

export const MONTHS_NOM = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const

export const MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
] as const

export const WEEKDAYS_NOM = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
] as const

/** Date → 'YYYY-MM-DD' (локальная зона) — ключ для настроений и записей. */
export function toDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayKey(): string {
  return toDateKey(new Date())
}

/** Число дней в месяце: 28–31 — определяется автоматически. */
export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}

/** Полных календарных дней между датами (a − b). */
export function diffInDays(a: Date, b: Date): number {
  const ms =
    Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) -
    Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round(ms / 86_400_000)
}

/** «Дней вместе»: день знакомства считается первым. */
export function daysTogether(startDateKey: string): number {
  return Math.max(0, diffInDays(new Date(), fromKey(startDateKey)) + 1)
}

export function addDays(d: Date, n: number): Date {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

/** «Суббота, 27 декабря» */
export function formatLongDate(d: Date): string {
  return `${WEEKDAYS_NOM[d.getDay()]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()].toLowerCase()}`
}

/** «27 дек» */
export function formatShortDate(d: Date): string {
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()].slice(0, 3)}`
}
