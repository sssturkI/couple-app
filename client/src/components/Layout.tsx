import { Outlet } from 'react-router-dom'
import BottomNav from './BottomNav'

// ============================================================
// Каркас приложения: «телефонная» колонка по центру экрана,
// прокручиваемый контент и плавающее меню-таблетка снизу
// (контент прокручивается под ней, как в макете).
// ============================================================

export default function Layout() {
  return (
    <div className="flex min-h-dvh justify-center bg-ink-deep">
      <div className="relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-ink">
        <main className="flex-1 overflow-y-auto overscroll-contain">
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  )
}
