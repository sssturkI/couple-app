import type { ReactNode } from 'react'

// ============================================================
// Универсальная нижняя шторка (bottom sheet) — используется
// для выбора настроения и новой записи в дневник.
// ============================================================

interface SheetProps {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
}

export default function Sheet({ title, subtitle, onClose, children }: SheetProps) {
  return (
    <div className="fixed inset-0 z-[80] flex justify-center" role="dialog" aria-modal="true">
      {/* затемнение фона */}
      <button
        aria-label="Закрыть"
        onClick={onClose}
        className="anim-fade-in absolute inset-0 h-full w-full cursor-default bg-black/60 backdrop-blur-[2px]"
      />
      {/* сама шторка */}
      <div className="anim-slide-up relative mt-auto w-full max-w-[430px] rounded-t-[24px] border-t border-white/10 bg-ink-card px-6 pb-8 pt-5">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />
        <h3 className="text-[17px] font-semibold">{title}</h3>
        {subtitle !== undefined && (
          <p className="mt-1 text-[13px] text-white/50">{subtitle}</p>
        )}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  )
}
