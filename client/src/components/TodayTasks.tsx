import { useState, type FormEvent } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { useTasks } from '../hooks/useCoupleData'

// ============================================================
// «На сегодня» — список задач с чекбоксами и добавлением новых.
// Данные проходят через «мост» (localStorage сейчас, API потом).
// ============================================================

export default function TodayTasks() {
  const { tasks, addTask, toggleTask, deleteTask } = useTasks()
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = text.trim()
    if (value.length > 0) addTask(value)
    setText('')
    setAdding(false)
  }

  return (
    <div className="mt-3 space-y-2.5">
      {tasks.length === 0 && !adding && (
        <div className="flex h-[45px] items-center justify-center rounded-[10px] bg-white/[0.04] text-[14px] text-white/40">
          На сегодня всё сделано
        </div>
      )}

      {tasks.map((task) => (
        <div
          key={task.id}
          className="flex h-[45px] items-center gap-3 rounded-[10px] bg-pink pl-3 pr-2"
        >
          <button
            onClick={() => toggleTask(task.id)}
            aria-label={task.done ? 'Вернуть задачу' : 'Отметить выполненной'}
            className={[
              'flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 border-ink transition-transform active:scale-90',
              task.done ? 'bg-ink' : 'bg-transparent',
            ].join(' ')}
          >
            {task.done && <Check size={13} strokeWidth={3.2} className="text-pink" />}
          </button>

          <span
            className={[
              'flex-1 truncate text-[15px] font-normal text-ink transition-opacity',
              task.done ? 'line-through opacity-50' : 'opacity-100',
            ].join(' ')}
          >
            {task.text}
          </span>

          <button
            onClick={() => deleteTask(task.id)}
            aria-label="Удалить задачу"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors active:bg-ink/10"
          >
            <X size={15} strokeWidth={2.4} className="text-ink/45" />
          </button>
        </div>
      ))}

      {adding ? (
        <form onSubmit={submit} className="flex h-[45px] items-center gap-2 rounded-[10px] border border-pink/45 bg-ink-card pl-3 pr-2">
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => {
              if (text.trim().length === 0) setAdding(false)
            }}
            placeholder="Что нужно сделать?"
            maxLength={80}
            className="h-full flex-1 bg-transparent text-[15px] text-white placeholder-white/35 outline-none"
          />
          <button
            type="submit"
            aria-label="Сохранить задачу"
            className="flex h-8 w-8 items-center justify-center rounded-full transition-transform active:scale-90"
          >
            <Check size={17} strokeWidth={2.6} className="text-pink" />
          </button>
          <button
            type="button"
            onClick={() => {
              setText('')
              setAdding(false)
            }}
            aria-label="Отмена"
            className="flex h-8 w-8 items-center justify-center rounded-full transition-transform active:scale-90"
          >
            <X size={16} strokeWidth={2.4} className="text-white/40" />
          </button>
        </form>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex h-[45px] w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-pink/50 text-[14px] font-normal text-pink transition-all active:scale-[0.98] active:bg-pink/10"
        >
          <Plus size={15} strokeWidth={2.4} />
          Добавить задачу
        </button>
      )}
    </div>
  )
}
