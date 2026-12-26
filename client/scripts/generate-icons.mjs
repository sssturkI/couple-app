/**
 * Генератор всех PNG-иконок приложения (PWA + Tauri) без внешних зависимостей.
 *
 * Почему так: иконки — бинарные файлы, а проект должен подниматься простым
 * `git clone && npm install && npm run dev`. Скрипт рисует фирменное сердце
 * (неявная кривая (x^2 + y^2 - 1)^3 - x^2 * y^3) на тёмном фоне #161214,
 * кодирует PNG вручную через node:zlib и пишет файлы в public/ и src-tauri/.
 *
 * Запуск: node scripts/generate-icons.mjs (также вызывается в predev/prebuild).
 */
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const clientRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/* ────────────────────────── PNG-энкодер ────────────────────────── */

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buf) {
  let c = -1
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

/** RGBA8 → PNG */
function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // бит на канал
  ihdr[9] = 6 // цвет: RGBA
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0 // фильтр: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/* ────────────────────────── геометрия ────────────────────────── */

const BG = [22, 18, 20] // #161214
const PINK_A = [247, 168, 216] // #F7A8D8 — верх сердца
const PINK_B = [255, 122, 198] // #FF7AC6 — низ сердца

/** Неявное уравнение сердца: f(x, y) < 0 → внутри фигуры */
const heartF = (x, y) => (x * x + y * y - 1) ** 3 - x * x * y ** 3

/** Покрытие сердцем пикселя (2×2 суперсэмплинг), scale — доля стороны иконки */
function heartCoverage(px, py, size, scale) {
  const k = (scale * size) / 2.4 // 2.4 — размах фигуры в «сердечных» единицах
  const cx = size / 2
  const cy = size / 2 - 0.1 * k // фигура чуть шире кверху — центрируем по её центроиду
  let hit = 0
  for (const ox of [0.25, 0.75]) {
    for (const oy of [0.25, 0.75]) {
      const sx = (px + ox - cx) / k
      const sy = (cy - (py + oy)) / k
      if (heartF(sx, sy) < 0) hit++
    }
  }
  return hit / 4
}

/** Покрытие скруглённого квадрата (2×2 суперсэмплинг) */
function roundedCoverage(px, py, size, radius) {
  let hit = 0
  for (const ox of [0.25, 0.75]) {
    for (const oy of [0.25, 0.75]) {
      const x = px + ox
      const y = py + oy
      const dx = Math.max(radius - x, x - (size - radius), 0)
      const dy = Math.max(radius - y, y - (size - radius), 0)
      if (dx * dx + dy * dy <= radius * radius) hit++
    }
  }
  return hit / 4
}

const lerp = (a, b, t) => a + (b - a) * t

/**
 * Рендер одной иконки.
 * @param size    сторона в пикселях
 * @param scale   доля стороны, которую занимает сердце
 * @param rounded true — скруглённые углы с прозрачностью (для «any»-иконок),
 *                false — полный квадрат (maskable / Tauri / apple-touch)
 */
function renderIcon(size, scale, rounded) {
  const rgba = Buffer.alloc(size * size * 4)
  const radius = rounded ? Math.round(size * 0.225) : 0
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const i = (py * size + px) * 4
      const bgA = rounded ? roundedCoverage(px, py, size, radius) : 1

      // мягкое свечение: два «расширенных» сердца под основным
      const glow =
        heartCoverage(px, py, size, scale * 1.3) * 0.1 +
        heartCoverage(px, py, size, scale * 1.15) * 0.16
      const main = heartCoverage(px, py, size, scale)

      // градиент сердца: от PINK_A (верх-лево) к PINK_B (низ-право)
      const g = Math.min(1, Math.max(0, (px / size) * 0.55 + (1 - py / size) * 0.45))
      const hr = lerp(PINK_A[0], PINK_B[0], g)
      const hg = lerp(PINK_A[1], PINK_B[1], g)
      const hb = lerp(PINK_A[2], PINK_B[2], g)

      let r = BG[0]
      let gr = BG[1]
      let b = BG[2]
      if (glow > 0 && main < 1) {
        r = lerp(r, PINK_A[0], glow)
        gr = lerp(gr, PINK_A[1], glow)
        b = lerp(b, PINK_A[2], glow)
      }
      if (main > 0) {
        r = lerp(r, hr, main)
        gr = lerp(gr, hg, main)
        b = lerp(b, hb, main)
      }

      rgba[i] = Math.round(r)
      rgba[i + 1] = Math.round(gr)
      rgba[i + 2] = Math.round(b)
      rgba[i + 3] = Math.round(bgA * 255)
    }
  }
  return encodePng(size, size, rgba)
}

/* ────────────────────────── цели ────────────────────────── */

const TARGETS = [
  // PWA (public/)
  { file: 'public/pwa-192x192.png', size: 192, scale: 0.5, rounded: true },
  { file: 'public/pwa-512x512.png', size: 512, scale: 0.5, rounded: true },
  { file: 'public/pwa-512x512-maskable.png', size: 512, scale: 0.4, rounded: false },
  { file: 'public/apple-touch-icon.png', size: 180, scale: 0.46, rounded: false },
  // Tauri (src-tauri/)
  { file: 'src-tauri/app-icon.png', size: 1024, scale: 0.5, rounded: false },
  { file: 'src-tauri/icons/32x32.png', size: 32, scale: 0.56, rounded: true },
  { file: 'src-tauri/icons/128x128.png', size: 128, scale: 0.54, rounded: true },
  { file: 'src-tauri/icons/128x128@2x.png', size: 256, scale: 0.54, rounded: true },
  { file: 'src-tauri/icons/icon.png', size: 512, scale: 0.52, rounded: true },
]

for (const target of TARGETS) {
  const path = join(clientRoot, target.file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, renderIcon(target.size, target.scale, target.rounded))
  console.log(`  ok  ${target.file} (${target.size}x${target.size})`)
}
console.log('Иконки сгенерированы.')
