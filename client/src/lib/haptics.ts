/** Вибрация там, где она есть (Android / мобильные браузеры). Ошибок не бросает. */
export function haptic(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // устройство без вибромотора — просто ничего не делаем
  }
}
