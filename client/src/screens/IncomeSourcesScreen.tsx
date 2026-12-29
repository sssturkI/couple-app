import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { Briefcase, Building2, Laptop, Plus, Sparkles, Trash2, Umbrella } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { MONTHS_GEN } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { formatMoney, kopecksToInput, parseMoneyToKopecks } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  annualIncome,
  createIncomeSource,
  deleteIncomeSource,
  monthlyIncome,
  nextPayout,
  updateIncomeSource,
  useBudget,
  type IncomeFrequency,
  type IncomeSource,
  type IncomeSourceType,
  type WeekendRule,
} from '../store/budgetStore'

/* ─────────────────────── подписи ─────────────────────── */

const TYPE_LABEL: Record<IncomeSourceType, string> = {
  salary: 'Зарплата',
  freelance: 'Фриланс',
  pension: 'Пенсия',
  business: 'Бизнес',
  other: 'Другое',
}

const TYPE_ICON: Record<IncomeSourceType, typeof Briefcase> = {
  salary: Briefcase,
  freelance: Laptop,
  pension: Umbrella,
  business: Building2,
  other: Sparkles,
}

const FREQUENCY_LABEL: Record<IncomeFrequency, string> = {
  monthly: 'раз в месяц',
  twice: 'дважды в месяц',
  weekly: 'раз в неделю',
  daily: 'каждый день',
  shift: 'за смену',
  irregular: 'нерегулярно',
}

const WEEKDAY_LABEL = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const

type Filter = 'all' | 'monthly' | 'rare'

const listV: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
}

const itemV: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring', stiffness: 350, damping: 28, mass: 0.85 },
  },
}

/** «5 февраля» для ближайшей выплаты. */
export function payoutLabel(date: Date): string {
  return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`
}

/* ─────────────────────── экран «Регулярные» ─────────────────────── */

export function IncomeSourcesScreen({ onClose }: { onClose: () => void }) {
  const data = useBudget()
  const [filter, setFilter] = useState<Filter>('all')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState<IncomeSource | null>(null)

  const filtered = useMemo(
    () =>
      data.incomeSources.filter((source) => {
        if (filter === 'all') return true
        const monthly = source.frequency === 'monthly' || source.frequency === 'twice'
        return filter === 'monthly' ? monthly : !monthly
      }),
    [data.incomeSources, filter],
  )

  const year = useMemo(() => annualIncome(data.incomeSources), [data.incomeSources])
  const month = useMemo(() => monthlyIncome(data.incomeSources), [data.incomeSources])

  const openCreate = () => {
    setEditing(null)
    setSheetOpen(true)
    haptic(6)
  }

  const openEdit = (source: IncomeSource) => {
    setEditing(source)
    setSheetOpen(true)
    haptic(6)
  }

  return (
    <NestedScreen
      title="Регулярные доходы"
      subtitle="Зарплата, фриланс и другие повторяющиеся поступления"
      onClose={onClose}
    >
      {/* сводка */}
      <section className="card card-pad">
        <div className="flex items-start justify-between gap-3">
          <CardTitle title="Доходы / В год" />
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={SPRING}
            onClick={openCreate}
            aria-label="Добавить доход"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-pink text-ink outline-none"
          >
            <Plus className="h-5 w-5" strokeWidth={2.2} />
          </motion.button>
        </div>
        <AnimatedMoney
          value={year}
          className="mt-3 block text-[30px] font-semibold tracking-tight text-cream"
        />
        <p className="mt-1 text-[12px] text-mute">
          {formatMoney(month)} в месяц · {data.incomeSources.length}{' '}
          {plural(data.incomeSources.length)}
        </p>
      </section>

      {/* фильтры */}
      <Segmented
        options={[
          { value: 'all', label: 'Все' },
          { value: 'monthly', label: 'Ежемесячно' },
          { value: 'rare', label: 'Реже' },
        ]}
        value={filter}
        onChange={setFilter}
        layoutId="income-filter-pill"
        size="sm"
      />

      {/* список источников */}
      {data.incomeSources.length === 0 ? (
        <div className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-pink/10">
            <Briefcase className="h-5 w-5 text-pink" strokeWidth={1.8} />
          </span>
          <p className="mt-3 text-[13px] font-medium text-cream">Источников пока нет</p>
          <p className="mt-1 text-[12px] leading-relaxed text-mute">
            Добавьте зарплату, фриланс или пенсию — мы покажем сумму в год и ближайшую выплату
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
            onClick={openCreate}
            className="mt-4 cursor-pointer rounded-full bg-pink px-5 py-2.5 text-[12.5px] font-semibold text-ink outline-none"
          >
            Добавить доход
          </motion.button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-8 text-center text-[12.5px] leading-relaxed text-mute">
          В этом фильтре пока пусто
        </div>
      ) : (
        <motion.ul variants={listV} initial="hidden" animate="show" className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {filtered.map((source) => {
              const Icon = TYPE_ICON[source.type]
              const payout = nextPayout(source)
              return (
                <motion.li key={source.id} layout variants={itemV} className="list-none">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    onClick={() => openEdit(source)}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-[22px] border border-line bg-surface p-3.5 text-left outline-none active:border-pink/50"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
                      <Icon className="h-5 w-5 text-pink" strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-cream">
                        {source.label}
                      </span>
                      <span className="block truncate text-[11px] text-mute">
                        {FREQUENCY_LABEL[source.frequency]} ·{' '}
                        {payout ? `ближайшая выплата ${payoutLabel(payout)}` : 'без графика'}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[13.5px] font-semibold tabular-nums text-pink">
                        {formatMoney(source.monthlyAmount)}
                      </span>
                      <span className="block text-[10.5px] text-mute">в месяц</span>
                    </span>
                  </motion.button>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </motion.ul>
      )}

      <IncomeSourceSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        source={editing}
        onDeleted={() => setEditing(null)}
      />
    </NestedScreen>
  )
}

function plural(n: number): string {
  const d10 = n % 10
  const d100 = n % 100
  if (d10 === 1 && d100 !== 11) return 'источник'
  if (d10 >= 2 && d10 <= 4 && (d100 < 10 || d100 >= 20)) return 'источника'
  return 'источников'
}

/* ─────────────────────── шторка источника ─────────────────────── */

const TYPE_OPTIONS: IncomeSourceType[] = ['salary', 'freelance', 'pension', 'business', 'other']
const FREQUENCY_OPTIONS: IncomeFrequency[] = [
  'monthly',
  'twice',
  'weekly',
  'daily',
  'shift',
  'irregular',
]

function IncomeSourceSheet({
  open,
  onClose,
  source = null,
  onDeleted,
}: {
  open: boolean
  onClose: () => void
  source?: IncomeSource | null
  onDeleted?: () => void
}) {
  const [type, setType] = useState<IncomeSourceType>('salary')
  const [amount, setAmount] = useState('')
  const [frequency, setFrequency] = useState<IncomeFrequency>('monthly')
  const [payDay, setPayDay] = useState(5)
  const [weekend, setWeekend] = useState<WeekendRule>('same')
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!open) return
    if (source) {
      setType(source.type)
      setAmount(kopecksToInput(source.monthlyAmount))
      setFrequency(source.frequency)
      setPayDay(source.payDay)
      setWeekend(source.weekend)
    } else {
      setType('salary')
      setAmount('')
      setFrequency('monthly')
      setPayDay(5)
      setWeekend('same')
    }
    setError(false)
  }, [open, source])

  const kopecks = parseMoneyToKopecks(amount)
  const valid = kopecks !== null && kopecks > 0
  const scheduled = frequency === 'monthly' || frequency === 'twice' || frequency === 'weekly'
  const weekly = frequency === 'weekly'

  // Превью ближайшей выплаты — считаем на лету по текущим полям.
  const preview =
    scheduled && valid
      ? nextPayout({
          id: 'preview',
          label: TYPE_LABEL[type],
          type,
          monthlyAmount: kopecks,
          frequency,
          payDay,
          weekend,
          createdAt: 0,
          updatedAt: 0,
        })
      : null

  const submit = () => {
    if (!valid) {
      setError(true)
      haptic(20)
      return
    }
    const input = {
      label: TYPE_LABEL[type],
      type,
      monthlyAmount: kopecks,
      frequency,
      payDay,
      weekend,
    }
    const saved = source ? updateIncomeSource(source.id, input) : createIncomeSource(input)
    if (!saved) {
      setError(true)
      return
    }
    haptic([10, 30, 12])
    onClose()
  }

  const remove = () => {
    if (!source) return
    deleteIncomeSource(source.id)
    haptic([10, 30, 12])
    onDeleted?.()
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={source ? 'Источник дохода' : 'Новый доход'}
      subtitle="Сколько и как часто поступает"
      zIndex={70}
      footer={
        <div className="flex gap-2">
          {source && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={SPRING}
              onClick={remove}
              aria-label="Удалить источник"
              className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface2 text-pinkhot outline-none"
            >
              <Trash2 className="h-5 w-5" />
            </motion.button>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={submit}
            disabled={!valid}
            className="h-12 flex-1 cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
          >
            {source ? 'Сохранить доход' : 'Добавить доход'}
          </motion.button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        {/* тип */}
        <div>
          <span className="text-[12px] font-medium text-mute">Тип</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {TYPE_OPTIONS.map((option) => {
              const active = type === option
              return (
                <motion.button
                  key={option}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING}
                  onClick={() => setType(option)}
                  className={`cursor-pointer rounded-full border px-3.5 py-2 text-[12px] font-medium outline-none ${
                    active
                      ? 'border-[1.5px] border-pink bg-[#2A2025] text-pink'
                      : 'border-line bg-surface2 text-mute'
                  }`}
                >
                  {TYPE_LABEL[option]}
                </motion.button>
              )
            })}
          </div>
        </div>

        {/* сумма в месяц */}
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Сумма в месяц</span>
          <div
            className={`mt-1.5 flex h-12 items-center rounded-2xl border bg-surface2 px-3.5 ${
              error ? 'border-pinkhot' : 'border-line'
            }`}
          >
            <input
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))
                setError(false)
              }}
              inputMode="decimal"
              placeholder="0"
              aria-label="Сумма в месяц"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[13px] text-mute">₽</span>
          </div>
          {error && (
            <p className="mt-1 text-[11px] text-pinkhot">Введите сумму больше нуля</p>
          )}
        </label>

        {/* частота */}
        <div>
          <span className="text-[12px] font-medium text-mute">Частота</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {FREQUENCY_OPTIONS.map((option) => {
              const active = frequency === option
              return (
                <motion.button
                  key={option}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={() => setFrequency(option)}
                  className={`cursor-pointer rounded-2xl border px-3 py-2.5 text-left text-[12px] font-medium outline-none ${
                    active
                      ? 'border-[1.5px] border-pink bg-[#2A2025] text-pink'
                      : 'border-line bg-surface2 text-mute'
                  }`}
                >
                  {FREQUENCY_LABEL[option]}
                </motion.button>
              )
            })}
          </div>
        </div>

        {/* день выплаты */}
        {scheduled && (
          <div>
            <span className="text-[12px] font-medium text-mute">
              {weekly ? 'День недели' : 'День выплаты'}
            </span>
            {weekly ? (
              <div className="mt-1.5 flex gap-1.5">
                {WEEKDAY_LABEL.map((day, index) => {
                  const active = payDay === index + 1
                  return (
                    <motion.button
                      key={day}
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      transition={SPRING}
                      onClick={() => setPayDay(index + 1)}
                      className={`flex h-10 flex-1 cursor-pointer items-center justify-center rounded-xl border text-[11.5px] font-medium outline-none ${
                        active
                          ? 'border-[1.5px] border-pink bg-[#2A2025] text-pink'
                          : 'border-line bg-surface2 text-mute'
                      }`}
                    >
                      {day}
                    </motion.button>
                  )
                })}
              </div>
            ) : (
              <div className="mt-1.5 flex items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={SPRING}
                  onClick={() => setPayDay((d) => Math.max(1, d - 1))}
                  aria-label="Предыдущий день"
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-line bg-surface2 text-lg text-cream outline-none"
                >
                  −
                </motion.button>
                <div className="flex h-11 flex-1 items-center justify-center rounded-2xl border border-line bg-surface2">
                  <span className="text-[15px] font-semibold tabular-nums text-cream">{payDay}</span>
                  <span className="ml-1.5 text-[11.5px] text-mute">числа</span>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={SPRING}
                  onClick={() => setPayDay((d) => Math.min(31, d + 1))}
                  aria-label="Следующий день"
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-line bg-surface2 text-lg text-cream outline-none"
                >
                  +
                </motion.button>
              </div>
            )}
          </div>
        )}

        {/* поведение в выходной */}
        {scheduled && (
          <div>
            <span className="text-[12px] font-medium text-mute">Если выплата в выходной</span>
            <Segmented
              options={[
                { value: 'before', label: 'Раньше' },
                { value: 'same', label: 'В тот же день' },
                { value: 'after', label: 'Позже' },
              ]}
              value={weekend}
              onChange={setWeekend}
              layoutId="weekend-rule-pill"
              size="sm"
              className="mt-1.5"
            />
            <AnimatePresence initial={false}>
              {preview && (
                <motion.p
                  key={preview.toISOString()}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={SPRING}
                  className="mt-2 text-[11.5px] text-pink"
                >
                  Ближайшая выплата: {payoutLabel(preview)}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        )}

        <p className="pb-1 text-[11px] leading-relaxed text-mute">
          Сумма указывается за месяц. Для «раз в неделю» и «за смену» введите среднюю сумму
          месяца — она попадёт в годовой итог.
        </p>
      </div>
    </Sheet>
  )
}
