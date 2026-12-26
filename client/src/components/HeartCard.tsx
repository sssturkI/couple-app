import { motion, useAnimationControls } from 'motion/react'
import { useCallback, useRef, useState } from 'react'
import { daysTogether, fromKey, MONTHS_GEN } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { useAppData } from '../lib/store'

const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'

const STICKERS = ['❤', '✦', '💗', '✧', '💖', '♡'] as const
const STICKER_PATHS = [
  { dx: -84, dy: -132, rot: -38 },
  { dx: -46, dy: -162, rot: -16 },
  { dx: 6, dy: -172, rot: 8 },
  { dx: 54, dy: -152, rot: 26 },
  { dx: 88, dy: -118, rot: 44 },
  { dx: -14, dy: -146, rot: -2 },
] as const

/**
 * Зона А. Карточка «N дней вместе» с живым сердцем:
 * Lub-Dub-удар (1.0 → 1.24 / 0.95 / 1.16 → пружина), заливка розовым градиентом
 * на 1.2 с, ripple-кольца, взлетающие мини-стикеры, вдавливание карточки
 * и бегущий по рамке розовый блик (shimmer).
 */
export function HeartCard() {
  const { profile } = useAppData()
  const days = daysTogether(profile.startDate)
  const start = fromKey(profile.startDate)

  const heart = useAnimationControls()
  const fill = useAnimationControls()
  const [burst, setBurst] = useState(0)
  const [pressed, setPressed] = useState(false)
  const beating = useRef(false)

  const beat = useCallback(async () => {
    if (beating.current) return
    beating.current = true
    setPressed(true)
    haptic([26, 70, 20]) // короткая вибрация в ритме удара
    setBurst((b) => b + 1)

    // сердце заливается градиентом и мягко светится
    void fill.start({
      opacity: 1,
      scale: 1,
      transition: { type: 'spring', stiffness: 240, damping: 19 },
    })

    // Lub-Dub: резкий удар → откат → второй удар → пружинное затухание
    await heart.start({ scale: 1.24, transition: { duration: 0.11, ease: 'easeOut' } })
    await heart.start({ scale: 0.95, transition: { duration: 0.09, ease: 'easeIn' } })
    await heart.start({ scale: 1.16, transition: { duration: 0.1, ease: 'easeOut' } })
    await heart.start({ scale: 1, transition: { type: 'spring', stiffness: 170, damping: 12 } })

    // заливка держится ~1.2 с от начала удара и плавно уходит обратно в контур
    await fill.start({
      opacity: 0,
      scale: 1.07,
      transition: { duration: 0.55, ease: 'easeOut', delay: 0.72 },
    })
    setPressed(false)
    beating.current = false
  }, [heart, fill])

  return (
    <motion.section
      role="button"
      tabIndex={0}
      aria-label={`${days} дней вместе — ударить сердцем`}
      className="card relative cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-pink/60"
      whileTap={{ scale: 0.985 }}
      onPointerDown={(e) => {
        e.preventDefault()
        void beat()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          void beat()
        }
      }}
    >
      {/* бегущий по рамке розовой блик — виден при нажатии */}
      <motion.div
        className="shimmer-ring pointer-events-none absolute inset-0 z-0 rounded-[24px]"
        animate={{ opacity: pressed ? 0.95 : 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        aria-hidden
      >
        <div className="shimmer-grad" />
      </motion.div>

      <div className="relative z-10 flex items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-mute">Вместе</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <motion.span
              key={days}
              className="bg-gradient-to-br from-pink to-pinkhot bg-clip-text text-[52px] font-bold leading-none tabular-nums text-transparent"
              initial={{ scale: 0.94, opacity: 0.6 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            >
              {days}
            </motion.span>
            <span className="text-[15px] text-mute">дней</span>
          </div>
          <p className="mt-2.5 text-[12.5px] text-mute">
            с {start.getDate()} {MONTHS_GEN[start.getMonth()].toLowerCase()}{' '}
            {start.getFullYear()} года
          </p>
        </div>

        {/* живое сердце */}
        <div className="relative h-[104px] w-[104px] shrink-0" aria-hidden>
          {/* дыхание в покое — сердце всегда чуть-чуть живое */}
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            animate={{ scale: [1, 1.045, 1] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <motion.div animate={heart} className="relative h-full w-full">
              {/* контур */}
              <svg viewBox="0 0 24 24" className="h-full w-full">
                <defs>
                  <linearGradient id="heartGradient" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#F7A8D8" />
                    <stop offset="100%" stopColor="#FF7AC6" />
                  </linearGradient>
                </defs>
                <path
                  d={HEART_PATH}
                  fill="none"
                  stroke="#F7A8D8"
                  strokeWidth={1.1}
                  strokeOpacity={0.9}
                />
              </svg>
              {/* заливка градиентом со свечением */}
              <motion.div
                className="absolute inset-0"
                initial={{ opacity: 0, scale: 0.55 }}
                animate={fill}
                style={{ filter: 'drop-shadow(0 0 16px rgba(247, 168, 216, 0.55))' }}
              >
                <svg viewBox="0 0 24 24" className="h-full w-full">
                  <path d={HEART_PATH} fill="url(#heartGradient)" />
                </svg>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* разовый пакет эффектов: ripple-кольца + мини-стикеры */}
          {burst > 0 && (
            <div key={burst} className="pointer-events-none absolute inset-0">
              <motion.span
                className="absolute left-1/2 top-1/2 -ml-8 -mt-8 h-16 w-16 rounded-full border-2 border-pink/70"
                initial={{ scale: 0.35, opacity: 0.85 }}
                animate={{ scale: 2.3, opacity: 0 }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              />
              <motion.span
                className="absolute left-1/2 top-1/2 -ml-8 -mt-8 h-16 w-16 rounded-full border border-pinkhot/60"
                initial={{ scale: 0.3, opacity: 0.7 }}
                animate={{ scale: 2.9, opacity: 0 }}
                transition={{ duration: 0.8, ease: 'easeOut', delay: 0.12 }}
              />
              {STICKER_PATHS.map((path, i) => (
                <motion.span
                  key={i}
                  className={`absolute left-1/2 top-1/2 -ml-2 -mt-3 text-[17px] leading-none ${
                    i % 2 === 0 ? 'text-pink' : 'text-pinkhot'
                  }`}
                  initial={{ x: 0, y: 0, scale: 0.3, opacity: 0, rotate: 0 }}
                  animate={{
                    x: [0, path.dx * 0.55, path.dx],
                    y: [0, path.dy, path.dy + 46],
                    scale: [0.3, 1, 0.55],
                    opacity: [0, 1, 0],
                    rotate: path.rot,
                  }}
                  transition={{ duration: 0.95, times: [0, 0.42, 1], ease: 'easeOut', delay: 0.04 * i }}
                >
                  {STICKERS[i]}
                </motion.span>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.section>
  )
}
