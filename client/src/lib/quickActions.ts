/* Библиотека быстрых действий: встроенные (фиксированные id) + кастомные из стора. */
import { CalendarHeart, Gift, Images, Lightbulb, MessageCircleHeart, NotebookPen, Sparkles, Droplets, CalendarDays, FolderOpen } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CustomAction } from './store'

export interface ActionDef {
  id: string
  label: string
  Icon: LucideIcon
}

/** Встроенные действия — доступны всегда. */
export const BUILTIN_ACTIONS: ActionDef[] = [
  { id: 'write', label: 'Написать', Icon: MessageCircleHeart },
  { id: 'gift', label: 'Подарок', Icon: Gift },
  { id: 'date', label: 'Свидание', Icon: CalendarHeart },
  { id: 'hug', label: 'Обнять', Icon: Sparkles },
  { id: 'idea', label: 'Идея свидания', Icon: Lightbulb },
  { id: 'water', label: 'Трекер воды', Icon: Droplets },
  { id: 'photo', label: 'Наше фото', Icon: Images },
  { id: 'dates', label: 'Важные даты', Icon: CalendarDays },
  { id: 'docs', label: 'Документы', Icon: FolderOpen },
  { id: 'note', label: 'Заметка', Icon: NotebookPen },
]

/** Доступные к добавлению (те, что не активны сейчас). */
export function availableActions(active: string[]): ActionDef[] {
  const used = new Set(active)
  return BUILTIN_ACTIONS.filter((a) => !used.has(a.id))
}

/** Полное определение действия по id (встроенное или кастомное). */
export function resolveAction(id: string, custom: CustomAction[]): ActionDef | null {
  const builtin = BUILTIN_ACTIONS.find((a) => a.id === id)
  if (builtin) return builtin
  const own = custom.find((c) => c.id === id)
  if (!own) return null
  return { id: own.id, label: own.label, Icon: Sparkles }
}
