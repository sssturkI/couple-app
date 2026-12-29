import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { useRef } from 'react'
import { FADE, SPRING } from '../lib/motion'

/**
 * Нижняя шторка (sheet) тактильного типа:
 *  - выезжает снизу с мягкой инерцией (пружина);
 *  - закрывается свайпом вниз за верхний язычок через Pointer Events —
 *    одинаково плавно мышью на Linux и пальцем на Android;
 *  - контент скроллится внутри, футер прижат к низу с safe-area.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  zIndex = 70,
}: {
  open: boolean
  onClose: () => void
  title?: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  zIndex?: number
}) {
  const dragY = useMotionValue(0)
  const dragging = useRef(false)
  const startY = useRef(0)
  /* Последние точки жеста — скорость берём по хвосту, как в нативных
     шторках: медленное протаскивание не закрывает, резкий флик — да. */
  const trail = useRef<{ y: number; t: number }[]>([])

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    try {
      // Захват указателя: жест не теряется при уходе с язычка.
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // указатель уже неактивен (синтетические события) — жест всё равно работает
    }
    dragging.current = true
    startY.current = event.clientY
    trail.current = [{ y: event.clientY, t: performance.now() }]
    dragY.set(0)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    const dy = event.clientY - startY.current
    dragY.set(Math.max(0, dy))
    const now = performance.now()
    trail.current.push({ y: event.clientY, t: now })
    // держим только последние ~120 мс пути
    while (trail.current.length > 2 && now - trail.current[0].t > 120) {
      trail.current.shift()
    }
  }

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    dragging.current = false
    const dy = event.clientY - startY.current
    const last = { y: event.clientY, t: performance.now() }
    const first = trail.current[0] ?? last
    const dt = Math.max(1, last.t - first.t)
    const velocity = (last.y - first.y) / dt
    if (dy > 90 || velocity > 0.8) {
      // Шторка остаётся на месте смещения — exit-анимация довезёт её вниз.
      onClose()
      return
    }
    animate(dragY, 0, SPRING)
  }

  const onPointerCancel = () => {
    dragging.current = false
    animate(dragY, 0, SPRING)
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="sheet-dim"
            className="absolute inset-0 bg-black/55"
            style={{ zIndex }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE}
            onClick={onClose}
          />
          <motion.div
            key="sheet-panel"
            className="absolute inset-x-0 bottom-0"
            style={{ zIndex: zIndex + 1 }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={SPRING}
          >
            <motion.div
              style={{ y: dragY }}
              className="overflow-hidden rounded-t-[28px] border-t border-line bg-raised shadow-[0_-18px_50px_rgba(0,0,0,0.45)]"
            >
              {/* язычок: только за него шторка тянется вниз */}
              <div
                className="touch-none cursor-grab px-4 pb-1 pt-3 active:cursor-grabbing"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={onPointerCancel}
              >
                <div className="mx-auto h-1 w-10 rounded-full bg-line" />
              </div>

              <div className="max-h-[calc(86dvh-20px)] overflow-y-auto overscroll-contain px-4 pb-2">
                {title && (
                  <div className="px-1 pb-3 pt-2">
                    <h2 className="text-[17px] font-semibold tracking-tight text-cream">{title}</h2>
                    {subtitle && <p className="mt-0.5 text-[12px] text-mute">{subtitle}</p>}
                  </div>
                )}
                {children}
              </div>

              {footer && (
                <div className="border-t border-line/60 px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3">
                  {footer}
                </div>
              )}
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
