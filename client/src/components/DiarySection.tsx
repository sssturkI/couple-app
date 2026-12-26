import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { Plus } from 'lucide-react'
import { useCouple, useDiary } from '../hooks/useCoupleData'
import Sheet from './Sheet'

// ============================================================
// «Дневник воспоминаний» — записи пары (по макету: розовая
// карточка с аватаром, именем, датой и текстом).
// Новая запись добавляется через нижнюю шторку.
// ============================================================

const MAX_SHOWN = 2 // на главном экране показываем последние записи

export default function DiarySection() {
  const { couple } = useCouple()
  const { entries, addEntry } = useDiary()
  const [composing, setComposing] = useState(false)
  const [text, setText] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = text.trim()
    if (value.length > 0) {
      addEntry({ author: couple.me.name, initial: couple.me.initial, text: value })
    }
    setText('')
    setComposing(false)
  }

  const shown = entries.slice(0, MAX_SHOWN)
  const hidden = Math.max(0, entries.length - MAX_SHOWN)

  return (
    <div className="mt-3 space-y-2.5">
      {shown.map((entry) => (
        <article key={entry.id} className="rounded-[8px] bg-pink p-[10px]">
          <header className="flex items-center gap-2.5">
            <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border border-ink/70 bg-pink text-[14px] font-bold text-ink">
              {entry.initial}
            </span>
            <span className="text-[14px] font-medium text-ink">{entry.author}</span>
            <span className="ml-auto text-[12px] text-ink/55">
              {format(new Date(`${entry.date}T00:00:00`), 'dd.MM.yyyy')}
            </span>
          </header>
          <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-[1.4] text-ink/90">
            {entry.text}
          </p>
        </article>
      ))}

      {hidden > 0 && (
        <p className="px-1 text-[12px] text-white/40">
          и ещё {hidden} {plural(hidden)}
        </p>
      )}

      <button
        onClick={() => setComposing(true)}
        className="flex h-[45px] w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-pink/50 text-[14px] font-normal text-pink transition-all active:scale-[0.98] active:bg-pink/10"
      >
        <Plus size={15} strokeWidth={2.4} />
        Новая запись
      </button>

      {composing && (
        <Sheet
          title="Новая запись"
          subtitle="Сохранится в дневник воспоминаний"
          onClose={() => {
            setText('')
            setComposing(false)
          }}
        >
          <form onSubmit={submit}>
            <textarea
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Что сегодня было особенного?"
              rows={5}
              maxLength={600}
              className="w-full resize-none rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-[14px] leading-relaxed text-white placeholder-white/30 outline-none focus:border-pink/50"
            />
            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setText('')
                  setComposing(false)
                }}
                className="rounded-full px-5 py-2.5 text-[14px] text-white/50 transition-colors hover:text-white/80"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={text.trim().length === 0}
                className="rounded-full bg-pink px-6 py-2.5 text-[14px] font-medium text-ink transition-all active:scale-95 disabled:opacity-40"
              >
                Сохранить
              </button>
            </div>
          </form>
        </Sheet>
      )}
    </div>
  )
}

/** Склонение слова «запись» для счётчика */
function plural(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'запись'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'записи'
  return 'записей'
}
