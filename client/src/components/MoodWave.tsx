import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, startOfDay } from 'date-fns'
import { moodById, isoDate } from '../lib/defaults'
import { useMoods } from '../hooks/useCoupleData'
import type { MoodId } from '../lib/types'
import MoodPicker from './MoodPicker'

// ============================================================
// Волна настроения — 9 кружков-дней (по макету Figma).
// Кружки идут «волной»: сегодняшний день в центре и выше всех.
// Тап по кружку открывает выбор настроения на этот день.
// ============================================================

const WAVE_RADIUS = 4 // сколько дней в каждую сторону от сегодня
const AMPLITUDE = 30 // высота волны, px

export default function MoodWave({ todayISO }: { todayISO: string }) {
  const { moods, setMood } = useMoods()
  const [pickerDate, setPickerDate] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const days = useMemo(() => {
    const base = startOfDay(new Date(`${todayISO}T00:00:00`))
    return Array.from({ length: WAVE_RADIUS * 2 + 1 }, (_, i) => {
      const date = addDays(base, i - WAVE_RADIUS)
      return {
        iso: isoDate(date),
        dayNum: date.getDate(),
        offsetIndex: i, // 0..8, центр = 4
      }
    })
  }, [todayISO])

  // при открытии — центрируем ленту на сегодняшнем дне
  useEffect(() => {
    const el = scrollRef.current
    if (el !== null) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [])

  // вертикальное смещение кружка: центр — вверх, края — вниз
  const waveY = (i: number) =>
    Math.round(-Math.cos(Math.PI * (i - WAVE_RADIUS) / WAVE_RADIUS) * AMPLITUDE)

  const pickerMood = pickerDate !== null ? (moods[pickerDate] ?? null) : null

  function handleSelect(mood: MoodId) {
    if (pickerDate === null) return
    setMood({ date: pickerDate, mood })
    setPickerDate(null)
  }

  function handleClear() {
    if (pickerDate === null) return
    setMood({ date: pickerDate, mood: null })
    setPickerDate(null)
  }

  return (
    <>
      <div className="relative -mx-[27px] mt-2">
        <div
          ref={scrollRef}
          className="no-scrollbar overflow-x-auto px-[27px] pt-[32px] pb-[34px] [mask-image:linear-gradient(to_right,transparent,black_28px,black_calc(100%-28px),transparent)]"
        >
          <div className="flex w-max items-start gap-[10px] px-2">
            {days.map((d, i) => {
              const isToday = d.iso === todayISO
              const moodId = moods[d.iso]
              const isFuture = d.iso > todayISO

              return (
                <button
                  key={d.iso}
                  disabled={isFuture}
                  onClick={() => setPickerDate(d.iso)}
                  aria-label={`Настроение на ${d.iso}`}
                  style={{ transform: `translateY(${waveY(i)}px)` }}
                  className={[
                    'relative flex h-[45px] w-[45px] shrink-0 items-center justify-center rounded-full border transition-all',
                    isFuture ? 'border-pink/30 opacity-35' : 'border-pink active:scale-90',
                  ].join(' ')}
                >
                  {isToday && moodId === undefined ? (
                    // сегодня без настроения — розовая заливка
                    <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-pink">
                      <span className="text-[17px] font-light text-ink">{d.dayNum}</span>
                    </span>
                  ) : moodId !== undefined ? (
                    // день с настроением — эмодзи
                    <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-ink">
                      <span className="text-[17px] leading-none">{moodById(moodId).emoji}</span>
                    </span>
                  ) : (
                    // обычный день
                    <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-ink">
                      <span className={`text-[17px] font-light ${isFuture ? 'text-white/60' : 'text-white'}`}>
                        {d.dayNum}
                      </span>
                    </span>
                  )}

                  {isToday && moodId !== undefined && (
                    // маленький маркер «сегодня» над кружком
                    <span className="absolute -top-[30px] left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium text-pink">
                      сегодня
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {pickerDate !== null && (
        <MoodPicker
          date={pickerDate}
          current={pickerMood}
          onSelect={handleSelect}
          onClear={handleClear}
          onClose={() => setPickerDate(null)}
        />
      )}
    </>
  )
}
