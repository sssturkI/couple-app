import {
  Banknote,
  Bike,
  Briefcase,
  Building2,
  Bus,
  Car,
  Clapperboard,
  Coffee,
  Gift,
  GraduationCap,
  Heart,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PawPrint,
  Pill,
  PiggyBank,
  Plane,
  Receipt,
  RotateCcw,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Star,
  Stethoscope,
  Target,
  TrendingUp,
  Umbrella,
  Users,
  Wallet,
  Cigarette,
  Dumbbell,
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
  /* где потратили */
  delivery: Bike,
  bus: Bus,
  shopping: ShoppingBag,
  pill: Pill,
  shirt: Shirt,
  /* что есть в жизни */
  pet: PawPrint,
  habits: Cigarette,
  heart: Heart,
  family: Users,
  /* тест и цели */
  gradcap: GraduationCap,
  doctors: Stethoscope,
  plane: Plane,
  dumbbell: Dumbbell,
  target: Target,
  landmark: Landmark,
}

/** Список иконок для пользовательских категорий. */
export const CATEGORY_ICON_KEYS = Object.keys(ICONS)

export function budgetIcon(key: string | undefined): LucideIcon {
  return (key && ICONS[key]) || Sparkles
}
