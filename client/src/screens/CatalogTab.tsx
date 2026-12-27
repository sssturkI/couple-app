import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import {
  Archive,
  CalendarDays,
  CalendarPlus,
  Check,
  ChefHat,
  ListChecks,
  ListPlus,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Ticket,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { haptic } from '../lib/haptics'
import { diffInDays, fromKey, todayKey } from '../lib/dates'
import {
  addEvent,
  addExpense,
  addListItem,
  addNote,
  addRecipe,
  doneRoom,
  removeEvent,
  removeExpense,
  removeListItem,
  removeNote,
  removeRecipe,
  toggleListItem,
  toggleTodo,
  useAppData,
} from '../lib/store'

/* ───────────────────────── общие мелочи ───────────────────────── */

export type CategoryId =
  | 'budget'
  | 'lists'
  | 'notes'
  | 'cleaning'
  | 'planning'
  | 'recipes'
  | 'ideas'
  | 'archive'
  | 'add-menu'

export interface OpenOptions {
  autoAdd?: boolean
}

/** Русская плюрализация: plural(3, ['день', 'дня', 'дней']). */
function plural(n: number, forms: [string, string, string]): string {
  const d10 = n % 10
  const d100 = n % 100
  if (d10 === 1 && d100 !== 11) return forms[0]
  if (d10 >= 2 && d10 <= 4 && (d100 < 10 || d100 >= 20)) return forms[1]
  return forms[2]
}

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']

/** Дата фиксируется на время жизни страницы — как в нативном приложении. */
const NOW = new Date()
const TODAY_KEY = todayKey()

const money = (n: number) => `${new Intl.NumberFormat('ru-RU').format(n)} ₽`

/** Автофокус на поле ввода, когда экран открыт через «+» (быстрое создание). */
function useAutoAdd(enabled: boolean) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (enabled) ref.current?.focus()
  }, [enabled])
  return ref
}

/* ═══════════════════════ вкладка «Каталог» ═══════════════════════ */

const grid: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
}

const cardV: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 320, damping: 26 } },
}

/**
 * Вкладка «Каталог»: bento-сетка разделов общей жизни пары с живыми
 * подписями из стора (копилка, очереди, счётчики), поиск по разделам
 * и розовая FAB-кнопка быстрого добавления.
 */
export function CatalogTab({
  onOpen,
}: {
  onOpen: (id: CategoryId, opts?: OpenOptions) => void
}) {
  const data = useAppData()
  const [q, setQ] = useState('')

  const doneLists = data.lists.filter((l) => l.done).length
  const nearest = useMemo(
    () =>
      [...data.events]
        .filter((e) => diffInDays(fromKey(e.dateKey), NOW) >= 0)
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey))[0],
    [data.events],
  )
  const nearestDays = nearest ? diffInDays(fromKey(nearest.dateKey), NOW) : 0
  const cleaningTurn = data.roomsDone % 2 === 0 ? data.profile.partnerA : data.profile.partnerB
  const currentRoom = data.rooms[data.roomsDone % data.rooms.length]
  const jarPct = Math.min(100, Math.round((data.jar.current / data.jar.goal) * 100))

  const cards: {
    id: Exclude<CategoryId, 'archive' | 'add-menu'>
    title: string
    subtitle: string
    Icon: typeof Wallet
    wide?: boolean
    pink?: boolean
    extra?: React.ReactNode
  }[] = [
    {
      id: 'budget',
      title: 'Бюджет пары',
      subtitle: `Копилка: ${money(data.jar.current)} из ${money(data.jar.goal)}`,
      Icon: Wallet,
      wide: true,
      pink: true,
      extra: (
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-line">
          <motion.div
            className="h-full rounded-full bg-pink"
            initial={{ width: 0 }}
            animate={{ width: `${jarPct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 24 }}
          />
        </div>
      ),
    },
    {
      id: 'lists',
      title: 'Списки',
      subtitle:
        data.lists.length > 0
          ? `${doneLists} из ${data.lists.length} выполнено`
          : 'Пожелания и покупки',
      Icon: ListChecks,
    },
    {
      id: 'notes',
      title: 'Заметки',
      subtitle:
        data.notes.length > 0
          ? `${data.notes.length} ${plural(data.notes.length, ['заметка', 'заметки', 'заметок'])}`
          : 'Кремовые стикеры-мысли',
      Icon: StickyNote,
    },
    {
      id: 'cleaning',
      title: 'Уборка и быт',
      subtitle: `Сегодня очередь: ${cleaningTurn} · комната «${currentRoom}»`,
      Icon: Sparkles,
      wide: true,
      extra: (
        <div className="mt-1 flex gap-1.5">
          {data.rooms.map((r, i) => (
            <span
              key={r}
              className={`h-1.5 flex-1 rounded-full ${
                i === data.roomsDone % data.rooms.length ? 'bg-pink' : 'bg-line'
              }`}
            />
          ))}
        </div>
      ),
    },
    {
      id: 'planning',
      title: 'Планирование',
      subtitle: nearest
        ? `Скоро: ${nearest.title} — через ${nearestDays} ${plural(nearestDays, ['день', 'дня', 'дней'])}`
        : 'Важные даты и события',
      Icon: CalendarDays,
    },
    {
      id: 'recipes',
      title: 'Рецепты',
      subtitle:
        data.recipes.length > 0
          ? `${data.recipes.length} ${plural(data.recipes.length, ['рецепт', 'рецепта', 'рецептов'])} на двоих`
          : 'Готовьте вместе',
      Icon: ChefHat,
    },
    {
      id: 'ideas',
      title: 'Идеи свиданий',
      subtitle: '12 идей — от кино до фотоквеста',
      Icon: Ticket,
    },
  ]

  const visible = cards.filter((c) => c.title.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <>
      <motion.div
        className="flex flex-col gap-3.5 px-4 pb-32 pt-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
      >
        {/* заголовок + архив */}
        <header className="flex items-center justify-between px-1 pt-1">
          <h1 className="text-[22px] font-semibold tracking-tight text-cream">Каталог</h1>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 400, damping: 24 }}
            onClick={() => {
              haptic(6)
              onOpen('archive')
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12px] font-medium text-mute outline-none transition-colors hover:text-pink active:border-pink/50"
          >
            <Archive className="h-3.5 w-3.5" />
            Архив
          </motion.button>
        </header>

        {/* поиск */}
        <label className="flex h-11 shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-surface2 px-4 text-mute transition-colors focus-within:border-pink/50">
          <Search className="h-4 w-4 shrink-0" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Найти раздел…"
            aria-label="Поиск по каталогу"
            className="w-full bg-transparent text-[13.5px] text-cream outline-none placeholder:text-mute/70"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label="Очистить поиск"
              className="shrink-0 cursor-pointer p-0.5 outline-none"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </label>

        {/* bento-сетка разделов */}
        <motion.div variants={grid} initial="hidden" animate="show" className="grid grid-cols-2 gap-3">
          {visible.map(({ id, title, subtitle, Icon, wide, pink, extra }) => (
            <motion.button
              key={id}
              type="button"
              variants={cardV}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 400, damping: 26 }}
              onClick={() => {
                haptic(6)
                onOpen(id)
              }}
              className={`card card-pad flex cursor-pointer flex-col items-start gap-2 text-left outline-none ${
                wide ? 'col-span-2' : ''
              } ${pink ? 'border-pink/60' : ''}`}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink/10">
                <Icon className="h-[18px] w-[18px] text-pink" strokeWidth={1.8} />
              </span>
              <span className="text-[14px] font-semibold text-cream">{title}</span>
              <span className="text-[12px] leading-snug text-mute">{subtitle}</span>
              {extra}
            </motion.button>
          ))}

          {visible.length === 0 && (
            <div className="col-span-2 rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-8 text-center text-[12.5px] text-mute">
              Ничего не нашлось — попробуйте другое слово
            </div>
          )}
        </motion.div>
      </motion.div>

      {/* FAB быстрого добавления — в пределах «телефона» на любом экране */}
      <motion.button
        type="button"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 22, delay: 0.12 }}
        whileTap={{ scale: 0.86 }}
        onClick={() => {
          haptic(8)
          onOpen('add-menu')
        }}
        aria-label="Добавить"
        className="fixed bottom-[104px] z-40 flex h-[52px] w-[52px] cursor-pointer items-center justify-center rounded-full bg-pink text-ink shadow-[0_10px_30px_rgba(247,168,216,0.35)] outline-none right-[max(16px,calc(50vw_-_220px_+_16px))]"
      >
        <Plus className="h-6 w-6" strokeWidth={2.2} />
      </motion.button>
    </>
  )
}

/* ═══════════════════════ общий вход оверлеев каталога ═══════════════════════ */

/** Роутер вложенных экранов каталога по идентификатору раздела. */
export function CatalogOverlay({
  id,
  autoAdd,
  onOpen,
  onClose,
}: {
  id: CategoryId
  autoAdd?: boolean
  onOpen: (id: CategoryId, opts?: OpenOptions) => void
  onClose: () => void
}) {
  switch (id) {
    case 'add-menu':
      return <AddMenuSheet onOpen={onOpen} onClose={onClose} />
    case 'budget':
      return <BudgetScreen onClose={onClose} autoAdd={autoAdd} />
    case 'lists':
      return <ListsScreen onClose={onClose} autoAdd={autoAdd} />
    case 'notes':
      return <NotesScreen onClose={onClose} autoAdd={autoAdd} />
    case 'cleaning':
      return <CleaningScreen onClose={onClose} />
    case 'planning':
      return <PlanningScreen onClose={onClose} autoAdd={autoAdd} />
    case 'recipes':
      return <RecipesScreen onClose={onClose} autoAdd={autoAdd} />
    case 'ideas':
      return <IdeasScreen onClose={onClose} />
    case 'archive':
      return <ArchiveScreen onClose={onClose} />
  }
}

/* ─────────────────────── меню быстрого добавления ─────────────────────── */

const ADD_OPTIONS: { id: CategoryId; label: string; Icon: typeof Wallet }[] = [
  { id: 'notes', label: 'Заметка', Icon: StickyNote },
  { id: 'lists', label: 'Пункт списка', Icon: ListPlus },
  { id: 'planning', label: 'Событие', Icon: CalendarPlus },
  { id: 'budget', label: 'Трата', Icon: Wallet },
  { id: 'recipes', label: 'Рецепт', Icon: ChefHat },
]

/** Нижний лист «Что добавить?» — выбираем раздел и попадаем в него
 *  с уже сфокусированным полем ввода. */
function AddMenuSheet({
  onOpen,
  onClose,
}: {
  onOpen: (id: CategoryId, opts?: OpenOptions) => void
  onClose: () => void
}) {
  return (
    <>
      <motion.div
        key="add-dim"
        className="absolute inset-0 z-50 bg-black/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
      />
      <motion.div
        key="add-sheet"
        className="absolute inset-x-0 bottom-0 z-[60] rounded-t-[28px] border-t border-line bg-bar px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.5 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 70 || info.velocity.y > 400) onClose()
        }}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-line" />
        <h3 className="mt-3 px-1 text-[15px] font-semibold text-cream">Что добавить?</h3>
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {ADD_OPTIONS.map(({ id, label, Icon }) => (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.93, opacity: 0.8 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              onClick={() => {
                haptic(8)
                onClose()
                onOpen(id, { autoAdd: true })
              }}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface2 py-3.5 text-cream outline-none active:border-pink/50"
            >
              <Icon className="h-5 w-5 text-pink" strokeWidth={1.8} />
              <span className="text-[11.5px]">{label}</span>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </>
  )
}

/* ─────────────────────── бюджет пары ─────────────────────── */

function BudgetScreen({ onClose, autoAdd }: { onClose: () => void; autoAdd?: boolean }) {
  const { expenses, jar } = useAppData()
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const titleRef = useAutoAdd(Boolean(autoAdd))

  const add = () => {
    const t = title.trim()
    const a = Number(amount.replace(',', '.'))
    if (!t || !Number.isFinite(a) || a === 0) return
    addExpense(t, a)
    setTitle('')
    setAmount('')
    haptic([10, 30, 12])
  }

  const pct = Math.min(100, Math.round((jar.current / jar.goal) * 100))

  return (
    <NestedScreen
      title="Бюджет пары"
      subtitle={`Копилка — ${pct}% от цели`}
      onClose={onClose}
    >
      <section className="card card-pad">
        <CardTitle title="Копилка" right={<span className="text-[12px] text-pink">{pct}%</span>} />
        <p className="mt-3 text-[24px] font-semibold tabular-nums text-cream">
          {money(jar.current)}
          <span className="ml-1.5 text-[13px] font-normal text-mute">из {money(jar.goal)}</span>
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
          <motion.div
            className="h-full rounded-full bg-pink"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 24 }}
          />
        </div>
      </section>

      <section className="card card-pad">
        <CardTitle title="Новая трата" />
        <div className="mt-3 flex gap-2">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            maxLength={40}
            placeholder="На что потратили?"
            aria-label="Название траты"
            className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            inputMode="decimal"
            placeholder="0 ₽"
            aria-label="Сумма"
            className="h-11 w-[88px] shrink-0 rounded-2xl border border-line bg-surface2 px-3.5 text-right text-[13px] tabular-nums text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            onClick={add}
            disabled={!title.trim() || !amount.trim()}
            aria-label="Добавить трату"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-pink text-ink outline-none disabled:opacity-40"
          >
            <Plus className="h-5 w-5" />
          </motion.button>
        </div>
      </section>

      <section className="card card-pad">
        <CardTitle
          title="История"
          right={
            expenses.length > 0 ? (
              <span className="text-[12px] tabular-nums text-mute">{expenses.length}</span>
            ) : undefined
          }
        />
        {expenses.length === 0 ? (
          <p className="mt-3 text-[12.5px] leading-relaxed text-mute">
            Пока пусто — добавьте первую трату, и общая история появится здесь
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {expenses.map((e) => (
                <motion.li
                  key={e.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                  className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface2 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] text-cream">{e.title}</p>
                    <p className="text-[11px] text-mute">
                      {fromKey(e.dateKey).getDate()} {MONTHS_SHORT[fromKey(e.dateKey).getMonth()]}
                    </p>
                  </div>
                  <span className="shrink-0 text-[13px] font-medium tabular-nums text-pink">
                    −{money(e.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeExpense(e.id)
                      haptic(10)
                    }}
                    aria-label="Удалить трату"
                    className="shrink-0 cursor-pointer p-1 text-mute/60 outline-none transition-colors hover:text-pink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>
    </NestedScreen>
  )
}

/* ─────────────────────── списки ─────────────────────── */

function ListsScreen({ onClose, autoAdd }: { onClose: () => void; autoAdd?: boolean }) {
  const { lists } = useAppData()
  const [text, setText] = useState('')
  const inputRef = useAutoAdd(Boolean(autoAdd))

  const add = () => {
    const v = text.trim()
    if (!v) return
    addListItem(v)
    setText('')
    haptic(12)
  }

  return (
    <NestedScreen title="Списки" subtitle="Пожелания и покупки на двоих" onClose={onClose}>
      <section className="card card-pad">
        <CardTitle
          title="Общий список"
          right={
            <span className="text-[12px] tabular-nums text-mute">
              {lists.filter((l) => l.done).length} / {lists.length}
            </span>
          }
        />
        <div className="mt-3 flex gap-2">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            maxLength={60}
            placeholder="Новый пункт…"
            aria-label="Новый пункт списка"
            className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            onClick={add}
            disabled={!text.trim()}
            aria-label="Добавить пункт"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-pink text-ink outline-none disabled:opacity-40"
          >
            <Plus className="h-5 w-5" />
          </motion.button>
        </div>

        {lists.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {lists.map((l) => (
                <motion.li
                  key={l.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                  className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface2 px-3 py-2.5"
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.8 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                    onClick={() => {
                      toggleListItem(l.id)
                      haptic(8)
                    }}
                    aria-label={l.done ? 'Вернуть в дело' : 'Отметить выполненным'}
                    className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border outline-none transition-colors ${
                      l.done ? 'border-pink bg-pink text-ink' : 'border-line bg-ink text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </motion.button>
                  <p
                    className={`min-w-0 flex-1 text-[13px] ${
                      l.done ? 'text-mute line-through' : 'text-cream'
                    }`}
                  >
                    {l.text}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      removeListItem(l.id)
                      haptic(10)
                    }}
                    aria-label="Удалить пункт"
                    className="shrink-0 cursor-pointer p-1 text-mute/60 outline-none transition-colors hover:text-pink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>
      <p className="px-1 text-[11.5px] leading-relaxed text-mute">
        Выполненные пункты собираются в «Архиве» каталога — оттуда их можно вернуть
      </p>
    </NestedScreen>
  )
}

/* ─────────────────────── заметки ─────────────────────── */

function NotesScreen({ onClose, autoAdd }: { onClose: () => void; autoAdd?: boolean }) {
  const { notes } = useAppData()
  const [text, setText] = useState('')
  const inputRef = useAutoAdd(Boolean(autoAdd))

  const add = () => {
    const v = text.trim()
    if (!v) return
    addNote(v)
    setText('')
    haptic(12)
  }

  return (
    <NestedScreen title="Заметки" subtitle="Кремовые стикеры на двоих" onClose={onClose}>
      <section className="card card-pad">
        <CardTitle
          title="Новая заметка"
          right={
            notes.length > 0 ? (
              <span className="text-[12px] tabular-nums text-mute">{notes.length}</span>
            ) : undefined
          }
        />
        <div className="mt-3 flex gap-2">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            maxLength={120}
            placeholder="Мысль, которую нельзя потерять…"
            aria-label="Текст заметки"
            className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            onClick={add}
            disabled={!text.trim()}
            aria-label="Добавить заметку"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-pink text-ink outline-none disabled:opacity-40"
          >
            <Plus className="h-5 w-5" />
          </motion.button>
        </div>
      </section>

      {notes.length === 0 ? (
        <div className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-8 text-center text-[12.5px] leading-relaxed text-mute">
          Здесь появятся короткие заметки-стикеры — как на кухонном холодильнике
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <AnimatePresence initial={false}>
            {notes.map((n, i) => (
              <motion.div
                key={n.id}
                layout
                initial={{ opacity: 0, y: 12, rotate: 0 }}
                animate={{ opacity: 1, y: 0, rotate: ((i % 3) - 1) * 1.4 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                className="relative rounded-2xl bg-[#F5E6D3] p-3.5 text-ink shadow-md"
              >
                <p className="whitespace-pre-wrap break-words text-[12.5px] font-medium leading-relaxed">
                  {n.text}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-medium text-ink/50">
                    {new Date(n.createdAt).getDate()} {MONTHS_SHORT[new Date(n.createdAt).getMonth()]}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeNote(n.id)
                      haptic(10)
                    }}
                    aria-label="Удалить заметку"
                    className="cursor-pointer rounded-full p-0.5 text-ink/40 outline-none transition-colors hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </NestedScreen>
  )
}

/* ─────────────────────── уборка и быт ─────────────────────── */

function CleaningScreen({ onClose }: { onClose: () => void }) {
  const { rooms, roomsDone, profile } = useAppData()
  const turn = roomsDone % 2 === 0 ? profile.partnerA : profile.partnerB
  const room = rooms[roomsDone % rooms.length]

  return (
    <NestedScreen
      title="Уборка и быт"
      subtitle={`Комнаты по очереди · всего уборок: ${roomsDone}`}
      onClose={onClose}
    >
      <section className="card card-pad">
        <CardTitle title="Сейчас" />
        <div className="mt-3 rounded-2xl border border-pink/40 bg-pink/10 p-4">
          <p className="text-[13px] text-mute">Комната</p>
          <p className="mt-0.5 text-[20px] font-semibold text-cream">{room}</p>
          <p className="mt-2 text-[12.5px] text-pink">Очередь: {turn}</p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          onClick={() => {
            doneRoom()
            haptic([8, 20])
          }}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-pink py-3 text-[13.5px] font-semibold text-ink outline-none"
        >
          <Check className="h-[18px] w-[18px]" strokeWidth={2.4} />
          {turn} убрал(а) — передать очередь
        </motion.button>
      </section>

      <section className="card card-pad">
        <CardTitle title="Очередь комнат" />
        <ul className="mt-3 flex flex-col gap-1.5">
          {rooms.map((r, i) => {
            const current = i === roomsDone % rooms.length
            return (
              <li
                key={r}
                className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-[13px] ${
                  current ? 'border-pink/50 bg-surface2 text-cream' : 'border-line/70 bg-surface2 text-mute'
                }`}
              >
                <span>{r}</span>
                {current && (
                  <span className="rounded-full bg-pink/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-pink">
                    сейчас
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-[11.5px] leading-relaxed text-mute">
          После каждой уборки очередь переходит к партнёру, а комната — следующая по кругу
        </p>
      </section>
    </NestedScreen>
  )
}

/* ─────────────────────── планирование ─────────────────────── */

function PlanningScreen({ onClose, autoAdd }: { onClose: () => void; autoAdd?: boolean }) {
  const { events } = useAppData()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(TODAY_KEY)
  const titleRef = useAutoAdd(Boolean(autoAdd))

  const add = () => {
    const v = title.trim()
    if (!v || !date) return
    addEvent(v, date)
    setTitle('')
    haptic([10, 30, 12])
  }

  const sorted = [...events].sort((a, b) => a.dateKey.localeCompare(b.dateKey))

  return (
    <NestedScreen title="Планирование" subtitle="Важные даты и события пары" onClose={onClose}>
      <section className="card card-pad">
        <CardTitle title="Новое событие" />
        <div className="mt-3 flex flex-col gap-2">
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            maxLength={40}
            placeholder="Куда идём / что отмечаем?"
            aria-label="Название события"
            className="h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={date}
              min="2020-01-01"
              onChange={(e) => setDate(e.target.value)}
              aria-label="Дата события"
              className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors focus:border-pink/50"
            />
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              transition={{ type: 'spring', stiffness: 400, damping: 22 }}
              onClick={add}
              disabled={!title.trim()}
              aria-label="Добавить событие"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-pink text-ink outline-none disabled:opacity-40"
            >
              <Plus className="h-5 w-5" />
            </motion.button>
          </div>
        </div>
      </section>

      <section className="card card-pad">
        <CardTitle
          title="Календарь пары"
          right={
            sorted.length > 0 ? (
              <span className="text-[12px] tabular-nums text-mute">{sorted.length}</span>
            ) : undefined
          }
        />
        {sorted.length === 0 ? (
          <p className="mt-3 text-[12.5px] leading-relaxed text-mute">
            Добавьте годовщины, поездки и концерты — мы посчитаем, сколько осталось ждать
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {sorted.map((e) => {
                const d = diffInDays(fromKey(e.dateKey), NOW)
                const when =
                  d === 0
                    ? 'сегодня'
                    : d > 0
                      ? `через ${d} ${plural(d, ['день', 'дня', 'дней'])}`
                      : `${-d} ${plural(-d, ['день', 'дня', 'дней'])} назад`
                const dt = fromKey(e.dateKey)
                return (
                  <motion.li
                    key={e.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface2 px-3 py-2.5"
                  >
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-pink/30 bg-pink/10">
                      <span className="text-[13px] font-semibold leading-none text-pink">
                        {dt.getDate()}
                      </span>
                      <span className="mt-0.5 text-[9.5px] uppercase text-pink/80">
                        {MONTHS_SHORT[dt.getMonth()]}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] text-cream">{e.title}</p>
                      <p className={`text-[11px] ${d >= 0 ? 'text-pink' : 'text-mute'}`}>{when}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        removeEvent(e.id)
                        haptic(10)
                      }}
                      aria-label="Удалить событие"
                      className="shrink-0 cursor-pointer p-1 text-mute/60 outline-none transition-colors hover:text-pink"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        )}
      </section>
    </NestedScreen>
  )
}

/* ─────────────────────── рецепты ─────────────────────── */

const RECIPE_EMOJI = ['🍝', '🍕', '🥞', '🥗', '🍣', '🍰', '🍜', '🥘'] as const

function RecipesScreen({ onClose, autoAdd }: { onClose: () => void; autoAdd?: boolean }) {
  const { recipes } = useAppData()
  const [title, setTitle] = useState('')
  const [emoji, setEmoji] = useState<string>(RECIPE_EMOJI[0])
  const titleRef = useAutoAdd(Boolean(autoAdd))

  const add = () => {
    const v = title.trim()
    if (!v) return
    addRecipe(v, emoji)
    setTitle('')
    haptic([10, 30, 12])
  }

  return (
    <NestedScreen
      title="Рецепты"
      subtitle={`${recipes.length} ${plural(recipes.length, ['рецепт', 'рецепта', 'рецептов'])} на двоих`}
      onClose={onClose}
    >
      <section className="card card-pad">
        <CardTitle title="Новый рецепт" />
        <input
          ref={titleRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          maxLength={40}
          placeholder="Название блюда…"
          aria-label="Название рецепта"
          className="mt-3 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
        />
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {RECIPE_EMOJI.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEmoji(e)}
              aria-label={`Иконка ${e}`}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border text-[17px] outline-none transition-colors ${
                emoji === e ? 'border-pink bg-pink/15' : 'border-line bg-surface2'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          onClick={add}
          disabled={!title.trim()}
          className="mt-3 w-full cursor-pointer rounded-2xl bg-pink py-3 text-[13.5px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          Добавить в коллекцию
        </motion.button>
      </section>

      {recipes.length === 0 ? (
        <div className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-8 text-center text-[12.5px] leading-relaxed text-mute">
          Соберите меню ваших вечеров — от пасты до сырников
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <AnimatePresence initial={false}>
            {recipes.map((r) => (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                className="card card-pad relative flex cursor-default flex-col items-center gap-2 py-5"
              >
                <span className="text-[30px] leading-none">{r.emoji}</span>
                <p className="text-center text-[13px] font-medium leading-snug text-cream">
                  {r.title}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    removeRecipe(r.id)
                    haptic(10)
                  }}
                  aria-label="Удалить рецепт"
                  className="absolute right-2.5 top-2.5 cursor-pointer p-1 text-mute/60 outline-none transition-colors hover:text-pink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </NestedScreen>
  )
}

/* ─────────────────────── идеи свиданий ─────────────────────── */

const IDEAS = [
  { icon: '🎬', cat: 'дома', title: 'Кино-вечер', time: '2–3 ч', desc: 'Плед, закуски и фильм из общего списка «посмотреть вместе»' },
  { icon: '🍝', cat: 'дома', title: 'Ужин на двоих', time: '1–2 ч', desc: 'Готовьте одно блюдо вместе — и без телефонов на столе' },
  { icon: '🧩', cat: 'дома', title: 'Вечер настолок', time: '1–3 ч', desc: 'Побеждает не тот, кто выиграл, а тот, кто больше смеялся' },
  { icon: '🚶', cat: 'улица', title: 'Прогулка без маршрута', time: '1 ч', desc: 'На каждом перекрёстке монетка решает, куда повернуть' },
  { icon: '☕', cat: 'улица', title: 'Кофе по-новому', time: '40 мин', desc: 'Новая кофейня города: заказывайте напитки друг для друга вслепую' },
  { icon: '🌇', cat: 'улица', title: 'Закат на выезде', time: '2 ч', desc: 'Найдите точку с видом на город и встретьте закат вдвоём' },
  { icon: '🕯️', cat: 'романтика', title: 'Ужин при свечах', time: '1–2 ч', desc: 'Дома и без повода. Дресс-код — парадный' },
  { icon: '💌', cat: 'романтика', title: 'Письма друг другу', time: '30 мин', desc: 'По 10 причин, за что любите. Прочитать вслух, не торопясь' },
  { icon: '🌌', cat: 'романтика', title: 'Звёздный час', time: '1 ч', desc: 'Плед, термос и карта звёздного неба' },
  { icon: '🎨', cat: 'впечатления', title: 'Мастер-класс', time: '2–3 ч', desc: 'Гончарная студия или рисование — на память останется вещь' },
  { icon: '🎟️', cat: 'впечатления', title: 'Билеты-сюрприз', time: '3 ч', desc: 'Концерт или театр: один выбирает, второй не знает программы' },
  { icon: '📸', cat: 'впечатления', title: 'Фотоквест', time: '1–2 ч', desc: '10 тем — 10 кадров за вечер. Победитель выбирает десерт' },
] as const

const IDEA_CATS = ['все', 'дома', 'улица', 'романтика', 'впечатления'] as const

function IdeasScreen({ onClose }: { onClose: () => void }) {
  const [cat, setCat] = useState<(typeof IDEA_CATS)[number]>('все')
  const list = IDEAS.filter((i) => cat === 'все' || i.cat === cat)

  return (
    <NestedScreen
      title="Идеи свиданий"
      subtitle="Работает офлайн — выбирайте на вечер"
      onClose={onClose}
    >
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
        {IDEA_CATS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[12px] font-medium capitalize outline-none transition-colors ${
              cat === c
                ? 'border-pink bg-pink/15 text-pink'
                : 'border-line bg-surface2 text-mute hover:text-cream'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <motion.div layout className="grid grid-cols-2 gap-3">
        <AnimatePresence mode="popLayout">
          {list.map((idea) => (
            <motion.article
              layout
              key={idea.title}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="card card-pad flex flex-col gap-2"
            >
              <span className="text-[26px] leading-none">{idea.icon}</span>
              <h3 className="text-[14px] font-semibold text-cream">{idea.title}</h3>
              <p className="text-[12px] leading-snug text-mute">{idea.desc}</p>
              <span className="mt-auto w-fit rounded-full bg-pink/10 px-2.5 py-1 text-[10.5px] font-medium text-pink">
                {idea.time}
              </span>
            </motion.article>
          ))}
        </AnimatePresence>
      </motion.div>
    </NestedScreen>
  )
}

/* ─────────────────────── архив ─────────────────────── */

function ArchiveScreen({ onClose }: { onClose: () => void }) {
  const { lists, todos } = useAppData()
  const doneLists = lists.filter((l) => l.done)
  const doneTodos = todos.filter((t) => t.done)
  const empty = doneLists.length === 0 && doneTodos.length === 0

  return (
    <NestedScreen
      title="Архив"
      subtitle="Выполненное — списки и задачи"
      onClose={onClose}
    >
      {empty && (
        <div className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-10 text-center text-[12.5px] leading-relaxed text-mute">
          Здесь появится всё выполненное: пункты списков и задачи дня.
          Пока пусто — самое время что-нибудь закончить
        </div>
      )}

      {doneLists.length > 0 && (
        <section className="card card-pad">
          <CardTitle
            title="Списки — выполнено"
            right={
              <span className="text-[12px] tabular-nums text-mute">{doneLists.length}</span>
            }
          />
          <ul className="mt-3 flex flex-col gap-1.5">
            {doneLists.map((l) => (
              <li
                key={l.id}
                className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface2 px-3.5 py-2.5"
              >
                <p className="min-w-0 flex-1 truncate text-[13px] text-mute line-through">
                  {l.text}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    toggleListItem(l.id)
                    haptic(8)
                  }}
                  className="shrink-0 cursor-pointer rounded-full border border-pink/40 px-3 py-1 text-[11px] font-medium text-pink outline-none transition-colors active:bg-pink active:text-ink"
                >
                  вернуть
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {doneTodos.length > 0 && (
        <section className="card card-pad">
          <CardTitle
            title="Задачи на сегодня — выполнено"
            right={<span className="text-[12px] tabular-nums text-mute">{doneTodos.length}</span>}
          />
          <ul className="mt-3 flex flex-col gap-1.5">
            {doneTodos.map((t) => (
              <li
                key={t.id}
                className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface2 px-3.5 py-2.5"
              >
                <p className="min-w-0 flex-1 truncate text-[13px] text-mute line-through">
                  {t.text}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    toggleTodo(t.id)
                    haptic(8)
                  }}
                  className="shrink-0 cursor-pointer rounded-full border border-pink/40 px-3 py-1 text-[11px] font-medium text-pink outline-none transition-colors active:bg-pink active:text-ink"
                >
                  вернуть
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </NestedScreen>
  )
}
