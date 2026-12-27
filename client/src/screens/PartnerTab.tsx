import { AnimatePresence, motion } from 'motion/react'
import {
  CalendarHeart,
  Check,
  ChevronRight,
  CloudOff,
  Heart,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { CardTitle } from '../components/CardTitle'
import { MemoryDiary } from '../components/MemoryDiary'
import { NestedScreen } from '../components/NestedScreen'
import { haptic } from '../lib/haptics'
import { daysTogether, diffInDays, fromKey } from '../lib/dates'
import {
  addSticker,
  moveSticker,
  removeSticker,
  useAppData,
} from '../lib/store'
import { checkHealth, watchOnline, type HealthResult } from '../services/api'

/** Дата фиксируется на время жизни страницы — как в нативном приложении. */
const NOW = new Date()

/* ─────────────────────── быстрые реакции ─────────────────────── */

const REACTIONS = [
  { emoji: '💕', label: 'Думаю о тебе' },
  { emoji: '🤗', label: 'Обнять' },
  { emoji: '🥺', label: 'Соскучилась' },
] as const

/** Чип реакции: нажатие сжимает чип, отпущенная пружина даёт перелёт,
 *  а вверх взлетает стайка мини-сердец. */
function ReactionChip({
  emoji,
  label,
  onFire,
}: {
  emoji: string
  label: string
  onFire: (label: string) => void
}) {
  const [hearts, setHearts] = useState<{ id: number; dx: number; dy: number }[]>([])
  const seq = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fire = () => {
    haptic(10)
    seq.current += 1
    const batch = Array.from({ length: 4 }, (_, i) => ({
      id: seq.current * 10 + i,
      dx: (Math.random() * 2 - 1) * 26,
      dy: -(52 + Math.random() * 22),
    }))
    setHearts((prev) => [...prev, ...batch])
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setHearts([]), 950)
    onFire(label)
  }

  return (
    <motion.button
      type="button"
      onClick={fire}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 500, damping: 16 }}
      className="relative flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface2 px-4 py-2.5 outline-none active:border-pink/60"
    >
      <span className="text-[17px] leading-none">{emoji}</span>
      <span className="whitespace-nowrap text-[12.5px] font-medium text-cream">{label}</span>

      {/* взлетающие мини-сердца */}
      <span className="pointer-events-none absolute inset-x-0 -top-1 flex justify-center">
        {hearts.map((h) => (
          <motion.span
            key={h.id}
            className="absolute text-pink"
            initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 1, 0], x: h.dx, y: h.dy, scale: 1 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          >
            <Heart className="h-3.5 w-3.5 fill-pink" />
          </motion.span>
        ))}
      </span>
    </motion.button>
  )
}

/* ─────────────────────── доска стикеров ─────────────────────── */

/** Один стикер: тащится пальцем (позиция в процентах доски),
 *  короткий тап — выбрать (появится кнопка удаления). */
function Sticker({
  text,
  tone,
  rot,
  x,
  y,
  selected,
  boardRef,
  onSelect,
  onMove,
  onRemove,
}: {
  text: string
  tone: 'pink' | 'cream'
  rot: number
  x: number
  y: number
  selected: boolean
  boardRef: RefObject<HTMLDivElement | null>
  onSelect: () => void
  onMove: (x: number, y: number) => void
  onRemove: () => void
}) {
  const drag = useRef<{ sx: number; sy: number; moved: boolean } | null>(null)
  const [live, setLive] = useState<{ x: number; y: number } | null>(null)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { sx: e.clientX, sy: e.clientY, moved: false }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.sx
    const dy = e.clientY - d.sy
    if (!d.moved && Math.hypot(dx, dy) > 5) d.moved = true
    if (d.moved) setLive({ x: dx, y: dy })
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) {
      onSelect()
      return
    }
    const rect = boardRef.current?.getBoundingClientRect()
    if (rect) {
      const px = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100))
      const py = Math.min(92, Math.max(4, ((e.clientY - rect.top) / rect.height) * 100))
      onMove(Math.round(px * 10) / 10, Math.round(py * 10) / 10)
      haptic(8)
    }
    setLive(null)
  }

  return (
    <div
      className="absolute cursor-grab touch-none select-none active:cursor-grabbing"
      style={{ left: `${x}%`, top: `${y}%` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null
        setLive(null)
      }}
    >
      <motion.div
        animate={{ x: live?.x ?? 0, y: live?.y ?? 0, rotate: rot, scale: live ? 1.06 : 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={`relative rounded-xl px-2.5 py-1.5 text-[12px] font-medium shadow-lg ${
          tone === 'pink' ? 'bg-pink text-ink' : 'bg-[#F5E6D3] text-ink'
        } ${selected ? 'ring-2 ring-pink ring-offset-2 ring-offset-[#241C20]' : ''}`}
        style={{ transformOrigin: 'center' }}
      >
        <span className="whitespace-nowrap">{text}</span>
        {selected && (
          <motion.button
            type="button"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 450, damping: 24 }}
            onClick={(e) => {
              e.stopPropagation()
              onRemove()
            }}
            aria-label="Убрать записку"
            className="absolute -right-2 -top-2 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-ink text-cream outline-none"
          >
            <X className="h-3 w-3" />
          </motion.button>
        )}
      </motion.div>
    </div>
  )
}

/* ─────────────────────── вкладка «Партнёр» ─────────────────────── */

/**
 * Вкладка партнёра: карточка пары с живым счётчиком дней и годовщиной,
 * быстрые реакции со взлетающими сердцами, общий дневник, доска
 * записок-стикеров и вход в тесты для двоих.
 */
export function PartnerTab({
  onOpenSettings,
  onOpenTests,
  onOpenPlanning,
}: {
  onOpenSettings: () => void
  onOpenTests: () => void
  onOpenPlanning: () => void
}) {
  const data = useAppData()
  const { profile } = data
  const partnerName = profile.youAre === 'A' ? profile.partnerB : profile.partnerA
  const together = daysTogether(profile.startDate)

  // ближайшая годовщина (дата начала в будущем)
  const start = fromKey(profile.startDate)
  const now = NOW
  let anniv = new Date(now.getFullYear(), start.getMonth(), start.getDate())
  if (anniv < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    anniv = new Date(now.getFullYear() + 1, start.getMonth(), start.getDate())
  }
  const tillAnniv = diffInDays(anniv, now)

  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => watchOnline(setOnline), [])

  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fireReaction = (label: string) => {
    setToast(label)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 1900)
  }

  // доска
  const boardRef = useRef<HTMLDivElement>(null)
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null)
  const [stickerText, setStickerText] = useState('')

  const addBoardSticker = () => {
    const value = stickerText.trim()
    if (!value) return
    addSticker(value)
    setStickerText('')
    haptic([10, 30, 12])
  }

  return (
    <motion.div
      className="flex flex-col gap-3.5 px-4 pb-32 pt-4"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 28 }}
    >
      {/* заголовок + настройки */}
      <header className="flex items-center justify-between px-1 pt-1">
        <h1 className="text-[22px] font-semibold tracking-tight text-cream">Партнёр</h1>
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={{ type: 'spring', stiffness: 400, damping: 22 }}
          onClick={() => {
            haptic(6)
            onOpenSettings()
          }}
          aria-label="Настройки пары"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-mute outline-none transition-colors hover:text-pink active:border-pink/50"
        >
          <Settings className="h-[18px] w-[18px]" />
        </motion.button>
      </header>

      {/* карточка пары */}
      <section className="rounded-[24px] border-[1.5px] border-pink bg-surface p-4">
        <div className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            <div className="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-pink/40 bg-surface2 text-[19px] font-semibold text-pink">
              {partnerName.trim().slice(0, 1).toUpperCase() || '?'}
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface ${
                online ? 'bg-pink' : 'bg-mute'
              }`}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-semibold text-cream">{partnerName}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-mute">
              {online && (
                <motion.span
                  className="h-1.5 w-1.5 rounded-full bg-pink"
                  animate={{ opacity: [1, 0.35, 1] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
              {online ? (
                <span className="text-pink">В сети</span>
              ) : (
                <span>нет сети — статус неизвестен</span>
              )}
            </p>
          </div>
          <Heart className="h-5 w-5 shrink-0 fill-pink text-pink" />
        </div>

        <div className="mt-3.5 flex items-center justify-center gap-2 rounded-2xl border border-line/70 bg-surface2 py-2.5">
          <Heart className="h-4 w-4 fill-pink text-pink" />
          <span className="text-[13px] font-medium tabular-nums text-cream">
            {together} дней вместе
          </span>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          onClick={() => {
            haptic(6)
            onOpenPlanning()
          }}
          className="group mt-2 flex w-full cursor-pointer items-center justify-between rounded-2xl px-3 py-2.5 text-left outline-none"
        >
          <span className="text-[12.5px] text-mute">
            {tillAnniv === 0 ? 'Годовщина' : 'До годовщины'}
          </span>
          <span className="flex items-center gap-0.5 text-[12.5px] font-medium text-cream">
            {tillAnniv === 0 ? 'сегодня!' : `${tillAnniv} дней`}
            <ChevronRight className="h-4 w-4 text-mute transition-transform group-hover:translate-x-0.5" />
          </span>
        </motion.button>
      </section>

      {/* быстрые реакции */}
      <section className="card card-pad">
        <CardTitle title="Быстрые реакции" />
        <div className="-mx-4 mt-3 flex gap-2.5 overflow-x-auto px-4 pb-1">
          {REACTIONS.map((r) => (
            <ReactionChip key={r.label} {...r} onFire={fireReaction} />
          ))}
        </div>
        <p className="mt-2 text-[11.5px] leading-relaxed text-mute">
          Реакции улетят к {partnerName}, когда подключите сервер пары
        </p>
      </section>

      {/* общий дневник */}
      <MemoryDiary />

      {/* доска записок */}
      <section className="card card-pad">
        <CardTitle
          title="Наша доска"
          right={
            <span className="text-[12px] tabular-nums text-mute">{data.stickers.length}</span>
          }
        />

        <div
          ref={boardRef}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSelectedSticker(null)
          }}
          className="relative mt-3 h-44 touch-none select-none overflow-hidden rounded-2xl border border-line/70 bg-surface2"
        >
          {data.stickers.length === 0 && (
            <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-[12px] leading-relaxed text-mute">
              Оставьте друг другу записку — она останется на доске
            </p>
          )}
          {data.stickers.map((s) => (
            <Sticker
              key={s.id}
              text={s.text}
              tone={s.tone}
              rot={s.rot}
              x={s.x}
              y={s.y}
              selected={selectedSticker === s.id}
              boardRef={boardRef}
              onSelect={() => setSelectedSticker((prev) => (prev === s.id ? null : s.id))}
              onMove={(x, y) => moveSticker(s.id, x, y)}
              onRemove={() => {
                removeSticker(s.id)
                setSelectedSticker(null)
                haptic(10)
              }}
            />
          ))}
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <input
            value={stickerText}
            onChange={(e) => setStickerText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addBoardSticker()}
            maxLength={40}
            placeholder="Новая записка на доску…"
            aria-label="Текст записки"
            className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            onClick={addBoardSticker}
            disabled={!stickerText.trim()}
            aria-label="Прикрепить записку"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-pink text-ink outline-none disabled:opacity-40"
          >
            <Plus className="h-5 w-5" />
          </motion.button>
        </div>
      </section>

      {/* тесты для пары */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 400, damping: 24 }}
        onClick={() => {
          haptic(6)
          onOpenTests()
        }}
        className="card card-pad flex w-full cursor-pointer items-center gap-3 text-left outline-none"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10 text-[18px]">
          💌
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-cream">Тесты для пары</span>
          <span className="block text-[12px] text-mute">
            {data.quizzesDone.length} пройдено · узнайте друг друга ближе
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mute" />
      </motion.button>

      {/* тост реакции */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="pointer-events-none fixed inset-x-0 bottom-[112px] z-40 mx-auto w-fit rounded-full border border-line bg-bar px-4 py-2 text-[12.5px] text-cream shadow-xl"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 350, damping: 28 }}
          >
            «{toast}» — улетит к {partnerName} после подключения сервера
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/* ─────────────────────── настройки пары (сервер) ─────────────────────── */

/** Настройки пары: локальный режим и мост к серверу (GET /api/health). */
export function PartnerSettingsScreen({ onClose }: { onClose: () => void }) {
  const { profile } = useAppData()
  const [online, setOnline] = useState(navigator.onLine)
  const [url, setUrl] = useState(
    () => localStorage.getItem('couple-app:server-url') ?? 'http://localhost:3000',
  )
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<HealthResult | null>(null)

  useEffect(() => watchOnline(setOnline), [])

  const check = async () => {
    setChecking(true)
    setResult(null)
    const saved = url.trim().replace(/\/+$/, '')
    localStorage.setItem('couple-app:server-url', saved)
    const res = await checkHealth(saved)
    setResult(res)
    setChecking(false)
  }

  return (
    <NestedScreen
      title="Настройки пары"
      subtitle="Локальный режим и мост к серверу"
      onClose={onClose}
    >
      {/* пара */}
      <section className="card card-pad">
        <div className="flex items-center justify-center gap-4 py-2">
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-pink/40 bg-surface2 text-[22px] font-semibold text-pink">
              {profile.partnerA.trim().slice(0, 1).toUpperCase() || '?'}
            </div>
            <span className="text-[12.5px] text-cream">{profile.partnerA}</span>
          </div>
          <motion.div
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            className="flex"
          >
            <Heart className="h-5 w-5 fill-pink text-pink" />
          </motion.div>
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-pink/40 bg-surface2 text-[22px] font-semibold text-pink">
              {profile.partnerB.trim().slice(0, 1).toUpperCase() || '?'}
            </div>
            <span className="text-[12.5px] text-cream">{profile.partnerB}</span>
          </div>
        </div>
        <p className="mt-2 text-center text-[11.5px] text-mute">Имена можно изменить в Профиле</p>
      </section>

      {/* соединение с сервером */}
      <section className="card card-pad">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-cream">
          {online ? (
            <Wifi className="h-4 w-4 text-pink" />
          ) : (
            <CloudOff className="h-4 w-4 text-mute" />
          )}
          Сервер пары
        </h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-mute">
          Поднимите server/ (npm run dev) и проверьте соединение — приложение само
          перейдёт в общий режим, когда синхронизация будет готова.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void check()}
            placeholder="http://localhost:3000"
            aria-label="Адрес сервера"
            spellCheck={false}
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 400, damping: 24 }}
            onClick={() => void check()}
            disabled={checking}
            className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-pink px-3.5 text-[12.5px] font-semibold text-ink outline-none disabled:opacity-50"
          >
            <motion.span
              animate={checking ? { rotate: 360 } : { rotate: 0 }}
              transition={checking ? { duration: 0.9, repeat: Infinity, ease: 'linear' } : { duration: 0.2 }}
              className="flex"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </motion.span>
            Проверить
          </motion.button>
        </div>

        {result && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-3 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
              result.ok ? 'border-pink/40 bg-pink/10 text-pink' : 'border-line bg-surface2 text-mute'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${result.ok ? 'bg-pink' : 'bg-mute'}`} />
            {result.ok ? (
              <>Сервер на связи · {result.latencyMs} мс — синхронизация появится вместе с API</>
            ) : (
              <>Нет соединения — {result.error}. Приложение продолжает работать офлайн</>
            )}
          </motion.div>
        )}
      </section>

      {/* что даст синхронизация */}
      <section className="card card-pad">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-cream">
          <ShieldCheck className="h-4 w-4 text-pink" />
          Что даст подключение сервера
        </h2>
        <ul className="mt-2.5 flex flex-col gap-2">
          {[
            { Icon: Heart, text: 'Общий счётчик дней и настроения на двоих' },
            { Icon: CalendarHeart, text: 'Совместные задачи и записи в дневнике' },
            { Icon: Wifi, text: 'Автосинхронизация при появлении сети' },
          ].map(({ Icon, text }) => (
            <li key={text} className="flex items-center gap-2.5 text-[12.5px] text-cream/85">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-pink/10">
                <Icon className="h-3.5 w-3.5 text-pink" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </section>
    </NestedScreen>
  )
}

/* ─────────────────────── тесты для пары ─────────────────────── */

const TESTS = [
  { id: 'love-lang', emoji: '💬', title: 'Языки любви', desc: 'Как вы выражаете заботу' },
  { id: '5-loves', emoji: '💞', title: 'Пять проявлений любви', desc: 'Что важнее для каждого' },
  { id: '36-questions', emoji: '❓', title: '36 вопросов Арона', desc: 'Классический путь к близости' },
  { id: 'childhood', emoji: '🧸', title: 'Детские воспоминания', desc: 'Что сделало вас вами' },
  { id: 'travel', emoji: '🧳', title: 'Путешествия', desc: 'Мечты и маршруты на двоих' },
  { id: 'music', emoji: '🎧', title: 'Музыка', desc: 'Вкусы и общие треки' },
  { id: 'food', emoji: '🍝', title: 'Еда', desc: 'Предпочтения и привычки' },
  { id: 'dreams', emoji: '🌙', title: 'Мечты и планы', desc: 'Большие цели на двоих' },
  { id: 'movies', emoji: '🎬', title: 'Кино и сериалы', desc: 'Общий список «посмотреть»' },
  { id: 'pets', emoji: '🐾', title: 'Питомцы', desc: 'Отношение к хвостам' },
  { id: 'zodiac', emoji: '✨', title: 'Знаки зодиака', desc: 'Совместимость — и шутки ради' },
  { id: 'cities', emoji: '🏙️', title: 'Города', desc: 'Где жить и куда возвращаться' },
] as const

/** Витрина тестов: пройденные отмечены галочкой, новые придут с сервером. */
export function TestsScreen({ onClose }: { onClose: () => void }) {
  const data = useAppData()
  const done = new Set(data.quizzesDone)

  return (
    <NestedScreen
      title="Тесты для пары"
      subtitle={`${data.quizzesDone.length} из ${TESTS.length} пройдено`}
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        {TESTS.map(({ id, emoji, title, desc }) => {
          const isDone = done.has(id)
          return (
            <motion.div
              key={id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
                isDone ? 'border-pink/30 bg-surface' : 'border-line/70 bg-surface2'
              }`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10 text-[18px]">
                {emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-cream">
                  {title}
                </span>
                <span className="block truncate text-[12px] text-mute">{desc}</span>
              </span>
              {isDone ? (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink/15 text-pink">
                  <Check className="h-4 w-4" strokeWidth={2.4} />
                </span>
              ) : (
                <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[10.5px] font-medium text-mute">
                  ожидает сервера
                </span>
              )}
            </motion.div>
          )
        })}
      </div>
      <p className="px-1 text-[11.5px] leading-relaxed text-mute">
        Прохождение тестов на двоих станет возможным после подключения сервера пары —
        вопросы и результаты будут общими
      </p>
    </NestedScreen>
  )
}
