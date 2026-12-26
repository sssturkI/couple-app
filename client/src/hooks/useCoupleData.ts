import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { differenceInCalendarDays, startOfDay } from 'date-fns'
import * as dataService from '../services/dataService'
import { isBackendAvailable } from '../lib/api'
import { isoDate } from '../lib/defaults'
import type { CoupleInfo, DiaryEntry, MoodId, MoodMap, Task } from '../lib/types'

// ============================================================
// React-хуки поверх «моста» к данным (React Query).
// Компоненты не знают, откуда приходят данные — с сервера или
// из localStorage. Когда бэкенд появится, всё подхватится само.
// ============================================================

/**
 * «Живое» текущее время: обновляется каждые 30 секунд и при
 * возврате на вкладку. Нужно, чтобы счётчик «дней вместе»
 * сам прибавлял +1 ровно в полночь.
 */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(new Date())
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])

  return now
}

/** Данные пары */
export function useCouple(): {
  couple: CoupleInfo
  isLoading: boolean
} {
  const { data, isLoading } = useQuery({
    queryKey: ['couple'],
    queryFn: () => dataService.getCouple(),
    staleTime: Infinity,
  })
  return { couple: data ?? { me: { name: '', initial: '' }, partner: { name: '', initial: '' }, startDate: '' }, isLoading }
}

/** Счётчик «дней вместе»: считается от даты начала отношений */
export function useDaysTogether(): { days: number; todayISO: string } {
  const { couple } = useCouple()
  const now = useNow()

  return useMemo(() => {
    const todayISO = isoDate(now)
    if (!couple.startDate) return { days: 0, todayISO }
    const days = differenceInCalendarDays(startOfDay(now), startOfDay(new Date(couple.startDate)))
    return { days: Math.max(0, days), todayISO }
  }, [couple.startDate, now])
}

/** Настроения по дням + сохранение выбранного */
export function useMoods() {
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ['moods'],
    queryFn: () => dataService.getMoods(),
  })

  const mutation = useMutation({
    mutationFn: ({ date, mood }: { date: string; mood: MoodId | null }) =>
      dataService.setMood(date, mood),
    onSuccess: (moods: MoodMap) => queryClient.setQueryData(['moods'], moods),
  })

  return { moods: data ?? {}, setMood: mutation.mutate }
}

/** Задачи «На сегодня» */
export function useTasks() {
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => dataService.getTasks(),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['tasks'] })

  const add = useMutation({
    mutationFn: (text: string) => dataService.addTask(text),
    onSuccess: (tasks: Task[]) => queryClient.setQueryData(['tasks'], tasks),
  })
  const toggle = useMutation({
    mutationFn: (id: string) => dataService.toggleTask(id),
    onSuccess: (tasks: Task[]) => queryClient.setQueryData(['tasks'], tasks),
  })
  const remove = useMutation({
    mutationFn: (id: string) => dataService.deleteTask(id),
    onSuccess: (tasks: Task[]) => queryClient.setQueryData(['tasks'], tasks),
  })

  return {
    tasks: data ?? [],
    addTask: add.mutate,
    toggleTask: toggle.mutate,
    deleteTask: remove.mutate,
    reloadTasks: invalidate,
  }
}

/** Дневник воспоминаний */
export function useDiary() {
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ['diary'],
    queryFn: () => dataService.getDiaryEntries(),
  })

  const add = useMutation({
    mutationFn: ({ author, initial, text }: { author: string; initial: string; text: string }) =>
      dataService.addDiaryEntry(author, initial, text),
    onSuccess: (entries: DiaryEntry[]) => queryClient.setQueryData(['diary'], entries),
  })

  return { entries: data ?? [], addEntry: add.mutate }
}

/** Режим данных: 'server' (бэкенд доступен) или 'local' (офлайн) */
export function useDataMode(): 'server' | 'local' {
  const { data } = useQuery({
    queryKey: ['backend-available'],
    queryFn: () => isBackendAvailable(),
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
  return data ? 'server' : 'local'
}
