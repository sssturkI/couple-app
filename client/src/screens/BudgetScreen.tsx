import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  ChartPie,
  Landmark,
  Plus,
  Settings,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { OperationRow } from '../components/OperationRow'
import { Sheet } from '../components/Sheet'
import { Toggle } from '../components/Toggle'
import { archiveCatalog } from '../lib/store'
import { haptic } from '../lib/haptics'
import { formatMoney, parseMoneyToKopecks } from '../lib/money'
import { SPRING } from '../lib/motion'
import { toDateKey } from '../lib/dates'
import {
  accountBalance,
  addAccount,
  monthKeyOf,
  monthTotals,
  setNotification,
  totalBalance,
  useBudget,
  type Account,
  type NotificationSettings,
  type Operation,
  type OperationType,
} from '../store/budgetStore'
import { OperationSheet } from './OperationSheet'

/* ───────────────────── быстрые действия ───────────────────── */

const QUICK_ACTIONS = [
  { id: 'add', label: 'Добавить', Icon: Plus, pink: true },
  { id: 'budget', label: 'Бюджет', Icon: Wallet, pink: false },
  { id: 'operations', label: 'Операции', Icon: ArrowLeftRight, pink: false },
  { id: 'goals', label: 'Цели', Icon: Target, pink: false },
  { id: 'loans', label: 'Кредиты', Icon: Landmark, pink: false },
  { id: 'analytics', label: 'Аналитика', Icon: ChartPie, pink: false },
] as const

export type BudgetQuickAction = (typeof QUICK_ACTIONS)[number]['id']

/** Маршруты из каталога «Бюджет» в другие экраны. */
export type BudgetRoute =
  | 'operations'
  | 'goals'
  | 'loans'
  | 'analytics'
  | 'income-sources'
  | 'payment-schedule'
  | 'budget-plan'
  | 'budget-test'
  | `account:${string}`

const ACCOUNT_EMOJI = ['💳', '💰', '🏦', '🪙', '📈', '🐷', '🧾', '🎁']

/** Доходы и расходы конкретного счёта за месяц. */
function accountMonthTotals(
  operations: Operation[],
  accountId: string,
  monthKey: string,
): { income: number; expense: number } {
  let income = 0
  let expense = 0
  for (const op of operations) {
    if (!op.dateKey.startsWith(monthKey)) continue
    if (op.accountId !== accountId && op.toAccountId !== accountId) continue
    if (op.type === 'income' && op.accountId === accountId) income += op.amount
    else if (op.type === 'expense' && op.accountId === accountId) expense += op.amount
    else if (op.type === 'transfer' && op.accountId === accountId) expense += op.amount
  }
  return { income, expense }
}

/**
 * Каталог «Бюджет»: карусель общего бюджета и счетов, «Ваши счета»,
 * круглые кнопки быстрых действий и последние операции.
 */
export function BudgetScreen({
  onClose,
  onAction,
  autoAdd = false,
}: {
  onClose: () => void
  /** навигация: операции/цели/кредиты/аналитика/тест-бюджет/счёт */
  onAction: (route: BudgetRoute) => void
  autoAdd?: boolean
}) {
  const data = useBudget()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [typeMenuOpen, setTypeMenuOpen] = useState(false)
  const [addAccountOpen, setAddAccountOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [createType, setCreateType] = useState<OperationType>('expense')
  const [editing, setEditing] = useState<Operation | null>(null)
  const autoOpened = useRef(false)

  const accounts = useMemo(
    () =>
      [...data.accounts]
        .filter((a) => !a.archived)
        .sort((a, b) => {
          const rank = (x: Account) => (x.system === 'main' ? 0 : x.system === 'cushion' ? 1 : 2)
          return rank(a) - rank(b) || a.createdAt - b.createdAt
        }),
    [data.accounts],
  )
  const userAccounts = accounts.filter((a) => !a.system)
  const totals = useMemo(() => monthTotals(data), [data])
  const balance = useMemo(() => totalBalance(data), [data])
  const monthKey = monthKeyOf(toDateKey(new Date()))
  const recent = useMemo(
    () =>
      [...data.operations]
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.createdAt - a.createdAt)
        .slice(0, 5),
    [data.operations],
  )

  // Открытие через «+» каталога — сразу предлагаем тип операции.
  useEffect(() => {
    if (autoAdd && !autoOpened.current) {
      autoOpened.current = true
      setTypeMenuOpen(true)
    }
  }, [autoAdd])

  const openCreate = (type: OperationType) => {
    setEditing(null)
    setCreateType(type)
    setSheetOpen(true)
    haptic(6)
  }

  const openEdit = (operation: Operation) => {
    setEditing(operation)
    setSheetOpen(true)
    haptic(6)
  }

  /* карусель: страницы = общий бюджет + счета */
  const carouselRef = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const pageCount = 1 + accounts.length
  const onCarouselScroll = () => {
    const el = carouselRef.current
    if (!el) return
    const first = el.firstElementChild as HTMLElement | null
    const step = (first?.offsetWidth ?? el.clientWidth) + 12
    setPage(Math.min(pageCount - 1, Math.max(0, Math.round(el.scrollLeft / step))))
  }

  return (
    <NestedScreen
      title="Бюджет"
      subtitle="Счета, лимиты и цели — в копейках, без округлений"
      onClose={onClose}
      right={
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={SPRING}
          onClick={() => {
            haptic(6)
            setSettingsOpen(true)
          }}
          aria-label="Настройки каталога"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-cream outline-none active:border-pink/50"
        >
          <Settings className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </motion.button>
      }
    >
      {/* карусель: общий бюджет → счета */}
      <section>
        <div
          ref={carouselRef}
          onScroll={onCarouselScroll}
          className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 touch-pan-x"
        >
          {/* виджет общего бюджета */}
          <div className="card card-pad w-[86%] shrink-0 snap-start">
            <CardTitle
              title="Общий бюджет"
              right={<span className="text-[11px] text-mute">этот месяц</span>}
            />
            <AnimatedMoney
              value={balance}
              className="mt-3 block text-[34px] font-semibold tracking-tight text-cream"
            />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-line bg-surface2 p-3">
                <p className="text-[11px] text-mute">Доходы</p>
                <AnimatedMoney
                  value={totals.income}
                  prefix="+"
                  className="mt-1 block text-[15px] font-semibold text-pink"
                />
              </div>
              <div className="rounded-2xl border border-line bg-surface2 p-3">
                <p className="text-[11px] text-mute">Расходы</p>
                <AnimatedMoney
                  value={totals.expense}
                  prefix="−"
                  className="mt-1 block text-[15px] font-semibold text-cream"
                />
              </div>
            </div>
          </div>

          {/* страницы счетов */}
          {accounts.map((account) => {
            const at = accountMonthTotals(data.operations, account.id, monthKey)
            return (
              <div
                key={account.id}
                className="card card-pad w-[70%] shrink-0 snap-start"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[22px] leading-none">{account.emoji}</span>
                  <span className="truncate text-[13px] font-medium text-cream">
                    {account.name}
                  </span>
                </div>
                <AnimatedMoney
                  value={accountBalance(data, account.id)}
                  className="mt-3 block text-[26px] font-semibold tracking-tight text-cream"
                />
                <p className="mt-0.5 text-[11px] text-pink">Доступно</p>
                <div className="mt-3 flex flex-col gap-1.5 border-t border-line/70 pt-3">
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-mute">Доходы</span>
                    <span className="font-semibold tabular-nums text-pink">
                      +{formatMoney(at.income)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-mute">Расходы</span>
                    <span className="font-semibold tabular-nums text-cream">
                      −{formatMoney(at.expense)}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* точки-пагинация карусели */}
        <div className="mt-2.5 flex items-center justify-center gap-1.5">
          {Array.from({ length: pageCount }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-all ${
                index === page ? 'w-4 bg-pink' : 'w-1.5 bg-line'
              }`}
            />
          ))}
        </div>
      </section>

      {/* ваши счета */}
      <section>
        <CardTitle
          title="Ваши счета"
          right={
            <span className="text-[12px] tabular-nums text-mute">{userAccounts.length}</span>
          }
        />
        <div className="mt-2 flex flex-col gap-2">
          {userAccounts.length === 0 && (
            <p className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-5 text-center text-[12px] leading-relaxed text-mute">
              Пользовательских счетов пока нет — добавьте карту наличных или накопительный счёт
            </p>
          )}
          <AnimatePresence initial={false}>
            {userAccounts.map((account) => {
              const at = accountMonthTotals(data.operations, account.id, monthKey)
              return (
                <motion.button
                  key={account.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={SPRING}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    haptic(6)
                    onAction(`account:${account.id}`)
                  }}
                  className="card card-pad flex w-full cursor-pointer items-center gap-3 text-left outline-none active:border-pink/50"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10 text-[18px]">
                    {account.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-cream">
                      {account.name}
                    </span>
                    <span className="block text-[11px] text-mute">
                      +{formatMoney(at.income)} · −{formatMoney(at.expense)} за месяц
                    </span>
                  </span>
                  <AnimatedMoney
                    value={accountBalance(data, account.id)}
                    className="shrink-0 text-[14.5px] font-semibold text-cream"
                  />
                </motion.button>
              )
            })}
          </AnimatePresence>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            transition={SPRING}
            onClick={() => {
              haptic(6)
              setAddAccountOpen(true)
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] py-3.5 text-[12.5px] font-medium text-pink outline-none"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            Добавить счёт
          </motion.button>
        </div>
      </section>

      {/* круглые кнопки быстрых действий */}
      <section>
        <div className="flex justify-between gap-1 px-1">
          {QUICK_ACTIONS.map(({ id, label, Icon, pink }) => (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={SPRING}
              onClick={() => {
                haptic(8)
                if (id === 'add') setTypeMenuOpen(true)
                else if (id === 'budget')
                  onAction(data.plan.completedAt ? 'budget-plan' : 'budget-test')
                else onAction(id)
              }}
              className="flex w-[52px] cursor-pointer flex-col items-center gap-1.5 outline-none"
            >
              <span
                className={`flex h-[52px] w-[52px] items-center justify-center rounded-full border ${
                  pink
                    ? 'border-transparent bg-pink text-ink shadow-[0_10px_26px_rgba(247,168,216,0.35)]'
                    : 'border-line bg-surface text-pink active:border-pink/50'
                }`}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={2} />
              </span>
              <span className="text-[10.5px] font-medium text-mute">{label}</span>
            </motion.button>
          ))}
        </div>
      </section>

      {/* последние операции */}
      <section className="card card-pad">
        <CardTitle
          title="Последние операции"
          right={
            recent.length > 0 ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={SPRING}
                onClick={() => onAction('operations')}
                className="cursor-pointer rounded-full px-2 py-0.5 text-[11.5px] font-medium text-pink outline-none"
              >
                все
              </motion.button>
            ) : undefined
          }
        />
        {recent.length === 0 ? (
          <p className="mt-3 text-[12.5px] leading-relaxed text-mute">
            Добавьте первый доход или расход — здесь появится история, а балансы счетов
            пересчитаются автоматически
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {recent.map((operation) => (
                <OperationRow
                  key={operation.id}
                  operation={operation}
                  data={data}
                  onClick={() => openEdit(operation)}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      <OperationSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        operation={editing}
        defaultType={createType}
      />

      {/* выбор типа операции */}
      <TypeMenuSheet
        open={typeMenuOpen}
        onClose={() => setTypeMenuOpen(false)}
        onPick={(type) => {
          setTypeMenuOpen(false)
          openCreate(type)
        }}
      />

      {/* настройки каталога */}
      <BudgetSettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        notifications={data.notifications}
        onArchive={() => {
          archiveCatalog('budget')
          setSettingsOpen(false)
          haptic([10, 30, 12])
          onClose()
        }}
      />

      {/* новый счёт */}
      <AddAccountSheet
        open={addAccountOpen}
        onClose={() => setAddAccountOpen(false)}
      />
    </NestedScreen>
  )
}

/* ───────────────────── выбор типа операции ───────────────────── */

const TYPE_OPTIONS: {
  type: OperationType
  label: string
  hint: string
  Icon: typeof Wallet
}[] = [
  { type: 'expense', label: 'Расход', hint: 'Списание со счёта', Icon: ArrowUpRight },
  { type: 'income', label: 'Доход', hint: 'Зачисление на счёт', Icon: ArrowDownLeft },
  { type: 'transfer', label: 'Перевод', hint: 'Между счетами', Icon: ArrowLeftRight },
]

function TypeMenuSheet({
  open,
  onClose,
  onPick,
}: {
  open: boolean
  onClose: () => void
  onPick: (type: OperationType) => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Какая операция?"
      subtitle="Всегда с привязкой к счёту"
      zIndex={75}
    >
      <div className="flex flex-col gap-2 pb-2">
        {TYPE_OPTIONS.map(({ type, label, hint, Icon }) => (
          <motion.button
            key={type}
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={() => {
              haptic(8)
              onPick(type)
            }}
            className="flex cursor-pointer items-center gap-3 rounded-[22px] border border-line bg-surface2 p-4 text-left outline-none active:border-pink/50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
              <Icon className="h-5 w-5 text-pink" strokeWidth={1.8} />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-cream">{label}</span>
              <span className="block text-[11.5px] text-mute">{hint}</span>
            </span>
          </motion.button>
        ))}
      </div>
    </Sheet>
  )
}

/* ───────────────────── настройки каталога ───────────────────── */

const NOTIFICATION_ROWS: {
  key: keyof NotificationSettings
  label: string
  hint: string
}[] = [
  { key: 'expenses', label: 'Списания', hint: 'Расходы со счетов' },
  { key: 'incomes', label: 'Доходы', hint: 'Зачисления на счета' },
  { key: 'regular', label: 'Регулярные платежи', hint: 'Подписки, связь, ЖКХ' },
  { key: 'limits', label: 'Лимиты', hint: 'Приближение к границе раздела' },
  { key: 'reminders', label: 'Напоминания', hint: 'О тесте и бюджете' },
]

function BudgetSettingsSheet({
  open,
  onClose,
  notifications,
  onArchive,
}: {
  open: boolean
  onClose: () => void
  notifications: NotificationSettings
  onArchive: () => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Настройки каталога"
      subtitle="Архив и уведомления"
      zIndex={75}
    >
      <div className="flex flex-col gap-3 pb-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={onArchive}
          className="flex cursor-pointer items-center gap-3 rounded-[22px] border border-pinkhot/40 bg-pinkhot/10 p-4 text-left outline-none"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pinkhot/15">
            <TrendingUp className="h-5 w-5 rotate-180 text-pinkhot" strokeWidth={1.8} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-semibold text-pinkhot">
              Заархивировать каталог
            </span>
            <span className="block text-[11.5px] leading-relaxed text-mute">
              Раздел уйдёт в архив, данные сохранятся — вернуть можно из «Архива»
            </span>
          </span>
        </motion.button>

        <section className="rounded-[22px] border border-line bg-surface2 p-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-pink" strokeWidth={1.8} />
            <p className="text-[13px] font-semibold text-cream">Уведомления</p>
          </div>
          <div className="mt-3 flex flex-col divide-y divide-line/60">
            {NOTIFICATION_ROWS.map(({ key, label, hint }) => (
              <div key={key} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-cream">{label}</p>
                  <p className="text-[11px] text-mute">{hint}</p>
                </div>
                <Toggle
                  checked={notifications[key]}
                  onChange={(next) => {
                    setNotification(key, next)
                    haptic(6)
                  }}
                  label={label}
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-mute">
            При архивации каталога или счёта фоновые пуши и автоплатежи ставятся на паузу
          </p>
        </section>
      </div>
    </Sheet>
  )
}

/* ───────────────────── новый счёт ───────────────────── */

function AddAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(ACCOUNT_EMOJI[0])
  const [opening, setOpening] = useState('')

  useEffect(() => {
    if (open) {
      setName('')
      setEmoji(ACCOUNT_EMOJI[0])
      setOpening('')
    }
  }, [open])

  const openingKopecks = parseMoneyToKopecks(opening)
  const valid = name.trim().length > 0 && (opening === '' || openingKopecks !== null)

  const submit = () => {
    if (!valid) return
    const created = addAccount(name, openingKopecks ?? 0, emoji)
    if (created) {
      haptic([10, 30, 12])
      onClose()
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Новый счёт"
      subtitle="Карта, наличные или накопления"
      zIndex={75}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={submit}
          disabled={!valid}
          className="h-12 w-full cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          Добавить счёт
        </motion.button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Название</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={28}
            placeholder="Например, «Карта Тинькофф»"
            className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50"
          />
        </label>

        <div>
          <span className="text-[12px] font-medium text-mute">Иконка</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {ACCOUNT_EMOJI.map((option) => (
              <motion.button
                key={option}
                type="button"
                whileTap={{ scale: 0.88 }}
                transition={SPRING}
                onClick={() => setEmoji(option)}
                aria-label={`Иконка ${option}`}
                className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border text-[20px] outline-none ${
                  emoji === option
                    ? 'border-[1.5px] border-pink bg-[#2A2025]'
                    : 'border-line bg-surface2'
                }`}
              >
                {option}
              </motion.button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="text-[12px] font-medium text-mute">Начальный остаток</span>
          <div className="mt-1.5 flex h-12 items-center rounded-2xl border border-line bg-surface2 px-3.5">
            <input
              value={opening}
              onChange={(e) => setOpening(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Начальный остаток"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[13px] text-mute">₽</span>
          </div>
        </label>
      </div>
    </Sheet>
  )
}
