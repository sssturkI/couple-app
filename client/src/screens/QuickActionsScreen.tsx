import { AnimatePresence, Reorder, motion, useDragControls } from 'motion/react'
import { GripVertical, Minus, Plus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { NestedScreen } from '../components/NestedScreen'
import { CardTitle } from '../components/CardTitle'
import { haptic } from '../lib/haptics'
import { BUILTIN_ACTIONS, resolveAction } from '../lib/quickActions'
import { addCustomAction, setQuickActions, useAppData } from '../lib/store'

/** Максимум плиток на главном экране (сетка 4×2). */
const MAX_ACTIVE = 8

const EMOJI_CHOICES = ['💕', '🤗', '🥺', '💌', '☕', '🎬', '🍕', '🌙', '🎵', '✨'] as const

/** Чип с иконкой действия — layoutId один и тот же в двух списках,
 *  поэтому при добавлении/удалении чип «перелетает» между секциями. */
function ActionChip({ id, emoji, Icon }: { id: string; emoji?: string; Icon: LucideIcon }) {
  return (
    <motion.div
      layoutId={`qa-chip-${id}`}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink/10 text-pink"
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
    >
      {emoji ? (
        <span className="text-[19px] leading-none">{emoji}</span>
      ) : (
        <Icon className="h-[19px] w-[19px]" strokeWidth={1.9} />
      )}
    </motion.div>
  )
}

/** Строка активного действия: ручка перетаскивания, чип, подпись, удаление. */
function ActiveRow({ id, onRemove }: { id: string; onRemove: () => void }) {
  const data = useAppData()
  const controls = useDragControls()
  const def = resolveAction(id, data.customActions)
  if (!def) return null
  const own = data.customActions.find((c) => c.id === id)

  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      className="flex select-none items-center gap-3 rounded-2xl border border-line bg-surface2 p-2.5"
    >
      <button
        type="button"
        aria-label="Перетащить, чтобы изменить порядок"
        onPointerDown={(e) => controls.start(e)}
        className="flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-mute/70 outline-none active:cursor-grabbing active:text-pink"
      >
        <GripVertical className="h-5 w-5" />
      </button>
      <ActionChip id={id} emoji={own?.emoji} Icon={def.Icon} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-cream">{def.label}</p>
        <p className="text-[11px] text-mute">на главном экране</p>
      </div>
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        transition={{ type: 'spring', stiffness: 400, damping: 22 }}
        onClick={onRemove}
        aria-label={`Убрать «${def.label}»`}
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-red-400/25 bg-red-400/10 text-red-400 outline-none active:border-red-400/60"
      >
        <Minus className="h-[18px] w-[18px]" />
      </motion.button>
    </Reorder.Item>
  )
}

/**
 * Экран настройки быстрых действий: порядок задаётся перетаскиванием
 * за ручку (Reorder), состав — кнопками «+»/«−». Изменения применяются
 * к стору сразу, кнопка внизу подтверждает и закрывает экран.
 */
export function QuickActionsScreen({ onClose }: { onClose: () => void }) {
  const data = useAppData()
  const ids = data.quickActions
  const [adding, setAdding] = useState(false)
  const [label, setLabel] = useState('')
  const [emoji, setEmoji] = useState<string>(EMOJI_CHOICES[0])

  const activeSet = new Set(ids)
  const available = [
    ...BUILTIN_ACTIONS.filter((a) => !activeSet.has(a.id)),
    ...data.customActions
      .filter((c) => !activeSet.has(c.id))
      .map((c) => ({ id: c.id, label: c.label, Icon: resolveAction(c.id, data.customActions)!.Icon })),
  ]
  const full = ids.length >= MAX_ACTIVE

  const add = (id: string) => {
    if (full) return
    setQuickActions([...ids, id])
    haptic(10)
  }

  const remove = (id: string) => {
    setQuickActions(ids.filter((x) => x !== id))
    haptic(10)
  }

  const addCustom = () => {
    const value = label.trim()
    if (!value || full) return
    const id = addCustomAction(value, emoji)
    setQuickActions([...ids, id])
    setLabel('')
    setEmoji(EMOJI_CHOICES[0])
    setAdding(false)
    haptic([10, 30, 12])
  }

  return (
    <NestedScreen
      title="Быстрые действия"
      subtitle={`До ${MAX_ACTIVE} плиток на главном экране`}
      onClose={onClose}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          onClick={() => {
            haptic(12)
            onClose()
          }}
          className="w-full cursor-pointer rounded-2xl bg-pink py-3.5 text-[14px] font-semibold text-ink outline-none"
        >
          Сохранить изменения
        </motion.button>
      }
    >
      {/* ── активные ── */}
      <section>
        <CardTitle
          title="Активные на главном"
          right={<span className="text-[12px] tabular-nums text-mute">{ids.length} / {MAX_ACTIVE}</span>}
        />

        {ids.length === 0 ? (
          <div className="mt-3 rounded-2xl border-dashed border-[1.5px] border-[#4A3542] px-4 py-6 text-center text-[12.5px] leading-relaxed text-mute">
            Все действия сняты — на главном экране появится подсказка «Настроить»
          </div>
        ) : (
          <Reorder.Group
            axis="y"
            values={ids}
            onReorder={(next) => setQuickActions(next)}
            className="mt-3 flex flex-col gap-2"
          >
            <AnimatePresence initial={false}>
              {ids.map((id) => (
                <ActiveRow key={id} id={id} onRemove={() => remove(id)} />
              ))}
            </AnimatePresence>
          </Reorder.Group>
        )}

        {/* своё действие */}
        {!adding ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 24 }}
            onClick={() => {
              haptic(6)
              setAdding(true)
            }}
            disabled={full}
            className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-dashed border-[1.5px] border-[#4A3542] py-3 text-[12.5px] font-medium text-mute outline-none transition-colors hover:border-pink/50 hover:text-pink disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Добавить своё действие
          </motion.button>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="mt-2.5 rounded-2xl border border-line bg-surface2 p-3"
          >
            <input
              autoFocus
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCustom()}
              maxLength={18}
              placeholder="Например: «Чай для неё»"
              aria-label="Название действия"
              className="h-10 w-full rounded-xl border border-line bg-ink px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {EMOJI_CHOICES.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  aria-label={`Иконка ${e}`}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border text-[17px] outline-none transition-colors ${
                    emoji === e ? 'border-pink bg-pink/15' : 'border-line bg-ink'
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdding(false)
                  setLabel('')
                }}
                className="h-10 flex-1 cursor-pointer rounded-xl border border-line bg-ink text-[12.5px] font-medium text-mute outline-none transition-colors hover:text-cream"
              >
                Отмена
              </button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                onClick={addCustom}
                disabled={!label.trim()}
                className="h-10 flex-1 cursor-pointer rounded-xl bg-pink text-[12.5px] font-semibold text-ink outline-none disabled:opacity-40"
              >
                Добавить на главный
              </motion.button>
            </div>
          </motion.div>
        )}
      </section>

      {/* ── доступные ── */}
      <section>
        <CardTitle title="Доступные действия" />
        <p className="mt-1.5 text-[11.5px] text-mute">
          {full
            ? 'Главный экран заполнен — уберите что-нибудь, чтобы добавить новое'
            : 'Нажмите «+», чтобы добавить действие на главный экран'}
        </p>

        {available.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-line bg-surface2 px-4 py-5 text-center text-[12.5px] text-mute">
            Всё уже на главном экране
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {available.map(({ id, label: name, Icon }) => {
                const own = data.customActions.find((c) => c.id === id)
                return (
                  <motion.div
                    key={id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface p-2.5"
                  >
                    <ActionChip id={id} emoji={own?.emoji} Icon={Icon} />
                    <p className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-cream">
                      {name}
                    </p>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                      onClick={() => add(id)}
                      disabled={full}
                      aria-label={`Добавить «${name}»`}
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-pink/50 bg-pink/10 text-pink outline-none active:bg-pink active:text-ink disabled:opacity-40"
                    >
                      <Plus className="h-[18px] w-[18px]" />
                    </motion.button>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        )}
      </section>
    </NestedScreen>
  )
}
