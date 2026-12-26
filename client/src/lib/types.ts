// ============================================================
// Типы данных приложения
// ============================================================

/** Участник пары */
export interface Partner {
  name: string
  initial: string
}

/** Информация о паре (позже будет приходить с сервера) */
export interface CoupleInfo {
  me: Partner
  partner: Partner
  /** Дата начала отношений, ISO: YYYY-MM-DD */
  startDate: string
}

/** Идентификаторы настроений */
export type MoodId = 'love' | 'happy' | 'calm' | 'tired' | 'sad' | 'angry'

/** Описание настроения для выбора */
export interface Mood {
  id: MoodId
  emoji: string
  label: string
}

/** Настроения по дням: ключ — дата ISO (YYYY-MM-DD), значение — настроение */
export type MoodMap = Record<string, MoodId>

/** Задача из блока «На сегодня» */
export interface Task {
  id: string
  text: string
  done: boolean
  createdAt: string
}

/** Запись в «Дневнике воспоминаний» */
export interface DiaryEntry {
  id: string
  author: string
  initial: string
  /** дата записи, ISO (YYYY-MM-DD) */
  date: string
  text: string
}
