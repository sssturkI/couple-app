import { animate, AnimatePresence, motion, useMotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { HeartHandshake, Home, LayoutGrid, UserRound } from 'lucide-react'
import { haptic } from '../lib/haptics'

export type TabId = 'home' | 'catalog' | 'partner' | 'profile'

const TABS = [
  { id: 'home', label: 'Главная', Icon: Home },
  { id: 'catalog', label: 'Каталог', Icon: LayoutGrid },
  { id: 'partner', label: 'Партнёр', Icon: HeartHandshake },
  { id: 'profile', label: 'Профиль', Icon: UserRound },
] as const

const PILL_W = 62
const PILL_H = 40

/**
 * Парящий островок навигации (Apple-style Floating Pill):
 * по центру нижней части экрана, `rounded-full`, матовый #1F191C,
 * глубокая тень без стекла. Розовая капсула #F7A8D8 перетекает между
 * вкладками (layoutId + пружина 350/28); Press & Scrub — при зажатии
 * и ведении вдоль островка капсула приподнимается (scale 1.05) и
 * скользит за курсором, переключая вкладки на лету. При открытых
 * вложенных экранах островок уезжает вниз (y: 100, opacity: 0).
 * Всё — на Pointer Events: мышь и палец работают одинаково.
 */
export function FloatingNavBar({
  active,
  onChange,
  hidden,
}: {
  active: TabId
  onChange: (id: TabId) => void
  /** вложенный экран открыт → островок прячется */
  hidden: boolean
}) {
  const barRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const pillX = useMotionValue(-999)
  const [dragging, setDragging] = useState(false)
  const press = useRef<{ x: number; moved: boolean } | null>(null)

  // актуальные значения для обработчиков, живущих вне рендера
  const activeRef = useRef(active)
  const draggingRef = useRef(dragging)
  const hiddenRef = useRef(hidden)
  useEffect(() => {
    activeRef.current = active
    draggingRef.current = dragging
    hiddenRef.current = hidden
  }, [active, dragging, hidden])

  /** Центр вкладки (px от левого края островка). */
  const centerOf = (id: TabId): number => {
    const i = TABS.findIndex((t) => t.id === id)
    const el = tabRefs.current[i]
    const bar = barRef.current
    if (!el || !bar) return i * ((bar?.clientWidth ?? 320) / TABS.length) + PILL_W / 2
    return el.getBoundingClientRect().left - bar.getBoundingClientRect().left + el.offsetWidth / 2
  }

  const snapPillTo = (id: TabId) => {
    animate(pillX, centerOf(id) - PILL_W / 2, {
      type: 'spring',
      stiffness: 350,
      damping: 28,
    })
  }

  // первый рендер — ставим капсулу мгновенно, без анимации
  const mounted = useRef(false)
  useLayoutEffect(() => {
    const target = centerOf(active) - PILL_W / 2
    if (!mounted.current) {
      mounted.current = true
      pillX.jump(target)
      return
    }
    if (draggingRef.current) return
    snapPillTo(active)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, dragging, pillX])

  // при изменении размеров окна пересчитываем позицию капсулы
  useEffect(() => {
    const onResize = () => {
      if (!draggingRef.current) pillX.jump(centerOf(activeRef.current) - PILL_W / 2)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [pillX])

  const tabAt = (clientX: number): number => {
    const bar = barRef.current?.getBoundingClientRect()
    if (!bar) return 0
    const col = (clientX - bar.left) / (bar.width / TABS.length)
    return Math.min(TABS.length - 1, Math.max(0, Math.floor(col)))
  }

  /* ── Pointer Events: тап и Press & Scrub по всему островку ── */
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    barRef.current?.setPointerCapture(e.pointerId)
    press.current = { x: e.clientX, moved: false }
    const i = tabAt(e.clientX)
    if (TABS[i].id !== active) {
      onChange(TABS[i].id)
      haptic(6)
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = press.current
    if (!p) return
    const dx = e.clientX - p.x
    if (!p.moved && Math.abs(dx) > 5) {
      p.moved = true
      setDragging(true)
    }
    if (p.moved) {
      const bar = barRef.current?.getBoundingClientRect()
      if (!bar) return
      // капсула скользит прямо за координатой X (с лёгким пружинным догоном)
      const px = Math.min(bar.width - PILL_W / 2, Math.max(PILL_W / 2, e.clientX - bar.left))
      animate(pillX, px - PILL_W / 2, { type: 'spring', stiffness: 500, damping: 40 })
      const i = tabAt(e.clientX)
      if (TABS[i].id !== active) {
        onChange(TABS[i].id)
        haptic(6)
      }
    }
  }

  const endPress = () => {
    press.current = null
    setDragging(false) // эффект доведёт капсулу до активной вкладки
  }

  return (
    <AnimatePresence>
      {!hidden && (
        <motion.nav
          ref={barRef}
          aria-label="Основная навигация"
          className="fixed bottom-5 left-1/2 z-40 flex w-fit max-w-[92vw] -translate-x-1/2 select-none items-center rounded-full border border-line bg-surface px-1.5"
          style={{
            height: 60,
            boxShadow: '0 16px 36px rgba(0, 0, 0, 0.55)',
            touchAction: 'none',
          }}
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1, x: '-50%' }}
          exit={{ y: 100, opacity: 0, x: '-50%' }}
          transition={{ type: 'spring', stiffness: 350, damping: 28 }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPress}
          onPointerCancel={endPress}
        >
          {/* розовая капсула, перетекающая между вкладками */}
          <motion.div
            layoutId="floatingNavPill"
            aria-hidden
            className="pointer-events-none absolute top-[10px] rounded-full bg-pink"
            style={{
              x: pillX,
              width: PILL_W,
              height: PILL_H,
              boxShadow: dragging
                ? '0 10px 28px rgba(247,168,216,0.45)'
                : '0 6px 20px rgba(247,168,216,0.3)',
            }}
            initial={false}
            animate={{ scale: dragging ? 1.05 : 1 }}
            transition={{ type: 'spring', stiffness: 350, damping: 28 }}
          />

          {TABS.map(({ id, label, Icon }, i) => {
            const isActive = id === active
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[i] = el
                }}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onChange(id)}
                className="relative z-10 flex w-[68px] cursor-pointer flex-col items-center gap-[2px] bg-transparent py-0 pt-[8px] outline-none"
              >
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2.2 : 1.8}
                  className={isActive ? 'text-ink' : 'text-mute'}
                  style={{ transition: 'color 0.2s ease' }}
                />
                <span
                  className={`text-[10px] font-medium ${isActive ? 'text-ink' : 'text-mute'}`}
                  style={{ transition: 'color 0.2s ease' }}
                >
                  {label}
                </span>
              </button>
            )
          })}
        </motion.nav>
      )}
    </AnimatePresence>
  )
}
