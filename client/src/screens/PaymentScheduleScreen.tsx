import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowDownLeft,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Landmark,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { Sheet } from '../components/Sheet'
import { MONTHS_NOM, daysInMonth, toDateKey } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { formatMoney } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  markOnboardingSeen,
  useBudget,
  type IncomeSource,
  type WeekendRule,
} from '../store/budgetStore'

/* ───────────────────── платежи месяца ───────────────────── */

export interface DayPayment {
  dateKey: string
  label: string
  amount: number
  kind: 'payment' | 'loan' | 'income'
}

const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const

/** Сдвиг даты по правилу выходного. */
function adjustWeekend(date: Date, rule: WeekendRule): Date {
  const weekday = date.getDay()
  if (weekday !== 0 && weekday !== 6) return date
  if (rule === 'before') {
    const d = new Date(date)
    d.setDate(d.getDate() - (weekday === 6 ? 1 : 2))
    return d
  }
  if (rule === 'after') {
    const d = new Date(date)
    d.setDate(d.getDate() + (weekday === 6 ? 2 : 1))
    return d
  }
  return date
}

/** Все даты выплат источника в конкретном месяце. */
function payoutsInMonth(source: IncomeSource, year: number, month: number): Date[] {
  const days = daysInMonth(year, month)
  const out: Date[] = []
  if (source.frequency === 'irregular' || source.frequency === 'shift') return out
  if (source.frequency === 'daily') {
    for (let d = 1; d <= days; d += 1) out.push(adjustWeekend(new Date(year, month, d), source.weekend))
    return out
  }
  if (source.frequency === 'weekly') {
    const target = Math.min(6, Math.max(0, source.payDay - 1))
    for (let d = 1; d <= days; d += 1) {
      const date = new Date(year, month, d)
      if ((date.getDay() + 6) % 7 === target) out.push(adjustWeekend(date, source.weekend))
    }
    return out
  }
  const daysList =
    source.frequency === 'twice' ? [source.payDay, Math.min(31, source.payDay + 14)] : [source.payDay]
  for (const day of daysList) {
    const safe = Math.min(day, days)
    out.push(adjustWeekend(new Date(year, month, safe), source.weekend))
  }
  return out
}

/** Сумма одной выплаты из месячной суммы. */
function payoutAmount(source: IncomeSource): number {
  if (source.frequency === 'twice') return Math.round(source.monthlyAmount / 2)
  if (source.frequency === 'weekly') return Math.round(source.monthlyAmount / 4)
  if (source.frequency === 'daily') return Math.round(source.monthlyAmount / 30)
  return source.monthlyAmount
}

/** Календарь платежей месяца: подписки, кредиты и выплаты. */
export function paymentsForMonth(
  data: ReturnType<typeof useBudget>,
  year: number,
  month: number,
): DayPayment[] {
  const out: DayPayment[] = []
  const key = (d: Date) => toDateKey(d)

  for (const payment of data.payments) {
    const every = Math.max(1, payment.everyMonths ?? 1)
    // редкие платежи показываем в месяцах, кратных периоду (январь = 0)
    if (month % every !== 0) continue
    const day = Math.min(payment.day, daysInMonth(year, month))
    out.push({
      dateKey: key(new Date(year, month, day)),
      label: payment.label,
      amount: payment.amount,
      kind: 'payment',
    })
  }

  for (const loan of data.loans) {
    if (loan.closedAt || loan.kind !== 'loan' || loan.monthly <= 0) continue
    const day = Math.min(loan.payDay ?? 1, daysInMonth(year, month))
    out.push({
      dateKey: key(new Date(year, month, day)),
      label: `${loan.title} · платёж`,
      amount: loan.monthly,
      kind: 'loan',
    })
  }

  for (const source of data.incomeSources) {
    for (const date of payoutsInMonth(source, year, month)) {
      out.push({
        dateKey: key(date),
        label: `${source.label} · выплата`,
        amount: payoutAmount(source),
        kind: 'income',
      })
    }
  }

  return out.sort((a, b) => a.dateKey.localeCompare(b.dateKey))
}

/* ───────────────────── экран графика ───────────────────── */

/**
 * График платежей: календарь месяца с точками платежей и списком
 * выбранного дня. При первом входе — онбординг «Новый платёж».
 */
export function PaymentScheduleScreen({ onClose }: { onClose: () => void }) {
  const data = useBudget()
  const today = new Date()
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(toDateKey(today))
  const [onboardingOpen, setOnboardingOpen] = useState(!data.plan.onboardingSeen)

  useEffect(() => {
    if (!data.plan.onboardingSeen) markOnboardingSeen()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const year = view.getFullYear()
  const month = view.getMonth()
  const payments = useMemo(() => paymentsForMonth(data, year, month), [data, year, month])
  const byDay = useMemo(() => {
    const map = new Map<string, DayPayment[]>()
    for (const payment of payments) {
      const list = map.get(payment.dateKey) ?? []
      list.push(payment)
      map.set(payment.dateKey, list)
    }
    return map
  }, [payments])

  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7
  const days = daysInMonth(year, month)
  const todayKey = toDateKey(today)
  const selectedPayments = byDay.get(selected) ?? []
  const monthTotal = payments.reduce(
    (sum, p) => sum + (p.kind === 'income' ? 0 : p.amount),
    0,
  )
  const incomeTotal = payments.reduce(
    (sum, p) => sum + (p.kind === 'income' ? p.amount : 0),
    0,
  )

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const keyOf = (day: number) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

  return (
    <NestedScreen
      title="График платежей"
      subtitle="Подписки, кредиты и выплаты"
      onClose={onClose}
    >
      {/* месяц */}
      <div className="flex items-center justify-between px-1">
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={SPRING}
          onClick={() => {
            setView(new Date(year, month - 1, 1))
            haptic(6)
          }}
          aria-label="Предыдущий месяц"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line bg-surface2 text-mute outline-none"
        >
          <ChevronLeft className="h-4 w-4" />
        </motion.button>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={`${year}-${month}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={SPRING}
            className="text-[15px] font-semibold text-cream"
          >
            {MONTHS_NOM[month]} {year}
          </motion.p>
        </AnimatePresence>
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={SPRING}
          onClick={() => {
            setView(new Date(year, month + 1, 1))
            haptic(6)
          }}
          aria-label="Следующий месяц"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line bg-surface2 text-mute outline-none"
        >
          <ChevronRight className="h-4 w-4" />
        </motion.button>
      </div>

      {/* календарь */}
      <section className="card card-pad">
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS_SHORT.map((day) => (
            <span
              key={day}
              className="pb-1 text-center text-[10.5px] font-medium uppercase text-mute"
            >
              {day}
            </span>
          ))}
          {cells.map((day, index) => {
            if (!day) return <span key={`empty-${index}`} />
            const key = keyOf(day)
            const isToday = key === todayKey
            const isSelected = key === selected
            const dayPayments = byDay.get(key) ?? []
            const hasIncome = dayPayments.some((p) => p.kind === 'income')
            const hasExpense = dayPayments.some((p) => p.kind !== 'income')
            return (
              <motion.button
                key={key}
                type="button"
                whileTap={{ scale: 0.86 }}
                transition={SPRING}
                onClick={() => {
                  setSelected(key)
                  haptic(6)
                }}
                aria-label={`${day} ${MONTHS_NOM[month]}`}
                aria-pressed={isSelected}
                className={`relative flex h-11 flex-col items-center justify-center rounded-2xl text-[13px] outline-none ${
                  isSelected
                    ? 'bg-pink font-semibold text-ink'
                    : isToday
                      ? 'text-pink'
                      : 'text-cream'
                }`}
              >
                {day}
                {dayPayments.length > 0 && (
                  <span className="mt-0.5 flex h-1 gap-0.5">
                    {hasIncome && (
                      <span
                        className={`h-1 w-1 rounded-full ${isSelected ? 'bg-ink' : 'bg-pink'}`}
                      />
                    )}
                    {hasExpense && (
                      <span
                        className={`h-1 w-1 rounded-full ${isSelected ? 'bg-ink/70' : 'bg-mute'}`}
                      />
                    )}
                  </span>
                )}
              </motion.button>
            )
          })}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-3 text-[11.5px]">
          <span className="text-mute">
            Списания: <span className="font-semibold text-cream">{formatMoney(monthTotal)}</span>
          </span>
          <span className="text-mute">
            Выплаты: <span className="font-semibold text-pink">{formatMoney(incomeTotal)}</span>
          </span>
        </div>
      </section>

      {/* платежи выбранного дня */}
      <section className="card card-pad">
        <CardTitle
          title="Платежи дня"
          right={<span className="text-[12px] tabular-nums text-mute">{selectedPayments.length}</span>}
        />
        {selectedPayments.length === 0 ? (
          <p className="mt-3 text-[12.5px] leading-relaxed text-mute">
            Платежей в этот день нет — выберите другой день в календаре
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {selectedPayments.map((payment, index) => (
                <motion.li
                  key={`${payment.dateKey}-${payment.label}-${index}`}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={SPRING}
                  className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface2 px-3.5 py-3"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      payment.kind === 'income'
                        ? 'bg-pink/10 text-pink'
                        : 'bg-surface text-mute'
                    }`}
                  >
                    {payment.kind === 'income' ? (
                      <ArrowDownLeft className="h-4 w-4" strokeWidth={2} />
                    ) : payment.kind === 'loan' ? (
                      <Landmark className="h-4 w-4" strokeWidth={2} />
                    ) : (
                      <Banknote className="h-4 w-4" strokeWidth={2} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-cream">
                    {payment.label}
                  </span>
                  <span
                    className={`shrink-0 text-[13px] font-semibold tabular-nums ${
                      payment.kind === 'income' ? 'text-pink' : 'text-cream'
                    }`}
                  >
                    {payment.kind === 'income' ? '+' : '−'}
                    {formatMoney(payment.amount)}
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      {/* онбординг при первом входе */}
      <OnboardingSheet open={onboardingOpen} onClose={() => setOnboardingOpen(false)} />
    </NestedScreen>
  )
}

/* ───────────────────── онбординг «Новый платёж» ───────────────────── */

const ONBOARDING_PAGES = [
  {
    title: 'Платежи видны на календаре',
    text: 'Подписки, связь, кредиты и выплаты зарплаты — всё расставлено по дням месяца. Розовая точка — поступление, серая — списание.',
  },
  {
    title: 'Добавляйте свои платежи',
    text: 'Регулярные платежи задаются в тесте бюджета, кредиты — в разделе «Кредиты». Редкие — раз в несколько месяцев — тоже попадут в график.',
  },
  {
    title: 'План всегда под рукой',
    text: 'Итоги месяца внизу календаря: сколько уйдёт на списания и сколько придёт выплат — удобно сверяться с подушкой и лимитами.',
  },
]

function OnboardingSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [page, setPage] = useState(0)
  const last = page === ONBOARDING_PAGES.length - 1

  return (
    <Sheet open={open} onClose={onClose} title="Новый платёж" subtitle="Как читать график" zIndex={90}>
      <div className="flex flex-col gap-4 pb-2">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={page}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={SPRING}
          >
            <p className="text-[15px] font-semibold text-cream">
              {ONBOARDING_PAGES[page].title}
            </p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
              {ONBOARDING_PAGES[page].text}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            {ONBOARDING_PAGES.map((_, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full transition-all ${
                  index === page ? 'w-4 bg-pink' : 'w-1.5 bg-line'
                }`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              onClick={() => {
                haptic(6)
                onClose()
              }}
              className="cursor-pointer rounded-full border border-line bg-surface2 px-4 py-2 text-[12px] font-medium text-mute outline-none"
            >
              Пропустить
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              onClick={() => {
                haptic(8)
                if (last) onClose()
                else setPage((p) => p + 1)
              }}
              className="cursor-pointer rounded-full bg-pink px-5 py-2 text-[12px] font-semibold text-ink outline-none"
            >
              {last ? 'Понятно' : 'Далее'}
            </motion.button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}
