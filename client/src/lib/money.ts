/* Деньги бюджета: всё считается в копейках (целые числа).
 * Поля ввода принимают рубли с запятой или точкой и пробелами-разрядами. */

const numberFormat = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/** «12 345,50 ₽» — копейки показываются только когда они есть. */
export function formatMoney(kopecks: number): string {
  return `${numberFormat.format(kopecks / 100)} ₽`
}

/** «12 345,50» — без символа валюты. */
export function formatAmount(kopecks: number): string {
  return numberFormat.format(kopecks / 100)
}

/** Строка поля ввода → копейки. null, если введено не число. */
export function parseMoneyToKopecks(input: string): number | null {
  const cleaned = input.replace(/[\s\u00A0\u202F]/g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const rubles = Number(cleaned)
  if (!Number.isFinite(rubles)) return null
  return Math.round(rubles * 100)
}

/** Копейки → строка для поля ввода (рубли, без символа валюты). */
export function kopecksToInput(kopecks: number): string {
  if (kopecks % 100 === 0) return String(kopecks / 100)
  return (kopecks / 100).toFixed(2)
}

/** Сумма прописью для подписи: «+ 12 345 ₽» / «− 12 345 ₽». */
export function signedMoney(kopecks: number, sign: '+' | '−'): string {
  return `${sign} ${formatMoney(Math.abs(kopecks))}`
}
