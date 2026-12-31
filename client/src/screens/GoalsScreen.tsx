import { AnimatePresence, motion } from 'motion/react'
import { PiggyBank, Plus, Target, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { OperationRow } from '../components/OperationRow'
import { budgetIcon } from '../components/BudgetIcons'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { CalendarSheet } from './OperationSheet'
import { MONTHS_GEN, toDateKey } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { formatMoney, kopecksToInput, parseMoneyToKopecks } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  createGoal,
  cushionCoverageMonths,
  cushionGoal,
  deleteGoal,
  goalHistory,
  goalMonthSaved,
  goalProgress,
  monthKeyOf,
  topUpGoal,
  updateGoal,
  useBudget,
  withdrawFromCushion,
  type Account,
  type Goal,
} from '../store/budgetStore'

/* ───────────────────── категории мечты ───────────────────── */

const DREAM_CATEGORIES = [
  { id: 'vacation', label: 'Отпуск', icon: 'plane' },
  { id: 'tech', label: 'Техника', icon: 'laptop' },
  { id: 'home', label: 'Дом', icon: 'home' },
  { id: 'car', label: 'Машина', icon: 'car' },
  { id: 'gift', label: 'Подарок', icon: 'gift' },
  { id: 'star', label: 'Другое', icon: 'star' },
]

type Tab = 'dreams' | 'cushion'

/**
 * Папка «Цели»: вкладки «Мечты» и «Подушка безопасности», пополнение,
 * снятие, план и история.
 */
export function GoalsScreen({ onClose }: { onClose: () => void }) {
  const data = useBudget()
  const [tab, setTab] = useState<Tab>('dreams')
  const [dreamSheetOpen, setDreamSheetOpen] = useState(false)
  const [editingDream, setEditingDream] = useState<Goal | null>(null)
  const [topUpGoalId, setTopUpGoalId] = useState<string | null>(null)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [cushionPlanOpen, setCushionPlanOpen] = useState(false)

  const dreams = useMemo(
    () => data.goals.filter((g) => g.kind === 'dream' && !g.archived),
    [data.goals],
  )
  const cushion = cushionGoal(data)
  const monthKey = monthKeyOf(toDateKey(new Date()))

  const dreamsSaved = dreams.reduce((sum, g) => sum + goalProgress(data, g), 0)
  const dreamsTarget = dreams.reduce((sum, g) => sum + g.target, 0)
  const dreamsMonth = dreams.reduce((sum, g) => sum + goalMonthSaved(data, g.id, monthKey), 0)

  return (
    <NestedScreen
      title="Цели"
      subtitle="Копите на важное"
      onClose={onClose}
      right={
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={SPRING}
          onClick={() => {
            setEditingDream(null)
            setDreamSheetOpen(true)
            haptic(6)
          }}
          aria-label="Новая мечта"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-pink text-ink outline-none"
        >
          <Plus className="h-5 w-5" strokeWidth={2.2} />
        </motion.button>
      }
    >
      <Segmented
        options={[
          { value: 'dreams', label: 'Мечты' },
          { value: 'cushion', label: 'Подушка безопасности' },
        ]}
        value={tab}
        onChange={setTab}
        layoutId="goals-tab-pill"
      />

      {tab === 'dreams' ? (
        <>
          {/* накоплено на мечты */}
          <section className="card card-pad">
            <CardTitle title="Накоплено на мечты" />
            <AnimatedMoney
              value={dreamsSaved}
              className="mt-3 block text-[30px] font-semibold tracking-tight text-cream"
            />
            <p className="mt-1 text-[12px] text-mute">
              из {formatMoney(dreamsTarget)} · отложено в текущем месяце{' '}
              <span className="font-semibold text-pink">{formatMoney(dreamsMonth)}</span>
            </p>
            {dreamsTarget > 0 && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
                <motion.div
                  className="h-full rounded-full bg-pink"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.min(100, Math.round((dreamsSaved / dreamsTarget) * 100))}%`,
                  }}
                  transition={SPRING}
                />
              </div>
            )}
          </section>

          {/* ваши мечты */}
          <section>
            <CardTitle
              title="Ваши мечты"
              right={
                <span className="text-[12px] tabular-nums text-mute">{dreams.length}</span>
              }
            />
            {dreams.length === 0 ? (
              <div className="mt-2 rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-10 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-pink/10">
                  <Target className="h-5 w-5 text-pink" strokeWidth={1.8} />
                </span>
                <p className="mt-3 text-[13px] font-medium text-cream">Нет активных целей</p>
                <p className="mt-1 text-[12px] leading-relaxed text-mute">
                  Добавьте мечту — и накопления появятся в бюджете
                </p>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={() => {
                    setEditingDream(null)
                    setDreamSheetOpen(true)
                    haptic(6)
                  }}
                  className="mt-4 cursor-pointer rounded-full bg-pink px-5 py-2.5 text-[12.5px] font-semibold text-ink outline-none"
                >
                  Новая мечта
                </motion.button>
              </div>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                <AnimatePresence initial={false}>
                  {dreams.map((dream) => {
                    const progress = goalProgress(data, dream)
                    const pct = Math.min(100, Math.round((progress / Math.max(1, dream.target)) * 100))
                    const Icon = budgetIcon(dream.icon)
                    const done = progress >= dream.target
                    return (
                      <motion.div
                        key={dream.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={SPRING}
                        className="card card-pad"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                              done ? 'bg-pink text-ink' : 'bg-pink/10 text-pink'
                            }`}
                          >
                            <Icon className="h-5 w-5" strokeWidth={1.8} />
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDream(dream)
                              setDreamSheetOpen(true)
                              haptic(6)
                            }}
                            className="min-w-0 flex-1 cursor-pointer text-left outline-none"
                          >
                            <span className="block truncate text-[13.5px] font-semibold text-cream">
                              {dream.title}
                            </span>
                            <span className="block text-[11px] text-mute">
                              {dream.deadlineKey
                                ? `до ${deadlineLabel(dream.deadlineKey)} · план ${formatMoney(dream.monthly)}/мес`
                                : `план ${formatMoney(dream.monthly)}/мес`}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              haptic(10)
                              deleteGoal(dream.id)
                            }}
                            aria-label={`Удалить мечту ${dream.title}`}
                            className="shrink-0 cursor-pointer p-1.5 text-mute/60 outline-none transition-colors hover:text-pinkhot"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="mt-3 flex items-baseline justify-between gap-3">
                          <AnimatedMoney
                            value={progress}
                            className="text-[17px] font-semibold text-cream"
                          />
                          <span className="text-[11.5px] text-mute">
                            из {formatMoney(dream.target)} · {pct}%
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                          <motion.div
                            className="h-full rounded-full bg-pink"
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={SPRING}
                          />
                        </div>
                        <div className="mt-3 flex gap-2">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            transition={SPRING}
                            onClick={() => {
                              setTopUpGoalId(dream.id)
                              haptic(6)
                            }}
                            className="flex-1 cursor-pointer rounded-full bg-pink py-2.5 text-[12px] font-semibold text-ink outline-none"
                          >
                            Пополнить
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            transition={SPRING}
                            onClick={() => {
                              setEditingDream(dream)
                              setDreamSheetOpen(true)
                              haptic(6)
                            }}
                            className="flex-1 cursor-pointer rounded-full border border-line bg-surface2 py-2.5 text-[12px] font-medium text-cream outline-none"
                          >
                            Изменить
                          </motion.button>
                        </div>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          {cushion ? (
            <>
              {/* собрано */}
              <section className="card card-pad border-pink/60">
                <CardTitle title="Подушка безопасности" />
                <p className="mt-3 text-[11.5px] text-mute">
                  Собрано {formatMoney(goalProgress(data, cushion))} из{' '}
                  {formatMoney(cushion.target)}
                </p>
                <AnimatedMoney
                  value={goalProgress(data, cushion)}
                  className="mt-1 block text-[30px] font-semibold tracking-tight text-cream"
                />
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
                  <motion.div
                    className="h-full rounded-full bg-pink"
                    initial={{ width: 0 }}
                    animate={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (goalProgress(data, cushion) / Math.max(1, cushion.target)) * 100,
                        ),
                      )}%`,
                    }}
                    transition={SPRING}
                  />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl border border-line bg-surface2 p-3">
                    <p className="text-[11px] text-mute">Покрытие</p>
                    <p className="mt-0.5 text-[15px] font-semibold text-cream">
                      {cushionCoverageMonths(data)} мес
                    </p>
                  </div>
                  <div className="rounded-2xl border border-line bg-surface2 p-3">
                    <p className="text-[11px] text-mute">Отложено в месяце</p>
                    <p className="mt-0.5 text-[15px] font-semibold text-pink">
                      {formatMoney(goalMonthSaved(data, cushion.id, monthKey))}
                    </p>
                  </div>
                </div>
              </section>

              {/* план */}
              <section className="card card-pad">
                <CardTitle
                  title="План"
                  right={
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING}
                      onClick={() => {
                        setCushionPlanOpen(true)
                        haptic(6)
                      }}
                      className="cursor-pointer rounded-full px-2 py-0.5 text-[11.5px] font-medium text-pink outline-none"
                    >
                      Изменить план
                    </motion.button>
                  }
                />
                <p className="mt-2 text-[22px] font-semibold tabular-nums text-cream">
                  {formatMoney(cushion.monthly)}
                  <span className="ml-1.5 text-[12px] font-normal text-mute">в месяц</span>
                </p>
                <p className="mt-1 text-[11.5px] text-mute">
                  Горизонт: {cushion.horizon ?? 3} мес расходов
                </p>
              </section>

              {/* действия */}
              <div className="flex gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING}
                  onClick={() => {
                    setTopUpGoalId(cushion.id)
                    haptic(6)
                  }}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-pink py-3 text-[13px] font-semibold text-ink outline-none"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.2} />
                  Пополнить цель
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING}
                  onClick={() => {
                    setWithdrawOpen(true)
                    haptic(6)
                  }}
                  className="flex-1 cursor-pointer rounded-full border border-line bg-surface2 py-3 text-[13px] font-medium text-cream outline-none"
                >
                  Снять
                </motion.button>
              </div>

              {/* история пополнений */}
              <section className="card card-pad">
                <CardTitle title="История пополнений" />
                {goalHistory(data, cushion.id).length === 0 ? (
                  <p className="mt-3 text-[12px] leading-relaxed text-mute">
                    Пополнений пока нет — первое появится здесь и в операциях
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-1.5">
                    <AnimatePresence initial={false}>
                      {goalHistory(data, cushion.id).map((op) => (
                        <OperationRow key={op.id} operation={op} data={data} />
                      ))}
                    </AnimatePresence>
                  </ul>
                )}
              </section>
            </>
          ) : (
            <div className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-10 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-pink/10">
                <PiggyBank className="h-5 w-5 text-pink" strokeWidth={1.8} />
              </span>
              <p className="mt-3 text-[13px] font-medium text-cream">Подушки пока нет</p>
              <p className="mt-1 text-[12px] leading-relaxed text-mute">
                Пройдите тест бюджета или создайте подушку вручную
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={SPRING}
                onClick={() => {
                  createGoal({
                    title: 'Подушка безопасности',
                    kind: 'cushion',
                    target: 300_000_00,
                    monthly: 15_000_00,
                    horizon: 3,
                  })
                  haptic([10, 30, 12])
                }}
                className="mt-4 cursor-pointer rounded-full bg-pink px-5 py-2.5 text-[12.5px] font-semibold text-ink outline-none"
              >
                Создать подушку
              </motion.button>
            </div>
          )}
        </>
      )}

      {/* шторки */}
      <DreamSheet
        open={dreamSheetOpen}
        onClose={() => setDreamSheetOpen(false)}
        goal={editingDream}
      />
      <TopUpSheet
        open={topUpGoalId !== null}
        onClose={() => setTopUpGoalId(null)}
        goalId={topUpGoalId}
      />
      <WithdrawSheet open={withdrawOpen} onClose={() => setWithdrawOpen(false)} />
      <CushionPlanSheet open={cushionPlanOpen} onClose={() => setCushionPlanOpen(false)} />
    </NestedScreen>
  )
}

/* ───────────────────── модалка «Новая мечта» ───────────────────── */

function DreamSheet({
  open,
  onClose,
  goal,
}: {
  open: boolean
  onClose: () => void
  goal: Goal | null
}) {
  const [title, setTitle] = useState('')
  const [icon, setIcon] = useState('star')
  const [target, setTarget] = useState('')
  const [saved, setSaved] = useState('')
  const [monthly, setMonthly] = useState('')
  const [deadlineKey, setDeadlineKey] = useState('')
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle(goal?.title ?? '')
    setIcon(goal?.icon ?? 'star')
    setTarget(goal ? kopecksToInput(goal.target) : '')
    setSaved(goal ? kopecksToInput(goal.saved) : '')
    setMonthly(goal ? kopecksToInput(goal.monthly) : '')
    setDeadlineKey(goal?.deadlineKey ?? '')
    setError(false)
  }, [open, goal])

  const targetKopecks = parseMoneyToKopecks(target)
  const savedKopecks = parseMoneyToKopecks(saved) ?? 0
  const monthlyKopecks = parseMoneyToKopecks(monthly) ?? 0
  const valid = title.trim().length > 0 && targetKopecks !== null && targetKopecks > 0

  // план: сколько в месяц нужно, чтобы успеть к сроку
  const monthsLeft = deadlineMonths(deadlineKey)
  const planPerMonth =
    monthsLeft > 0
      ? Math.max(0, Math.ceil((targetKopecks ?? 0 - savedKopecks) / monthsLeft))
      : 0

  const submit = () => {
    if (!valid) {
      setError(true)
      haptic(20)
      return
    }
    const input = {
      title,
      icon,
      target: targetKopecks ?? 0,
      saved: savedKopecks,
      monthly: monthlyKopecks,
      deadlineKey: deadlineKey || undefined,
      kind: 'dream' as const,
    }
    const result = goal ? updateGoal(goal.id, input) : createGoal(input)
    if (!result) {
      setError(true)
      return
    }
    haptic([10, 30, 12])
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={goal ? 'Мечта' : 'Новая мечта'}
      subtitle="Сумма, срок и взнос — план посчитаем сами"
      zIndex={80}
      footer={
        <div className="flex gap-2">
          {goal && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={SPRING}
              onClick={() => {
                deleteGoal(goal.id)
                haptic([10, 30, 12])
                onClose()
              }}
              aria-label="Удалить мечту"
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
            {goal ? 'Сохранить мечту' : 'Добавить мечту'}
          </motion.button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Название</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={40}
            placeholder="Например, «Поездка в Грузию»"
            className={`mt-1.5 h-11 w-full rounded-2xl border bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50 ${
              error && !title.trim() ? 'border-pinkhot' : 'border-line'
            }`}
          />
        </label>

        <div>
          <span className="text-[12px] font-medium text-mute">Категория</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {DREAM_CATEGORIES.map((category) => {
              const Icon = budgetIcon(category.icon)
              const active = icon === category.id
              return (
                <motion.button
                  key={category.id}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING}
                  onClick={() => setIcon(category.id)}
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

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[12px] font-medium text-mute">Сколько нужно</span>
            <div
              className={`mt-1.5 flex h-11 items-center rounded-2xl border bg-surface2 px-3.5 ${
                error && targetKopecks === null ? 'border-pinkhot' : 'border-line'
              }`}
            >
              <input
                value={target}
                onChange={(e) => setTarget(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
                inputMode="decimal"
                placeholder="0"
                aria-label="Сумма мечты"
                className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
              />
              <span className="text-[12px] text-mute">₽</span>
            </div>
          </label>
          <label className="block">
            <span className="text-[12px] font-medium text-mute">Уже отложено</span>
            <div className="mt-1.5 flex h-11 items-center rounded-2xl border border-line bg-surface2 px-3.5">
              <input
                value={saved}
                onChange={(e) => setSaved(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
                inputMode="decimal"
                placeholder="0"
                aria-label="Уже отложено"
                className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
              />
              <span className="text-[12px] text-mute">₽</span>
            </div>
          </label>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={() => setCalendarOpen(true)}
          className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-line bg-surface2 px-3.5 py-3 outline-none active:border-pink/50"
        >
          <span className="text-[12.5px] text-mute">Срок</span>
          <span className="text-[13px] font-medium text-cream">
            {deadlineKey ? deadlineLabel(deadlineKey) : 'Без срока'}
          </span>
        </motion.button>

        <label className="block">
          <span className="text-[12px] font-medium text-mute">Взнос в месяц</span>
          <div className="mt-1.5 flex h-11 items-center rounded-2xl border border-line bg-surface2 px-3.5">
            <input
              value={monthly}
              onChange={(e) => setMonthly(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Взнос в месяц"
              className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[12px] text-mute">₽</span>
          </div>
          {planPerMonth > 0 && (
            <p className="mt-1 text-[11px] text-pink">
              План: {formatMoney(planPerMonth)} в месяц — успеете к сроку
            </p>
          )}
        </label>
      </div>

      <CalendarSheet
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        value={deadlineKey || toDateKey(new Date())}
        onChange={(key) => setDeadlineKey(key)}
        title="Срок мечты"
      />
    </Sheet>
  )
}

/* ───────────────────── пополнение цели ───────────────────── */

function TopUpSheet({
  open,
  onClose,
  goalId,
}: {
  open: boolean
  onClose: () => void
  goalId: string | null
}) {
  const data = useBudget()
  const [amount, setAmount] = useState('')
  const [accountId, setAccountId] = useState('')
  const [dateKey, setDateKey] = useState(toDateKey(new Date()))
  const [calendarOpen, setCalendarOpen] = useState(false)

  const activeAccounts = data.accounts.filter((a) => !a.archived && a.system !== 'cushion')
  const goal = data.goals.find((g) => g.id === goalId)

  useEffect(() => {
    if (!open) return
    setAmount('')
    setAccountId(activeAccounts[0]?.id ?? '')
    setDateKey(toDateKey(new Date()))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goalId])

  const kopecks = parseMoneyToKopecks(amount)
  const valid = kopecks !== null && kopecks > 0 && Boolean(accountId)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={goal ? `Пополнить: ${goal.title}` : 'Пополнить'}
      subtitle="Деньги уйдут на счёт подушки"
      zIndex={80}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          disabled={!valid}
          onClick={() => {
            if (!kopecks || !goalId) return
            const op = topUpGoal({
              goalId,
              amount: kopecks,
              fromAccountId: accountId,
              dateKey,
            })
            if (op) haptic([10, 30, 12])
            onClose()
          }}
          className="h-12 w-full cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          Пополнить
        </motion.button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Сумма</span>
          <div className="mt-1.5 flex h-12 items-center rounded-2xl border border-line bg-surface2 px-3.5">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Сумма пополнения"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[13px] text-mute">₽</span>
          </div>
        </label>

        <div>
          <span className="text-[12px] font-medium text-mute">Со счёта</span>
          <div className="-mx-4 mt-1.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 touch-pan-x">
            {activeAccounts.map((account) => {
              const active = account.id === accountId
              return (
                <motion.button
                  key={account.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={() => setAccountId(account.id)}
                  className={`w-[150px] shrink-0 snap-start cursor-pointer rounded-[22px] border p-3 text-left outline-none ${
                    active ? 'border-[1.5px] border-pink bg-[#2A2025]' : 'border-line bg-surface2'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-[16px] leading-none">{account.emoji}</span>
                    <span className="truncate text-[12px] font-medium text-cream">
                      {account.name}
                    </span>
                  </span>
                  <span className="mt-1.5 block text-[13px] font-semibold tabular-nums text-cream">
                    {formatMoney(balanceOf(data, account))}
                  </span>
                </motion.button>
              )
            })}
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={() => setCalendarOpen(true)}
          className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-line bg-surface2 px-3.5 py-3 outline-none active:border-pink/50"
        >
          <span className="text-[12.5px] text-mute">Дата</span>
          <span className="text-[13px] font-medium text-cream">{deadlineLabel(dateKey)}</span>
        </motion.button>
      </div>

      <CalendarSheet
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        value={dateKey}
        onChange={setDateKey}
      />
    </Sheet>
  )
}

/* ───────────────────── снятие с подушки ───────────────────── */

function WithdrawSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useBudget()
  const [amount, setAmount] = useState('')
  const [accountId, setAccountId] = useState('')

  const activeAccounts = data.accounts.filter(
    (a) => !a.archived && a.system !== 'cushion',
  )

  useEffect(() => {
    if (!open) return
    setAmount('')
    setAccountId(activeAccounts[0]?.id ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const kopecks = parseMoneyToKopecks(amount)
  const valid = kopecks !== null && kopecks > 0 && Boolean(accountId)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Снять с подушки"
      subtitle="Деньги вернутся на счёт"
      zIndex={80}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          disabled={!valid}
          onClick={() => {
            if (!kopecks) return
            const op = withdrawFromCushion({ amount: kopecks, toAccountId: accountId, dateKey: toDateKey(new Date()) })
            if (op) haptic([10, 30, 12])
            onClose()
          }}
          className="h-12 w-full cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          Снять
        </motion.button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Сумма</span>
          <div className="mt-1.5 flex h-12 items-center rounded-2xl border border-line bg-surface2 px-3.5">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Сумма снятия"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[13px] text-mute">₽</span>
          </div>
        </label>
        <div>
          <span className="text-[12px] font-medium text-mute">На счёт</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {activeAccounts.map((account) => {
              const active = account.id === accountId
              return (
                <motion.button
                  key={account.id}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING}
                  onClick={() => setAccountId(account.id)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px] font-medium outline-none ${
                    active
                      ? 'border-[1.5px] border-pink bg-[#2A2025] text-pink'
                      : 'border-line bg-surface2 text-mute'
                  }`}
                >
                  <span>{account.emoji}</span>
                  {account.name}
                </motion.button>
              )
            })}
          </div>
        </div>
      </div>
    </Sheet>
  )
}

/* ───────────────────── план подушки ───────────────────── */

function CushionPlanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useBudget()
  const cushion = cushionGoal(data)
  const [monthly, setMonthly] = useState('')
  const [horizon, setHorizon] = useState<3 | 6 | 12>(3)

  useEffect(() => {
    if (!open || !cushion) return
    setMonthly(kopecksToInput(cushion.monthly))
    setHorizon((cushion.horizon as 3 | 6 | 12) ?? 3)
  }, [open, cushion])

  const kopecks = parseMoneyToKopecks(monthly)
  const valid = kopecks !== null && kopecks > 0

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="План подушки"
      subtitle="Сколько откладывать и на сколько месяцев"
      zIndex={80}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          disabled={!valid || !cushion}
          onClick={() => {
            if (!kopecks || !cushion) return
            updateGoal(cushion.id, { monthly: kopecks, horizon })
            haptic([10, 30, 12])
            onClose()
          }}
          className="h-12 w-full cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          Сохранить план
        </motion.button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Откладывать в месяц</span>
          <div className="mt-1.5 flex h-12 items-center rounded-2xl border border-line bg-surface2 px-3.5">
            <input
              value={monthly}
              onChange={(e) => setMonthly(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Откладывать в месяц"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[13px] text-mute">₽</span>
          </div>
        </label>
        <div>
          <span className="text-[12px] font-medium text-mute">Горизонт</span>
          <Segmented
            options={[
              { value: '3', label: '3 мес' },
              { value: '6', label: '6 мес' },
              { value: '12', label: 'Год' },
            ]}
            value={String(horizon)}
            onChange={(v) => setHorizon(Number(v) as 3 | 6 | 12)}
            layoutId="cushion-plan-horizon"
            size="sm"
            className="mt-1.5"
          />
        </div>
      </div>
    </Sheet>
  )
}

/* ───────────────────── мелочи ───────────────────── */

function deadlineLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const now = new Date().getFullYear()
  return `${d} ${MONTHS_GEN[m - 1].toLowerCase()}${y !== now ? ` ${y}` : ''}`
}

function deadlineMonths(dateKey: string): number {
  const [y, m] = dateKey.split('-').map(Number)
  if (!y || !m) return 0
  const now = new Date()
  return Math.max(0, (y - now.getFullYear()) * 12 + (m - now.getMonth()))
}

function balanceOf(data: ReturnType<typeof useBudget>, account: Account): number {
  let balance = account.opening
  for (const op of data.operations) {
    if (op.type === 'income' && op.accountId === account.id) balance += op.amount
    else if (op.type === 'expense' && op.accountId === account.id) balance -= op.amount
    else if (op.type === 'transfer') {
      if (op.accountId === account.id) balance -= op.amount
      if (op.toAccountId === account.id) balance += op.amount
    }
  }
  return balance
}
