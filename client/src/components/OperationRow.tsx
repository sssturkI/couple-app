import { motion } from 'motion/react'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Landmark, Target } from 'lucide-react'
import { formatShortDate, fromKey } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  expenseCategoryLabel,
  incomeCategoryLabel,
  type BudgetData,
  type Operation,
} from '../store/budgetStore'

/** Название операции: место/источник/заметка или категория. */
export function operationTitle(op: Operation, data: BudgetData): string {
  if (op.type === 'income') return op.source || incomeCategoryLabel(data, op.categoryId)
  if (op.type === 'expense') return op.place || op.note || expenseCategoryLabel(data, op.categoryId)
  return 'Перевод между счетами'
}

/** Строка операции: иконка типа, название, счёт, цель/долг и живая сумма. */
export function OperationRow({
  operation,
  data,
  onClick,
}: {
  operation: Operation
  data: BudgetData
  onClick?: () => void
}) {
  const account = data.accounts.find((a) => a.id === operation.accountId)
  const toAccount = data.accounts.find((a) => a.id === operation.toAccountId)
  const goal = operation.goalId
    ? data.goals.find((g) => g.id === operation.goalId)
    : undefined
  const loan = operation.loanId
    ? data.loans.find((l) => l.id === operation.loanId)
    : undefined
  const category =
    operation.type === 'income'
      ? incomeCategoryLabel(data, operation.categoryId)
      : operation.type === 'expense'
        ? expenseCategoryLabel(data, operation.categoryId)
        : null
  const base =
    operation.type === 'transfer'
      ? `${account?.name ?? 'Счёт'} → ${toAccount?.name ?? 'Счёт'}`
      : `${account?.name ?? 'Счёт'} · ${category ?? ''}`.trimEnd()
  const subtitle = goal
    ? `${base} · ${goal.title}`
    : loan
      ? `${base} · ${loan.title}`
      : base

  const Icon =
    operation.type === 'income'
      ? ArrowDownLeft
      : operation.type === 'expense'
        ? ArrowUpRight
        : ArrowLeftRight

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={SPRING}
      className="list-none"
    >
      <motion.button
        type="button"
        whileTap={onClick ? { scale: 0.97 } : undefined}
        transition={SPRING}
        onClick={onClick}
        disabled={!onClick}
        className="flex w-full items-center gap-3 rounded-2xl border border-line/70 bg-surface2 px-3.5 py-3 text-left outline-none disabled:cursor-default"
      >
        <span
          className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            operation.type === 'income'
              ? 'bg-pink/10 text-pink'
              : 'bg-surface text-mute'
          }`}
        >
          <Icon className="h-4 w-4" strokeWidth={2} />
          {goal && (
            <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-pink text-ink">
              <Target className="h-2.5 w-2.5" strokeWidth={2.5} />
            </span>
          )}
          {loan && !goal && (
            <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-surface border border-line text-pink">
              <Landmark className="h-2.5 w-2.5" strokeWidth={2.5} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-cream">
            {operationTitle(operation, data)}
          </span>
          <span className="block truncate text-[11px] text-mute">
            {formatShortDate(fromKey(operation.dateKey))} · {subtitle}
          </span>
        </span>
        <span
          className={`shrink-0 text-[13px] font-semibold tabular-nums ${
            operation.type === 'income'
              ? 'text-pink'
              : operation.type === 'expense'
                ? 'text-cream'
                : 'text-mute'
          }`}
        >
          {operation.type === 'income' && '+'}
          {operation.type === 'expense' && '−'}
          {operation.type === 'transfer' && operation.goalDelta === -1 && '−'}
          {formatMoney(operation.amount)}
        </span>
      </motion.button>
    </motion.li>
  )
}
