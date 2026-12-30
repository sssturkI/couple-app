import { AnimatePresence, motion } from 'motion/react'
import { CalendarClock, ChevronRight, FileText, HeartPulse } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { budgetIcon } from '../components/BudgetIcons'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { MONTHS_NOM, addDays, toDateKey } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { formatMoney } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  expenseCategoryLabel,
  financialHealth,
  periodTotals,
  prevMonthTotals,
  useBudget,
  type Operation,
} from '../store/budgetStore'

type Period = 'week' | 'month' | 'year'

const PERIOD_LABEL: Record<Period, string> = {
  week: 'Неделя',
  month: 'Месяц',
  year: 'Год',
}

/** Папка «Аналитика»: периоды, итоги, категории и финансовое здоровье. */
export function AnalyticsScreen({
  onClose,
  onOpenPaymentSchedule,
}: {
  onClose: () => void
  onOpenPaymentSchedule: () => void
}) {
  const data = useBudget()
  const [period, setPeriod] = useState<Period>('month')
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  const now = new Date()
  const range = useMemo(() => {
    if (period === 'week') {
      const from = toDateKey(addDays(now, -6))
      return { from, to: toDateKey(now), days: 7 }
    }
    if (period === 'month') {
      const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
      const to = toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0))
      return { from, to, days: now.getDate() }
    }
    return { from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-12-31`, days: 365 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period])

  const totals = useMemo(
    () => periodTotals(data, range.from, range.to),
    [data, range.from, range.to],
  )
  const prev = useMemo(() => {
    if (period !== 'month') return null
    return prevMonthTotals(data)
  }, [data, period])

  // отложено за период: переводы-пополнения целей
  const savedInPeriod = useMemo(
    () =>
      data.operations
        .filter(
          (op) =>
            op.goalId &&
            op.goalDelta === 1 &&
            op.dateKey >= range.from &&
            op.dateKey <= range.to,
        )
        .reduce((sum, op) => sum + op.amount, 0),
    [data.operations, range.from, range.to],
  )

  const flexiblePerDay =
    range.days > 0 ? Math.round(totals.expense / range.days) : totals.expense
  const leftFromIncome = totals.income - totals.expense
  const vsPrevMonth =
    prev && prev.expense > 0
      ? Math.round(((totals.expense - prev.expense) / prev.expense) * 100)
      : null

  // траты по категориям за период
  const byCategory = useMemo(() => {
    const map = new Map<string, number>()
    for (const op of data.operations as Operation[]) {
      if (op.type !== 'expense') continue
      if (op.dateKey < range.from || op.dateKey > range.to) continue
      const key = op.categoryId ?? 'other'
      map.set(key, (map.get(key) ?? 0) + op.amount)
    }
    return [...map.entries()]
      .map(([id, amount]) => ({
        id,
        label: expenseCategoryLabel(data, id),
        icon: data.expenseCategories.find((c) => c.id === id)?.icon,
        amount,
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [data, range.from, range.to])

  const maxCategory = byCategory[0]?.amount ?? 1
  const health = useMemo(() => financialHealth(data), [data])
  const monthName = MONTHS_NOM[now.getMonth()].toLowerCase()

  const mini = [
    { label: 'Отложено', value: formatMoney(savedInPeriod), hint: 'пополнения целей' },
    { label: 'Гибкие траты в день', value: formatMoney(flexiblePerDay), hint: PERIOD_LABEL[period].toLowerCase() },
    {
      label: 'Осталось от дохода',
      value: formatMoney(leftFromIncome),
      hint: leftFromIncome >= 0 ? 'в плюсе' : 'перерасход',
    },
    {
      label: 'К прошлому месяцу',
      value: vsPrevMonth === null ? '—' : `${vsPrevMonth > 0 ? '+' : ''}${vsPrevMonth}%`,
      hint: 'расходы',
    },
  ]

  return (
    <NestedScreen
      title="Аналитика"
      subtitle={`Траты и доходы · ${monthName}`}
      onClose={onClose}
    >
      {/* период */}
      <Segmented
        options={[
          { value: 'week', label: 'Неделя' },
          { value: 'month', label: 'Месяц' },
          { value: 'year', label: 'Год' },
        ]}
        value={period}
        onChange={(next) => {
          setPeriod(next)
          haptic(6)
        }}
        layoutId="analytics-period-pill"
      />

      {/* календарь платежей */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        transition={SPRING}
        onClick={() => {
          haptic(6)
          onOpenPaymentSchedule()
        }}
        className="card card-pad flex w-full cursor-pointer items-center gap-3 text-left outline-none active:border-pink/50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
          <CalendarClock className="h-5 w-5 text-pink" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold text-cream">Календарь платежей</span>
          <span className="block text-[11.5px] text-mute">Подписки, кредиты и выплаты по дням</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mute" />
      </motion.button>

      {/* осталось за период */}
      <section className="card card-pad">
        <CardTitle title={`Осталось за период · ${PERIOD_LABEL[period].toLowerCase()}`} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-line bg-surface2 p-3">
            <p className="text-[11px] text-mute">Доходы</p>
            <AnimatedMoney
              value={totals.income}
              prefix="+"
              className="mt-1 block text-[16px] font-semibold text-pink"
            />
          </div>
          <div className="rounded-2xl border border-line bg-surface2 p-3">
            <p className="text-[11px] text-mute">Расходы</p>
            <AnimatedMoney
              value={totals.expense}
              prefix="−"
              className="mt-1 block text-[16px] font-semibold text-cream"
            />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-3">
          <span className="text-[12px] text-mute">Разница</span>
          <span
            className={`text-[14px] font-semibold tabular-nums ${
              leftFromIncome >= 0 ? 'text-pink' : 'text-pinkhot'
            }`}
          >
            {leftFromIncome >= 0 ? '+' : '−'}
            {formatMoney(Math.abs(leftFromIncome))}
          </span>
        </div>
      </section>

      {/* мини-карточки */}
      <div className="grid grid-cols-2 gap-2">
        {mini.map((card) => (
          <div key={card.label} className="card card-pad">
            <p className="text-[11px] text-mute">{card.label}</p>
            <p className="mt-1 text-[15px] font-semibold tabular-nums text-cream">{card.value}</p>
            <p className="mt-0.5 text-[10.5px] text-mute">{card.hint}</p>
          </div>
        ))}
      </div>

      {/* траты по категориям */}
      <section className="card card-pad">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={SPRING}
          onClick={() => {
            setCategoriesOpen((v) => !v)
            haptic(6)
          }}
          className="flex w-full cursor-pointer items-center justify-between text-left outline-none"
        >
          <span className="text-[13.5px] font-semibold text-cream">Траты по категориям</span>
          <span className="text-[13px] font-medium text-pink">
            {categoriesOpen ? 'скрыть' : '›'}
          </span>
        </motion.button>
        <AnimatePresence initial={false}>
          {categoriesOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={SPRING}
              className="overflow-hidden"
            >
              {byCategory.length === 0 ? (
                <p className="pt-3 text-[12px] text-mute">Трат за период пока нет</p>
              ) : (
                <div className="flex flex-col gap-2.5 pt-3">
                  {byCategory.map((row) => {
                    const Icon = budgetIcon(row.icon)
                    return (
                      <div key={row.id}>
                        <div className="flex items-center justify-between gap-3">
                          <span className="flex min-w-0 items-center gap-2 text-[12.5px] text-cream">
                            <Icon className="h-3.5 w-3.5 shrink-0 text-pink" strokeWidth={1.8} />
                            <span className="truncate">{row.label}</span>
                          </span>
                          <span className="shrink-0 text-[12px] font-semibold tabular-nums text-cream">
                            {formatMoney(row.amount)}
                          </span>
                        </div>
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-line">
                          <motion.div
                            className="h-full rounded-full bg-pink"
                            initial={{ width: 0 }}
                            animate={{ width: `${(row.amount / maxCategory) * 100}%` }}
                            transition={SPRING}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* финансовое здоровье */}
      <section className="card card-pad">
        <div className="flex items-center gap-2">
          <HeartPulse className="h-4 w-4 text-pink" strokeWidth={1.8} />
          <p className="text-[13.5px] font-semibold text-cream">Финансовое здоровье</p>
          <span className="ml-auto text-[13px] font-semibold text-pink">{health.label}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
          <motion.div
            className={`h-full rounded-full ${
              health.score >= 75 ? 'bg-pink' : health.score >= 50 ? 'bg-pink/80' : 'bg-pinkhot'
            }`}
            initial={{ width: 0 }}
            animate={{ width: `${health.score}%` }}
            transition={SPRING}
          />
        </div>
        <div className="mt-3 flex flex-col divide-y divide-line/60">
          <div className="flex items-center justify-between py-2">
            <span className="text-[12px] text-mute">Норма сбережений</span>
            <span className="text-[12.5px] font-semibold text-cream">{health.savingsRate}%</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-[12px] text-mute">Подушка покрывает</span>
            <span className="text-[12.5px] font-semibold text-cream">
              {health.coverageMonths} мес
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-[12px] text-mute">Долговая нагрузка</span>
            <span
              className={`text-[12.5px] font-semibold ${
                health.debtLoad > 30 ? 'text-pinkhot' : 'text-cream'
              }`}
            >
              {health.debtLoad}% дохода
            </span>
          </div>
        </div>
      </section>

      {/* полный отчёт */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        transition={SPRING}
        onClick={() => {
          setReportOpen(true)
          haptic(6)
        }}
        className="card card-pad flex w-full cursor-pointer items-center gap-3 text-left outline-none active:border-pink/50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
          <FileText className="h-5 w-5 text-pink" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold text-cream">Полный отчёт</span>
          <span className="block text-[11.5px] text-mute">Все цифры за месяц списком</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mute" />
      </motion.button>

      <ReportSheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        totals={totals}
        savedInPeriod={savedInPeriod}
        byCategory={byCategory}
        health={health}
        periodLabel={PERIOD_LABEL[period]}
      />
    </NestedScreen>
  )
}

/* ───────────────────── полный отчёт ───────────────────── */

function ReportSheet({
  open,
  onClose,
  totals,
  savedInPeriod,
  byCategory,
  health,
  periodLabel,
}: {
  open: boolean
  onClose: () => void
  totals: { income: number; expense: number }
  savedInPeriod: number
  byCategory: { id: string; label: string; amount: number }[]
  health: ReturnType<typeof financialHealth>
  periodLabel: string
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Полный отчёт"
      subtitle={`Все цифры · ${periodLabel.toLowerCase()}`}
      zIndex={80}
    >
      <div className="flex flex-col gap-3 pb-2">
        <div className="flex flex-col divide-y divide-line/60 rounded-[22px] border border-line bg-surface2 px-4">
          {[
            { label: 'Доходы', value: `+${formatMoney(totals.income)}` },
            { label: 'Расходы', value: `−${formatMoney(totals.expense)}` },
            { label: 'Отложено на цели', value: formatMoney(savedInPeriod) },
            {
              label: 'Разница',
              value: `${totals.income - totals.expense >= 0 ? '+' : '−'}${formatMoney(
                Math.abs(totals.income - totals.expense),
              )}`,
            },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 py-3">
              <span className="text-[12.5px] text-mute">{row.label}</span>
              <span className="text-[13px] font-semibold tabular-nums text-cream">{row.value}</span>
            </div>
          ))}
        </div>

        <div>
          <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.18em] text-mute">
            Куда ушли деньги
          </p>
          <div className="mt-2 flex flex-col divide-y divide-line/60 rounded-[22px] border border-line bg-surface2 px-4">
            {byCategory.length === 0 && (
              <p className="py-3 text-[12px] text-mute">Трат за период нет</p>
            )}
            {byCategory.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-3 py-3">
                <span className="truncate text-[12.5px] text-cream">{row.label}</span>
                <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-cream">
                  {formatMoney(row.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.18em] text-mute">
            Здоровье
          </p>
          <div className="mt-2 flex flex-col divide-y divide-line/60 rounded-[22px] border border-line bg-surface2 px-4">
            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-[12.5px] text-mute">Итоговая оценка</span>
              <span className="text-[13px] font-semibold text-pink">
                {health.label} · {health.score}/100
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-[12.5px] text-mute">Сбережения</span>
              <span className="text-[13px] font-semibold text-cream">{health.savingsRate}%</span>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-[12.5px] text-mute">Подушка</span>
              <span className="text-[13px] font-semibold text-cream">
                {health.coverageMonths} мес
              </span>
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  )
}
