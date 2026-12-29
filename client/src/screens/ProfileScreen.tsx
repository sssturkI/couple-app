import { AnimatePresence, motion } from 'motion/react'
import { Download, Heart, MonitorSmartphone, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { daysTogether } from '../lib/dates'
import { exportData, resetAll, setProfile, useAppData, type Profile } from '../lib/store'
import { haptic } from '../lib/haptics'
import { exportBudgetData, resetBudget } from '../store/budgetStore'
import { Screen } from './Screen'

/** Событие «можно установить PWA» (Chrome/Chromium на Linux и Android). */
type InstallPromptEvent = Event & { prompt: () => Promise<void> }

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  // iOS Safari
  ('standalone' in navigator && (navigator as { standalone?: boolean }).standalone === true)

const isTauri = () => '__TAURI_INTERNALS__' in window

export function ProfileScreen() {
  const data = useAppData()
  const { profile } = data

  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(isStandalone())
  const [askReset, setAskReset] = useState(false)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setInstallEvent(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = async () => {
    if (!installEvent) return
    haptic(10)
    await installEvent.prompt()
    setInstallEvent(null)
  }

  const doExport = () => {
    const payload = {
      schema: 'couple-app:backup:v1',
      exportedAt: new Date().toISOString(),
      app: JSON.parse(exportData()),
      budget: JSON.parse(exportBudgetData()).data,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `couple-app-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const updateProfile = (patch: Partial<Profile>) => setProfile(patch)

  const stats = [
    { value: daysTogether(profile.startDate), label: 'дней вместе' },
    { value: Object.keys(data.moods).length, label: 'настроений' },
    { value: data.diary.length, label: 'записей' },
  ]

  return (
    <Screen title="Профиль" subtitle="Настройки пары: имена, дата начала отношений и данные приложения">
      {/* пара */}
      <section className="card card-pad">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.2em] text-mute">Пара</h2>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-pink/40 bg-surface2 text-[18px] font-semibold text-pink">
            {profile.partnerA.trim().slice(0, 1).toUpperCase() || '?'}
          </div>
          <input
            value={profile.partnerA}
            onChange={(e) => updateProfile({ partnerA: e.target.value.slice(0, 14) })}
            aria-label="Имя первого партнёра"
            placeholder="Имя"
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface2 px-3.5 text-[14px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-pink/40 bg-surface2 text-[18px] font-semibold text-pink">
            {profile.partnerB.trim().slice(0, 1).toUpperCase() || '?'}
          </div>
          <input
            value={profile.partnerB}
            onChange={(e) => updateProfile({ partnerB: e.target.value.slice(0, 14) })}
            aria-label="Имя второго партнёра"
            placeholder="Имя"
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface2 px-3.5 text-[14px] text-cream outline-none transition-colors placeholder:text-mute/70 focus:border-pink/50"
          />
        </div>

        <label className="mt-4 block">
          <span className="text-[12px] font-medium text-mute">Дата начала отношений</span>
          <input
            type="date"
            value={profile.startDate}
            onChange={(e) => e.target.value && updateProfile({ startDate: e.target.value })}
            className="mt-1.5 h-11 w-full rounded-xl border border-line bg-surface2 px-3.5 text-[14px] text-cream outline-none transition-colors focus:border-pink/50"
          />
        </label>
        <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-mute">
          <Heart className="h-3 w-3 fill-pink text-pink" />
          Счётчик на главной пересчитается автоматически
        </p>
      </section>

      {/* статистика */}
      <section className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="card card-pad flex flex-col items-center gap-1 py-4">
            <span className="bg-gradient-to-br from-pink to-pinkhot bg-clip-text text-[24px] font-bold tabular-nums text-transparent">
              {s.value}
            </span>
            <span className="text-center text-[10.5px] leading-tight text-mute">{s.label}</span>
          </div>
        ))}
      </section>

      {/* установка */}
      <section className="card card-pad">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-cream">
          <MonitorSmartphone className="h-4 w-4 text-pink" />
          Установка
        </h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-mute">
          {isTauri()
            ? 'Запущено как нативное приложение (Tauri) — офлайн работает из коробки.'
            : installed
              ? 'Установлено — приложение запускается как отдельное окно, без браузера.'
              : 'Установите приложение: отдельный значок, запуск без браузера и полная работа офлайн.'}
        </p>
        {!isTauri() && !installed && installEvent && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => void install()}
            className="mt-3 w-full cursor-pointer rounded-xl bg-pink py-2.5 text-[13px] font-semibold text-ink"
          >
            Установить приложение
          </motion.button>
        )}
      </section>

      {/* данные */}
      <section className="card card-pad">
        <h2 className="text-[13px] font-semibold text-cream">Данные</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-mute">
          Всё хранится только на этом устройстве. Сделайте резервную копию перед
          сбросом.
        </p>
        <div className="mt-3 flex flex-col gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={doExport}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-surface2 py-2.5 text-[13px] font-medium text-cream transition-colors hover:border-pink/50"
          >
            <Download className="h-4 w-4 text-pink" />
            Экспортировать JSON
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => setAskReset(true)}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-line/60 bg-surface2 py-2.5 text-[13px] font-medium text-mute transition-colors hover:border-pinkhot/50 hover:text-pinkhot"
          >
            <Trash2 className="h-4 w-4" />
            Сбросить все данные
          </motion.button>
        </div>
      </section>

      <p className="pb-2 text-center text-[10.5px] tracking-wide text-mute/70">
        S &amp; N · Couple · v0.1.0
      </p>

      {/* подтверждение сброса */}
      <AnimatePresence>
        {askReset && (
          <motion.div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-6 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAskReset(false)}
          >
            <motion.div
              className="card w-full max-w-[300px] p-5"
              initial={{ scale: 0.9, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.94, y: 8, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-pinkhot/15">
                <RotateCcw className="h-5 w-5 text-pinkhot" />
              </div>
              <h3 className="mt-3 text-[15px] font-semibold text-cream">Сбросить всё?</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-mute">
                Счётчик, настроения, задачи и дневник вернутся к исходному состоянию.
                Действие необратимо.
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAskReset(false)}
                  className="h-10 flex-1 cursor-pointer rounded-xl border border-line bg-surface2 text-[13px] font-medium text-cream"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetAll()
                    resetBudget()
                    setAskReset(false)
                    haptic([20, 40, 20])
                  }}
                  className="h-10 flex-1 cursor-pointer rounded-xl bg-pinkhot/90 text-[13px] font-semibold text-ink"
                >
                  Сбросить
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  )
}
