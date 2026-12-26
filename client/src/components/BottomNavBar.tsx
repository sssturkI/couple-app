import { animate, motion, useMotionValue } from 'motion/react'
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

const PILL_W = 60
const PILL_H = 36

/**
 * Зона В. Нижняя навигация уровня Apple HIG: плотная матовая панель #1C171A
 * с верхней границей 1px #2B2328. Розовая капсула #F7A8D8 физически перетекает
 * между вкладками (layoutId + пружина 380/28); при зажатии и ведении пальца
 * капсула приподнимается (scale 1.06) и скользит за координатой X, переключая
 * вкладки на лету и инвертируя цвет активной иконки в #161214.
 */
export function BottomNavBar({
  active,
  onChange,
}: {
  active: TabId
  onChange: (id: TabId) => void
}) {
  const barRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const pillX = useMotionValue(-999)
  const [dragging, setDragging] = useState(false)
  const press = useRef<{ x: number; moved: boolean } | null>(null)

  // актуальные значения для обработчиков resize без пересоздания подписки
  const activeRef = useRef(active)
  const draggingRef = useRef(dragging)
  useEffect(() => {
    activeRef.current = active
    draggingRef.current = dragging
  }, [active, dragging])

  /** Центр вкладки (px от левого края панели). */
  const centerOf = (id: TabId): number => {
    const i = TABS.findIndex((t) => t.id === id)
    const el = tabRefs.current[i]
    const bar = barRef.current
    if (!el || !bar) return i * (bar?.clientWidth ?? 320) / TABS.length + PILL_W / 2
    return el.getBoundingClientRect().left - bar.getBoundingClientRect().left + el.offsetWidth / 2
  }

  const snapPillTo = (id: TabId) => {
    animate(pillX, centerOf(id) - PILL_W / 2, {
      type: 'spring',
      stiffness: 380,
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

  /* ── Pointer Events: тап и перетаскивание капсулы по всей панели ── */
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
    <nav
      ref={barRef}
      aria-label="Основная навигация"
      className="relative z-30 select-none border-t border-line bg-bar px-2 pb-[calc(env(safe-area-inset-bottom)+6px)] pt-2"
      style={{ touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPress}
      onPointerCancel={endPress}
    >
      {/* розовая капсула, перетекающая между вкладками */}
      <motion.div
        layoutId="activeNavPill"
        aria-hidden
        className="pointer-events-none absolute top-[6px] rounded-full bg-pink"
        style={{
          x: pillX,
          width: PILL_W,
          height: PILL_H,
          boxShadow: dragging ? '0 10px 28px rgba(247,168,216,0.45)' : '0 6px 20px rgba(247,168,216,0.3)',
        }}
        initial={false}
        animate={{ scale: dragging ? 1.06 : 1, y: dragging ? -3 : 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      />

      <div className="flex">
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
              className="relative z-10 flex flex-1 cursor-pointer flex-col items-center gap-[3px] bg-transparent pb-1.5 pt-[6px] outline-none"
            >
              <Icon
                size={21}
                strokeWidth={isActive ? 2.2 : 1.8}
                className={isActive ? 'text-ink' : 'text-mute'}
                style={{ transition: 'color 0.2s ease' }}
              />
              <span
                className={`text-[10px] font-medium ${isActive ? 'text-pink' : 'text-mute'}`}
                style={{ transition: 'color 0.2s ease' }}
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
