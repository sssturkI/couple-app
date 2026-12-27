import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue } from 'motion/react'
import { useLenis } from 'lenis/react'
import { createPortal } from 'react-dom'
import { useCallback, useEffect, useRef, useState } from 'react'
import { daysInMonth, MONTHS_GEN, MONTHS_NOM, toDateKey, todayKey } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { MOODS } from '../lib/moods'
import { setMood as storeSetMood, useAppData, type Mood } from '../lib/store'
import { CardTitle } from './CardTitle'

/* Геометрия карусели */
const SLOT = 58 // шаг между кружками, px
const BUBBLE = 46 // диаметр кружка
const LIFT = 36 // высота арки (центр выше краёв)
const VIS = 168 // радиус видимой части арки, px
const HOLD_MS = 220 // задержка зажатия до открытия пикера
/* Геометрия капсулы пикера */
const CAP_W = 60
const CAP_SLOT = 52
const MORE_H = 34 // высота зоны «Ещё ↓» внутри капсулы
const EMOJI_H = MOODS.length * CAP_SLOT + 18 // часть капсулы с 5 эмодзи
const CAP_H = EMOJI_H + MORE_H // полная высота капсулы

/** Текущий месяц фиксируется на время жизни экрана (как разворот в бумажном календаре). */
const NOW = new Date()
const YEAR = NOW.getFullYear()
const MONTH_INDEX = NOW.getMonth()
const DAYS_IN_MONTH = daysInMonth(YEAR, MONTH_INDEX) // 28–31, определяется автоматически
const TODAY_DATE = NOW.getDate()

/** Знаковое расстояние до центра на «кольце» длины total: [-total/2, total/2). */
function wrapDist(raw: number, total: number): number {
  const half = total / 2
  return (((raw % total) + total + half) % total) - half
}

interface PressState {
  pointerId: number
  dayIndex: number // 0-based
  startX: number
  startY: number
  baseX: number // значение x карусели в момент нажатия
  mode: 'press' | 'drag'
  rect: DOMRect // положение нажатого кружка в окне
}

interface PickerState {
  dayIndex: number
  rect: DOMRect
  sel: number // -1 — ничего не выбрано
  /** вытягивание вниз за последний эмодзи: px за предел капсулы */
  pull: number
}

/* порог вытягивания зоны «Ещё ↓», px */
const PULL_MORE = 35

/** Один день на дуге: позиция, масштаб и прозрачность живут в MotionValues — без ре-рендера. */
function DayBubble({
  index,
  total,
  x,
  isToday,
  mood,
  previewEmoji,
}: {
  index: number
  total: number
  x: MotionValue<number>
  isToday: boolean
  mood: Mood | undefined
  previewEmoji: string | null
}) {
  // знаковое смещение кружка от центра (с бесшовным переходом через край)
  const dist = useTransform(x, (v) => wrapDist(index * SLOT - v, total))
  const y = useTransform(dist, (d) => -LIFT * Math.cos((Math.min(Math.abs(d) / VIS, 1) * Math.PI) / 2))
  const scale = useTransform(dist, (d) => 1.15 - 0.38 * Math.min(Math.abs(d) / VIS, 1))
  const opacity = useTransform(dist, (d) => 1 - 0.62 * Math.min(Math.abs(d) / VIS, 1) ** 2)
  const zIndex = useTransform(dist, (d) => 30 - Math.min(Math.round(Math.abs(d)), 30))

  return (
    <motion.div
      data-day={index}
      className={`absolute left-1/2 top-[36px] flex items-center justify-center rounded-full border ${
        isToday ? 'border-pink/75 bg-pink/10' : 'border-line bg-surface2'
      }`}
      style={{
        x: dist,
        y,
        scale,
        opacity,
        zIndex,
        width: BUBBLE,
        height: BUBBLE,
        marginLeft: -BUBBLE / 2,
      }}
    >
      {mood !== undefined ? (
        <motion.span
          key={mood}
          className="text-[19px] leading-none"
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 20 }}
        >
          {MOODS[mood].emoji}
        </motion.span>
      ) : (
        <span
          className={`text-[13px] font-medium tabular-nums ${isToday ? 'text-pink' : 'text-cream/75'}`}
        >
          {index + 1}
        </span>
      )}

      {/* живое превью выбора: эмодзи парит над нажатым кружком, чтобы палец не мешал */}
      {previewEmoji && (
        <motion.span
          className="pointer-events-none absolute -top-8 text-[20px] leading-none"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        >
          {previewEmoji}
        </motion.span>
      )}
    </motion.div>
  )
}

/**
 * Зона Б. Бесконечная арочная карусель «Настроение»:
 * дни месяца (28–31, определяется автоматически) выстроены по дуге — центральный
 * кружок выше и крупнее; карусель зациклена, с инерцией и магнитной доводкой.
 * Зажатие кружка (>220 мс) открывает вертикальную капсулу с 5 эмодзи:
 * ведя палец вверх-вниз, выбираем настроение (активный эмодзи «магнитится»,
 * увеличивается и уходит вбок — эффект лупы); отпускание фиксирует выбор.
 */
export function MoodCarousel({ onOpenDetail }: { onOpenDetail: (dateKey: string) => void }) {
  const data = useAppData()
  const lenis = useLenis()

  const total = DAYS_IN_MONTH * SLOT
  const x = useMotionValue((TODAY_DATE - 1) * SLOT)
  const [centerDay, setCenterDay] = useState(TODAY_DATE) // день в центре дуги
  const [picker, setPicker] = useState<PickerState | null>(null)

  const rootRef = useRef<HTMLDivElement>(null)
  const press = useRef<PressState | null>(null)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const snapTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const snapAnim = useRef<AnimationPlaybackControls | null>(null)
  const touchBlocker = useRef<((e: TouchEvent) => void) | null>(null)

  // актуальное состояние пикера для обработчиков, живущих вне рендера (wheel)
  const pickerRef = useRef<PickerState | null>(null)
  useEffect(() => {
    pickerRef.current = picker
  }, [picker])

  /* день в центре — обновляется редко (только при пересечении шага) */
  useMotionValueEvent(x, 'change', (v) => {
    const idx = ((Math.round(v / SLOT) % DAYS_IN_MONTH) + DAYS_IN_MONTH) % DAYS_IN_MONTH
    setCenterDay((prev) => (prev === idx + 1 ? prev : idx + 1))
  })

  const dateKeyFor = useCallback(
    (dayIndex: number) => toDateKey(new Date(YEAR, MONTH_INDEX, dayIndex + 1)),
    [],
  )

  /* ── блокировка нативного скролла на время «своих» жестов (критично для Android) ── */
  const blockTouch = useCallback(() => {
    if (touchBlocker.current) return
    const block = (e: TouchEvent) => e.preventDefault()
    touchBlocker.current = block
    document.addEventListener('touchmove', block, { passive: false })
  }, [])

  const unblockTouch = useCallback(() => {
    if (!touchBlocker.current) return
    document.removeEventListener('touchmove', touchBlocker.current)
    touchBlocker.current = null
  }, [])

  useEffect(
    () => () => {
      // страховка: не оставляем глобальные перехватчики и остановленный скролл
      if (holdTimer.current) clearTimeout(holdTimer.current)
      if (snapTimer.current) clearTimeout(snapTimer.current)
      snapAnim.current?.stop()
      unblockTouch()
      lenis?.start()
    },
    [lenis, unblockTouch],
  )

  /* ── магнитная доводка ── */
  const snapTo = useCallback(
    (target: number, velocity = 0) => {
      snapAnim.current?.stop()
      snapAnim.current = animate(x, target, {
        type: 'spring',
        stiffness: 240,
        damping: 30,
        velocity,
      })
    },
    [x],
  )

  /* ── открытие пикера по зажатию ── */
  const openPicker = useCallback(
    (p: PressState) => {
      press.current = null
      blockTouch()
      lenis?.stop() // контент под пикером замирает
      haptic(12)
      setPicker({ dayIndex: p.dayIndex, rect: p.rect, sel: -1, pull: 0 })
    },
    [blockTouch, lenis],
  )

  const closePicker = useCallback(
    (commit: boolean) => {
      const current = pickerRef.current
      setPicker(null)
      lenis?.start()
      unblockTouch()
      if (commit && current && current.sel >= 0) {
        storeSetMood(toDateKey(new Date(YEAR, MONTH_INDEX, current.dayIndex + 1)), current.sel as Mood)
        haptic([10, 30, 12])
      }
    },
    [lenis, unblockTouch],
  )

  /* ── Pointer Events: мышь и палец работают одинаково ── */
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (picker) return
    const bubble = (e.target as HTMLElement).closest('[data-day]') as HTMLElement | null
    if (!bubble) return

    e.currentTarget.setPointerCapture(e.pointerId)
    snapAnim.current?.stop()

    const p: PressState = {
      pointerId: e.pointerId,
      dayIndex: Number(bubble.dataset.day),
      startX: e.clientX,
      startY: e.clientY,
      baseX: x.get(),
      mode: 'press',
      rect: bubble.getBoundingClientRect(),
    }
    press.current = p

    if (holdTimer.current) clearTimeout(holdTimer.current)
    holdTimer.current = setTimeout(() => {
      if (press.current === p && p.mode === 'press') openPicker(p)
    }, HOLD_MS)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // режим пикера: вертикальный выбор эмодзи + вытягивание «Ещё ↓»
    if (picker) {
      const capTop = picker.rect.top - CAP_H - 14
      const emojiBottom = capTop + EMOJI_H - 6
      let sel = -1
      let pull = 0
      if (e.clientY <= emojiBottom) {
        sel = Math.min(
          MOODS.length - 1,
          Math.max(0, Math.floor((e.clientY - capTop) / CAP_SLOT)),
        )
      } else {
        // палец ниже эмодзи — тянем зону «Ещё ↓»
        pull = Math.min(84, Math.max(0, e.clientY - emojiBottom))
      }
      if (sel !== picker.sel || pull !== picker.pull) {
        if (sel >= 0 && sel !== picker.sel) haptic(6)
        if (pull >= PULL_MORE && picker.pull < PULL_MORE) haptic(14) // порог пройден
        setPicker({ ...picker, sel, pull })
      }
      return
    }

    const p = press.current
    if (!p) return

    const dx = e.clientX - p.startX
    const dy = e.clientY - p.startY

    if (p.mode === 'press' && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      if (Math.abs(dx) > Math.abs(dy)) {
        // горизонтальный жест — это перетаскивание карусели
        p.mode = 'drag'
        if (holdTimer.current) {
          clearTimeout(holdTimer.current)
          holdTimer.current = null
        }
        blockTouch()
      } else {
        // вертикальный жест — отдаём прокрутке страницы (Lenis)
        if (holdTimer.current) {
          clearTimeout(holdTimer.current)
          holdTimer.current = null
        }
        press.current = null
        return
      }
    }

    if (p.mode === 'drag') x.set(p.baseX + dx)
  }

  const onPointerUp = () => {
    if (picker) {
      // вытягивание «Ещё ↓» пройдено → открываем подробный экран настроения
      if (picker.pull >= PULL_MORE) {
        const key = toDateKey(new Date(YEAR, MONTH_INDEX, picker.dayIndex + 1))
        closePicker(false)
        onOpenDetail(key)
        return
      }
      closePicker(true)
      return
    }
    const p = press.current
    if (!p) return
    if (p.mode === 'drag') {
      const v = x.getVelocity()
      const projected = x.get() + v * 0.16 // инерция: прогноз по скорости
      const target = Math.round(projected / SLOT) * SLOT
      press.current = null
      unblockTouch()
      snapTo(target, v)
    } else {
      // короткий тап — магнитим кружок к центру
      const target = p.dayIndex * SLOT
      press.current = null
      unblockTouch()
      snapTo(target)
    }
  }

  const onPointerCancel = () => {
    if (picker) {
      closePicker(false)
      return
    }
    const p = press.current
    if (!p) return
    press.current = null
    unblockTouch()
    if (p.mode === 'drag') snapTo(Math.round(x.get() / SLOT) * SLOT)
  }

  /* колесо мыши/трекпада по карусели — горизонтальная прокрутка с доводкой */
  useEffect(() => {
    const node = rootRef.current
    if (!node) return
    const onWheel = (e: WheelEvent) => {
      if (pickerRef.current) return
      e.preventDefault()
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX
      snapAnim.current?.stop()
      animate(x, x.get() + delta * 1.05, { duration: 0.08 })
      if (snapTimer.current) clearTimeout(snapTimer.current)
      snapTimer.current = setTimeout(() => snapTo(Math.round(x.get() / SLOT) * SLOT), 140)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [x, snapTo])

  const todayMood = data.moods[todayKey()]
  const preview = picker && picker.sel >= 0 ? MOODS[picker.sel].emoji : null

  return (
    <section className="card card-pad">
      <CardTitle
        title="Настроение"
        right={
          <span className="text-[12px] text-mute">
            {MONTHS_NOM[MONTH_INDEX]} {YEAR}
          </span>
        }
      />
      <div className="mt-1.5 flex items-baseline justify-between gap-3">
        <p className="truncate text-[12.5px] text-mute">
          {todayMood !== undefined
            ? `Сегодня: ${MOODS[todayMood].emoji} ${MOODS[todayMood].label}`
            : 'Зажмите день и выберите настроение'}
        </p>
        <span className="shrink-0 text-[12px] tabular-nums text-pink">
          {centerDay} {MONTHS_GEN[MONTH_INDEX].slice(0, 3)}
        </span>
      </div>

      {/* арка дней (touch-action: pan-y — вертикальный свайп уходит в прокрутку страницы) */}
      <div
        ref={rootRef}
        className="relative mt-2 h-[88px] touch-pan-y select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        {Array.from({ length: DAYS_IN_MONTH }, (_, i) => (
          <DayBubble
            key={i}
            index={i}
            total={total}
            x={x}
            isToday={i + 1 === TODAY_DATE}
            mood={data.moods[dateKeyFor(i)]}
            previewEmoji={picker && picker.dayIndex === i ? preview : null}
          />
        ))}
      </div>

      {/* затемнение и капсула пикера — рисуются поверх всего приложения */}
      {createPortal(
        <AnimatePresence>
          {picker && (
            <>
              <motion.div
                key="dim"
                className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              />
              <motion.div
                key="capsule"
                className="fixed z-[80] flex flex-col items-center rounded-[32px] border border-line bg-bar py-2 shadow-[0_18px_50px_rgba(0,0,0,0.6)]"
                style={{
                  left: picker.rect.left + picker.rect.width / 2 - CAP_W / 2,
                  top: picker.rect.top - CAP_H - 14,
                  width: CAP_W,
                  transformOrigin: 'bottom center',
                }}
                initial={{ opacity: 0, scaleY: 0.18, scaleX: 0.55, y: 16 }}
                animate={{
                  opacity: 1,
                  scaleY: 1,
                  scaleX: 1,
                  y: 0,
                }}
                exit={{ opacity: 0, scaleY: 0.2, scaleX: 0.6, y: 10 }}
                transition={{ type: 'spring', stiffness: 330, damping: 26 }}
              >
                {MOODS.map((m, i) => {
                  const active = picker.sel === i
                  // «эффект лупы»: активный эмодзи уходит в сторону от центра экрана
                  const shift =
                    picker.rect.left + picker.rect.width / 2 > window.innerWidth / 2 ? -30 : 30
                  return (
                    <motion.div
                      key={m.label}
                      className="flex items-center justify-center"
                      style={{ height: CAP_SLOT }}
                      animate={{
                        scale: active ? 1.4 : 0.92,
                        x: active ? shift : 0,
                        opacity: picker.sel < 0 ? 0.85 : active ? 1 : 0.45,
                      }}
                      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                    >
                      <span className="text-[21px] leading-none">{m.emoji}</span>
                    </motion.div>
                  )
                })}

                {/* зона «Ещё ↓»: вытягивание вниз открывает подробный экран */}
                <motion.div
                  className="flex items-center justify-center gap-1"
                  style={{ height: 34, transformOrigin: 'top center' }}
                  animate={{
                    height: 34 + Math.min(picker.pull * 0.6, 50),
                    opacity: picker.pull > 0 ? 1 : 0.65,
                    scale: picker.pull >= PULL_MORE ? 1.12 : 1,
                    color: picker.pull >= PULL_MORE ? '#F7A8D8' : undefined,
                  }}
                  transition={{ type: 'spring', stiffness: 350, damping: 24 }}
                >
                  <span className="text-[10.5px] font-semibold">Ещё</span>
                  <motion.span
                    animate={{ y: picker.pull > 0 ? 2 : [0, 3, 0] }}
                    transition={
                      picker.pull > 0
                        ? { type: 'spring', stiffness: 350, damping: 24 }
                        : { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
                    }
                    className="text-[11px]"
                  >
                    ↓
                  </motion.span>
                </motion.div>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  )
}
