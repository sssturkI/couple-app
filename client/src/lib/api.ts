import axios from 'axios'

// ============================================================
// API-клиент — точка стыковки с будущим сервером
//
// Адрес сервера задаётся переменной окружения VITE_API_URL
// (файл client/.env), по умолчанию — http://localhost:3000.
// Сервер из папки server/ уже отвечает на GET /api/health —
// по этому эндпоинту фронтенд понимает, доступен ли бэкенд.
// ============================================================

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 4000,
  headers: { 'Content-Type': 'application/json' },
})

/** Результат последней проверки сервера (кэш на 60 секунд) */
let backendAvailable: boolean | null = null
let lastCheckAt = 0
const CHECK_INTERVAL_MS = 60_000

/**
 * Проверяет, жив ли бэкенд (GET /api/health).
 * Результат кэшируется, чтобы не дёргать сервер каждым запросом.
 */
export async function isBackendAvailable(): Promise<boolean> {
  const now = Date.now()
  if (backendAvailable !== null && now - lastCheckAt < CHECK_INTERVAL_MS) {
    return backendAvailable
  }
  try {
    const res = await api.get('/api/health', { timeout: 2500 })
    // Важно: валидируем ответ — за прокси может отвечать не сервер,
    // а, например, сам дев-сервер Vite (вернёт HTML вместо JSON).
    backendAvailable =
      res.status === 200 && typeof res.data === 'object' && res.data?.ok === true
  } catch {
    backendAvailable = false
  }
  lastCheckAt = now
  return backendAvailable
}

/** Пометить сервер недоступным (после ошибки запроса) */
export function markBackendDown(): void {
  backendAvailable = false
  lastCheckAt = Date.now()
}
