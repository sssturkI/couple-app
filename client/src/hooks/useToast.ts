import { createContext, useContext } from 'react'

// ============================================================
// Контекст всплывающих уведомлений (toast).
// Вынесен отдельно от компонента, чтобы не ломать fast refresh.
// ============================================================

export const ToastContext = createContext<(message: string) => void>(() => {})

/** Показать всплывающее уведомление внизу экрана */
export function useToast(): (message: string) => void {
  return useContext(ToastContext)
}
