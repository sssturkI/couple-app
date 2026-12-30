import { motion, useDragControls } from 'motion/react'
import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { haptic } from '../lib/haptics'

/**
 * Каркас вложенного экрана (модальной надстройки над вкладками):
 * выезжает справа (x: 100% → 0, пружина), закрывается кнопкой «назад»
 * или свайпом вправо за шапку — экран реально следует за пальцем
 * (useDragControls), как в iOS. Шапка учитывает safe-area сверху,
 * контент скроллится нативно (overscroll-contain), футер с кнопкой
 * сохранения прижат к низу с safe-area снизу.
 */
export function NestedScreen({
  title,
  subtitle,
  onClose,
  children,
  footer,
  right,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** слот в шапке справа — например, шестерёнка настроек */
  right?: ReactNode
}) {
  const controls = useDragControls()

  return (
    <motion.div
      role="dialog"
      aria-label={title}
      className="absolute inset-0 z-50 flex flex-col bg-ink"
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', stiffness: 350, damping: 34 }}
      drag="x"
      dragListener={false}
      dragControls={controls}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0, right: 0.6 }}
      onDragEnd={(_, info) => {
        if (info.offset.x > 96 || info.velocity.x > 500) {
          haptic(8)
          onClose()
        }
      }}
    >
      <header
        onPointerDown={(e) => controls.start(e)}
        className="flex shrink-0 touch-none select-none items-center gap-2.5 border-b border-line/60 px-3 pb-3 pt-[calc(env(safe-area-inset-top)+14px)]"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={{ type: 'spring', stiffness: 400, damping: 22 }}
          onClick={() => {
            haptic(6)
            onClose()
          }}
          aria-label="Назад"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-cream outline-none active:border-pink/50"
        >
          <ChevronLeft className="h-5 w-5" />
        </motion.button>
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-semibold tracking-tight text-cream">{title}</h1>
          {subtitle && <p className="truncate text-[11.5px] text-mute">{subtitle}</p>}
        </div>
        {right && <div className="ml-auto shrink-0">{right}</div>}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex flex-col gap-3.5 px-4 pb-6 pt-4">{children}</div>
      </div>

      {footer && (
        <div className="shrink-0 border-t border-line/60 bg-ink px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
          {footer}
        </div>
      )}
    </motion.div>
  )
}
