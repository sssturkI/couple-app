import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { haptic } from '../lib/haptics'
import { resolveAction } from '../lib/quickActions'
import { useAppData } from '../lib/store'
import { CardTitle } from './CardTitle'

/**
 * Быстрые действия на главном экране: сетка активных действий из стора
 * (настраиваются на экране «Быстрые действия»). Пока приложение локальное,
 * нажатие даёт честный отклик — тост; логика появится вместе с сервером.
 */
export function QuickActions({ onOpenSettings }: { onOpenSettings: () => void }) {
  const data = useAppData()
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fire = (label: string) => {
    haptic(8)
    setToast(label)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(null), 1900)
  }

  const actions = data.quickActions
    .map((id) => resolveAction(id, data.customActions))
    .filter((a): a is NonNullable<typeof a> => a !== null)

  return (
    <section className="card card-pad">
      <CardTitle
        title="Быстрые действия"
        right={
          <button
            type="button"
            onClick={() => {
              haptic(6)
              onOpenSettings()
            }}
            className="group flex cursor-pointer items-center gap-0.5 text-[12px] text-mute outline-none transition-colors hover:text-pink"
          >
            Все
            <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        }
      />

      {actions.length > 0 ? (
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          {actions.slice(0, 8).map(({ id, label, Icon }) => (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.93 }}
              transition={{ type: 'spring', stiffness: 400, damping: 22 }}
              onPointerDown={() => fire(label)}
              className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-line bg-surface2 py-3.5 text-cream outline-none transition-colors active:border-pink/60"
            >
              <Icon className="h-[22px] w-[22px] text-pink" strokeWidth={1.8} />
              <span className="max-w-full truncate px-1 text-[11px] text-mute">{label}</span>
            </motion.button>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            haptic(6)
            onOpenSettings()
          }}
          className="mt-3 w-full cursor-pointer rounded-2xl border-dashed border-[1.5px] border-[#4A3542] py-3.5 text-[12.5px] font-medium text-mute outline-none transition-colors hover:border-pink/50 hover:text-pink"
        >
          Настроить быстрые действия
        </button>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div
            className="pointer-events-none fixed inset-x-0 bottom-[96px] z-40 mx-auto w-fit rounded-full border border-line bg-bar px-4 py-2 text-[12.5px] text-cream shadow-xl"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 350, damping: 28 }}
          >
            «{toast}» — появится после подключения сервера
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
