import { motion } from 'motion/react'
import type { ReactNode } from 'react'

/** Общий каркас второстепенного экрана: заголовок, подзаголовок, лёгкое появление. */
export function Screen({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <motion.div
      className="flex flex-col gap-3.5 px-4 pb-8 pt-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      <header className="px-1 pt-1">
        <h1 className="text-[22px] font-semibold tracking-tight text-cream">{title}</h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-mute">{subtitle}</p>
      </header>
      {children}
    </motion.div>
  )
}
