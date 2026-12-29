import { AnimatePresence, motion } from 'motion/react'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { haptic } from '../lib/haptics'
import { addTodo, removeTodo, toggleTodo, useAppData } from '../lib/store'
import { CardTitle } from './CardTitle'

/** Список «На сегодня»: добавление, отметка выполнения, удаление. Всё хранится локально. */
export function TodoToday() {
  const { todos } = useAppData()
  const [text, setText] = useState('')
  const done = todos.filter((t) => t.done).length

  const add = () => {
    const value = text.trim()
    if (!value) return
    addTodo(value)
    setText('')
    haptic(10)
  }

  return (
    <section className="card card-pad">
      <CardTitle
        title="На сегодня"
        right={
          <span className="text-[12px] tabular-nums text-mute">
            {done}/{todos.length}
          </span>
        }
      />

      {todos.length > 0 && (
        <div className="mt-2.5 h-[3px] overflow-hidden rounded-full bg-line">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-pink to-pinkhot"
            animate={{ width: `${todos.length ? (done / todos.length) * 100 : 0}%` }}
            transition={{ type: 'spring', stiffness: 160, damping: 24 }}
          />
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="Новая задача…"
          maxLength={120}
          aria-label="Новая задача"
          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface2 px-3.5 text-[13.5px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
        />
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={add}
          disabled={!text.trim()}
          aria-label="Добавить задачу"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-pink text-ink transition-opacity disabled:opacity-40"
        >
          <Plus className="h-5 w-5" strokeWidth={2.4} />
        </motion.button>
      </div>

      {todos.length === 0 ? (
        <p className="mt-3 text-[12.5px] leading-relaxed text-mute">
          Пока пусто — добавьте первую задачу на сегодня
        </p>
      ) : (
        <ul className="mt-2.5">
          <AnimatePresence initial={false}>
            {todos.map((todo) => (
              <motion.li
                key={todo.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0, x: -14 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-3 py-2">
                  <motion.button
                    type="button"
                    aria-label={todo.done ? 'Вернуть задачу' : 'Отметить выполненной'}
                    onClick={() => {
                      toggleTodo(todo.id)
                      haptic(8)
                    }}
                    animate={{
                      backgroundColor: todo.done ? '#F7A8D8' : 'rgba(0,0,0,0)',
                      borderColor: todo.done ? '#F7A8D8' : '#2E252A',
                    }}
                    transition={{ duration: 0.18 }}
                    className="flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-full border-2 outline-none"
                  >
                    <svg viewBox="0 0 24 24" className="h-3 w-3">
                      <motion.path
                        d="M5 12l5 5L20 7"
                        fill="none"
                        stroke="#161214"
                        strokeWidth={3.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={false}
                        animate={{ pathLength: todo.done ? 1 : 0, opacity: todo.done ? 1 : 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                      />
                    </svg>
                  </motion.button>

                  <span
                    className={`min-w-0 flex-1 break-words text-[13.5px] leading-snug transition-colors ${
                      todo.done ? 'text-mute line-through' : 'text-cream'
                    }`}
                  >
                    {todo.text}
                  </span>

                  <button
                    type="button"
                    aria-label="Удалить задачу"
                    onClick={() => removeTodo(todo.id)}
                    className="shrink-0 cursor-pointer p-1 text-mute/60 outline-none transition-colors hover:text-pink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  )
}
