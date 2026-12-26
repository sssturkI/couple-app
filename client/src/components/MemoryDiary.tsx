import { AnimatePresence, motion } from 'motion/react'
import { NotebookPen, Send, X } from 'lucide-react'
import { useState } from 'react'
import { haptic } from '../lib/haptics'
import { addDiary, removeDiary, useAppData } from '../lib/store'
import { fromKey, formatShortDate } from '../lib/dates'
import { CardTitle } from './CardTitle'

/** Дневник воспоминаний: короткие записи с датой, хранятся локально. */
export function MemoryDiary() {
  const { diary } = useAppData()
  const [text, setText] = useState('')

  const save = () => {
    const value = text.trim()
    if (!value) return
    addDiary(value)
    setText('')
    haptic(12)
  }

  return (
    <section className="card card-pad">
      <CardTitle
        title="Дневник воспоминаний"
        right={
          diary.length > 0 ? (
            <span className="text-[12px] tabular-nums text-mute">{diary.length}</span>
          ) : undefined
        }
      />

      <div className="mt-3 flex items-end gap-2">
        <div className="min-w-0 flex-1 rounded-2xl border border-line bg-surface2 px-3.5 py-2.5 transition-colors focus-within:border-pink/50">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-mute">
            <NotebookPen className="h-3.5 w-3.5 text-pink" />
            Что запомнилось сегодня?
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Момент, фраза, ощущение…"
            aria-label="Запись в дневник"
            className="w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-cream outline-none placeholder:text-mute/70"
          />
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={save}
          disabled={!text.trim()}
          aria-label="Сохранить запись"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-pink text-ink transition-opacity disabled:opacity-40"
        >
          <Send className="h-[18px] w-[18px]" />
        </motion.button>
      </div>

      {diary.length === 0 ? (
        <p className="mt-3 text-[12.5px] leading-relaxed text-mute">
          Здесь появятся ваши совместные воспоминания — большие и маленькие
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {diary.map((entry) => (
              <motion.li
                key={entry.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                className="rounded-2xl border border-line/70 bg-surface2 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-pink">
                    {formatShortDate(fromKey(entry.dateKey))}
                  </span>
                  <button
                    type="button"
                    aria-label="Удалить запись"
                    onClick={() => removeDiary(entry.id)}
                    className="cursor-pointer p-0.5 text-mute/60 outline-none transition-colors hover:text-pink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-cream/90">
                  {entry.text}
                </p>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  )
}
