import { AnimatePresence, motion } from 'motion/react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AnimatedMoney } from '../components/AnimatedMoney'
import { budgetIcon, CATEGORY_ICON_KEYS } from '../components/BudgetIcons'
import { Segmented } from '../components/Segmented'
import { Sheet } from '../components/Sheet'
import { MONTHS_GEN, MONTHS_NOM, formatLongDate, formatShortDate, fromKey, toDateKey, todayKey } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { formatMoney, kopecksToInput, parseMoneyToKopecks } from '../lib/money'
import { SPRING } from '../lib/motion'
import {
  addExpenseCategory,
  addIncomeCategory,
  categorySpentMonth,
  createOperation,
  deleteExpenseCategory,
  deleteIncomeCategory,
  deleteOperation,
  getBudgetSnapshot,
  nextPaydayDate,
  updateExpenseCategory,
  updateIncomeCategory,
  updateOperation,
  upsertSalarySource,
  useBudget,
  type Account,
  type BudgetCategory,
  type BudgetData,
  type Operation,
  type OperationInput,
  type OperationType,
} from '../store/budgetStore'

/* ──────────────────────── черновик операции ──────────────────────── */

interface Draft {
  type: OperationType
  /** рубли строкой — как ввёл пользователь */
  amount: string
  accountId: string
  toAccountId: string
  dateKey: string
  categoryId: string
  /** «Кому / где» — место траты (Пятёрочка, Яндекс Go) */
  place: string
  source: string
  note: string
  /** «Это доход „Зарплата“?» → Да */
  isRegular: boolean
}

function defaultCategory(type: OperationType, data: BudgetData): string {
  if (type === 'income') return data.incomeCategories[0]?.id ?? 'salary'
  if (type === 'expense') return data.expenseCategories[0]?.id ?? 'other'
  return ''
}

function draftFromOperation(operation: Operation, data: BudgetData): Draft {
  const otherAccount = data.accounts.find((a) => a.id !== operation.accountId)
  return {
    type: operation.type,
    amount: kopecksToInput(operation.amount),
    accountId: operation.accountId,
    toAccountId: operation.toAccountId ?? otherAccount?.id ?? '',
    dateKey: operation.dateKey,
    categoryId: operation.categoryId ?? defaultCategory(operation.type, data),
    place: operation.place ?? '',
    source: operation.source ?? '',
    note: operation.note ?? '',
    isRegular: false,
  }
}

function emptyDraft(type: OperationType, data: BudgetData): Draft {
  const first = data.accounts.find((a) => !a.archived)?.id ?? ''
  const second =
    data.accounts.find((a) => !a.archived && a.id !== first)?.id ?? ''
  return {
    type,
    amount: '',
    accountId: first,
    toAccountId: second,
    dateKey: todayKey(),
    categoryId: defaultCategory(type, data),
    place: '',
    source: '',
    note: '',
    isRegular: false,
  }
}

/* ──────────────────────── шторка операции ──────────────────────── */

export function OperationSheet({
  open,
  onClose,
  operation = null,
  defaultType = 'income',
  onDeleted,
}: {
  open: boolean
  onClose: () => void
  operation?: Operation | null
  defaultType?: OperationType
  onDeleted?: () => void
}) {
  const data = useBudget()
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(defaultType, data))
  const [amountError, setAmountError] = useState(false)
  const [pulseKey, setPulseKey] = useState(0)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)

  // Сброс черновика при каждом открытии шторки.
  useEffect(() => {
    if (!open) return
    const snapshot = getBudgetSnapshot()
    setDraft(operation ? draftFromOperation(operation, snapshot) : emptyDraft(defaultType, snapshot))
    setAmountError(false)
    setPulseKey(0)
    setCalendarOpen(false)
    setCategoriesOpen(false)
  }, [open, operation, defaultType])

  const amountKopecks = parseMoneyToKopecks(draft.amount)
  const amountValid = amountKopecks !== null && amountKopecks > 0
  const transferValid =
    draft.type !== 'transfer' ||
    (Boolean(draft.toAccountId) && draft.toAccountId !== draft.accountId)
  const canSave = amountValid && transferValid

  const incomeCategories = data.incomeCategories
  const expenseCategories = data.expenseCategories
  const categories = draft.type === 'income' ? incomeCategories : expenseCategories
  const isSalary = draft.type === 'income' && draft.categoryId === 'salary'

  const patch = (next: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...next }))

  const onAmountChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9.,\s\u00A0]/g, '')
    patch({ amount: cleaned })
    setAmountError(false)
    setPulseKey((k) => k + 1)
  }

  const onTypeChange = (type: OperationType) => {
    const snapshot = getBudgetSnapshot()
    patch({ type, categoryId: defaultCategory(type, snapshot), isRegular: false })
    setAmountError(false)
  }

  const save = () => {
    if (!amountKopecks || amountKopecks <= 0) {
      setAmountError(true)
      haptic(20)
      return
    }
    const input: OperationInput = {
      type: draft.type,
      amount: amountKopecks,
      dateKey: draft.dateKey,
      accountId: draft.accountId,
      toAccountId: draft.type === 'transfer' ? draft.toAccountId : undefined,
      categoryId: draft.type === 'transfer' ? undefined : draft.categoryId,
      place: draft.type === 'expense' ? draft.place : undefined,
      source: draft.type === 'income' ? draft.source : undefined,
      note: draft.note,
    }
    const saved = operation ? updateOperation(operation.id, input) : createOperation(input)
    if (!saved) {
      setAmountError(true)
      haptic(20)
      return
    }
    if (draft.type === 'income' && draft.isRegular && draft.categoryId === 'salary') {
      upsertSalarySource({
        amount: amountKopecks,
        payDay: fromKey(draft.dateKey).getDate(),
        label: draft.source.trim() || 'Зарплата',
      })
    }
    haptic([10, 30, 12])
    onClose()
  }

  const remove = () => {
    if (!operation) return
    deleteOperation(operation.id)
    haptic([10, 30, 12])
    onDeleted?.()
    onClose()
  }

  const dateLabel =
    draft.dateKey === todayKey()
      ? `Сегодня · ${formatShortDate(fromKey(draft.dateKey))}`
      : formatLongDate(fromKey(draft.dateKey))

  const saveLabel = operation
    ? 'Сохранить изменения'
    : draft.type === 'transfer'
      ? 'Перевести'
      : 'Сохранить операцию'

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={operation ? 'Операция' : 'Новая операция'}
        subtitle={
          draft.type === 'income'
            ? 'Зачисление на счёт'
            : draft.type === 'expense'
              ? 'Списание со счёта'
              : 'Между счетами'
        }
        zIndex={70}
        footer={
          <div className="flex gap-2">
            {operation && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                transition={SPRING}
                onClick={remove}
                aria-label="Удалить операцию"
                className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface2 text-pinkhot outline-none"
              >
                <Trash2 className="h-5 w-5" />
              </motion.button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={save}
              disabled={!canSave}
              className="h-12 flex-1 cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
            >
              {saveLabel}
            </motion.button>
          </div>
        }
      >
        <div className="flex flex-col gap-3.5 pb-2">
          {/* тип операции: плавающая капсула */}
          <Segmented
            options={[
              { value: 'income', label: 'Доход' },
              { value: 'expense', label: 'Расход' },
              { value: 'transfer', label: 'Перевод' },
            ]}
            value={draft.type}
            onChange={onTypeChange}
            layoutId="operation-type-pill"
          />

          {/* квадратная плашка суммы */}
          <motion.div
            animate={{
              borderColor: amountError
                ? '#FF7AC6'
                : draft.amount
                  ? '#F7A8D8'
                  : '#2E252A',
            }}
            transition={SPRING}
            className="relative rounded-[28px] border-[1.5px] bg-surface2 px-5 pb-5 pt-7 text-center"
          >
            {pulseKey > 0 && (
              <span
                key={pulseKey}
                onAnimationEnd={() => setPulseKey(0)}
                className="amount-pulse pointer-events-none absolute inset-0 rounded-[28px]"
              />
            )}
            <input
              value={draft.amount}
              onChange={(e) => onAmountChange(e.target.value)}
              inputMode="decimal"
              autoFocus
              placeholder="0"
              aria-label="Сумма операции"
              className="w-full bg-transparent text-center text-[46px] font-semibold tracking-tight tabular-nums text-cream outline-none placeholder:text-mute/40"
            />
            <p className="mt-1 text-[12px] text-mute">
              {amountError ? 'Введите сумму больше нуля' : 'Сумма в рублях'}
            </p>
          </motion.div>

          {/* счета */}
          {draft.type === 'transfer' ? (
            <>
              <AccountPicker
                accounts={data.accounts.filter((a) => !a.archived)}
                data={data}
                value={draft.accountId}
                onChange={(id) => patch({ accountId: id })}
                label="Со счёта"
                hint="Доступно"
              />
              <AccountPicker
                accounts={data.accounts.filter((a) => !a.archived)}
                data={data}
                value={draft.toAccountId}
                onChange={(id) => patch({ toAccountId: id })}
                excludeId={draft.accountId}
                label="На счёт"
              />
            </>
          ) : (
            <AccountPicker
              accounts={data.accounts.filter((a) => !a.archived)}
              data={data}
              value={draft.accountId}
              onChange={(id) => patch({ accountId: id })}
              label={draft.type === 'income' ? 'Счёт зачисления' : 'Счёт списания'}
              hint={draft.type === 'expense' ? 'Доступно' : undefined}
            />
          )}

          {/* дата */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={() => setCalendarOpen(true)}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-line bg-surface2 px-3.5 py-3 outline-none active:border-pink/50"
          >
            <span className="flex items-center gap-2 text-[12.5px] text-mute">
              <CalendarDays className="h-4 w-4" />
              Дата
            </span>
            <span className="text-[13px] font-medium text-cream">{dateLabel}</span>
          </motion.button>

          {/* источник дохода */}
          {draft.type === 'income' && (
            <label className="block">
              <span className="text-[12px] font-medium text-mute">Источник</span>
              <input
                value={draft.source}
                onChange={(e) => patch({ source: e.target.value })}
                maxLength={40}
                placeholder="Работодатель, клиент, источник"
                className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
              />
            </label>
          )}

          {/* кому / где */}
          {draft.type === 'expense' && (
            <label className="block">
              <span className="text-[12px] font-medium text-mute">Кому / где</span>
              <input
                value={draft.place}
                onChange={(e) => patch({ place: e.target.value })}
                maxLength={40}
                placeholder="Пятёрочка, Яндекс Go, Самокат"
                className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
              />
            </label>
          )}

          {/* категории */}
          {draft.type !== 'transfer' && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-medium text-mute">
                  {draft.type === 'income' ? 'Категории' : 'Где потратили'}
                </span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING}
                  onClick={() => setCategoriesOpen(true)}
                  className="flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-medium text-pink outline-none"
                >
                  <Pencil className="h-3 w-3" />
                  Изменить
                </motion.button>
              </div>
              <CategoryGrid
                categories={categories}
                value={draft.categoryId}
                onChange={(id) => patch({ categoryId: id })}
                paged
              />
            </div>
          )}

          {/* карточка «Зачем»: раздел бюджета и остаток до выплаты */}
          {draft.type === 'expense' && (
            <WhyCard data={data} categoryId={draft.categoryId} />
          )}

          {/* уточнение регулярности */}
          {isSalary && (
            <section className="rounded-[24px] border border-line bg-surface2 p-4">
              <p className="text-[13px] font-medium text-cream">Это доход «Зарплата»?</p>
              <Segmented
                options={[
                  { value: 'yes', label: 'Да' },
                  { value: 'no', label: 'Нет' },
                ]}
                value={draft.isRegular ? 'yes' : 'no'}
                onChange={(v) => patch({ isRegular: v === 'yes' })}
                layoutId="salary-regular-pill"
                size="sm"
                className="mt-3"
              />
              <AnimatePresence initial={false}>
                {draft.isRegular && (
                  <motion.div
                    key="regular-hint"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={SPRING}
                    className="overflow-hidden"
                  >
                    <p className="pt-3 text-[11.5px] leading-relaxed text-pink">
                      Добавим источник дохода и обновим дату выплаты — бюджет и расписание
                      пересчитаются автоматически
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          )}

          {/* заметки */}
          <label className="block">
            <span className="text-[12px] font-medium text-mute">Заметки</span>
            <textarea
              value={draft.note}
              onChange={(e) => patch({ note: e.target.value })}
              rows={2}
              maxLength={120}
              placeholder="Комментарий к операции"
              className="mt-1.5 w-full resize-none rounded-2xl border border-line bg-surface2 px-3.5 py-2.5 text-[13px] leading-relaxed text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
            />
          </label>
        </div>
      </Sheet>

      {/* календарь */}
      <CalendarSheet
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        value={draft.dateKey}
        onChange={(key) => patch({ dateKey: key })}
      />

      {/* редактор категорий */}
      <CategoryManagerSheet
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        kind={draft.type === 'income' ? 'income' : 'expense'}
        onSelect={(id) => {
          patch({ categoryId: id })
          setCategoriesOpen(false)
        }}
      />
    </>
  )
}

/* ──────────────────────── карточка «Зачем» ──────────────────────── */

function WhyCard({ data, categoryId }: { data: BudgetData; categoryId: string }) {
  const category = data.expenseCategories.find((c) => c.id === categoryId)
  const limit = data.limits.find((l) => l.categoryId === categoryId)
  const spent = categorySpentMonth(data, categoryId)
  const payday = nextPaydayDate(data)
  const remaining = limit ? limit.amount - spent : null
  const pct = limit ? Math.min(100, Math.round((spent / Math.max(1, limit.amount)) * 100)) : 0

  return (
    <section className="rounded-[24px] border border-line bg-surface2 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Зачем</p>
          <p className="mt-1 truncate text-[14px] font-semibold text-cream">
            {category?.label ?? 'Другое'}
          </p>
        </div>
        <span className="shrink-0 text-[12px] text-mute">
          {remaining !== null ? (
            remaining >= 0 ? (
              <>
                Осталось{' '}
                <span className="font-semibold text-pink">
                  {formatMoney(remaining)}
                </span>{' '}
                до {payday.getDate()} {MONTHS_GEN[payday.getMonth()].toLowerCase()}
              </>
            ) : (
              <span className="font-semibold text-pinkhot">
                Лимит превышен на {formatMoney(-remaining)}
              </span>
            )
          ) : (
            'Без лимита'
          )}
        </span>
      </div>
      {limit && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
          <motion.div
            className={`h-full rounded-full ${remaining !== null && remaining < 0 ? 'bg-pinkhot' : 'bg-pink'}`}
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={SPRING}
          />
        </div>
      )}
      {!limit && (
        <p className="mt-2 text-[11.5px] leading-relaxed text-mute">
          Лимит для этого раздела ещё не задан — его можно добавить в собранном бюджете
        </p>
      )}
    </section>
  )
}

/* ──────────────────────── выбор счёта ──────────────────────── */

function AccountPicker({
  accounts,
  data,
  value,
  onChange,
  label,
  excludeId,
  hint,
}: {
  accounts: Account[]
  data: BudgetData
  value: string
  onChange: (id: string) => void
  label: string
  excludeId?: string
  /** подпись под балансом — «Доступно» */
  hint?: string
}) {
  const list = accounts.filter((a) => a.id !== excludeId)
  return (
    <div>
      <span className="text-[12px] font-medium text-mute">{label}</span>
      <div className="-mx-4 mt-1.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 touch-pan-x">
        {list.map((account) => {
          const active = account.id === value
          return (
            <motion.button
              key={account.id}
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              onClick={() => onChange(account.id)}
              className={`w-[172px] shrink-0 snap-start cursor-pointer rounded-[22px] border p-3.5 text-left outline-none ${
                active
                  ? 'border-[1.5px] border-pink bg-[#2A2025]'
                  : 'border-line bg-surface2'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-[18px] leading-none">{account.emoji}</span>
                <span className="truncate text-[12.5px] font-medium text-cream">
                  {account.name}
                </span>
              </div>
              <AnimatedMoney
                value={accountBalanceOf(data, account.id)}
                className="mt-2 block text-[16px] font-semibold text-cream"
              />
              {hint && active && (
                <span className="mt-0.5 block text-[10.5px] text-pink">{hint}</span>
              )}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

function accountBalanceOf(data: BudgetData, accountId: string): number {
  const account = data.accounts.find((a) => a.id === accountId)
  if (!account) return 0
  let balance = account.opening
  for (const op of data.operations) {
    if (op.type === 'income') {
      if (op.accountId === accountId) balance += op.amount
    } else if (op.type === 'expense') {
      if (op.accountId === accountId) balance -= op.amount
    } else {
      if (op.accountId === accountId) balance -= op.amount
      if (op.toAccountId === accountId) balance += op.amount
    }
  }
  return balance
}

/* ──────────────────────── сетка категорий ──────────────────────── */

const PAGE_SIZE = 8

/**
 * Сетка категорий. В режиме `paged` — страницы по 8 иконок (2 ряда по 4)
 * с горизонтальным свайпом и точками-пагинацией, как в нативных приложениях.
 */
export function CategoryGrid({
  categories,
  value,
  onChange,
  paged = false,
  onEdit,
}: {
  categories: BudgetCategory[]
  value: string
  onChange: (id: string) => void
  paged?: boolean
  /** если задан — на плитках появляется карандаш для переименования */
  onEdit?: (category: BudgetCategory) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)

  const pages: BudgetCategory[][] = paged
    ? Array.from({ length: Math.ceil(categories.length / PAGE_SIZE) }, (_, i) =>
        categories.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE),
      )
    : [categories]

  const onScroll = () => {
    if (!paged || !scroller.current) return
    const el = scroller.current
    const idx = Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
    setPage(Math.min(pages.length - 1, Math.max(0, idx)))
  }

  if (categories.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-[1.5px] border-[#4A3542] px-4 py-5 text-center text-[12px] text-mute">
        Категорий пока нет — добавьте свою через «Изменить»
      </p>
    )
  }

  return (
    <div>
      <div
        ref={scroller}
        onScroll={onScroll}
        className={`-mx-4 flex overflow-x-auto px-4 pb-1 ${
          paged ? 'snap-x snap-mandatory gap-3 touch-pan-x' : ''
        }`}
      >
        {pages.map((chunk, pageIndex) => (
          <div
            key={pageIndex}
            className={`grid grid-cols-4 gap-2 ${
              paged ? 'w-full shrink-0 snap-start' : 'w-full'
            }`}
          >
            {chunk.map((category) => {
              const Icon = budgetIcon(category.icon)
              const active = category.id === value
              return (
                <motion.div key={category.id} className="relative">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING}
                    onClick={() => {
                      onChange(category.id)
                      haptic(6)
                    }}
                    className={`flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 outline-none ${
                      active ? 'border-[1.5px] border-pink bg-[#2A2025]' : 'border-line bg-surface2'
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${active ? 'text-pink' : 'text-mute'}`}
                      strokeWidth={1.8}
                    />
                    <span
                      className={`max-w-full truncate text-[10.5px] ${
                        active ? 'text-cream' : 'text-mute'
                      }`}
                    >
                      {category.label}
                    </span>
                  </motion.button>
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => onEdit(category)}
                      aria-label={`Изменить категорию ${category.label}`}
                      className="absolute -right-1.5 -top-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-mute outline-none"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                </motion.div>
              )
            })}
          </div>
        ))}
      </div>

      {/* точки-пагинация */}
      {paged && pages.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {pages.map((_, index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-all ${
                index === page ? 'w-4 bg-pink' : 'w-1.5 bg-line'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/* ──────────────────────── редактор категорий ──────────────────────── */

export function CategoryManagerSheet({
  open,
  onClose,
  onSelect,
  kind,
}: {
  open: boolean
  onClose: () => void
  onSelect: (id: string) => void
  kind: 'income' | 'expense'
}) {
  const data = useBudget()
  const [label, setLabel] = useState('')
  const [icon, setIcon] = useState('star')
  const [editingId, setEditingId] = useState<string | null>(null)

  const categories = kind === 'income' ? data.incomeCategories : data.expenseCategories

  useEffect(() => {
    if (!open) return
    setLabel('')
    setIcon('star')
    setEditingId(null)
  }, [open])

  const submit = () => {
    if (!label.trim()) return
    if (kind === 'income') {
      if (editingId) updateIncomeCategory(editingId, { label, icon })
      else addIncomeCategory(label, icon)
    } else {
      if (editingId) updateExpenseCategory(editingId, { label, icon })
      else addExpenseCategory(label, icon)
    }
    setLabel('')
    setIcon('star')
    setEditingId(null)
    haptic(10)
  }

  const startEdit = (category: BudgetCategory) => {
    setEditingId(category.id)
    setLabel(category.label)
    setIcon(category.icon)
    haptic(6)
  }

  const removeCategory = (id: string) => {
    if (kind === 'income') deleteIncomeCategory(id)
    else deleteExpenseCategory(id)
    setEditingId(null)
    setLabel('')
    haptic(10)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={kind === 'income' ? 'Категории доходов' : 'Категории расходов'}
      subtitle="Свой вариант — своя иконка"
      zIndex={80}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={submit}
          disabled={!label.trim()}
          className="h-12 w-full cursor-pointer rounded-full bg-pink text-[14px] font-semibold text-ink outline-none disabled:opacity-40"
        >
          {editingId ? 'Сохранить категорию' : 'Добавить категорию'}
        </motion.button>
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        <label className="block">
          <span className="text-[12px] font-medium text-mute">Название</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={24}
            placeholder="Например, «Подработка»"
            className="mt-1.5 h-11 w-full rounded-2xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none placeholder:text-mute/70 focus:border-pink/50"
          />
        </label>

        <div>
          <span className="text-[12px] font-medium text-mute">Иконка</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {CATEGORY_ICON_KEYS.map((key) => {
              const Icon = budgetIcon(key)
              const active = icon === key
              return (
                <motion.button
                  key={key}
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  transition={SPRING}
                  onClick={() => setIcon(key)}
                  aria-label={`Иконка ${key}`}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border outline-none ${
                    active ? 'border-[1.5px] border-pink bg-pink/15' : 'border-line bg-surface2'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-pink' : 'text-mute'}`}
                    strokeWidth={1.8}
                  />
                </motion.button>
              )
            })}
          </div>
        </div>

        {editingId && (
          <div className="flex gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              onClick={() => {
                setEditingId(null)
                setLabel('')
                setIcon('star')
              }}
              className="h-10 flex-1 cursor-pointer rounded-full border border-line bg-surface2 text-[12px] font-medium text-mute outline-none"
            >
              Новая категория
            </motion.button>
            {categories.find((c) => c.id === editingId)?.custom && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={SPRING}
                onClick={() => removeCategory(editingId)}
                className="h-10 flex-1 cursor-pointer rounded-full border border-pinkhot/40 bg-pinkhot/10 text-[12px] font-medium text-pinkhot outline-none"
              >
                Удалить
              </motion.button>
            )}
          </div>
        )}

        <CategoryGrid
          categories={categories}
          value={editingId ?? ''}
          onChange={onSelect}
          paged
          onEdit={startEdit}
        />

        <p className="flex items-center gap-1.5 pb-1 text-[11px] leading-relaxed text-mute">
          <Plus className="h-3 w-3 shrink-0" />
          Нажмите на категорию, чтобы выбрать её, или на карандаш — чтобы переименовать
        </p>
      </div>
    </Sheet>
  )
}

/* ──────────────────────── календарь ──────────────────────── */

const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const

export function CalendarSheet({
  open,
  onClose,
  value,
  onChange,
  title = 'Дата',
}: {
  open: boolean
  onClose: () => void
  value: string
  onChange: (key: string) => void
  title?: string
}) {
  const [view, setView] = useState(() => fromKey(value))

  useEffect(() => {
    if (open) setView(fromKey(value))
  }, [open, value])

  const year = view.getFullYear()
  const month = view.getMonth()
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells: (Date | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const today = todayKey()

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Выберите день"
      zIndex={90}
    >
      <div className="pb-2">
        <div className="flex items-center justify-between px-1 pb-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={SPRING}
            onClick={() => setView(new Date(year, month - 1, 1))}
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
              className="text-[14px] font-semibold text-cream"
            >
              {MONTHS_NOM[month]} {year}
            </motion.p>
          </AnimatePresence>
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={SPRING}
            onClick={() => setView(new Date(year, month + 1, 1))}
            aria-label="Следующий месяц"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line bg-surface2 text-mute outline-none"
          >
            <ChevronRight className="h-4 w-4" />
          </motion.button>
        </div>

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
            const key = toDateKey(day)
            const selected = key === value
            const isToday = key === today
            return (
              <motion.button
                key={key}
                type="button"
                whileTap={{ scale: 0.86 }}
                transition={SPRING}
                onClick={() => {
                  onChange(key)
                  haptic(6)
                  onClose()
                }}
                aria-label={formatLongDate(day)}
                aria-pressed={selected}
                className={`relative flex h-10 items-center justify-center rounded-full text-[13px] outline-none ${
                  selected
                    ? 'bg-pink font-semibold text-ink'
                    : isToday
                      ? 'text-pink'
                      : 'text-cream'
                }`}
              >
                {day.getDate()}
                {isToday && !selected && (
                  <span className="absolute inset-0 rounded-full border border-pink/50" />
                )}
              </motion.button>
            )
          })}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          onClick={() => {
            onChange(today)
            onClose()
          }}
          className="mt-3 w-full cursor-pointer rounded-full border border-line bg-surface2 py-2.5 text-[12.5px] font-medium text-cream outline-none"
        >
          Сегодня
        </motion.button>
      </div>
    </Sheet>
  )
}
