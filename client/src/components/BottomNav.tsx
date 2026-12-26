import { NavLink, useLocation } from 'react-router-dom'
import { FolderOpen, Heart, Home, User } from 'lucide-react'

// ============================================================
// Нижнее меню-таблетка: 4 секции как на референсе
// (Главная / Каталог / Партнёр / Профиль).
//
// Активная секция подсвечивается розовой «пилюлей», которая
// плавно переезжает между вкладками (smart animate из Figma).
// Разделы пока заглушки — дизайн появится позже.
// ============================================================

const TABS = [
  { to: '/', label: 'Главная', icon: Home },
  { to: '/catalog', label: 'Каталог', icon: FolderOpen },
  { to: '/partner', label: 'Партнёр', icon: Heart },
  { to: '/profile', label: 'Профиль', icon: User },
] as const

export default function BottomNav() {
  const { pathname } = useLocation()
  const activeIndex = TABS.findIndex((tab) =>
    tab.to === '/' ? pathname === '/' : pathname.startsWith(tab.to),
  )
  const current = activeIndex >= 0 ? activeIndex : 0

  return (
    <nav
      aria-label="Основная навигация"
      className="absolute bottom-[16px] left-5 right-5 z-40 h-[57px] rounded-[20px] border border-white/[0.07] bg-ink-card shadow-nav"
    >
      {/* скользящая розовая «пилюля» активной вкладки */}
      <div
        className="absolute inset-y-[4.5px] left-0 w-1/4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translateX(${current * 100}%)` }}
        aria-hidden="true"
      >
        <div className="mx-auto h-[48px] w-[62px] rounded-[18px] bg-pink" />
      </div>

      <div className="relative grid h-full grid-cols-4">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) =>
              [
                'group flex h-full flex-col items-center justify-center gap-[3px] transition-transform duration-150 active:scale-90',
                isActive ? 'text-ink' : 'text-white/45',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <tab.icon
                  size={19}
                  strokeWidth={isActive ? 2.4 : 2}
                  fill={isActive && tab.to === '/partner' ? 'currentColor' : 'none'}
                />
                <span className={`text-[10px] ${isActive ? 'font-semibold' : 'font-normal'}`}>
                  {tab.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
