import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import Sheet from './Sheet'
import { MOODS } from '../lib/defaults'
import type { MoodId } from '../lib/types'

// ============================================================
// Шторка выбора настроения на конкретный день
// ============================================================

interface MoodPickerProps {
  /** дата ISO (YYYY-MM-DD) */
  date: string
  /** текущее настроение (или null) */
  current: MoodId | null
  onSelect: (mood: MoodId) => void
  onClear: () => void
  onClose: () => void
}

export default function MoodPicker({ date, current, onSelect, onClear, onClose }: MoodPickerProps) {
  const day = new Date(`${date}T00:00:00`)
  const title = format(day, 'd MMMM, EEEE', { locale: ru })

  return (
    <Sheet title="Какое настроение?" subtitle={title} onClose={onClose}>
      <div className="grid grid-cols-3 gap-3">
        {MOODS.map((mood) => {
          const selected = current === mood.id
          return (
            <button
              key={mood.id}
              onClick={() => onSelect(mood.id)}
              className={[
                'flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3.5 transition-all active:scale-95',
                selected
                  ? 'border-pink bg-pink/15'
                  : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]',
              ].join(' ')}
            >
              <span className="text-[30px] leading-none">{mood.emoji}</span>
              <span className={`text-[12px] ${selected ? 'text-pink' : 'text-white/65'}`}>
                {mood.label}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-5 flex items-center justify-between">
        {current !== null ? (
          <button
            onClick={onClear}
            className="rounded-full px-4 py-2 text-[13px] text-white/50 underline-offset-4 hover:text-white/80 hover:underline"
          >
            Убрать настроение
          </button>
        ) : (
          <span />
        )}
        <button
          onClick={onClose}
          className="rounded-full bg-pink px-6 py-2.5 text-[14px] font-medium text-ink transition-transform active:scale-95"
        >
          Готово
        </button>
      </div>
    </Sheet>
  )
}
