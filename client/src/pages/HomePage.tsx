import { Settings } from 'lucide-react'
import SectionHeader from '../components/SectionHeader'
import DaysTogetherCard from '../components/DaysTogetherCard'
import MoodWave from '../components/MoodWave'
import QuickActions from '../components/QuickActions'
import TodayTasks from '../components/TodayTasks'
import DiarySection from '../components/DiarySection'
import { useToast } from '../hooks/useToast'
import { useCouple, useDaysTogether } from '../hooks/useCoupleData'

// ============================================================
// Главный экран — точная сборка макета из Figma:
// шапка с аватарами → приветствие → счётчик дней вместе →
// волна настроения → быстрые действия → задачи → дневник.
// ============================================================

export default function HomePage() {
  const toast = useToast()
  const { couple } = useCouple()
  const { days, todayISO } = useDaysTogether()

  const soon = () => toast('Раздел в разработке')

  return (
    <div className="anim-pop-in px-[27px] pb-32 pt-3">
      {/* шапка: парные аватары S + N и настройки */}
      <header className="flex items-center justify-between">
        <div className="relative h-[38px] w-[62px]" aria-label="Аватары пары">
          <span className="absolute left-[24px] top-0 z-0 flex h-[38px] w-[38px] items-center justify-center rounded-full border border-pink bg-ink text-[17px] font-bold text-pink">
            {couple.partner.initial}
          </span>
          <span className="absolute left-0 top-0 z-10 flex h-[38px] w-[38px] items-center justify-center rounded-full border border-pink bg-ink text-[17px] font-bold text-pink">
            {couple.me.initial}
          </span>
        </div>
        <button
          onClick={soon}
          aria-label="Настройки"
          className="rounded-xl p-2 transition-transform active:scale-90"
        >
          <Settings size={22} strokeWidth={1.9} className="text-pink" />
        </button>
      </header>

      {/* приветствие */}
      <h1 className="mt-5 text-[30px] font-bold leading-tight">
        Привет, {couple.me.name}!
      </h1>
      <p className="mt-0.5 text-[15px] font-normal text-white/50">хорошего дня</p>

      {/* счётчик дней вместе (с эффектами на тап) */}
      <div className="mt-4">
        <DaysTogetherCard days={days} />
      </div>

      {/* настроение */}
      <section className="mt-6">
        <SectionHeader title="Настроение" />
        <MoodWave todayISO={todayISO} />
      </section>

      {/* быстрые действия (заглушки) */}
      <section className="mt-8">
        <SectionHeader title="Быстрые действия" action="edit" onAction={soon} />
        <QuickActions />
      </section>

      {/* задачи на сегодня */}
      <section className="mt-8">
        <SectionHeader title="На сегодня" action="chevron" onAction={soon} />
        <TodayTasks />
      </section>

      {/* дневник воспоминаний */}
      <section className="mt-8">
        <SectionHeader title="Дневник воспоминаний" action="chevron" onAction={soon} />
        <DiarySection />
      </section>
    </div>
  )
}
