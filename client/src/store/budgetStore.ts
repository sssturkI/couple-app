/* Бюджет пары — локальное хранилище (offline-first).
 *
 * Все деньги считаются в копейках (целые числа), поэтому ошибок округления
 * и «залипающих» сумм не возникает. Остатки счетов нигде не хранятся: они
 * всегда выводятся из стартового остатка и полного списка операций.
 * Значит, при создании, изменении или удалении операции старое влияние
 * исчезает и новое применяется ровно в одном коммите — пересчёт атомарен.
 *
 * Хранение — localStorage; экспорт/импорт (exportBudgetData / importBudgetData)
 * делают возможными резервную копию и будущую синхронизацию.
 */
import { useSyncExternalStore } from 'react'
import { addDays, daysInMonth, fromKey, toDateKey } from '../lib/dates'

export type OperationType = 'income' | 'expense' | 'transfer'
export type IncomeFrequency = 'monthly' | 'twice' | 'weekly' | 'daily' | 'shift' | 'irregular'
export type WeekendRule = 'before' | 'same' | 'after'
export type IncomeSourceType = 'salary' | 'freelance' | 'pension' | 'business' | 'other'

export interface Account {
  id: string
  name: string
  emoji: string
  /** стартовый остаток в копейках */
  opening: number
  createdAt: number
}

export interface Operation {
  id: string
  type: OperationType
  /** сумма в копейках, всегда > 0 */
  amount: number
  /** 'YYYY-MM-DD' */
  dateKey: string
  /** для дохода/расхода — счёт; для перевода — счёт списания */
  accountId: string
  /** для перевода — счёт зачисления */
  toAccountId?: string
  /** id категории дохода/расхода */
  categoryId?: string
  /** источник дохода (работодатель, клиент) */
  source?: string
  note?: string
  createdAt: number
  updatedAt: number
}

export interface IncomeSource {
  id: string
  label: string
  type: IncomeSourceType
  /** сумма в месяц в копейках */
  monthlyAmount: number
  frequency: IncomeFrequency
  /** день выплаты: 1..31 для месяца, 1..7 (Пн..Вс) для недели */
  payDay: number
  weekend: WeekendRule
  createdAt: number
  updatedAt: number
}

export interface BudgetCategory {
  id: string
  label: string
  /** ключ иконки из components/BudgetIcons */
  icon: string
  custom?: boolean
}

export interface BudgetData {
  version: 1
  accounts: Account[]
  operations: Operation[]
  incomeSources: IncomeSource[]
  incomeCategories: BudgetCategory[]
  expenseCategories: BudgetCategory[]
}

const STORAGE_KEY = 'couple-app:budget:v1'

export function uid(): string {
  return `${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36)}`
}

/* ─────────────────────── дефолтные категории ─────────────────────── */

export const DEFAULT_INCOME_CATEGORIES: BudgetCategory[] = [
  { id: 'salary', label: 'Зарплата', icon: 'briefcase' },
  { id: 'freelance', label: 'Фриланс', icon: 'laptop' },
  { id: 'business', label: 'Бизнес', icon: 'building' },
  { id: 'pension', label: 'Пенсия', icon: 'umbrella' },
  { id: 'investments', label: 'Инвестиции', icon: 'trending' },
  { id: 'gifts', label: 'Подарки', icon: 'gift' },
  { id: 'refunds', label: 'Возвраты', icon: 'rotate' },
  { id: 'rent', label: 'Аренда', icon: 'home' },
]

export const DEFAULT_EXPENSE_CATEGORIES: BudgetCategory[] = [
  { id: 'groceries', label: 'Продукты', icon: 'basket' },
  { id: 'transport', label: 'Транспорт', icon: 'car' },
  { id: 'housing', label: 'Жильё', icon: 'home' },
  { id: 'cafe', label: 'Кафе', icon: 'coffee' },
  { id: 'health', label: 'Здоровье', icon: 'health' },
  { id: 'fun', label: 'Развлечения', icon: 'clapper' },
  { id: 'gifts', label: 'Подарки', icon: 'gift' },
  { id: 'other', label: 'Другое', icon: 'receipt' },
]

/* ─────────────────────── демо-данные первого запуска ─────────────────────── */

function seed(): BudgetData {
  const now = new Date()
  const dayOfMonth = (n: number) =>
    toDateKey(new Date(now.getFullYear(), now.getMonth(), Math.min(n, now.getDate())))
  const ago = (days: number) => Date.now() - days * 86_400_000

  const main = 'acc-main'
  const cushion = 'acc-cushion'

  return {
    version: 1,
    accounts: [
      { id: main, name: 'Основной кошелёк', emoji: '👛', opening: 2_500_000, createdAt: ago(40) },
      { id: cushion, name: 'Подушка безопасности', emoji: '🛟', opening: 10_000_000, createdAt: ago(40) },
    ],
    operations: [
      {
        id: 'op-seed-salary',
        type: 'income',
        amount: 120_000_00,
        dateKey: dayOfMonth(5),
        accountId: main,
        categoryId: 'salary',
        source: 'Компания',
        note: 'Зарплата за месяц',
        createdAt: ago(4),
        updatedAt: ago(4),
      },
      {
        id: 'op-seed-freelance',
        type: 'income',
        amount: 25_000_00,
        dateKey: dayOfMonth(10),
        accountId: main,
        categoryId: 'freelance',
        source: 'Клиент',
        createdAt: ago(3),
        updatedAt: ago(3),
      },
      {
        id: 'op-seed-rent',
        type: 'expense',
        amount: 42_000_00,
        dateKey: dayOfMonth(1),
        accountId: main,
        categoryId: 'housing',
        note: 'Аренда квартиры',
        createdAt: ago(6),
        updatedAt: ago(6),
      },
      {
        id: 'op-seed-groceries',
        type: 'expense',
        amount: 5_840_50,
        dateKey: dayOfMonth(Math.max(1, now.getDate() - 1)),
        accountId: main,
        categoryId: 'groceries',
        note: 'Продукты на неделю',
        createdAt: ago(1),
        updatedAt: ago(1),
      },
      {
        id: 'op-seed-transfer',
        type: 'transfer',
        amount: 15_000_00,
        dateKey: dayOfMonth(12),
        accountId: main,
        toAccountId: cushion,
        note: 'Откладываем на подушку',
        createdAt: ago(2),
        updatedAt: ago(2),
      },
    ],
    incomeSources: [
      {
        id: 'src-seed-salary',
        label: 'Зарплата',
        type: 'salary',
        monthlyAmount: 120_000_00,
        frequency: 'monthly',
        payDay: 5,
        weekend: 'same',
        createdAt: ago(20),
        updatedAt: ago(20),
      },
      {
        id: 'src-seed-freelance',
        label: 'Фриланс',
        type: 'freelance',
        monthlyAmount: 25_000_00,
        frequency: 'irregular',
        payDay: 10,
        weekend: 'same',
        createdAt: ago(15),
        updatedAt: ago(15),
      },
    ],
    incomeCategories: DEFAULT_INCOME_CATEGORIES,
    expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
  }
}

/* ─────────────────────── загрузка и коммит ─────────────────────── */

function normalizeCategories(list: unknown, fallback: BudgetCategory[]): BudgetCategory[] {
  if (!Array.isArray(list)) return fallback
  const out: BudgetCategory[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Partial<BudgetCategory>
    if (typeof rec.id !== 'string' || typeof rec.label !== 'string') continue
    out.push({
      id: rec.id,
      label: rec.label,
      icon: typeof rec.icon === 'string' ? rec.icon : 'sparkles',
      custom: rec.custom === true,
    })
  }
  return out.length > 0 ? out : fallback
}

function normalize(raw: unknown): BudgetData {
  const base = seed()
  if (!raw || typeof raw !== 'object') return base
  const rec = raw as Partial<BudgetData>
  return {
    version: 1,
    accounts: Array.isArray(rec.accounts) ? rec.accounts.filter((a) => a && a.id) : base.accounts,
    operations: Array.isArray(rec.operations) ? rec.operations.filter((o) => o && o.id) : [],
    incomeSources: Array.isArray(rec.incomeSources)
      ? rec.incomeSources.filter((s) => s && s.id)
      : [],
    incomeCategories: normalizeCategories(rec.incomeCategories, base.incomeCategories),
    expenseCategories: normalizeCategories(rec.expenseCategories, base.expenseCategories),
  }
}

function load(): BudgetData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? normalize(JSON.parse(raw)) : seed()
  } catch {
    return seed()
  }
}

let current: BudgetData = load()
const listeners = new Set<() => void>()

function commit(next: BudgetData): void {
  current = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    // хранилище недоступно (приватный режим) — продолжаем в памяти
  }
  for (const listener of listeners) listener()
}

export function subscribeBudget(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getBudgetSnapshot(): BudgetData {
  return current
}

/** Реактивный доступ к бюджету из любого компонента. */
export function useBudget(): BudgetData {
  return useSyncExternalStore(subscribeBudget, getBudgetSnapshot, getBudgetSnapshot)
}

/* Другая вкладка того же браузера изменила бюджет — перечитываем снимок. */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    try {
      current = normalize(JSON.parse(event.newValue))
      for (const listener of listeners) listener()
    } catch {
      // повреждённые данные из другой вкладки игнорируем
    }
  })
}

/* ─────────────────────── валидация ─────────────────────── */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function isValidDateKey(key: string): boolean {
  if (!DATE_RE.test(key)) return false
  const d = fromKey(key)
  return !Number.isNaN(d.getTime()) && toDateKey(d) === key
}

function isValidAmount(kopecks: number): boolean {
  return Number.isInteger(kopecks) && kopecks > 0
}

function findAccount(data: BudgetData, id: string): Account | undefined {
  return data.accounts.find((a) => a.id === id)
}

/* ─────────────────────── операции ─────────────────────── */

export interface OperationInput {
  type: OperationType
  /** сумма в копейках */
  amount: number
  dateKey: string
  accountId: string
  toAccountId?: string
  categoryId?: string
  source?: string
  note?: string
}

function buildOperation(
  data: BudgetData,
  input: OperationInput,
  base?: Operation,
): Operation | null {
  if (!isValidAmount(input.amount)) return null
  if (!isValidDateKey(input.dateKey)) return null
  if (!findAccount(data, input.accountId)) return null

  if (input.type === 'transfer') {
    if (!input.toAccountId || input.toAccountId === input.accountId) return null
    if (!findAccount(data, input.toAccountId)) return null
  }

  const now = Date.now()
  return {
    id: base?.id ?? uid(),
    type: input.type,
    amount: input.amount,
    dateKey: input.dateKey,
    accountId: input.accountId,
    toAccountId: input.type === 'transfer' ? input.toAccountId : undefined,
    categoryId: input.type === 'transfer' ? undefined : input.categoryId,
    source: input.type === 'income' ? input.source?.trim() || undefined : undefined,
    note: input.note?.trim() || undefined,
    createdAt: base?.createdAt ?? now,
    updatedAt: now,
  }
}

/**
 * Атомарный пересчёт: новый список операций целиком заменяет старый, а
 * остатки счетов и суммы «Доходы / Расходы» всегда выводятся из него.
 * Влияние старой версии операции откатывается в том же коммите, что и
 * применяется новая, — «залипания» сумм не происходит.
 */
function commitOperations(operations: Operation[]): void {
  commit({ ...current, operations })
}

export function createOperation(input: OperationInput): Operation | null {
  const op = buildOperation(current, input)
  if (!op) return null
  commitOperations([op, ...current.operations])
  return op
}

export function updateOperation(id: string, patch: Partial<OperationInput>): Operation | null {
  const prev = current.operations.find((o) => o.id === id)
  if (!prev) return null
  const next = buildOperation(
    current,
    {
      type: patch.type ?? prev.type,
      amount: patch.amount ?? prev.amount,
      dateKey: patch.dateKey ?? prev.dateKey,
      accountId: patch.accountId ?? prev.accountId,
      toAccountId: patch.toAccountId ?? prev.toAccountId,
      categoryId: patch.categoryId ?? prev.categoryId,
      source: patch.source ?? prev.source,
      note: patch.note ?? prev.note,
    },
    prev,
  )
  if (!next) return null
  commitOperations(current.operations.map((o) => (o.id === id ? next : o)))
  return next
}

export function deleteOperation(id: string): boolean {
  const before = current.operations.length
  const next = current.operations.filter((o) => o.id !== id)
  if (next.length === before) return false
  commitOperations(next)
  return true
}

/* ─────────────────────── счета ─────────────────────── */

export function addAccount(name: string, opening: number, emoji = '💳'): Account | null {
  const clean = name.trim()
  if (!clean || !Number.isInteger(opening) || opening < 0) return null
  const account: Account = {
    id: `acc-${uid()}`,
    name: clean.slice(0, 28),
    emoji,
    opening,
    createdAt: Date.now(),
  }
  commit({ ...current, accounts: [...current.accounts, account] })
  return account
}

export function updateAccount(
  id: string,
  patch: Partial<Pick<Account, 'name' | 'emoji' | 'opening'>>,
): boolean {
  if (!current.accounts.some((a) => a.id === id)) return false
  if (patch.opening !== undefined && (!Number.isInteger(patch.opening) || patch.opening < 0)) {
    return false
  }
  if (patch.name !== undefined && !patch.name.trim()) return false
  commit({
    ...current,
    accounts: current.accounts.map((a) => {
      if (a.id !== id) return a
      return {
        ...a,
        name: patch.name !== undefined ? patch.name.trim().slice(0, 28) : a.name,
        emoji: patch.emoji ?? a.emoji,
        opening: patch.opening ?? a.opening,
      }
    }),
  })
  return true
}

/** Счёт можно удалить, только если по нему нет операций. */
export function deleteAccount(id: string): boolean {
  const used = current.operations.some((o) => o.accountId === id || o.toAccountId === id)
  if (used) return false
  const before = current.accounts.length
  const next = current.accounts.filter((a) => a.id !== id)
  if (next.length === before) return false
  commit({ ...current, accounts: next })
  return true
}

/* ─────────────────────── регулярные доходы ─────────────────────── */

export interface IncomeSourceInput {
  label: string
  type: IncomeSourceType
  /** сумма в месяц в копейках */
  monthlyAmount: number
  frequency: IncomeFrequency
  payDay: number
  weekend: WeekendRule
}

function buildIncomeSource(input: IncomeSourceInput, base?: IncomeSource): IncomeSource | null {
  const label = input.label.trim()
  if (!label) return null
  if (!Number.isInteger(input.monthlyAmount) || input.monthlyAmount <= 0) return null
  const maxDay = input.frequency === 'weekly' ? 7 : 31
  const payDay = Math.min(maxDay, Math.max(1, Math.round(input.payDay)))
  const now = Date.now()
  return {
    id: base?.id ?? uid(),
    label: label.slice(0, 32),
    type: input.type,
    monthlyAmount: input.monthlyAmount,
    frequency: input.frequency,
    payDay,
    weekend: input.weekend,
    createdAt: base?.createdAt ?? now,
    updatedAt: now,
  }
}

export function createIncomeSource(input: IncomeSourceInput): IncomeSource | null {
  const src = buildIncomeSource(input)
  if (!src) return null
  commit({ ...current, incomeSources: [...current.incomeSources, src] })
  return src
}

export function updateIncomeSource(
  id: string,
  patch: Partial<IncomeSourceInput>,
): IncomeSource | null {
  const prev = current.incomeSources.find((s) => s.id === id)
  if (!prev) return null
  const next = buildIncomeSource(
    {
      label: patch.label ?? prev.label,
      type: patch.type ?? prev.type,
      monthlyAmount: patch.monthlyAmount ?? prev.monthlyAmount,
      frequency: patch.frequency ?? prev.frequency,
      payDay: patch.payDay ?? prev.payDay,
      weekend: patch.weekend ?? prev.weekend,
    },
    prev,
  )
  if (!next) return null
  commit({
    ...current,
    incomeSources: current.incomeSources.map((s) => (s.id === id ? next : s)),
  })
  return next
}

export function deleteIncomeSource(id: string): boolean {
  const before = current.incomeSources.length
  const next = current.incomeSources.filter((s) => s.id !== id)
  if (next.length === before) return false
  commit({ ...current, incomeSources: next })
  return true
}

/**
 * «Это доход „Зарплата“?» → «Да»: доход становится регулярным.
 * Если источник зарплаты уже есть, обновляем только день выплаты —
 * запланированная сумма остаётся прежней. Если источника нет, создаём его.
 */
export function upsertSalarySource(input: { amount: number; payDay: number; label?: string }): void {
  if (!isValidAmount(input.amount)) return
  const payDay = Math.min(31, Math.max(1, Math.round(input.payDay)))
  const existing = current.incomeSources.find((s) => s.type === 'salary')
  if (existing) {
    commit({
      ...current,
      incomeSources: current.incomeSources.map((s) =>
        s.id === existing.id ? { ...s, payDay, updatedAt: Date.now() } : s,
      ),
    })
    return
  }
  const created = buildIncomeSource({
    label: input.label?.trim() || 'Зарплата',
    type: 'salary',
    monthlyAmount: input.amount,
    frequency: 'monthly',
    payDay,
    weekend: 'same',
  })
  if (created) commit({ ...current, incomeSources: [...current.incomeSources, created] })
}

/* ─────────────────────── категории доходов ─────────────────────── */

export function addIncomeCategory(label: string, icon: string): BudgetCategory | null {
  const clean = label.trim()
  if (!clean) return null
  const category: BudgetCategory = {
    id: `cat-${uid()}`,
    label: clean.slice(0, 24),
    icon,
    custom: true,
  }
  commit({ ...current, incomeCategories: [...current.incomeCategories, category] })
  return category
}

export function updateIncomeCategory(
  id: string,
  patch: { label?: string; icon?: string },
): boolean {
  if (!current.incomeCategories.some((c) => c.id === id)) return false
  if (patch.label !== undefined && !patch.label.trim()) return false
  commit({
    ...current,
    incomeCategories: current.incomeCategories.map((c) =>
      c.id === id
        ? {
            ...c,
            label: patch.label !== undefined ? patch.label.trim().slice(0, 24) : c.label,
            icon: patch.icon ?? c.icon,
          }
        : c,
    ),
  })
  return true
}

/** Удаляем категорию, а операции аккуратно переводим в «Возвраты». */
export function deleteIncomeCategory(id: string): boolean {
  if (!current.incomeCategories.some((c) => c.id === id)) return false
  commit({
    ...current,
    incomeCategories: current.incomeCategories.filter((c) => c.id !== id),
    operations: current.operations.map((o) =>
      o.categoryId === id ? { ...o, categoryId: 'refunds' } : o,
    ),
  })
  return true
}

/* ─────────────────────── выборки ─────────────────────── */

/** Остаток счёта выводится из операций — хранить его не нужно. */
export function accountBalance(data: BudgetData, accountId: string): number {
  const account = findAccount(data, accountId)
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

export function totalBalance(data: BudgetData): number {
  return data.accounts.reduce((sum, account) => sum + accountBalance(data, account.id), 0)
}

/** Ключ месяца 'YYYY-MM' для группировки операций. */
export function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7)
}

/** Итоги месяца: переводы не попадают ни в доходы, ни в расходы. */
export function monthTotals(
  data: BudgetData,
  monthKey: string = monthKeyOf(toDateKey(new Date())),
): { income: number; expense: number } {
  let income = 0
  let expense = 0
  for (const op of data.operations) {
    if (!op.dateKey.startsWith(monthKey)) continue
    if (op.type === 'income') income += op.amount
    else if (op.type === 'expense') expense += op.amount
  }
  return { income, expense }
}

export function incomeCategoryLabel(data: BudgetData, id: string | undefined): string {
  return data.incomeCategories.find((c) => c.id === id)?.label ?? 'Другое'
}

export function expenseCategoryLabel(data: BudgetData, id: string | undefined): string {
  return data.expenseCategories.find((c) => c.id === id)?.label ?? 'Другое'
}

/* ─────────────────────── расписание выплат ─────────────────────── */

function adjustWeekend(date: Date, rule: WeekendRule): Date {
  const weekday = date.getDay()
  if (weekday !== 0 && weekday !== 6) return date
  if (rule === 'before') return addDays(date, weekday === 6 ? -1 : -2)
  if (rule === 'after') return addDays(date, weekday === 6 ? 2 : 1)
  return date
}

/** Дата в месяце с учётом выходных. */
function candidateInMonth(year: number, month: number, day: number, rule: WeekendRule): Date {
  const safeDay = Math.min(day, daysInMonth(year, month))
  return adjustWeekend(new Date(year, month, safeDay), rule)
}

/** Ближайшая выплата с учётом частоты и правила выходного дня. */
export function nextPayout(source: IncomeSource, from: Date = new Date()): Date | null {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  if (source.frequency === 'irregular' || source.frequency === 'shift') return null
  if (source.frequency === 'daily') return adjustWeekend(today, source.weekend)

  if (source.frequency === 'weekly') {
    const target = Math.min(6, Math.max(0, source.payDay - 1)) // Пн = 0
    for (let i = 0; i < 8; i += 1) {
      const d = addDays(today, i)
      if ((d.getDay() + 6) % 7 === target) return adjustWeekend(d, source.weekend)
    }
    return null
  }

  for (let offset = 0; offset < 3; offset += 1) {
    const base = new Date(today.getFullYear(), today.getMonth() + offset, 1)
    const days =
      source.frequency === 'twice'
        ? [source.payDay, Math.min(31, source.payDay + 14)]
        : [source.payDay]
    for (const day of days) {
      const candidate = candidateInMonth(base.getFullYear(), base.getMonth(), day, source.weekend)
      if (candidate >= today) return candidate
    }
  }
  return null
}

/** Сумма регулярных доходов в год (в месяц × 12). */
export function annualIncome(sources: IncomeSource[]): number {
  return sources.reduce((sum, s) => sum + s.monthlyAmount * 12, 0)
}

export function monthlyIncome(sources: IncomeSource[]): number {
  return sources.reduce((sum, s) => sum + s.monthlyAmount, 0)
}

/* ─────────────────────── бэкап и сброс ─────────────────────── */

export function exportBudgetData(): string {
  return JSON.stringify(
    {
      schema: 'couple-app:budget:v1',
      exportedAt: new Date().toISOString(),
      data: current,
    },
    null,
    2,
  )
}

export function importBudgetData(raw: string): boolean {
  try {
    const parsed = JSON.parse(raw) as unknown
    const payload =
      parsed && typeof parsed === 'object' && 'data' in (parsed as Record<string, unknown>)
        ? (parsed as { data: unknown }).data
        : parsed
    const next = normalize(payload)
    if (!next.accounts.length) return false
    commit(next)
    return true
  } catch {
    return false
  }
}

export function resetBudget(): void {
  commit(seed())
}
