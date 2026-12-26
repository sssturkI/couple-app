import { api, isBackendAvailable, markBackendDown } from '../lib/api'
import { read, write } from '../lib/storage'
import {
  DEFAULT_COUPLE,
  isoDate,
  seedDiary,
  seedMoods,
  seedTasks,
} from '../lib/defaults'
import type { CoupleInfo, DiaryEntry, MoodId, MoodMap, Task } from '../lib/types'

// ============================================================
//  МОСТ К БУДУЩЕЙ БАЗЕ ДАННЫХ
// ------------------------------------------------------------
//  Сейчас: сервера ещё нет, поэтому все методы читают и пишут
//  в localStorage — приложение полностью работает офлайн.
//
//  Потом: когда сервер (server/) и база данных будут готовы,
//  достаточно реализовать эндпоинты, указанные в комментариях
//  ниже, — интерфейс сам начнёт брать данные с сервера,
//  потому что каждый метод СПЕРВА пробует API и только при
//  ошибке откатывается к локальной копии.
//
//  Полный контракт API описан в docs/ИНСТРУКЦИЯ.md.
// ============================================================

/** Пробует взять данные с сервера, при ошибке — из localStorage */
async function withFallback<T>(
  apiCall: () => Promise<T>,
  localCall: () => T,
): Promise<T> {
  if (await isBackendAvailable()) {
    try {
      return await apiCall()
    } catch {
      markBackendDown() // сервер перестал отвечать — уходим в офлайн
    }
  }
  return localCall()
}

// ------------------------------------------------------------
// Данные пары: GET /api/couple
// ------------------------------------------------------------

export function getCouple(): Promise<CoupleInfo> {
  return withFallback(
    async () => {
      const res = await api.get<CoupleInfo>('/api/couple')
      return res.data
    },
    () => read<CoupleInfo>('couple', DEFAULT_COUPLE),
  )
}

// ------------------------------------------------------------
// Настроения: GET /api/moods?from=YYYY-MM-DD&to=YYYY-MM-DD
//             PUT /api/moods/:date  { mood: MoodId }
// ------------------------------------------------------------

export function getMoods(): Promise<MoodMap> {
  return withFallback(
    async () => {
      const res = await api.get<MoodMap>('/api/moods')
      return res.data
    },
    () => read<MoodMap>('moods', seedMoods()),
  )
}

export async function setMood(date: string, mood: MoodId | null): Promise<MoodMap> {
  // локальная запись сразу (мгновенный отклик интерфейса)
  const local = read<MoodMap>('moods', seedMoods())
  if (mood === null) delete local[date]
  else local[date] = mood
  write('moods', local)

  if (await isBackendAvailable()) {
    try {
      if (mood === null) await api.delete(`/api/moods/${date}`)
      else await api.put(`/api/moods/${date}`, { mood })
    } catch {
      markBackendDown()
    }
  }
  return local
}

// ------------------------------------------------------------
// Задачи «На сегодня»: GET /api/tasks, POST /api/tasks,
//                      PATCH /api/tasks/:id, DELETE /api/tasks/:id
// ------------------------------------------------------------

export function getTasks(): Promise<Task[]> {
  return withFallback(
    async () => {
      const res = await api.get<Task[]>('/api/tasks')
      return res.data
    },
    () => read<Task[]>('tasks', seedTasks()),
  )
}

export async function addTask(text: string): Promise<Task[]> {
  const list = read<Task[]>('tasks', seedTasks())
  const task: Task = {
    id: crypto.randomUUID(),
    text: text.trim(),
    done: false,
    createdAt: new Date().toISOString(),
  }
  const next = [task, ...list]
  write('tasks', next)

  if (await isBackendAvailable()) {
    try {
      await api.post('/api/tasks', { text: task.text })
    } catch {
      markBackendDown()
    }
  }
  return next
}

export async function toggleTask(id: string): Promise<Task[]> {
  const list = read<Task[]>('tasks', seedTasks())
  const next = list.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
  write('tasks', next)

  if (await isBackendAvailable()) {
    try {
      const task = next.find((t) => t.id === id)
      await api.patch(`/api/tasks/${id}`, { done: task?.done ?? false })
    } catch {
      markBackendDown()
    }
  }
  return next
}

export async function deleteTask(id: string): Promise<Task[]> {
  const list = read<Task[]>('tasks', seedTasks())
  const next = list.filter((t) => t.id !== id)
  write('tasks', next)

  if (await isBackendAvailable()) {
    try {
      await api.delete(`/api/tasks/${id}`)
    } catch {
      markBackendDown()
    }
  }
  return next
}

// ------------------------------------------------------------
// Дневник воспоминаний: GET /api/diary, POST /api/diary
// ------------------------------------------------------------

export function getDiaryEntries(): Promise<DiaryEntry[]> {
  return withFallback(
    async () => {
      const res = await api.get<DiaryEntry[]>('/api/diary')
      return res.data
    },
    () => read<DiaryEntry[]>('diary', seedDiary()),
  )
}

export async function addDiaryEntry(
  author: string,
  initial: string,
  text: string,
): Promise<DiaryEntry[]> {
  const list = read<DiaryEntry[]>('diary', seedDiary())
  const entry: DiaryEntry = {
    id: crypto.randomUUID(),
    author,
    initial,
    date: isoDate(new Date()),
    text: text.trim(),
  }
  const next = [entry, ...list]
  write('diary', next)

  if (await isBackendAvailable()) {
    try {
      await api.post('/api/diary', { text: entry.text })
    } catch {
      markBackendDown()
    }
  }
  return next
}
