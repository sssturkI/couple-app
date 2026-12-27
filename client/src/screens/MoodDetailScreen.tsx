import { AnimatePresence, motion } from 'motion/react'
import { Heart, ImagePlus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { NestedScreen } from '../components/NestedScreen'
import { CardTitle } from '../components/CardTitle'
import { haptic } from '../lib/haptics'
import { formatLongDate, fromKey, todayKey } from '../lib/dates'
import { ALL_TILES, MOOD_GROUPS, WELLNESS_TAGS } from '../lib/moodTiles'
import { setMood, setMoodDetail, useAppData, type MoodDetail } from '../lib/store'

const SEGMENTS = [
  { id: 'mood', label: 'Настроение' },
  { id: 'wellness', label: 'Самочувствие' },
] as const

/** Ключ сегодняшнего дня фиксируется на время жизни страницы. */
const TODAY_KEY = todayKey()

type Seg = (typeof SEGMENTS)[number]['id']

/** Тумблер в стиле iOS: дорожка + крутилка на пружине. */
function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        haptic(6)
        onToggle()
      }}
      className="relative h-[26px] w-[44px] shrink-0 cursor-pointer rounded-full border outline-none"
      animate={{
        backgroundColor: on ? '#F7A8D8' : '#241C20',
        borderColor: on ? '#F7A8D8' : '#2B2328',
      }}
      transition={{ duration: 0.18 }}
    >
      <motion.span
        className="absolute top-[2px] h-[20px] w-[20px] rounded-full bg-cream shadow-md"
        animate={{ left: on ? 21 : 2 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
      />
    </motion.button>
  )
}

/**
 * Экран «Настроение — Сегодня»: сегментный переключатель с розовой
 * капсулой (layoutId), плитки эмоций тремя группами, теги самочувствия,
 * энергия дня пятью сердцами (20–100%), записка, фото и тумблер
 * «Показать партнёру». Сохранение пишет в стор и синхронизирует
 * карусель настроения на главном экране.
 */
export function MoodDetailScreen({
  dateKey,
  onClose,
}: {
  dateKey: string
  onClose: () => void
}) {
  const data = useAppData()
  const existing = data.moodDetails[dateKey]

  const [seg, setSeg] = useState<Seg>('mood')
  const [tile, setTile] = useState<string | null>(existing?.tile ?? null)
  const [tags, setTags] = useState<string[]>(existing?.tags ?? [])
  const [energy, setEnergy] = useState(existing?.energy ?? 0)
  const [note, setNote] = useState(existing?.note ?? '')
  const [photo, setPhoto] = useState<string | null>(existing?.photo ?? null)
  const [showPartner, setShowPartner] = useState(existing?.showPartner ?? true)
  const fileRef = useRef<HTMLInputElement>(null)

  const isToday = dateKey === TODAY_KEY
  const subtitle = isToday
    ? `Сегодня · ${formatLongDate(fromKey(dateKey))}`
    : formatLongDate(fromKey(dateKey))

  const toggleTag = (t: string) => {
    haptic(6)
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))
  }

  /** Фото пережимается до 640px JPEG — чтобы localStorage не распух. */
  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 640 / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
      setPhoto(canvas.toDataURL('image/jpeg', 0.82))
      URL.revokeObjectURL(url)
      haptic(10)
    }
    img.onerror = () => URL.revokeObjectURL(url)
    img.src = url
    e.target.value = ''
  }

  const save = () => {
    const patch: MoodDetail = { tile, tags, energy, note, photo, showPartner }
    setMoodDetail(dateKey, patch)
    const chosen = ALL_TILES.find((t) => t.id === tile)
    if (chosen) setMood(dateKey, chosen.mood)
    haptic([10, 30, 12])
    onClose()
  }

  return (
    <NestedScreen
      title="Настроение"
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          onClick={save}
          className="w-full cursor-pointer rounded-2xl bg-pink py-3.5 text-[14px] font-semibold text-ink outline-none"
        >
          {isToday ? 'Сохранить на сегодня' : 'Сохранить'}
        </motion.button>
      }
    >
      {/* сегментный переключатель с перетекающей капсулой */}
      <div className="flex rounded-full border border-line bg-surface2 p-1">
        {SEGMENTS.map(({ id, label }) => {
          const active = seg === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (!active) {
                  setSeg(id)
                  haptic(5)
                }
              }}
              className="relative flex-1 cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium outline-none"
            >
              {active && (
                <motion.span
                  layoutId="moodSegPill"
                  className="absolute inset-0 rounded-full bg-pink"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className={`relative z-10 ${active ? 'text-ink' : 'text-mute'}`}>{label}</span>
            </button>
          )
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {seg === 'mood' ? (
          <motion.div
            key="mood"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="flex flex-col gap-4"
          >
            {MOOD_GROUPS.map((group) => (
              <section key={group.id}>
                <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">
                  {group.title}
                </h3>
                <div className="mt-2 grid grid-cols-4 gap-2.5">
                  {group.tiles.map((t) => {
                    const active = tile === t.id
                    return (
                      <motion.button
                        key={t.id}
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                        onClick={() => {
                          setTile(active ? null : t.id)
                          haptic(8)
                        }}
                        aria-pressed={active}
                        className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border-2 cursor-pointer outline-none transition-colors ${
                          active ? 'border-pink bg-[#2A2025]' : 'border-line bg-surface2'
                        }`}
                      >
                        <motion.span
                          animate={{ scale: active ? 1.18 : 1 }}
                          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                          className="text-[23px] leading-none"
                        >
                          {t.emoji}
                        </motion.span>
                        <span
                          className={`px-1 text-center text-[10.5px] leading-tight ${
                            active ? 'text-cream' : 'text-mute'
                          }`}
                        >
                          {t.label}
                        </span>
                      </motion.button>
                    )
                  })}
                </div>
              </section>
            ))}
            <p className="px-1 text-[11.5px] leading-relaxed text-mute">
              Выбор плитки автоматически отмечает настроение и в карусели на главном экране
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="wellness"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="flex flex-col gap-4"
          >
            {/* теги самочувствия */}
            <section>
              <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">
                Самочувствие
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {WELLNESS_TAGS.map((t) => {
                  const active = tags.includes(t)
                  return (
                    <motion.button
                      key={t}
                      type="button"
                      whileTap={{ scale: 0.93 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                      onClick={() => toggleTag(t)}
                      aria-pressed={active}
                      className={`cursor-pointer rounded-full border px-3.5 py-2 text-[12.5px] font-medium outline-none transition-colors ${
                        active
                          ? 'border-pink bg-pink/15 text-pink'
                          : 'border-line bg-surface2 text-mute'
                      }`}
                    >
                      {t}
                    </motion.button>
                  )
                })}
              </div>
            </section>

            {/* энергия дня */}
            <section>
              <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">
                Энергия дня
              </h3>
              <div className="mt-2.5 flex items-stretch gap-1">
                {[1, 2, 3, 4, 5].map((i) => {
                  const active = i <= energy
                  return (
                    <motion.button
                      key={i}
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                      onClick={() => {
                        setEnergy(i)
                        haptic(6)
                      }}
                      aria-label={`Энергия ${i * 20} процентов`}
                      className="flex flex-1 cursor-pointer flex-col items-center gap-1.5 rounded-2xl py-2.5 outline-none"
                    >
                      <motion.span
                        animate={{ scale: active ? 1.06 : 1 }}
                        transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                      >
                        <Heart
                          className={`h-7 w-7 ${
                            active ? 'fill-pink text-pink' : 'fill-transparent text-mute/50'
                          }`}
                        />
                      </motion.span>
                      <span
                        className={`text-[10.5px] tabular-nums ${
                          active ? 'text-pink' : 'text-mute/60'
                        }`}
                      >
                        {i * 20}%
                      </span>
                    </motion.button>
                  )
                })}
              </div>
            </section>

            {/* записка на день */}
            <section>
              <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">
                Записка на день
              </h3>
              <div className="mt-2.5 rounded-2xl border border-line bg-surface2 px-3.5 py-2.5 transition-colors focus-within:border-pink/50">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  maxLength={300}
                  placeholder="Пара слов о том, как прошёл день…"
                  aria-label="Записка на день"
                  className="w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-cream outline-none placeholder:text-mute/70"
                />
                <div className="text-right text-[10.5px] tabular-nums text-mute/70">
                  {note.length} / 300
                </div>
              </div>
            </section>

            {/* фото дня */}
            <section>
              <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">
                Фото дня
              </h3>
              {photo ? (
                <div className="relative mt-2.5 overflow-hidden rounded-2xl border border-line">
                  <img
                    src={photo}
                    alt="Фото дня"
                    className="h-48 w-full object-cover"
                    draggable={false}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhoto(null)
                      haptic(8)
                    }}
                    aria-label="Удалить фото"
                    className="absolute right-2.5 top-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-ink/80 text-cream outline-none"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                  onClick={() => fileRef.current?.click()}
                  className="mt-2.5 flex w-full cursor-pointer flex-col items-center gap-2 rounded-2xl border-dashed border-[1.5px] border-[#4A3542] py-6 text-mute outline-none transition-colors hover:border-pink/50 hover:text-pink"
                >
                  <ImagePlus className="h-6 w-6" strokeWidth={1.7} />
                  <span className="text-[12.5px] font-medium">Добавить фото</span>
                </motion.button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={onPhoto}
                className="hidden"
              />
            </section>

            {/* показывать партнёру */}
            <section className="card card-pad">
              <CardTitle title="Показать партнёру" />
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <p className="text-[12.5px] leading-relaxed text-mute">
                  Записка и фото будут видны {data.profile.youAre === 'A' ? data.profile.partnerB : data.profile.partnerA}{' '}
                  после подключения сервера
                </p>
                <Toggle on={showPartner} onToggle={() => setShowPartner((v) => !v)} />
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </NestedScreen>
  )
}
