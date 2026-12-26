import { motion } from 'motion/react'
import { useEffect } from 'react'

interface SplashScreenProps {
  /** Вызывается через 900 мс после старта — начинается растворение и каскад карточек. */
  onDissolve: () => void
}

/**
 * Экран запуска: два круга с инициалами пары сходятся к центру на пружине,
 * дают мягкий розовый импульс и растворяются, открывая главный экран.
 */
export function SplashScreen({ onDissolve }: SplashScreenProps) {
  useEffect(() => {
    const timer = setTimeout(onDissolve, 900)
    return () => clearTimeout(timer)
  }, [onDissolve])

  return (
    <motion.div
      className="absolute inset-0 z-[100] flex flex-col items-center justify-center bg-ink"
      initial={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, scale: 1.08, filter: 'blur(8px)' }}
      transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
      aria-hidden
    >
      {/* мягкий розовый импульс свечения в момент встречи кругов */}
      <motion.div
        className="pointer-events-none absolute h-64 w-64 rounded-full bg-pink/20 blur-3xl"
        initial={{ opacity: 0, scale: 0.55 }}
        animate={{ opacity: [0, 0.9, 0.4], scale: [0.55, 1.4, 1.55] }}
        transition={{ delay: 0.42, duration: 0.75, ease: 'easeOut' }}
      />

      <div className="relative flex items-center">
        <motion.div
          className="z-10 flex h-[72px] w-[72px] items-center justify-center rounded-full border border-pink/50 bg-surface text-[26px] font-semibold text-cream shadow-[0_0_30px_rgba(247,168,216,0.12)]"
          initial={{ x: -150, opacity: 0, scale: 0.6 }}
          animate={{ x: -30, opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 18 }}
        >
          S
        </motion.div>
        <motion.div
          className="flex h-[72px] w-[72px] items-center justify-center rounded-full border border-pink/50 bg-surface text-[26px] font-semibold text-cream"
          initial={{ x: 150, opacity: 0, scale: 0.6 }}
          animate={{ x: 30, opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 18 }}
        >
          N
        </motion.div>
      </div>

      <motion.p
        className="mt-9 text-[11px] font-medium uppercase tracking-[0.46em] text-mute"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55, duration: 0.4, ease: 'easeOut' }}
      >
        вместе
      </motion.p>
    </motion.div>
  )
}
