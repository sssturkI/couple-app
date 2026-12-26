/* Мост между локальным состоянием и будущим сервером (server/ на Express).
 *
 * Сейчас приложение полностью автономно: данные в localStorage (см. lib/store.ts),
 * а этот модуль отвечает за связь с сервером, когда тот будет поднят:
 *   - проверка здоровья (GET /api/health — уже реализован в server/src/index.ts);
 *   - хранение адреса сервера;
 *   - реакция на появление/пропадание сети.
 *
 * Когда бэкенд обрастёт эндпоинтами, реализуйте CoupleRemoteStore
 * и подключите синхронизацию в lib/store.ts — компоненты менять не придётся.
 */

export type ServerStatus = 'unknown' | 'checking' | 'offline' | 'online'

const BASE_URL_KEY = 'couple-app:server-url'
const DEFAULT_BASE_URL = 'http://localhost:3000'

export function getServerUrl(): string {
  return localStorage.getItem(BASE_URL_KEY) ?? DEFAULT_BASE_URL
}

export function setServerUrl(url: string): string {
  const normalized = url.trim().replace(/\/+$/, '')
  localStorage.setItem(BASE_URL_KEY, normalized)
  return normalized
}

export interface HealthResult {
  ok: boolean
  latencyMs: number
  error?: string
}

/** Живая проверка сервера с таймаутом 4 секунды. */
export async function checkHealth(baseUrl = getServerUrl()): Promise<HealthResult> {
  const started = performance.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4000)
  try {
    const res = await fetch(`${baseUrl}/api/health`, {
      signal: controller.signal,
      cache: 'no-store',
    })
    const latencyMs = Math.round(performance.now() - started)
    if (!res.ok) return { ok: false, latencyMs, error: `HTTP ${res.status}` }
    const body = (await res.json()) as { ok?: boolean }
    return {
      ok: body?.ok === true,
      latencyMs,
      error: body?.ok === true ? undefined : 'Сервер ответил, но /api/health не вернул ok',
    }
  } catch (e) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      error:
        e instanceof Error
          ? e.name === 'AbortError'
            ? 'Таймаут соединения'
            : e.message
          : 'Ошибка соединения',
    }
  } finally {
    clearTimeout(timer)
  }
}

/** Подписка на наличие сети — для чипа статуса в шапке. */
export function watchOnline(callback: (online: boolean) => void): () => void {
  const emit = () => callback(navigator.onLine)
  window.addEventListener('online', emit)
  window.addEventListener('offline', emit)
  emit()
  return () => {
    window.removeEventListener('online', emit)
    window.removeEventListener('offline', emit)
  }
}

/** Контракт будущего серверного адаптера (реализуется по мере появления API). */
export interface CoupleRemoteStore {
  getHealth(): Promise<HealthResult>
  // pushLocal(data: AppData): Promise<void> — отправить локальный снимок на сервер
  // pullRemote(): Promise<AppData>    — забрать общее состояние пары с сервера
}
