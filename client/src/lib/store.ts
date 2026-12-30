/* Локальное хранилище состояния (offline-first), версия 2.
 *
 * Все данные приложения живут в localStorage и раздаются через
 * useSyncExternalStore — любой компонент мгновенно видит изменения.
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
  /** кто из пары пользуется этим устройством */
  youAre: 'A' | 'B'
  /** дата начала отношений 'YYYY-MM-DD' */
  startDate: string
}

/* ── Быстрые действия (настраиваемая сетка на главном экране) ── */

export interface CustomAction {
  id: string
  label: string
  emoji: string
}

/* ── Подробное настроение дня ── */

export interface MoodDetail {
  /** id выбранной плитки, например 'joy' */
  tile: string | null
  /** выбранные теги самочувствия */
  tags: string[]
  /** энергия дня 0–5 */
  energy: number
  note: string
  /** dataURL картинки (маленькие фото храним локально) */
  photo: string | null
  showPartner: boolean
}

/* ── Категории каталога ── */

export interface Expense {
  id: string
  title: string
  amount: number
  dateKey: string
}

export interface ListItem {
  id: string
  text: string
  done: boolean
}

export interface NoteItem {
  id: string
  text: string
  createdAt: number
}

export interface EventItem {
  id: string
  title: string
  dateKey: string
}

export interface RecipeItem {
  id: string
  title: string
  emoji: string
}

export interface StickerItem {
  id: string
  text: string
  tone: 'pink' | 'cream'
  rot: number
  /** позиция на доске в процентах */
  x: number
  y: number
}

export interface AppData {
  version: 2
  profile: Profile
  /** настроения по датам: 'YYYY-MM-DD' → индекс 0..4 */
  moods: Record<string, Mood>
  /** подробное настроение по датам */
  moodDetails: Record<string, MoodDetail>
  todos: TodoItem[]
  diary: DiaryEntry[]
  /** порядок активных быстрых действий (id из lib/quickActions или кастомных) */
  quickActions: string[]
  customActions: CustomAction[]
  /* каталог */
  expenses: Expense[]
  jar: { goal: number; current: number }
  lists: ListItem[]
  notes: NoteItem[]
  events: EventItem[]
  recipes: RecipeItem[]
  rooms: string[]
  /** сколько комнат убрано — от этого чей сейчас черёд */
  roomsDone: number
  stickers: StickerItem[]
  /** id пройденных квизов */
  quizzesDone: string[]
  /** заархивированные каталоги (например, 'budget') — восстановление из «Архива» */
  archivedCatalogs: string[]
}

const STORAGE_KEY = 'couple-app:data:v1'

export function uid(): string {
  return `${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36)}`
}

function nextAnniversary(start: Date): Date {
  const now = new Date()
  let d = new Date(now.getFullYear(), start.getMonth(), start.getDate())
  if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    d = new Date(now.getFullYear() + 1, start.getMonth(), start.getDate())
  }
  return d
}

function seed(): AppData {
  // При первом запуске счётчик показывает «127 дней вместе», как в макете.
  // Дату начала можно изменить в Профиле — всё пересчитается автоматически.
  const startDate = toDateKey(addDays(new Date(), -126))
  return {
    version: 2,
    profile: {
      partnerA: 'S',
      partnerB: 'N',
      youAre: 'A',
      startDate,
    },
    moods: {},
    moodDetails: {},
    todos: [],
    diary: [],
    quickActions: ['write', 'gift', 'date', 'hug'],
    customActions: [],
    expenses: [],
    jar: { goal: 50000, current: 18500 },
    lists: [
      { id: uid(), text: 'Проектор для кино-вечеров', done: false },
      { id: uid(), text: 'Парные худи', done: false },
      { id: uid(), text: 'Термокружка для неё', done: true },
    ],
    notes: [],
    events: [
      { id: uid(), title: 'Новый год', dateKey: '2026-12-31' },
      {
        id: uid(),
        title: 'Годовщина отношений',
        dateKey: toDateKey(nextAnniversary(new Date(startDate))),
      },
    ],
    recipes: [
      { id: uid(), title: 'Паста с креветками', emoji: '🍝' },
      { id: uid(), title: 'Домашняя пицца', emoji: '🍕' },
      { id: uid(), title: 'Сырники утром', emoji: '🥞' },
    ],
    rooms: ['Кухня', 'Ванная', 'Спальня', 'Коридор'],
    roomsDone: 0,
    stickers: [
      { id: uid(), text: 'Ты — моё сердце ♥', tone: 'pink', rot: -3, x: 16, y: 22 },
      { id: uid(), text: 'Кино в субботу, 20:00 🎬', tone: 'cream', rot: 2, x: 52, y: 58 },
    ],
    quizzesDone: [
      'love-lang',
      '5-loves',
      '36-questions',
      'childhood',
      'travel',
      'music',
      'food',
      'dreams',
      'movies',
      'pets',
      'zodiac',
      'cities',
    ],
    archivedCatalogs: [],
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
      version: 2,
      profile: { ...base.profile, ...(parsed.profile ?? {}) },
      moods: parsed.moods ?? {},
      moodDetails: parsed.moodDetails ?? {},
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      diary: Array.isArray(parsed.diary) ? parsed.diary : [],
      quickActions:
        Array.isArray(parsed.quickActions) && parsed.quickActions.length > 0
          ? parsed.quickActions
          : base.quickActions,
      customActions: Array.isArray(parsed.customActions) ? parsed.customActions : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      jar: { ...base.jar, ...(parsed.jar ?? {}) },
      lists: Array.isArray(parsed.lists) ? parsed.lists : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
      rooms: Array.isArray(parsed.rooms) && parsed.rooms.length > 0 ? parsed.rooms : base.rooms,
      roomsDone: typeof parsed.roomsDone === 'number' ? parsed.roomsDone : 0,
      stickers: Array.isArray(parsed.stickers) ? parsed.stickers : base.stickers,
      quizzesDone: Array.isArray(parsed.quizzesDone) ? parsed.quizzesDone : base.quizzesDone,
      archivedCatalogs: Array.isArray(parsed.archivedCatalogs)
        ? parsed.archivedCatalogs.filter((id): id is string => typeof id === 'string')
        : [],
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

export function setMoodDetail(dateKey: string, patch: Partial<MoodDetail>): void {
  const prev: MoodDetail =
    current.moodDetails[dateKey] ?? {
      tile: null,
      tags: [],
      energy: 0,
      note: '',
      photo: null,
      showPartner: true,
    }
  commit({
    ...current,
    moodDetails: { ...current.moodDetails, [dateKey]: { ...prev, ...patch } },
  })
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

/* ── быстрые действия ── */

export function setQuickActions(ids: string[]): void {
  commit({ ...current, quickActions: ids })
}

export function addCustomAction(label: string, emoji: string): string {
  const id = `custom-${uid()}`
  commit({ ...current, customActions: [...current.customActions, { id, label, emoji }] })
  return id
}

/* ── каталог ── */

export function addExpense(title: string, amount: number): void {
  commit({
    ...current,
    expenses: [{ id: uid(), title, amount, dateKey: toDateKey(new Date()) }, ...current.expenses],
  })
}

export function removeExpense(id: string): void {
  commit({ ...current, expenses: current.expenses.filter((e) => e.id !== id) })
}

export function setJar(patch: Partial<{ goal: number; current: number }>): void {
  commit({ ...current, jar: { ...current.jar, ...patch } })
}

export function addListItem(text: string): void {
  commit({ ...current, lists: [...current.lists, { id: uid(), text, done: false }] })
}

export function toggleListItem(id: string): void {
  commit({
    ...current,
    lists: current.lists.map((l) => (l.id === id ? { ...l, done: !l.done } : l)),
  })
}

export function removeListItem(id: string): void {
  commit({ ...current, lists: current.lists.filter((l) => l.id !== id) })
}

export function addNote(text: string): void {
  commit({ ...current, notes: [{ id: uid(), text, createdAt: Date.now() }, ...current.notes] })
}

export function removeNote(id: string): void {
  commit({ ...current, notes: current.notes.filter((n) => n.id !== id) })
}

export function addEvent(title: string, dateKey: string): void {
  commit({ ...current, events: [...current.events, { id: uid(), title, dateKey }] })
}

export function removeEvent(id: string): void {
  commit({ ...current, events: current.events.filter((e) => e.id !== id) })
}

export function addRecipe(title: string, emoji: string): void {
  commit({ ...current, recipes: [...current.recipes, { id: uid(), title, emoji }] })
}

export function removeRecipe(id: string): void {
  commit({ ...current, recipes: current.recipes.filter((r) => r.id !== id) })
}

/** Отметить комнату убранной — очередь переходит к партнёру. */
export function doneRoom(): void {
  commit({ ...current, roomsDone: current.roomsDone + 1 })
}

export function addSticker(text: string): void {
  const rot = Math.round((Math.random() * 8 - 4) * 10) / 10 // лёгкий случайный наклон ±4°
  const tone: StickerItem['tone'] = Math.random() > 0.5 ? 'pink' : 'cream'
  commit({
    ...current,
    stickers: [
      ...current.stickers,
      {
        id: uid(),
        text,
        tone,
        rot,
        x: 12 + Math.random() * 30,
        y: 14 + Math.random() * 40,
      },
    ],
  })
}

export function moveSticker(id: string, x: number, y: number): void {
  commit({
    ...current,
    stickers: current.stickers.map((s) => (s.id === id ? { ...s, x, y } : s)),
  })
}

export function removeSticker(id: string): void {
  commit({ ...current, stickers: current.stickers.filter((s) => s.id !== id) })
}

export function completeQuiz(id: string): void {
  if (current.quizzesDone.includes(id)) return
  commit({ ...current, quizzesDone: [...current.quizzesDone, id] })
}

/* ── архивные каталоги ── */

/** Заархивировать каталог: раздел уходит из сетки, данные сохраняются. */
export function archiveCatalog(id: string): void {
  if (current.archivedCatalogs.includes(id)) return
  commit({ ...current, archivedCatalogs: [...current.archivedCatalogs, id] })
}

/** Восстановить каталог из «Архива». */
export function restoreCatalog(id: string): void {
  commit({ ...current, archivedCatalogs: current.archivedCatalogs.filter((c) => c !== id) })
}

export function resetAll(): void {
  commit(seed())
}

export function exportData(): string {
  return JSON.stringify(current, null, 2)
}
