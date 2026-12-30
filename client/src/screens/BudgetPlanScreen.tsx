import { motion } from 'motion/react'
import { CalendarClock, PiggyBank, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { budgetIcon } from '../components/BudgetIcons'
import { Sheet } from '../components/Sheet'
import { MONTHS_GEN, MONTHS_NOM, toDateKey } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { formatMoney, kopecksToInput, parseMoneyToKopecks } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  accountBalance,
  budgetDerived,
  categorySpentMonth,
  cushionGoal,
  deleteLimit,
  goalProgress,
  monthKeyOf,
  recomputePlan,
  restartTest,
  upsertLimit,
  useBudget,
  type BudgetCategory,
  type BudgetLimit,
  type Goal,
} from '../store/budgetStore'

/**
 * Собранный бюджет: «Можно потратить сегодня», неделя и «на жизнь до
 * зарплаты», лимиты до выплаты, деньги на счетах и копилки.
 */
export function BudgetPlanScreen({
  onClose,
  onOpenGoals,
  onOpenIncomeSources,
  onOpenPaymentSchedule,
  onRetakeTest,
}: {
  onClose: () => void
  onOpenGoals: () => void
  onOpenIncomeSources: () => void
  onOpenPaymentSchedule: () => void
  onRetakeTest: () => void
}) {
  const data = useBudget()
  const [limitSheetOpen, setLimitSheetOpen] = useState(false)
  const [limitCategory, setLimitCategory] = useState<string | null>(null)

  const derived = useMemo(() => budgetDerived(data), [data])
  const month = MONTHS_NOM[new Date().getMonth()]
  const monthKey = monthKeyOf(toDateKey(new Date()))
  const cushion = cushionGoal(data)

  const handleRetake = () => {
    restartTest()
    onRetakeTest()
  }

  const limits = data.limits.map((limit) => {
    const category = data.expenseCategories.find((c) => c.id === limit.categoryId)
    const spent = categorySpentMonth(data, limit.categoryId, monthKey)
    return { limit, category, spent, remaining: limit.amount - spent }
  })

  return (
    <NestedScreen
      title={`Бюджет · ${month}`}
      subtitle="План на месяц и лимиты до выплаты"
      onClose={onClose}
    >
      {/* пересчёт и повтор теста */}
      <div className="flex gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={SPRING}
          onClick={() => {
            recomputePlan()
            haptic(10)
          }}
          className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-line bg-surface2 text-[12px] font-medium text-cream outline-none active:border-pink/50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Пересчитать
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={SPRING}
          onClick={handleRetake}
          className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-pink/40 bg-pink/10 text-[12px] font-medium text-pink outline-none"
        >
          Пройти тест заново
        </motion.button>
      </div>

      {/* главная карточка */}
      <section className="card card-pad border-pink/60">
        <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-mute">
          Можно потратить сегодня
        </p>
        <AnimatedMoney
          value={derived.canSpendToday}
          className="mt-2 block text-[36px] font-semibold tracking-tight text-cream"
        />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-line bg-surface2 p-3">
            <p className="text-[11px] text-mute">На этой неделе</p>
            <AnimatedMoney
              value={derived.canSpendWeek}
              className="mt-1 block text-[15px] font-semibold text-cream"
            />
          </div>
          <div className="rounded-2xl border border-line bg-surface2 p-3">
            <p className="text-[11px] text-mute">На жизнь до зарплаты</p>
            <p className="mt-1 text-[15px] font-semibold tabular-nums text-cream">
              {formatMoney(Math.max(0, derived.lifeLeft))}
            </p>
            <p className="text-[10.5px] text-pink">
              {paydayLabel(derived.payday)} · {derived.daysToPayday}{' '}
              {pluralDays(derived.daysToPayday)}
            </p>
          </div>
        </div>
        {derived.shortage && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
            className="mt-3 rounded-2xl border border-pinkhot/40 bg-pinkhot/10 px-3.5 py-2.5 text-[12px] font-medium leading-relaxed text-pinkhot"
          >
            До выплаты не хватает {formatMoney(-derived.lifeLeft)} — урежьте траты или
            пополните счёт
          </motion.p>
        )}
      </section>

      {/* деньги на счетах */}
      <section className="card card-pad">
        <CardTitle
          title="Деньги на счетах"
          right={
            <span className="text-[12px] tabular-nums text-mute">
              {formatMoney(
                data.accounts
                  .filter((a) => !a.archived)
                  .reduce((sum, a) => sum + accountBalance(data, a.id), 0),
              )}
            </span>
          }
        />
        <div className="mt-3 flex flex-col divide-y divide-line/60">
          {data.accounts
            .filter((a) => !a.archived)
            .map((account) => (
              <div key={account.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex min-w-0 items-center gap-2 text-[13px] text-cream">
                  <span>{account.emoji}</span>
                  <span className="truncate">{account.name}</span>
                </span>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-cream">
                  {formatMoney(accountBalance(data, account.id))}
                </span>
              </div>
            ))}
        </div>
      </section>

      {/* лимиты до выплаты */}
      <section className="card card-pad">
        <CardTitle
          title="Лимиты до выплаты"
          right={
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={SPRING}
              onClick={() => {
                setLimitCategory(null)
                setLimitSheetOpen(true)
                haptic(6)
              }}
              aria-label="Добавить лимит"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-pink text-ink outline-none"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
            </motion.button>
          }
        />
        {limits.length === 0 ? (
          <p className="mt-3 text-[12px] leading-relaxed text-mute">
            Лимитов пока нет — добавьте первый, например «Продукты домой»
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            {limits.map(({ limit, category, spent, remaining }) => {
              const Icon = budgetIcon(category?.icon)
              const pct = Math.min(100, Math.round((spent / Math.max(1, limit.amount)) * 100))
              return (
                <motion.button
                  key={limit.id}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  transition={SPRING}
                  onClick={() => {
                    setLimitCategory(limit.categoryId)
                    setLimitSheetOpen(true)
                    haptic(6)
                  }}
                  className="w-full cursor-pointer rounded-2xl border border-line/70 bg-surface2 p-3.5 text-left outline-none active:border-pink/50"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-cream">
                      <Icon className="h-4 w-4 shrink-0 text-pink" strokeWidth={1.8} />
                      <span className="truncate">{category?.label ?? 'Раздел'}</span>
                    </span>
                    <span
                      className={`shrink-0 text-[12px] font-semibold tabular-nums ${
                        remaining < 0 ? 'text-pinkhot' : 'text-mute'
                      }`}
                    >
                      {formatMoney(spent)} из {formatMoney(limit.amount)}
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
                    <motion.div
                      className={`h-full rounded-full ${remaining < 0 ? 'bg-pinkhot' : 'bg-pink'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={SPRING}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-mute">
                    {remaining >= 0
                      ? `Осталось ${formatMoney(remaining)} до ${paydayLabel(derived.payday)}`
                      : `Превышено на ${formatMoney(-remaining)}`}
                  </p>
                </motion.button>
              )
            })}
          </div>
        )}
      </section>

      {/* копилки */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        transition={SPRING}
        onClick={() => {
          haptic(6)
          onOpenGoals()
        }}
        className="card card-pad flex w-full cursor-pointer items-center gap-3 text-left outline-none active:border-pink/50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
          <PiggyBank className="h-5 w-5 text-pink" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold text-cream">Копилки</span>
          <span className="block truncate text-[11.5px] text-mute">
            {cushion
              ? `Подушка · ${coverageLabel(data, cushion)}${activeDreamCount(data) > 0 ? ` · мечты: ${activeDreamCount(data)}` : ''}`
              : 'Цели и подушка безопасности'}
          </span>
        </span>
        <span className="shrink-0 text-[12px] font-medium text-pink">Цели ›</span>
      </motion.button>

      {/* регулярные и график */}
      <div className="grid grid-cols-2 gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={() => {
            haptic(6)
            onOpenIncomeSources()
          }}
          className="card card-pad flex cursor-pointer flex-col items-start gap-1.5 text-left outline-none active:border-pink/50"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink/10">
            <Wallet className="h-[18px] w-[18px] text-pink" strokeWidth={1.8} />
          </span>
          <span className="text-[12.5px] font-semibold text-cream">Регулярные</span>
          <span className="text-[11px] leading-snug text-mute">
            {data.incomeSources.length > 0
              ? `${data.incomeSources.length} источника дохода`
              : 'Источники дохода'}
          </span>
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={() => {
            haptic(6)
            onOpenPaymentSchedule()
          }}
          className="card card-pad flex cursor-pointer flex-col items-start gap-1.5 text-left outline-none active:border-pink/50"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink/10">
            <CalendarClock className="h-[18px] w-[18px] text-pink" strokeWidth={1.8} />
          </span>
          <span className="text-[12.5px] font-semibold text-cream">График платежей</span>
          <span className="text-[11px] leading-snug text-mute">Календарь месяца</span>
        </motion.button>
      </div>

      <LimitSheet
        open={limitSheetOpen}
        onClose={() => setLimitSheetOpen(false)}
        categories={data.expenseCategories}
        limits={data.limits}
        initialCategory={limitCategory}
      />
    </NestedScreen>
  )
}

/* ───────────────────── шторка лимита ───────────────────── */

function LimitSheet({
  open,
  onClose,
  categories,
  limits,
  initialCategory,
}: {
  open: boolean
  onClose: () => void
  categories: BudgetCategory[]
  limits: BudgetLimit[]
  initialCategory: string | null
}) {
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')

  const editing = Boolean(initialCategory)

  // синхронизация полей при каждом открытии шторки
  useEffect(() => {
    if (!open) return
    const category = initialCategory ?? categories[0]?.id ?? ''
    setCategoryId(category)
    const existing = limits.find((l) => l.categoryId === category)?.amount
    setAmount(existing ? kopecksToInput(existing) : '')
  }, [open, initialCategory, categories, limits])

  const pickCategory = (next: string) => {
    setCategoryId(next)
    const existing = limits.find((l) => l.categoryId === next)?.amount
    setAmount(existing ? kopecksToInput(existing) : '')
  }

  const kopecks = parseMoneyToKopecks(amount)
  const valid = Boolean(categoryId) && kopecks !== null && kopecks > 0

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? 'Лимит раздела' : 'Добавить лимит'}
      subtitle="Сколько можно потратить до выплаты"
      zIndex={80}
      footer={
        <div className="flex gap-2">
          {editing && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={SPRING}
              onClick={() => {
                if (initialCategory) deleteLimit(initialCategory)
                haptic([10, 30, 12])
                onClose()
              }}
              aria-label="Удалить лимит"
              className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface2 text-pinkhot outline-none"
            >
              <Trash2 className="h-5 w-5" />
            </motion.button>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            disabled={!valid}
            onClick={() => {
              if (!kopecks) return
              upsertLimit(categoryId, kopecks)
              haptic([10, 30, 12])
              onClose()
            }}
            className="h-12 flex-1 cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
          >
            Сохранить лимит
          </motion.button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <div>
          <span className="text-[12px] font-medium text-mute">Раздел бюджета</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {categories.map((category) => {
              const Icon = budgetIcon(category.icon)
              const active = category.id === categoryId
              return (
                <motion.button
                  key={category.id}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING}
                  onClick={() => pickCategory(category.id)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px] font-medium outline-none ${
                    active
                      ? 'border-[1.5px] border-pink bg-[#2A2025] text-pink'
                      : 'border-line bg-surface2 text-mute'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                  {category.label}
                </motion.button>
              )
            })}
          </div>
        </div>
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Лимит в месяц</span>
          <div className="mt-1.5 flex h-12 items-center rounded-2xl border border-line bg-surface2 px-3.5">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Лимит в месяц"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[13px] text-mute">₽</span>
          </div>
        </label>
      </div>
    </Sheet>
  )
}

/* ───────────────────── мелочи ───────────────────── */

function paydayLabel(date: Date): string {
  return `${date.getDate()} ${MONTHS_GEN[date.getMonth()].toLowerCase()}`
}

function pluralDays(n: number): string {
  const d10 = n % 10
  const d100 = n % 100
  if (d10 === 1 && d100 !== 11) return 'день'
  if (d10 >= 2 && d10 <= 4 && (d100 < 10 || d100 >= 20)) return 'дня'
  return 'дней'
}

function activeDreamCount(data: ReturnType<typeof useBudget>): number {
  return data.goals.filter((g) => g.kind === 'dream' && !g.archived).length
}

function coverageLabel(data: ReturnType<typeof useBudget>, goal: Goal): string {
  const progress = goalProgress(data, goal)
  const pct = Math.min(100, Math.round((progress / Math.max(1, goal.target)) * 100))
  return `${formatMoney(progress)} из ${formatMoney(goal.target)} · ${pct}%`
}
