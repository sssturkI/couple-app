import type { ReactNode } from 'react'

/** Заголовок карточки: маленький, разреженный, с опциональным правым слотом. */
export function CardTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.2em] text-mute">{title}</h2>
      {right}
    </div>
  )
}
