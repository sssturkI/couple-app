import { AnimatePresence, motion } from 'motion/react'
import { CalendarHeart, Gift, MessageCircleHeart, Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import { haptic } from '../lib/haptics'
import { CardTitle } from './CardTitle'

const ACTIONS = [
  { id: 'write', label: 'Написать', Icon: MessageCircleHeart },
  { id: 'gift', label: 'Подарок', Icon: Gift },
  { id: 'date', label: 'Свидание', Icon: CalendarHeart },
  { id: 'hug', label: 'Обнять', Icon: Sparkles },
] as const

/**
 * Быстрые действия. Пока приложение локальное, кнопки дают честный
 * отклик (нажатие + тост); логика появится вместе с сервером.
 */
export function QuickActions() {
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fire = (label: string) => {
    haptic(8)
    setToast(label)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(null), 1900)
  }

  return (
    <section className="card card-pad">
      <CardTitle title="Быстрые действия" />
      <div className="mt-3 grid grid-cols-4 gap-2.5">
        {ACTIONS.map(({ id, label, Icon }) => (
          <motion.button
            key={id}
            type="button"
            whileTap={{ scale: 0.93 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            onPointerDown={() => fire(label)}
            className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-line bg-surface2 py-3.5 text-cream outline-none transition-colors active:border-pink/60"
          >
            <Icon className="h-[22px] w-[22px] text-pink" strokeWidth={1.8} />
            <span className="text-[11px] text-mute">{label}</span>
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            className="pointer-events-none fixed inset-x-0 bottom-[96px] z-40 mx-auto w-fit rounded-full border border-line bg-bar px-4 py-2 text-[12.5px] text-cream shadow-xl"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          >
            «{toast}» — появится после подключения сервера
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
