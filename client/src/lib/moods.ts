/* Шкала настроений приложения: индексы хранятся в lib/store.ts (Record<дата, индекс>). */
export const MOODS = [
  { emoji: '😍', label: 'Восторг' },
  { emoji: '😊', label: 'Радость' },
  { emoji: '😐', label: 'Норма' },
  { emoji: '😔', label: 'Грусть' },
  { emoji: '😢', label: 'Тоска' },
] as const
