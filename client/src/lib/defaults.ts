import type { CoupleInfo, DiaryEntry, Mood, MoodId, Task } from './types'
import { addDays, formatISO, startOfDay } from 'date-fns'

// ============================================================
// Значения по умолчанию и демо-данные
//
// Пока сервер и база данных не готовы, приложение работает
// на этих значениях + localStorage. Когда появится бэкенд,
// данные будут браться оттуда (см. services/dataService.ts).
// ============================================================

/** Список настроений для выбора */
export const MOODS: Mood[] = [
  { id: 'love',  emoji: '😍', label: 'Влюблённое' },
  { id: 'happy', emoji: '😊', label: 'Счастливое' },
  { id: 'calm',  emoji: '😌', label: 'Спокойное' },
  { id: 'tired', emoji: '😪', label: 'Уставшее' },
  { id: 'sad',   emoji: '🙁', label: 'Грустное' },
  { id: 'angry', emoji: '😠', label: 'Злое' },
]

/** Найти описание настроения по id */
export function moodById(id: MoodId): Mood {
  return MOODS.find((m) => m.id === id) ?? MOODS[1]
}

/**
 * Данные о паре.
 *
 * ВАЖНО: поменяйте startDate на свою реальную дату начала
 * отношений — от неё считается счётчик «дней вместе»
 * (каждый новый день прибавляется автоматически).
 */
export const DEFAULT_COUPLE: CoupleInfo = {
  me: { name: 'sssturki', initial: 'S' },
  partner: { name: 'Nimfira', initial: 'N' },
  startDate: '2026-08-21',
}

/** Дата в формате YYYY-MM-DD (локальная) */
export function isoDate(date: Date): string {
  return formatISO(startOfDay(date), { representation: 'date' })
}

function seedTask(text: string, done = false): Task {
  return { id: crypto.randomUUID(), text, done, createdAt: new Date().toISOString() }
}

/** Демо-задачи для первого запуска (заглушки по макету) */
export function seedTasks(): Task[] {
  return [seedTask('Купить продукты по списку')]
}

/** Демо-настроения за прошлые дни, чтобы волна выглядела живой */
export function seedMoods(): Record<string, MoodId> {
  const today = startOfDay(new Date())
  return {
    [isoDate(addDays(today, -1))]: 'love',
    [isoDate(addDays(today, -2))]: 'happy',
    [isoDate(addDays(today, -3))]: 'calm',
  }
}

/** Демо-запись в дневник (заглушка по макету) */
export function seedDiary(): DiaryEntry[] {
  const yesterday = isoDate(addDays(startOfDay(new Date()), -1))
  return [
    {
      id: crypto.randomUUID(),
      author: 'Nimfira',
      initial: 'N',
      date: yesterday,
      text: 'Сегодня был чудесный день. Я проснулась утром и сразу же написала Артёму. Сегодня мы должны поехать вместе на ярмарку. Быстро собравшись, мы поехали на автобусе. В нём мы слушали музыку и предвкушали мероприятие...',
    },
  ]
}
