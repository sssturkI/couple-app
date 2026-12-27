/* Каталог плиток подробного настроения (экран «Настроение — Сегодня»). */

export interface MoodTile {
  id: string
  emoji: string
  label: string
  /** индекс в шкале MOODS — чтобы сохранить совместимость с арочной каруселью */
  mood: 0 | 1 | 2 | 3 | 4
}

export interface MoodGroup {
  id: string
  title: string
  tiles: MoodTile[]
}

export const MOOD_GROUPS: MoodGroup[] = [
  {
    id: 'light',
    title: 'Светлое',
    tiles: [
      { id: 'joy', emoji: '😊', label: 'Радость', mood: 1 },
      { id: 'love', emoji: '😍', label: 'Люблю', mood: 0 },
      { id: 'kiss', emoji: '😘', label: 'Целую', mood: 0 },
      { id: 'laugh', emoji: '😂', label: 'Смех', mood: 0 },
      { id: 'proud', emoji: '🥹', label: 'Гордость', mood: 1 },
    ],
  },
  {
    id: 'even',
    title: 'Ровное',
    tiles: [
      { id: 'calm', emoji: '😌', label: 'Спокойствие', mood: 2 },
      { id: 'shy', emoji: '☺️', label: 'Смущение', mood: 1 },
      { id: 'none', emoji: '😐', label: 'Нет эмоций', mood: 2 },
      { id: 'wow', emoji: '🤨', label: 'Удивление', mood: 2 },
    ],
  },
  {
    id: 'sad',
    title: 'Грусть и тревога',
    tiles: [
      { id: 'miss', emoji: '🥺', label: 'Скучаю', mood: 3 },
      { id: 'sad', emoji: '😔', label: 'Грусть', mood: 3 },
      { id: 'hurt', emoji: '😞', label: 'Обида', mood: 3 },
      { id: 'tired', emoji: '😪', label: 'Усталость', mood: 4 },
    ],
  },
]

/** Все плитки одним списком. */
export const ALL_TILES: MoodTile[] = MOOD_GROUPS.flatMap((g) => g.tiles)

export const WELLNESS_TAGS = [
  'Бодрость',
  'Нормально',
  'Недомогание',
  'Голова болит',
  'Сонливость',
  'Слабость',
] as const
