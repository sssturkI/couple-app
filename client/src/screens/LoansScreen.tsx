import { AnimatePresence, motion } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, Landmark, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { NestedScreen } from '../components/NestedScreen'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { CalendarSheet } from './OperationSheet'
import { MONTHS_GEN, toDateKey } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { formatMoney, kopecksToInput, parseMoneyToKopecks } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  accountBalance,
  activeDebts,
  activeLoans,
  closeLoan,
  closedLoans,
  createLoan,
  deleteLoan,
  payLoan,
  useBudget,
  type LoanOrDebt,
} from '../store/budgetStore'

type Tab = 'active' | 'debts' | 'closed'

/** Папка «Кредиты»: активные, долги и закрытые. */
export function LoansScreen({ onClose }: { onClose: () => void }) {
  const data = useBudget()
  const [tab, setTab] = useState<Tab>('active')
  const [menuOpen, setMenuOpen] = useState(false)
  const [newLoanOpen, setNewLoanOpen] = useState(false)
  const [newDebtOpen, setNewDebtOpen] = useState(false)
  const [payTarget, setPayTarget] = useState<LoanOrDebt | null>(null)

  const loans = useMemo(() => activeLoans(data), [data])
  const debts = useMemo(() => activeDebts(data), [data])
  const closed = useMemo(() => closedLoans(data), [data])

  const list = tab === 'active' ? loans : tab === 'debts' ? debts : closed
  const emptyText =
    tab === 'active'
      ? 'Кредитов пока нет'
      : tab === 'debts'
        ? 'Долгов пока нет'
        : 'Здесь появятся закрытые кредиты и возвращённые долги'

  return (
    <NestedScreen
      title="Кредиты"
      subtitle="Платежи и остатки"
      onClose={onClose}
      right={
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={SPRING}
          onClick={() => {
            setMenuOpen(true)
            haptic(6)
          }}
          aria-label="Добавить кредит или долг"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-pink text-ink outline-none"
        >
          <Plus className="h-5 w-5" strokeWidth={2.2} />
        </motion.button>
      }
    >
      <Segmented
        options={[
          { value: 'active', label: 'Активные' },
          { value: 'debts', label: 'Долги' },
          { value: 'closed', label: 'Закрытые' },
        ]}
        value={tab}
        onChange={setTab}
        layoutId="loans-tab-pill"
      />

      {list.length === 0 ? (
        <div className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-pink/10">
            <Landmark className="h-5 w-5 text-pink" strokeWidth={1.8} />
          </span>
          <p className="mt-3 text-[13px] font-medium text-cream">{emptyText}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-mute">
            {tab === 'active'
              ? 'Добавьте кредит или рассрочку — платёж попадёт в обязательные'
              : tab === 'debts'
                ? 'Запишите, кто должен кому — возвраты попадут в историю'
                : 'Всё закрыто и возвращено'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {list.map((loan) => (
              <LoanCard
                key={loan.id}
                loan={loan}
                data={data}
                onPay={() => {
                  setPayTarget(loan)
                  haptic(6)
                }}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* выбор: кредит или долг */}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Что добавить?" zIndex={80}>
        <div className="flex flex-col gap-2 pb-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={() => {
              setMenuOpen(false)
              setNewLoanOpen(true)
              haptic(8)
            }}
            className="flex cursor-pointer items-center gap-3 rounded-[22px] border border-line bg-surface2 p-4 text-left outline-none active:border-pink/50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
              <Landmark className="h-5 w-5 text-pink" strokeWidth={1.8} />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-cream">Новый кредит</span>
              <span className="block text-[11.5px] text-mute">Кредит или рассрочка</span>
            </span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={() => {
              setMenuOpen(false)
              setNewDebtOpen(true)
              haptic(8)
            }}
            className="flex cursor-pointer items-center gap-3 rounded-[22px] border border-line bg-surface2 p-4 text-left outline-none active:border-pink/50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pink/10">
              <ArrowLeftRightMini />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-cream">Новый долг</span>
              <span className="block text-[11.5px] text-mute">
                Вам должны или Вы должны знакомым
              </span>
            </span>
          </motion.button>
        </div>
      </Sheet>

      <NewLoanSheet open={newLoanOpen} onClose={() => setNewLoanOpen(false)} />
      <NewDebtSheet open={newDebtOpen} onClose={() => setNewDebtOpen(false)} />
      <PayLoanSheet
        open={payTarget !== null}
        onClose={() => setPayTarget(null)}
        loan={payTarget}
      />
    </NestedScreen>
  )
}

function ArrowLeftRightMini() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-pink" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3 4 7l4 4" />
      <path d="M4 7h16" />
      <path d="m16 21 4-4-4-4" />
      <path d="M20 17H4" />
    </svg>
  )
}

/* ───────────────────── карточка ───────────────────── */

function LoanCard({
  loan,
  data,
  onPay,
}: {
  loan: LoanOrDebt
  data: ReturnType<typeof useBudget>
  onPay: () => void
}) {
  const isDebt = loan.kind === 'debt'
  const owed = loan.direction === 'owed'
  const pct = Math.min(
    100,
    Math.round((loan.remaining / Math.max(1, loan.principal)) * 100),
  )
  const linkedOp = loan.linkedOperationId
    ? data.operations.find((o) => o.id === loan.linkedOperationId)
    : undefined

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={SPRING}
      className="card card-pad"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
              loan.closedAt ? 'bg-surface text-mute' : 'bg-pink/10 text-pink'
            }`}
          >
            {isDebt ? (
              owed ? (
                <ArrowDownLeft className="h-5 w-5" strokeWidth={1.8} />
              ) : (
                <ArrowUpRight className="h-5 w-5" strokeWidth={1.8} />
              )
            ) : (
              <Landmark className="h-5 w-5" strokeWidth={1.8} />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-cream">{loan.title}</p>
            <p className="text-[11px] text-mute">
              {loan.closedAt
                ? `Закрыт · ${shortDate(loan.closedAt)}`
                : isDebt
                  ? owed
                    ? 'Вам должны'
                    : 'Вы должны'
                  : `Платёж ${formatMoney(loan.monthly)} · ${loan.payDay ?? 1}-е число`}
            </p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <AnimatedMoney
            value={loan.remaining}
            className="text-[15px] font-semibold text-cream"
          />
          <p className="text-[10.5px] text-mute">из {formatMoney(loan.principal)}</p>
        </div>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
        <motion.div
          className={`h-full rounded-full ${loan.closedAt ? 'bg-mute' : 'bg-pink'}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={SPRING}
        />
      </div>

      {loan.note && <p className="mt-2 text-[11px] leading-relaxed text-mute">{loan.note}</p>}
      {linkedOp && (
        <p className="mt-1.5 text-[11px] text-mute">
          Записан на счёт · операция от {shortDate(linkedOp.createdAt)}
        </p>
      )}

      {!loan.closedAt && (
        <div className="mt-3 flex gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
            onClick={onPay}
            className="flex-1 cursor-pointer rounded-full bg-pink py-2.5 text-[12px] font-semibold text-ink outline-none"
          >
            {isDebt ? 'Записать возврат' : 'Внести платёж'}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
            onClick={() => {
              haptic(10)
              closeLoan(loan.id)
            }}
            className="cursor-pointer rounded-full border border-line bg-surface2 px-4 py-2.5 text-[12px] font-medium text-mute outline-none"
          >
            Закрыть
          </motion.button>
          <button
            type="button"
            onClick={() => {
              haptic(10)
              deleteLoan(loan.id)
            }}
            aria-label={`Удалить ${loan.title}`}
            className="shrink-0 cursor-pointer rounded-full border border-line/70 bg-surface2 p-2.5 text-mute/70 outline-none transition-colors hover:text-pinkhot"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </motion.div>
  )
}

/* ───────────────────── новый кредит ───────────────────── */

function NewLoanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [monthly, setMonthly] = useState('')
  const [months, setMonths] = useState('')
  const [payDay, setPayDay] = useState(5)
  const [dateKey, setDateKey] = useState(toDateKey(new Date()))
  const [note, setNote] = useState('')
  const [calendarOpen, setCalendarOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle('')
    setAmount('')
    setMonthly('')
    setMonths('')
    setPayDay(5)
    setDateKey(toDateKey(new Date()))
    setNote('')
  }, [open])

  const kopecks = parseMoneyToKopecks(amount)
  const monthlyKopecks = parseMoneyToKopecks(monthly)
  const valid =
    title.trim().length > 0 && kopecks !== null && kopecks > 0 && monthlyKopecks !== null && monthlyKopecks > 0

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Новый кредит"
      subtitle="Кредит или рассрочка с платежом"
      zIndex={85}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          disabled={!valid}
          onClick={() => {
            if (!kopecks || monthlyKopecks === null) return
            createLoan({
              kind: 'loan',
              direction: 'owe',
              title,
              principal: kopecks,
              monthly: monthlyKopecks,
              payDay,
              dateKey,
              months: months ? Math.max(1, Math.round(Number(months))) : undefined,
              note: note.trim() || undefined,
            })
            haptic([10, 30, 12])
            onClose()
          }}
          className="h-12 w-full cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          Добавить кредит
        </motion.button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Название</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={40}
            placeholder="Например, «Рассрочка на ноутбук»"
            className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[12px] font-medium text-mute">Сумма</span>
            <div className="mt-1.5 flex h-11 items-center rounded-2xl border border-line bg-surface2 px-3.5">
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
                inputMode="decimal"
                placeholder="0"
                aria-label="Сумма кредита"
                className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
              />
              <span className="text-[12px] text-mute">₽</span>
            </div>
          </label>
          <label className="block">
            <span className="text-[12px] font-medium text-mute">Платёж в месяц</span>
            <div className="mt-1.5 flex h-11 items-center rounded-2xl border border-line bg-surface2 px-3.5">
              <input
                value={monthly}
                onChange={(e) => setMonthly(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
                inputMode="decimal"
                placeholder="0"
                aria-label="Платёж в месяц"
                className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
              />
              <span className="text-[12px] text-mute">₽</span>
            </div>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[12px] font-medium text-mute">Срок, мес</span>
            <input
              value={months}
              onChange={(e) => setMonths(e.target.value.replace(/\D/g, ''))}
              inputMode="numeric"
              placeholder="12"
              aria-label="Срок в месяцах"
              className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50"
            />
          </label>
          <div>
            <span className="text-[12px] font-medium text-mute">День платежа</span>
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
                <span className="text-[14px] font-semibold tabular-nums text-cream">{payDay}</span>
                <span className="ml-1 text-[11px] text-mute">числа</span>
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
          </div>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={() => setCalendarOpen(true)}
          className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-line bg-surface2 px-3.5 py-3 outline-none active:border-pink/50"
        >
          <span className="text-[12.5px] text-mute">Дата кредита</span>
          <span className="text-[13px] font-medium text-cream">{dateLabel(dateKey)}</span>
        </motion.button>
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Заметка</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={80}
            placeholder="Необязательно"
            className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50"
          />
        </label>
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

/* ───────────────────── новый долг ───────────────────── */

function NewDebtSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useBudget()
  const [direction, setDirection] = useState<'owed' | 'owe'>('owed')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [dateKey, setDateKey] = useState(toDateKey(new Date()))
  const [record, setRecord] = useState<'no' | 'yes'>('no')
  const [accountId, setAccountId] = useState('')
  const [months, setMonths] = useState('')
  const [note, setNote] = useState('')
  const [calendarOpen, setCalendarOpen] = useState(false)

  const activeAccounts = data.accounts.filter((a) => !a.archived)

  useEffect(() => {
    if (!open) return
    setDirection('owed')
    setTitle('')
    setAmount('')
    setDateKey(toDateKey(new Date()))
    setRecord('no')
    setAccountId(activeAccounts[0]?.id ?? '')
    setMonths('')
    setNote('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const kopecks = parseMoneyToKopecks(amount)
  const valid = title.trim().length > 0 && kopecks !== null && kopecks > 0
  const recordValid = record === 'no' || Boolean(accountId)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Новый долг"
      subtitle="Вам должны или Вы должны"
      zIndex={85}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          disabled={!valid || !recordValid}
          onClick={() => {
            if (!kopecks) return
            createLoan({
              kind: 'debt',
              direction,
              title,
              principal: kopecks,
              monthly: 0,
              dateKey,
              months: months ? Math.max(1, Math.round(Number(months))) : undefined,
              note: note.trim() || undefined,
              recordOnAccount: record === 'yes' ? accountId : null,
            })
            haptic([10, 30, 12])
            onClose()
          }}
          className="h-12 w-full cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          Добавить долг
        </motion.button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <div>
          <span className="text-[12px] font-medium text-mute">Кто кому должен</span>
          <Segmented
            options={[
              { value: 'owed', label: 'Вам должны' },
              { value: 'owe', label: 'Вы должны' },
            ]}
            value={direction}
            onChange={setDirection}
            layoutId="debt-direction-pill"
            className="mt-1.5"
          />
        </div>
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Кому или за что</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={40}
            placeholder="Например, «Одолжил другу на ремонт»"
            className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50"
          />
        </label>
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Сумма</span>
          <div className="mt-1.5 flex h-11 items-center rounded-2xl border border-line bg-surface2 px-3.5">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Сумма долга"
              className="min-w-0 flex-1 bg-transparent text-[14px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[12px] text-mute">₽</span>
          </div>
        </label>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={() => setCalendarOpen(true)}
          className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-line bg-surface2 px-3.5 py-3 outline-none active:border-pink/50"
        >
          <span className="text-[12.5px] text-mute">Дата</span>
          <span className="text-[13px] font-medium text-cream">{dateLabel(dateKey)}</span>
        </motion.button>

        {/* записать на счёт */}
        <div>
          <span className="text-[12px] font-medium text-mute">Записать на счёт?</span>
          <div className="mt-1.5 flex gap-2">
            {(
              [
                { value: 'yes', label: 'Записать на счёт' },
                { value: 'no', label: 'Не записывать' },
              ] as const
            ).map((option) => {
              const active = record === option.value
              return (
                <motion.button
                  key={option.value}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING}
                  onClick={() => setRecord(option.value)}
                  className={`flex-1 cursor-pointer rounded-2xl border px-3 py-2.5 text-[12px] font-medium outline-none ${
                    active
                      ? 'border-[1.5px] border-pink bg-[#2A2025] text-pink'
                      : 'border-line bg-surface2 text-mute'
                  }`}
                >
                  {option.label}
                </motion.button>
              )
            })}
          </div>
          {record === 'yes' && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              transition={SPRING}
              className="overflow-hidden"
            >
              <p className="pt-2.5 text-[11px] leading-relaxed text-mute">
                {direction === 'owed'
                  ? 'Создадим расход: деньги ушли со счёта, когда вы одолжили'
                  : 'Создадим доход: деньги пришли на счёт, и вы их должны вернуть'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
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
            </motion.div>
          )}
        </div>

        <label className="block">
          <span className="text-[12px] font-medium text-mute">Срок возврата, мес</span>
          <input
            value={months}
            onChange={(e) => setMonths(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            placeholder="Необязательно"
            aria-label="Срок возврата"
            className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50"
          />
        </label>
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Заметка</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={80}
            placeholder="Необязательно"
            className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50"
          />
        </label>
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

/* ───────────────────── платёж / возврат ───────────────────── */

function PayLoanSheet({
  open,
  onClose,
  loan,
}: {
  open: boolean
  onClose: () => void
  loan: LoanOrDebt | null
}) {
  const data = useBudget()
  const [amount, setAmount] = useState('')
  const [accountId, setAccountId] = useState('')
  const [dateKey, setDateKey] = useState(toDateKey(new Date()))
  const [calendarOpen, setCalendarOpen] = useState(false)

  const activeAccounts = data.accounts.filter((a) => !a.archived)

  useEffect(() => {
    if (!open || !loan) return
    const suggested = loan.kind === 'debt' ? loan.remaining : Math.min(loan.monthly, loan.remaining)
    setAmount(suggested > 0 ? kopecksToInput(suggested) : '')
    setAccountId(activeAccounts[0]?.id ?? '')
    setDateKey(toDateKey(new Date()))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, loan])

  const kopecks = parseMoneyToKopecks(amount)
  const valid = kopecks !== null && kopecks > 0 && Boolean(accountId) && Boolean(loan)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={loan ? (loan.kind === 'debt' ? 'Возврат долга' : 'Платёж по кредиту') : ''}
      subtitle={
        loan
          ? loan.kind === 'debt'
            ? loan.direction === 'owed'
              ? 'Деньги вернутся на счёт'
              : 'Деньги уйдут со счёта'
            : 'Списание со счёта и уменьшение остатка'
          : ''
      }
      zIndex={85}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          disabled={!valid}
          onClick={() => {
            if (!kopecks || !loan) return
            const op = payLoan({
              loanId: loan.id,
              amount: kopecks,
              accountId,
              dateKey,
            })
            if (op) haptic([10, 30, 12])
            onClose()
          }}
          className="h-12 w-full cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          {loan?.kind === 'debt' ? 'Записать возврат' : 'Внести платёж'}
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
              aria-label="Сумма платежа"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[13px] text-mute">₽</span>
          </div>
          {loan && (
            <p className="mt-1 text-[11px] text-mute">
              Остаток: {formatMoney(loan.remaining)} · платежей осталось{' '}
              {loan.monthly > 0 ? Math.ceil(loan.remaining / loan.monthly) : '—'}
            </p>
          )}
        </label>

        <div>
          <span className="text-[12px] font-medium text-mute">
            {loan?.direction === 'owed' && loan.kind === 'debt' ? 'На счёт' : 'Со счёта'}
          </span>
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
                    {formatMoney(accountBalance(data, account.id))}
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
          <span className="text-[13px] font-medium text-cream">{dateLabel(dateKey)}</span>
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

/* ───────────────────── мелочи ───────────────────── */

function dateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const now = new Date().getFullYear()
  return `${d} ${MONTHS_GEN[m - 1].toLowerCase()}${y !== now ? ` ${y}` : ''}`
}

function shortDate(ts: number): string {
  const d = new Date(ts)
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()].toLowerCase()}`
}
