import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Screen } from './Screen'

/* Встроенная витрина идей для свиданий — контент локальный, сеть не нужна. */
const IDEAS = [
  { icon: '🎬', cat: 'дома', title: 'Кино-вечер', time: '2–3 ч', desc: 'Плед, закуски и фильм из вашего общего списка «посмотреть вместе»' },
  { icon: '🍝', cat: 'дома', title: 'Ужин на двоих', time: '1–2 ч', desc: 'Готовьте одно блюдо вместе — и без телефонов на столе' },
  { icon: '🧩', cat: 'дома', title: 'Вечер настолок', time: '1–3 ч', desc: 'Побеждает не тот, кто выиграл, а тот, кто больше смеялся' },
  { icon: '🚶', cat: 'улица', title: 'Прогулка без маршрута', time: '1 ч', desc: 'На каждом перекрёстке монетка решает, куда повернуть' },
  { icon: '☕', cat: 'улица', title: 'Кофе по-новому', time: '40 мин', desc: 'Новая кофейня города: заказывайте напитки друг для друга вслепую' },
  { icon: '🌇', cat: 'улица', title: 'Закат на выезде', time: '2 ч', desc: 'Найдите точку с видом на город и встретьте закат вдвоём' },
  { icon: '🕯️', cat: 'романтика', title: 'Ужин при свечах', time: '1–2 ч', desc: 'Дома и без повода. Дресс-код — парадный' },
  { icon: '💌', cat: 'романтика', title: 'Письма друг другу', time: '30 мин', desc: 'По 10 причин, за что любите. Прочитать вслух, не торопясь' },
  { icon: '🌌', cat: 'романтика', title: 'Звёздный час', time: '1 ч', desc: 'Плед, термос и карта звёздного неба' },
  { icon: '🎨', cat: 'впечатления', title: 'Мастер-класс', time: '2–3 ч', desc: 'Гончарная студия или рисование — на память останется вещь' },
  { icon: '🎟️', cat: 'впечатления', title: 'Билеты-сюрприз', time: '3 ч', desc: 'Концерт или театр: один выбирает, второй не знает программы' },
  { icon: '📸', cat: 'впечатления', title: 'Фотоквест', time: '1–2 ч', desc: '10 тем — 10 кадров за вечер. Победитель выбирает десерт' },
] as const

const CATS = ['все', 'дома', 'улица', 'романтика', 'впечатления'] as const

export function CatalogScreen() {
  const [cat, setCat] = useState<(typeof CATS)[number]>('все')
  const list = useMemo(() => IDEAS.filter((i) => cat === 'все' || i.cat === cat), [cat])

  return (
    <Screen title="Каталог" subtitle="Идеи для свиданий — работает офлайн, добавьте свои в дневник">
      {/* фильтр по категориям */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[12px] font-medium capitalize outline-none transition-colors ${
              cat === c
                ? 'border-pink bg-pink/15 text-pink'
                : 'border-line bg-surface2 text-mute hover:text-cream'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <motion.div layout className="grid grid-cols-2 gap-3">
        <AnimatePresence mode="popLayout">
          {list.map((idea) => (
            <motion.article
              layout
              key={idea.title}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              whileTap={{ scale: 0.97 }}
              className="card card-pad flex cursor-pointer flex-col gap-2"
            >
              <span className="text-[26px] leading-none">{idea.icon}</span>
              <h3 className="text-[14px] font-semibold text-cream">{idea.title}</h3>
              <p className="text-[12px] leading-snug text-mute">{idea.desc}</p>
              <span className="mt-auto w-fit rounded-full bg-pink/10 px-2.5 py-1 text-[10.5px] font-medium text-pink">
                {idea.time}
              </span>
            </motion.article>
          ))}
        </AnimatePresence>
      </motion.div>
    </Screen>
  )
}
