import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { OperationRow } from '../components/OperationRow'
import { haptic } from '../lib/haptics'
import { formatMoney } from '../lib/money'
import { SPRING } from '../lib/motion'
import { useAppData } from '../lib/store'
import {
  accountBalance,
  annualIncome,
  monthTotals,
  totalBalance,
  useBudget,
  type Operation,
  type OperationType,
} from '../store/budgetStore'
import { OperationSheet } from './OperationSheet'

type ActionSpec = {
  type: OperationType
  label: string
  Icon: typeof Wallet
  pink?: boolean
}

const ACTIONS: ActionSpec[] = [
  { type: 'income', label: 'Доход', Icon: ArrowDownLeft, pink: true },
  { type: 'expense', label: 'Расход', Icon: ArrowUpRight },
  { type: 'transfer', label: 'Перевод', Icon: ArrowLeftRight },
]

/** Карточка бюджета пары: общий остаток, «Доходы / Расходы», счета и история. */
export function BudgetScreen({
  onClose,
  onOpenOperations,
  onOpenIncomeSources,
  autoAdd = false,
}: {
  onClose: () => void
  onOpenOperations: () => void
  onOpenIncomeSources: () => void
  autoAdd?: boolean
}) {
  const data = useBudget()
  const { jar } = useAppData()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<Operation | null>(null)
  const [createType, setCreateType] = useState<OperationType>('income')
  const autoOpened = useRef(false)

  const totals = useMemo(() => monthTotals(data), [data])
  const balance = useMemo(() => totalBalance(data), [data])
  const yearIncome = useMemo(() => annualIncome(data.incomeSources), [data.incomeSources])
  const recent = useMemo(
    () =>
      [...data.operations]
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.createdAt - a.createdAt)
        .slice(0, 5),
    [data.operations],
  )

  const openCreate = (type: OperationType) => {
    setEditing(null)
    setCreateType(type)
    setSheetOpen(true)
    haptic(6)
  }

  // Открытие через «+» каталога сразу показывает форму расхода.
  useEffect(() => {
    if (autoAdd && !autoOpened.current) {
      autoOpened.current = true
      openCreate('expense')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAdd])

  const openEdit = (operation: Operation) => {
    setEditing(operation)
    setSheetOpen(true)
    haptic(6)
  }

  const jarPct = Math.min(100, Math.round((jar.current / Math.max(1, jar.goal)) * 100))

  return (
    <NestedScreen
      title="Бюджет пары"
      subtitle="Счета, доходы и расходы — в копейках, без округлений"
      onClose={onClose}
    >
      {/* общий бюджет */}
      <section className="card card-pad">
        <CardTitle title="Общий бюджет" right={<span className="text-[11px] text-mute">этот месяц</span>} />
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
      </section>

      {/* счета */}
      <section>
        <CardTitle
          title="Ваши счета"
          right={
            <span className="text-[12px] tabular-nums text-mute">{data.accounts.length}</span>
          }
        />
        <div className="-mx-4 mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 touch-pan-x">
          {data.accounts.map((account) => (
            <motion.div
              key={account.id}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              className="w-[220px] shrink-0 snap-start rounded-[24px] border border-line bg-surface p-4"
            >
              <div className="flex items-center gap-2">
                <span className="text-[20px] leading-none">{account.emoji}</span>
                <span className="truncate text-[13px] font-medium text-cream">{account.name}</span>
              </div>
              <AnimatedMoney
                value={accountBalance(data, account.id)}
                className="mt-3 block text-[22px] font-semibold text-cream"
              />
            </motion.div>
          ))}
        </div>
      </section>

      {/* быстрые действия */}
      <div className="grid grid-cols-3 gap-2">
        {ACTIONS.map(({ type, label, Icon, pink }) => (
          <motion.button
            key={type}
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
            onClick={() => openCreate(type)}
            className={`flex h-[74px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[22px] border text-[12px] font-semibold outline-none ${
              pink
                ? 'border-pink bg-pink text-ink'
                : 'border-line bg-surface text-cream active:border-pink/50'
            }`}
          >
            <Icon className="h-5 w-5" strokeWidth={2} />
            {label}
          </motion.button>
        ))}
      </div>

      {/* регулярные доходы */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        transition={SPRING}
        onClick={() => {
          haptic(6)
          onOpenIncomeSources()
        }}
        className="card card-pad flex w-full cursor-pointer items-center gap-3 text-left outline-none"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
          <TrendingUp className="h-5 w-5 text-pink" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold text-cream">Регулярные доходы</span>
          <span className="block text-[11.5px] text-mute">
            {data.incomeSources.length > 0
              ? `${data.incomeSources.length} ${pluralSources(data.incomeSources.length)} · в год ${formatMoney(yearIncome)}`
              : 'Пока нет источников'}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mute" />
      </motion.button>

      {/* операции */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        transition={SPRING}
        onClick={() => {
          haptic(6)
          onOpenOperations()
        }}
        className="card card-pad flex w-full cursor-pointer items-center gap-3 text-left outline-none"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
          <Wallet className="h-5 w-5 text-pink" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold text-cream">Операции</span>
          <span className="block text-[11.5px] text-mute">
            {data.operations.length > 0
              ? `${data.operations.length} ${pluralOps(data.operations.length)} · поиск и фильтры`
              : 'История пока пуста'}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mute" />
      </motion.button>

      {/* копилка */}
      <section className="card card-pad">
        <CardTitle title="Копилка" right={<span className="text-[12px] text-pink">{jarPct}%</span>} />
        <p className="mt-3 text-[22px] font-semibold tabular-nums text-cream">
          {formatMoney(jar.current)}
          <span className="ml-1.5 text-[12px] font-normal text-mute">из {formatMoney(jar.goal)}</span>
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
          <motion.div
            className="h-full rounded-full bg-pink"
            initial={{ width: 0 }}
            animate={{ width: `${jarPct}%` }}
            transition={SPRING}
          />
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
                onClick={onOpenOperations}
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

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        transition={SPRING}
        onClick={() => openCreate('income')}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-pink/40 bg-pink/10 py-3 text-[13px] font-semibold text-pink outline-none"
      >
        <Plus className="h-4 w-4" strokeWidth={2.2} />
        Добавить доход
      </motion.button>

      <OperationSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        operation={editing}
        defaultType={createType}
      />
    </NestedScreen>
  )
}

function pluralSources(n: number): string {
  const d10 = n % 10
  const d100 = n % 100
  if (d10 === 1 && d100 !== 11) return 'источник'
  if (d10 >= 2 && d10 <= 4 && (d100 < 10 || d100 >= 20)) return 'источника'
  return 'источников'
}

function pluralOps(n: number): string {
  const d10 = n % 10
  const d100 = n % 100
  if (d10 === 1 && d100 !== 11) return 'операция'
  if (d10 >= 2 && d10 <= 4 && (d100 < 10 || d100 >= 20)) return 'операции'
  return 'операций'
}
