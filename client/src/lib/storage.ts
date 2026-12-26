// ============================================================
// Локальное хранилище (localStorage)
//
// Сейчас — источник данных по умолчанию: приложение полностью
// работает без сервера. Когда бэкенд будет готов, эти же
// функции останутся как офлайн-копия (см. services/dataService.ts).
// ============================================================

const NS = 'couple-app:v1'

function fullKey(key: string): string {
  return `${NS}:${key}`
}

/** Прочитать значение из localStorage с безопасным парсингом */
export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(fullKey(key))
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** Записать значение в localStorage */
export function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(fullKey(key), JSON.stringify(value))
  } catch {
    // приватный режим браузера и т.п. — тихо игнорируем
  }
}
