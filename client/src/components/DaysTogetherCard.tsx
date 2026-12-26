import { useRef, useState, type CSSProperties } from 'react'
import { Heart } from 'lucide-react'

// ============================================================
// Карточка «N дней вместе» (по макету Figma).
//
// При тапе: упругий «пружинный» отклик карточки, свечение
// розовой рамки, «удар сердца» большой иконки и вылет
// разноцветных сердечек.
//
// Счётчик считается от даты начала отношений, поэтому
// каждый новый день прибавляется автоматически.
// ============================================================

interface HeartParticle {
  id: number
  /** позиция по горизонтали, % */
  x: number
  size: number
  delay: number
  duration: number
  /** смещение влево/вправо при взлёте, px */
  drift: number
  /** поворот, deg */
  rot: number
  opacity: number
}

let particleSeq = 0

export default function DaysTogetherCard({ days }: { days: number }) {
  const [particles, setParticles] = useState<HeartParticle[]>([])
  const [pulsing, setPulsing] = useState(false)
  const [beatKey, setBeatKey] = useState(0)
  const timers = useRef<number[]>([])

  function handleTap() {
    // пружинный отклик карточки + свечение рамки (повторный тап перезапускает)
    setPulsing(false)
    requestAnimationFrame(() => setPulsing(true))
    const t1 = window.setTimeout(() => setPulsing(false), 750)

    // «удар сердца» большой иконки (перевешиваем key)
    setBeatKey((k) => k + 1)
    const t2 = window.setTimeout(() => setBeatKey(0), 800)

    // вылет сердечек
    const batch: HeartParticle[] = Array.from({ length: 12 }, () => ({
      id: ++particleSeq,
      x: 5 + Math.random() * 88,
      size: 10 + Math.random() * 14,
      delay: Math.random() * 0.3,
      duration: 1.1 + Math.random() * 0.9,
      drift: Math.round((Math.random() * 2 - 1) * 46),
      rot: Math.round((Math.random() * 2 - 1) * 24),
      opacity: 0.55 + Math.random() * 0.45,
    }))
    setParticles((prev) => [...prev, ...batch])
    const t3 = window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !batch.some((b) => b.id === p.id)))
    }, 2400)

    timers.current.push(t1, t2, t3)
  }

  return (
    <button
      onClick={handleTap}
      aria-label={`${days} дней вместе`}
      className={[
        'relative block h-[150px] w-full select-none rounded-[20px] border-[7px] border-pink bg-ink text-left',
        pulsing ? 'anim-glow-pulse' : '',
      ].join(' ')}
    >
      {/* контент карточки (пружинный отклик — отдельный слой, чтобы не конфликтовать со свечением) */}
      <span
        key={pulsing ? 'pop' : 'idle'}
        className={`flex h-full items-center ${pulsing ? 'anim-card-pop' : ''}`}
      >
        <span className="flex h-full flex-1 flex-col justify-center pl-6">
          <span className="text-[62px] font-light leading-none tracking-tight">{days}</span>
          <span className="mt-1.5 text-[16px] font-normal text-white/75">дней вместе</span>
        </span>
        <Heart
          key={beatKey}
          className={beatKey > 0 ? 'anim-heart-beat mr-8 shrink-0 text-pink' : 'mr-8 shrink-0 text-pink'}
          size={86}
          strokeWidth={3}
          fill={beatKey > 0 ? 'currentColor' : 'none'}
        />
      </span>

      {/* вылетающие сердечки */}
      <span className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
        {particles.map((p) => (
          <Heart
            key={p.id}
            className="anim-float-heart absolute bottom-8 text-pink"
            style={
              {
                left: `${p.x}%`,
                width: p.size,
                height: p.size,
                opacity: p.opacity,
                animationDelay: `${p.delay}s`,
                '--dur': `${p.duration}s`,
                '--drift': `${p.drift}px`,
                '--rot': `${p.rot}deg`,
              } as CSSProperties
            }
            fill="currentColor"
            strokeWidth={0}
          />
        ))}
      </span>
    </button>
  )
}
