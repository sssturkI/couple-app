import { ChevronRight, Pencil } from 'lucide-react'

// ============================================================
// Заголовок секции: название + стрелка «>» или карандаш
// (как в макете Figma)
// ============================================================

interface SectionHeaderProps {
  title: string
  /** какой значок справа: 'chevron' (стрелка) | 'edit' (карандаш) | none */
  action?: 'chevron' | 'edit'
  onAction?: () => void
}

export default function SectionHeader({ title, action, onAction }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-[15px] font-bold leading-tight">{title}</h2>
      {action !== undefined && onAction !== undefined && (
        <button
          onClick={onAction}
          aria-label={`${title}: ещё`}
          className="rounded-lg p-1.5 transition-transform active:scale-90"
        >
          {action === 'edit' ? (
            <Pencil size={15} strokeWidth={2} className="text-pink-soft" />
          ) : (
            <ChevronRight size={16} strokeWidth={2.2} className="text-pink" />
          )}
        </button>
      )}
    </div>
  )
}
