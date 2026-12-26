/* Локальное хранилище состояния (offline-first).
 *
 * Все данные приложения живут в localStorage и раздаются через
 * useSyncExternalStore — любой компонент мгновенно видит изменения
 * (изменили дату начала в Профиле → счётчик на главной пересчитался).
 * Когда появится сервер, мутации ниже будут дополнены синхронизацией,
 * а компоненты не изменятся: они общаются только с этим модулем.
 */
import { useSyncExternalStore } from 'react'
import { addDays, toDateKey } from './dates'

export type Mood = 0 | 1 | 2 | 3 | 4

export interface TodoItem {
  id: string
  text: string
  done: boolean
  createdAt: number
}

export interface DiaryEntry {
  id: string
  text: string
  dateKey: string
  createdAt: number
}

export interface Profile {
  partnerA: string
  partnerB: string
  /** дата начала отношений 'YYYY-MM-DD' */
  startDate: string
}

export interface AppData {
  version: 1
  profile: Profile
  /** настроения по датам: 'YYYY-MM-DD' → индекс 0..4 */
  moods: Record<string, Mood>
  todos: TodoItem[]
  diary: DiaryEntry[]
}

const STORAGE_KEY = 'couple-app:data:v1'

export function uid(): string {
  return `${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36)}`
}

function seed(): AppData {
  // При первом запуске счётчик показывает «127 дней вместе», как в макете.
  // Дату начала можно изменить в Профиле — всё пересчитается автоматически.
  return {
    version: 1,
    profile: {
      partnerA: 'S',
      partnerB: 'N',
      startDate: toDateKey(addDays(new Date(), -126)),
    },
    moods: {},
    todos: [],
    diary: [],
  }
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seed()
    const parsed = JSON.parse(raw) as Partial<AppData>
    const base = seed()
    if (!parsed || typeof parsed !== 'object') return base
    return {
      version: 1,
      profile: { ...base.profile, ...parsed.profile },
      moods: parsed.moods ?? {},
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      diary: Array.isArray(parsed.diary) ? parsed.diary : [],
    }
  } catch {
    return seed() // повреждённые данные — начинаем с чистого состояния
  }
}

let current: AppData = load()
const listeners = new Set<() => void>()

function commit(next: AppData): void {
  current = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    // хранилище недоступно (приватный режим и т.п.) — продолжаем в памяти
  }
  for (const listener of listeners) listener()
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSnapshot(): AppData {
  return current
}

/** Реактивный доступ к данным из любого компонента. */
export function useAppData(): AppData {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/* ────────────────────────── мутации ────────────────────────── */

export function setProfile(patch: Partial<Profile>): void {
  commit({ ...current, profile: { ...current.profile, ...patch } })
}

export function setMood(dateKey: string, mood: Mood): void {
  commit({ ...current, moods: { ...current.moods, [dateKey]: mood } })
}

export function addTodo(text: string): void {
  commit({
    ...current,
    todos: [...current.todos, { id: uid(), text, done: false, createdAt: Date.now() }],
  })
}

export function toggleTodo(id: string): void {
  commit({
    ...current,
    todos: current.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
  })
}

export function removeTodo(id: string): void {
  commit({ ...current, todos: current.todos.filter((t) => t.id !== id) })
}

export function addDiary(text: string): void {
  commit({
    ...current,
    diary: [
      { id: uid(), text, dateKey: toDateKey(new Date()), createdAt: Date.now() },
      ...current.diary,
    ],
  })
}

export function removeDiary(id: string): void {
  commit({ ...current, diary: current.diary.filter((e) => e.id !== id) })
}

export function resetAll(): void {
  commit(seed())
}

export function exportData(): string {
  return JSON.stringify(current, null, 2)
}
