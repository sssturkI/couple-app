import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ToastContext } from '../hooks/useToast'

// ============================================================
// Провайдер всплывающих уведомлений (toast) —
// «раздел в разработке» и другие короткие подсказки.
// Сам хук useToast лежит в src/hooks/useToast.ts.
// ============================================================

interface ToastItem {
  id: number
  message: string
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null)

  const show = useCallback((message: string) => {
    setToast({ id: Date.now(), message })
  }, [])

  useEffect(() => {
    if (toast === null) return
    const timer = window.setTimeout(() => setToast(null), 2200)
    return () => window.clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast !== null && (
        <div
          key={toast.id}
          className="anim-toast-in pointer-events-none fixed bottom-28 left-1/2 z-[90] max-w-[85%] -translate-x-1/2 rounded-full border border-white/10 bg-ink-card/95 px-5 py-2.5 text-center text-[13px] text-white/85 shadow-nav backdrop-blur"
        >
          {toast.message}
        </div>
      )}
    </ToastContext.Provider>
  )
}
