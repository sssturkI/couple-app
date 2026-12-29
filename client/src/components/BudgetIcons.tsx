import {
  Briefcase,
  Building2,
  Car,
  Clapperboard,
  Coffee,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  Receipt,
  RotateCcw,
  ShoppingBasket,
  Sparkles,
  Star,
  TrendingUp,
  Umbrella,
  Wallet,
  PiggyBank,
  Banknote,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/* Иконки категорий бюджета. Ключ хранится в сторе, компонент — здесь. */

const ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  laptop: Laptop,
  building: Building2,
  umbrella: Umbrella,
  trending: TrendingUp,
  gift: Gift,
  rotate: RotateCcw,
  home: Home,
  star: Star,
  sparkles: Sparkles,
  basket: ShoppingBasket,
  car: Car,
  coffee: Coffee,
  health: HeartPulse,
  clapper: Clapperboard,
  receipt: Receipt,
  wallet: Wallet,
  piggy: PiggyBank,
  banknote: Banknote,
}

/** Список иконок для пользовательских категорий. */
export const CATEGORY_ICON_KEYS = Object.keys(ICONS)

export function budgetIcon(key: string | undefined): LucideIcon {
  return (key && ICONS[key]) || Sparkles
}
