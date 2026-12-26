import { FolderOpen, Heart, User, type LucideIcon } from 'lucide-react'

// ============================================================
// Страницы-заглушки для меню-таблетки. Дизайн этих разделов
// появится позже — сейчас аккуратная «заглушка» в стиле app.
// ============================================================

interface StubPageProps {
  icon: LucideIcon
  title: string
  subtitle: string
}

function StubPage({ icon: Icon, title, subtitle }: StubPageProps) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-10 pb-32 pt-16 text-center">
      <div className="anim-pop-in flex h-[76px] w-[76px] items-center justify-center rounded-full border-2 border-pink/60 bg-pink/10">
        <Icon size={34} strokeWidth={1.8} className="text-pink" />
      </div>
      <h1 className="anim-pop-in mt-6 text-[22px] font-bold">{title}</h1>
      <p className="anim-pop-in mt-2.5 max-w-[260px] text-[14px] leading-relaxed text-white/50">
        {subtitle}
      </p>
      <span className="anim-pop-in mt-5 rounded-full bg-pink/10 px-4 py-1.5 text-[12px] font-medium text-pink">
        раздел в разработке
      </span>
    </div>
  )
}

export function CatalogPage() {
  return (
    <StubPage
      icon={FolderOpen}
      title="Каталог"
      subtitle="Здесь появятся ваши совместные списки: фильмы, мечты, места и идеи для свиданий."
    />
  )
}

export function PartnerPage() {
  return (
    <StubPage
      icon={Heart}
      title="Партнёр"
      subtitle="Профиль второй половинки, её настроение и ваши общие цели — всё будет здесь."
    />
  )
}

export function ProfilePage() {
  return (
    <StubPage
      icon={User}
      title="Профиль"
      subtitle="Настройки аккаунта, дата начала отношений и синхронизация с сервером."
    />
  )
}
