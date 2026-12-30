import { AnimatePresence, motion } from 'motion/react'
import { Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { CardTitle } from '../components/CardTitle'
import { NestedScreen } from '../components/NestedScreen'
import { OperationRow } from '../components/OperationRow'
import { Sheet } from '../components/Sheet'
import { haptic } from '../lib/haptics'
import { toDateKey } from '../lib/dates'
import { formatMoney, kopecksToInput, parseMoneyToKopecks } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  accountBalance,
  deleteAccount,
  monthKeyOf,
  setAccountArchived,
  updateAccount,
  useBudget,
} from '../store/budgetStore'
import { OperationSheet } from './OperationSheet'
import type { Operation } from '../store/budgetStore'

const ACCOUNT_EMOJI = ['💳', '💰', '🏦', '🪙', '📈', '🐷', '🧾', '🎁']

/**
 * Папка пользовательского счёта: баланс, операции месяца, правка,
 * архивация и удаление.
 */
export function AccountScreen({
  accountId,
  onClose,
}: {
  accountId: string
  onClose: () => void
}) {
  const data = useBudget()
  const account = data.accounts.find((a) => a.id === accountId)
  const [editOpen, setEditOpen] = useState(false)
  const [editing, setEditing] = useState<Operation | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const monthKey = monthKeyOf(toDateKey(new Date()))
  const ops = useMemo(
    () =>
      data.operations
        .filter((op) => op.accountId === accountId || op.toAccountId === accountId)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.createdAt - a.createdAt),
    [data.operations, accountId],
  )
  const monthTotalsAcc = useMemo(() => {
    let income = 0
    let expense = 0
    for (const op of data.operations) {
      if (!op.dateKey.startsWith(monthKey)) continue
      if (op.accountId !== accountId && op.toAccountId !== accountId) continue
      if (op.type === 'income' && op.accountId === accountId) income += op.amount
      else if (op.type === 'expense' && op.accountId === accountId) expense += op.amount
      else if (op.type === 'transfer' && op.accountId === accountId) expense += op.amount
    }
    return { income, expense }
  }, [data.operations, accountId, monthKey])

  if (!account) {
    return (
      <NestedScreen title="Счёт" subtitle="Счёт не найден" onClose={onClose}>
        <p className="text-[12.5px] text-mute">
          Счёт удалён или заархивирован — вернитесь в бюджет
        </p>
      </NestedScreen>
    )
  }

  const canDelete =
    !account.system && !data.operations.some((o) => o.accountId === accountId || o.toAccountId === accountId)

  return (
    <NestedScreen
      title={account.name}
      subtitle="Ваши счета"
      onClose={onClose}
    >
      {/* баланс */}
      <section className="card card-pad">
        <div className="flex items-center gap-2">
          <span className="text-[22px] leading-none">{account.emoji}</span>
          <p className="text-[13px] font-medium text-cream">{account.name}</p>
          {account.archived && (
            <span className="ml-auto rounded-full border border-line px-2.5 py-0.5 text-[10.5px] text-mute">
              в архиве
            </span>
          )}
        </div>
        <AnimatedMoney
          value={accountBalance(data, account.id)}
          className="mt-3 block text-[30px] font-semibold tracking-tight text-cream"
        />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-line bg-surface2 p-3">
            <p className="text-[11px] text-mute">Доходы за месяц</p>
            <p className="mt-1 text-[15px] font-semibold tabular-nums text-pink">
              +{formatMoney(monthTotalsAcc.income)}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface2 p-3">
            <p className="text-[11px] text-mute">Расходы за месяц</p>
            <p className="mt-1 text-[15px] font-semibold tabular-nums text-cream">
              −{formatMoney(monthTotalsAcc.expense)}
            </p>
          </div>
        </div>
      </section>

      {/* правка и архив */}
      <div className="flex gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={() => {
            setEditOpen(true)
            haptic(6)
          }}
          className="flex-1 cursor-pointer rounded-full bg-pink py-3 text-[13px] font-semibold text-ink outline-none"
        >
          Редактировать счёт
        </motion.button>
        {account.archived ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={() => {
              setAccountArchived(account.id, false)
              haptic([10, 30, 12])
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-full border border-pink/40 bg-pink/10 px-4 py-3 text-[12.5px] font-medium text-pink outline-none"
          >
            <ArchiveRestore className="h-4 w-4" />
            Вернуть
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={() => {
              setAccountArchived(account.id, true)
              haptic([10, 30, 12])
              onClose()
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface2 px-4 py-3 text-[12.5px] font-medium text-mute outline-none"
          >
            <Archive className="h-4 w-4" />
            В архив
          </motion.button>
        )}
      </div>

      {/* операции счёта */}
      <section className="card card-pad">
        <CardTitle
          title="Операции счёта"
          right={<span className="text-[12px] tabular-nums text-mute">{ops.length}</span>}
        />
        {ops.length === 0 ? (
          <p className="mt-3 text-[12.5px] leading-relaxed text-mute">
            Операций по счёту пока нет — добавьте первую через «Добавить» в бюджете
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {ops.map((op) => (
                <OperationRow
                  key={op.id}
                  operation={op}
                  data={data}
                  onClick={() => {
                    setEditing(op)
                    setSheetOpen(true)
                    haptic(6)
                  }}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      <EditAccountSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        accountId={account.id}
        canDelete={canDelete}
        onDelete={() => {
          deleteAccount(account.id)
          haptic([10, 30, 12])
          onClose()
        }}
      />

      <OperationSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        operation={editing}
      />
    </NestedScreen>
  )
}

/* ───────────────────── правка счёта ───────────────────── */

function EditAccountSheet({
  open,
  onClose,
  accountId,
  canDelete,
  onDelete,
}: {
  open: boolean
  onClose: () => void
  accountId: string
  canDelete: boolean
  onDelete: () => void
}) {
  const data = useBudget()
  const account = data.accounts.find((a) => a.id === accountId)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('💳')
  const [opening, setOpening] = useState('')

  useMemo(() => {
    if (!open || !account) return
    setName(account.name)
    setEmoji(account.emoji)
    setOpening(kopecksToInput(account.opening))
  }, [open, account])

  const openingKopecks = parseMoneyToKopecks(opening)
  const valid = name.trim().length > 0 && openingKopecks !== null

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Редактировать счёт"
      subtitle="Название, иконка и остаток"
      zIndex={80}
      footer={
        <div className="flex gap-2">
          {canDelete && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={SPRING}
              onClick={onDelete}
              aria-label="Удалить счёт"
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
              if (!openingKopecks) return
              updateAccount(accountId, { name, emoji, opening: openingKopecks })
              haptic([10, 30, 12])
              onClose()
            }}
            className="h-12 flex-1 cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
          >
            Сохранить счёт
          </motion.button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Название</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={28}
            placeholder="Название счёта"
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
          <span className="text-[12px] font-medium text-mute">Стартовый остаток</span>
          <div className="mt-1.5 flex h-12 items-center rounded-2xl border border-line bg-surface2 px-3.5">
            <input
              value={opening}
              onChange={(e) => setOpening(e.target.value.replace(/[^0-9.,\s\u00A0]/g, ''))}
              inputMode="decimal"
              placeholder="0"
              aria-label="Стартовый остаток"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <span className="text-[13px] text-mute">₽</span>
          </div>
          <p className="mt-1 text-[11px] text-mute">
            Текущий остаток выводится из операций — меняйте стартовую сумму, если она неточная
          </p>
        </label>
        {!canDelete && (
          <p className="text-[11px] leading-relaxed text-mute">
            Удалить счёт можно только без операций: сначала очистите историю или заархивируйте
          </p>
        )}
      </div>
    </Sheet>
  )
}
