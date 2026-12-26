import { motion } from 'motion/react'
import { CalendarHeart, CloudOff, Heart, RefreshCw, ShieldCheck, Wifi } from 'lucide-react'
import { useEffect, useState } from 'react'
import { checkHealth, watchOnline, type HealthResult } from '../services/api'
import { useAppData } from '../lib/store'
import { Screen } from './Screen'

/**
 * Экран партнёра: локальный режим + мост к серверу.
 * Проверка соединения — настоящая: дергает GET /api/health из server/.
 */
export function PartnerScreen() {
  const { profile } = useAppData()
  const [online, setOnline] = useState(navigator.onLine)
  const [url, setUrl] = useState(() => localStorage.getItem('couple-app:server-url') ?? 'http://localhost:3000')
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<HealthResult | null>(null)

  useEffect(() => watchOnline(setOnline), [])

  const check = async () => {
    setChecking(true)
    setResult(null)
    const saved = url.trim().replace(/\/+$/, '')
    localStorage.setItem('couple-app:server-url', saved)
    const res = await checkHealth(saved)
    setResult(res)
    setChecking(false)
  }

  return (
    <Screen
      title="Партнёр"
      subtitle="Сейчас приложение работает локально: данные живут на этом устройстве"
    >
      {/* пара */}
      <section className="card card-pad">
        <div className="flex items-center justify-center gap-4 py-2">
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-pink/40 bg-surface2 text-[22px] font-semibold text-pink">
              {profile.partnerA.trim().slice(0, 1).toUpperCase() || '?'}
            </div>
            <span className="text-[12.5px] text-cream">{profile.partnerA}</span>
          </div>
          <motion.div
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Heart className="h-5 w-5 fill-pink text-pink" />
          </motion.div>
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-pink/40 bg-surface2 text-[22px] font-semibold text-pink">
              {profile.partnerB.trim().slice(0, 1).toUpperCase() || '?'}
            </div>
            <span className="text-[12.5px] text-cream">{profile.partnerB}</span>
          </div>
        </div>
        <p className="mt-2 text-center text-[11.5px] text-mute">
          Имена можно изменить в Профиле
        </p>
      </section>

      {/* соединение с сервером */}
      <section className="card card-pad">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-cream">
          {online ? <Wifi className="h-4 w-4 text-pink" /> : <CloudOff className="h-4 w-4 text-mute" />}
          Сервер пары
        </h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-mute">
          Поднимите server/ (npm run dev) и проверьте соединение — приложение само
          перейдёт в общий режим, когда синхронизация будет готова.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void check()}
            placeholder="http://localhost:3000"
            aria-label="Адрес сервера"
            spellCheck={false}
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface2 px-3.5 text-[13px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => void check()}
            disabled={checking}
            className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-pink px-3.5 text-[12.5px] font-semibold text-ink transition-opacity disabled:opacity-50"
          >
            <motion.span
              animate={checking ? { rotate: 360 } : { rotate: 0 }}
              transition={checking ? { duration: 0.9, repeat: Infinity, ease: 'linear' } : { duration: 0.2 }}
              className="flex"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </motion.span>
            Проверить
          </motion.button>
        </div>

        {result && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-3 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
              result.ok ? 'border-pink/40 bg-pink/10 text-pink' : 'border-line bg-surface2 text-mute'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${result.ok ? 'bg-pink' : 'bg-mute'}`} />
            {result.ok ? (
              <>
                Сервер на связи · {result.latencyMs} мс — синхронизация появится вместе с API
              </>
            ) : (
              <>
                Нет соединения — {result.error}. Приложение продолжает работать офлайн
              </>
            )}
          </motion.div>
        )}
      </section>

      {/* что даст синхронизация */}
      <section className="card card-pad">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-cream">
          <ShieldCheck className="h-4 w-4 text-pink" />
          Что даст подключение сервера
        </h2>
        <ul className="mt-2.5 flex flex-col gap-2">
          {[
            { Icon: Heart, text: 'Общий счётчик дней и настроения на двоих' },
            { Icon: CalendarHeart, text: 'Совместные задачи и записи в дневнике' },
            { Icon: Wifi, text: 'Автосинхронизация при появлении сети' },
          ].map(({ Icon, text }) => (
            <li key={text} className="flex items-center gap-2.5 text-[12.5px] text-cream/85">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-pink/10">
                <Icon className="h-3.5 w-3.5 text-pink" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </section>
    </Screen>
  )
}
