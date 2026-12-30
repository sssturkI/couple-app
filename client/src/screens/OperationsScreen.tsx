import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { Search, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { NestedScreen } from '../components/NestedScreen'
import { OperationRow, operationTitle } from '../components/OperationRow'
import { Segmented } from '../components/Segmented'
import { haptic } from '../lib/haptics'
import { fromKey, todayKey } from '../lib/dates'
import { useBudget, type Operation, type OperationType } from '../store/budgetStore'
import { OperationSheet } from './OperationSheet'

type Filter = 'all' | OperationType
type Sort = 'new' | 'old' | 'amount'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'income', label: 'Доходы' },
  { value: 'expense', label: 'Расходы' },
  { value: 'transfer', label: 'Переводы' },
]

const listV: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.03 } },
}

const itemV: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 350, damping: 28, mass: 0.85 },
  },
}

/** История операций: поиск, фильтры, сортировка и редактирование. */
export function OperationsScreen({ onClose }: { onClose: () => void }) {
  const data = useBudget()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('new')
  const [editing, setEditing] = useState<Operation | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = data.operations.filter((op) => {
      if (filter !== 'all' && op.type !== filter) return false
      if (!q) return true
      const haystack = [
        operationTitle(op, data),
        op.note ?? '',
        op.source ?? '',
        data.accounts.find((a) => a.id === op.accountId)?.name ?? '',
        data.accounts.find((a) => a.id === op.toAccountId)?.name ?? '',
        op.dateKey,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
    return [...filtered].sort((a, b) => {
      if (sort === 'amount') return b.amount - a.amount
      if (sort === 'old') return a.dateKey.localeCompare(b.dateKey) || a.createdAt - b.createdAt
      return b.dateKey.localeCompare(a.dateKey) || b.createdAt - a.createdAt
    })
  }, [data, query, filter, sort])

  const openEdit = (operation: Operation) => {
    setEditing(operation)
    setSheetOpen(true)
    haptic(6)
  }

  const today = todayKey()
  const yesterday = fromKey(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`

  const groupLabel = (key: string): string | null => {
    if (key === today) return 'Сегодня'
    if (key === yesterdayKey) return 'Вчера'
    const d = fromKey(key)
    if (key.startsWith(today.slice(0, 7))) return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`
  }

  return (
    <NestedScreen
      title="Операции"
      subtitle="История доходов, расходов и переводов"
      onClose={onClose}
    >
      {/* поиск */}
      <label className="flex h-11 shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-surface2 px-4 text-mute transition-colors focus-within:border-pink/50">
        <Search className="h-4 w-4 shrink-0" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по операциям…"
          aria-label="Поиск по операциям"
          className="w-full bg-transparent text-[13px] text-cream outline-none placeholder:text-mute/70"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Очистить поиск"
            className="shrink-0 cursor-pointer p-0.5 outline-none"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </label>

      {/* фильтры и сортировка */}
      <div className="flex flex-col gap-2">
        <Segmented options={FILTERS} value={filter} onChange={setFilter} layoutId="ops-filter-pill" size="sm" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] text-mute">
            {list.length} {plural(list.length)}
          </span>
          <Segmented
            options={[
              { value: 'new', label: 'Новые' },
              { value: 'old', label: 'Старые' },
              { value: 'amount', label: 'По сумме' },
            ]}
            value={sort}
            onChange={setSort}
            layoutId="ops-sort-pill"
            size="sm"
            className="w-[240px]"
          />
        </div>
      </div>

      {/* список */}
      {list.length === 0 ? (
        <div className="rounded-[24px] border-dashed border-[1.5px] border-[#4A3542] px-4 py-10 text-center">
          <p className="text-[13px] font-medium text-cream">
            {data.operations.length === 0 ? 'Операций пока нет' : 'Ничего не нашлось'}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-mute">
            {data.operations.length === 0
              ? 'Добавьте доход или расход в бюджете — история появится здесь'
              : 'Попробуйте другой запрос или фильтр'}
          </p>
        </div>
      ) : (
        <motion.ul variants={listV} initial="hidden" animate="show" className="flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {list.map((operation, index) => {
              const showHeader = index === 0 || list[index - 1].dateKey !== operation.dateKey
              const label = groupLabel(operation.dateKey)
              return (
                <motion.div key={operation.id} variants={itemV} className="list-none">
                  {showHeader && label && (
                    <p className="px-1 pb-1.5 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-mute">
                      {label}
                    </p>
                  )}
                  <OperationRow
                    operation={operation}
                    data={data}
                    onClick={() => openEdit(operation)}
                  />
                </motion.div>
              )
            })}
          </AnimatePresence>
        </motion.ul>
      )}

      <OperationSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        operation={editing}
      />
    </NestedScreen>
  )
}

const MONTHS_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
]

function plural(n: number): string {
  const d10 = n % 10
  const d100 = n % 100
  if (d10 === 1 && d100 !== 11) return 'операция'
  if (d10 >= 2 && d10 <= 4 && (d100 < 10 || d100 >= 20)) return 'операции'
  return 'операций'
}
