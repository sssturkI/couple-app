import { Calendar, Camera, Gift, MessageCircleHeart } from 'lucide-react'
import { useToast } from '../hooks/useToast'
import { useState } from 'react'

// ============================================================
// Быстрые действия — 4 розовые кнопки (заглушки по макету).
// Первая кнопка — календарь с сегодняшним числом (как в Figma).
// При нажатии — уведомление «раздел в разработке».
// ============================================================

export default function QuickActions() {
  const toast = useToast()
  const [todayNum] = useState(() => new Date().getDate())

  const actions = [
    {
      key: 'calendar',
      label: 'Календарь',
      icon: (
        <span className="relative inline-flex">
          <Calendar size={24} strokeWidth={2.1} />
          <span className="absolute inset-x-0 bottom-[2px] text-center text-[8.5px] font-bold leading-none">
            {todayNum}
          </span>
        </span>
      ),
    },
    { key: 'chat', label: 'Чат', icon: <MessageCircleHeart size={24} strokeWidth={2.1} /> },
    { key: 'photo', label: 'Фото', icon: <Camera size={24} strokeWidth={2.1} /> },
    { key: 'gift', label: 'Подарок', icon: <Gift size={24} strokeWidth={2.1} /> },
  ]

  return (
    <div className="mt-3 grid grid-cols-4 gap-[16px]">
      {actions.map((action) => (
        <button
          key={action.key}
          onClick={() => toast('Раздел в разработке')}
          aria-label={`Быстрое действие: ${action.label}`}
          className="flex h-[59px] items-center justify-center rounded-[14px] bg-pink text-ink shadow-[0_6px_16px_rgba(255,164,225,0.18)] transition-all duration-150 active:scale-[0.92] active:bg-pink-soft"
        >
          {action.icon}
        </button>
      ))}
    </div>
  )
}
