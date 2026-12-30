import { AnimatePresence } from 'motion/react'
import { ReactLenis, useLenis } from 'lenis/react'
import { Heart, Wifi, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FloatingNavBar, type TabId } from './components/FloatingNavBar'
import { SplashScreen } from './components/SplashScreen'
import { formatLongDate } from './lib/dates'
import { useAppData } from './lib/store'
import { watchOnline } from './services/api'
import { CatalogTab, CatalogOverlay, type CategoryId, type OpenOptions } from './screens/CatalogTab'
import { HomeScreen } from './screens/HomeScreen'
import { MoodDetailScreen } from './screens/MoodDetailScreen'
import { PartnerTab, PartnerSettingsScreen, TestsScreen } from './screens/PartnerTab'
import { ProfileScreen } from './screens/ProfileScreen'
import { QuickActionsScreen } from './screens/QuickActionsScreen'

/** Физика инерционного скролла (Lenis): мягкое затухание + плавное колесо. */
const LENIS_OPTIONS = { lerp: 0.1, smoothWheel: true } as const

/** Дата шапки фиксируется на время жизни страницы — как в нативном приложении. */
const TODAY = new Date()

/**
 * Вложенный экран: открывается поверх вкладок (навбар прячется),
 * закрывается свайпом или кнопкой «назад».
 */
type Overlay =
  | { kind: 'mood'; dateKey: string }
  | { kind: 'quick-actions' }
  | { kind: 'partner-settings' }
  | { kind: 'tests' }
  | { kind: 'catalog'; id: CategoryId; autoAdd?: boolean; accountId?: string }

/** Сброс прокрутки при смене вкладки + заморозка скролла под оверлеем. */
function ScrollEffects({ dep, freeze }: { dep: TabId; freeze: boolean }) {
  const lenis = useLenis()
  useEffect(() => {
    lenis?.scrollTo(0, { immediate: true })
  }, [lenis, dep])
  useEffect(() => {
    if (!lenis) return
    if (freeze) lenis.stop()
    else lenis.start()
  }, [lenis, freeze])
  return null
}

/** Шапка: дата, имена пары и честный индикатор сети. */
function AppHeader() {
  const { profile } = useAppData()
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => watchOnline(setOnline), [])

  return (
    <header className="relative z-20 shrink-0 border-b border-line/60 bg-ink px-5 pb-3 pt-[calc(env(safe-area-inset-top)+14px)]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] text-mute">{formatLongDate(TODAY)}</p>
          <h1 className="mt-0.5 flex items-center gap-1.5 truncate text-[19px] font-semibold tracking-tight text-cream">
            <span className="truncate">{profile.partnerA}</span>
            <Heart className="h-3.5 w-3.5 shrink-0 fill-pink text-pink" />
            <span className="truncate">{profile.partnerB}</span>
          </h1>
        </div>
        <div
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            online ? 'border-pink/30 bg-pink/10 text-pink' : 'border-line bg-surface2 text-mute'
          }`}
          title={online ? 'Сеть есть — данные можно синхронизировать' : 'Нет сети — приложение работает офлайн'}
        >
          {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          {online ? 'онлайн' : 'офлайн'}
        </div>
      </div>
    </header>
  )
}

export default function App() {
  const [phase, setPhase] = useState<'splash' | 'app'>('splash')
  const [tab, setTab] = useState<TabId>('home')
  const [overlay, setOverlay] = useState<Overlay | null>(null)

  const openCatalog = (id: CategoryId, opts?: OpenOptions) =>
    setOverlay({ kind: 'catalog', id, autoAdd: opts?.autoAdd, accountId: opts?.accountId })

  return (
    /* Окно приложения: на телефоне — весь экран, на десктопе — аккуратный
       центрированный «телефон» max-w-440 с тонкой рамкой на глубоком фоне */
    <div className="app-frame relative mx-auto flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-ink">
      <AppHeader />

      {/* прокручивается только контент между шапкой и парящим навбаром */}
      <main className="relative min-h-0 flex-1">
        <ReactLenis options={LENIS_OPTIONS} className="h-full overflow-y-auto overscroll-contain">
          <ScrollEffects dep={tab} freeze={overlay !== null} />
          <div key={tab}>
            {tab === 'home' && (
              <HomeScreen
                booted={phase === 'app'}
                onOpenMoodDetail={(dateKey) => setOverlay({ kind: 'mood', dateKey })}
                onOpenQuickActions={() => setOverlay({ kind: 'quick-actions' })}
              />
            )}
            {tab === 'catalog' && <CatalogTab onOpen={openCatalog} />}
            {tab === 'partner' && (
              <PartnerTab
                onOpenSettings={() => setOverlay({ kind: 'partner-settings' })}
                onOpenTests={() => setOverlay({ kind: 'tests' })}
                onOpenPlanning={() => setOverlay({ kind: 'catalog', id: 'planning' })}
              />
            )}
            {tab === 'profile' && <ProfileScreen />}
          </div>
        </ReactLenis>
      </main>

      {/* парящий островок навигации — прячется под вложенными экранами */}
      <FloatingNavBar active={tab} onChange={setTab} hidden={overlay !== null} />

      {/* вложенные экраны: выезжают справа поверх вкладок */}
      <AnimatePresence>
        {overlay?.kind === 'mood' && (
          <MoodDetailScreen key="mood" dateKey={overlay.dateKey} onClose={() => setOverlay(null)} />
        )}
        {overlay?.kind === 'quick-actions' && (
          <QuickActionsScreen key="quick-actions" onClose={() => setOverlay(null)} />
        )}
        {overlay?.kind === 'partner-settings' && (
          <PartnerSettingsScreen key="partner-settings" onClose={() => setOverlay(null)} />
        )}
        {overlay?.kind === 'tests' && (
          <TestsScreen key="tests" onClose={() => setOverlay(null)} />
        )}
        {overlay?.kind === 'catalog' && (
          <CatalogOverlay
            key={`catalog-${overlay.id}`}
            id={overlay.id}
            autoAdd={overlay.autoAdd}
            accountId={overlay.accountId}
            onOpen={openCatalog}
            onClose={() => setOverlay(null)}
          />
        )}
      </AnimatePresence>

      {/* экран запуска: растворяется через 900 мс, открывая каскад карточек */}
      <AnimatePresence>
        {phase === 'splash' && <SplashScreen onDissolve={() => setPhase('app')} />}
      </AnimatePresence>
    </div>
  )
}
