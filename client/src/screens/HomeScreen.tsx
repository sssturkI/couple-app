import { motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { HeartCard } from '../components/HeartCard'
import { MemoryDiary } from '../components/MemoryDiary'
import { MoodCarousel } from '../components/MoodCarousel'
import { QuickActions } from '../components/QuickActions'
import { TodoToday } from '../components/TodoToday'

const container: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06, delayChildren: 0.05 },
  },
}

const item: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring', stiffness: 260, damping: 26 },
  },
}

/**
 * Главный экран. Карточки появляются каскадом (stagger 0.06), когда
 * растворяется экран запуска (booted = true).
 */
export function HomeScreen({
  booted,
  onOpenMoodDetail,
  onOpenQuickActions,
}: {
  booted: boolean
  onOpenMoodDetail: (dateKey: string) => void
  onOpenQuickActions: () => void
}) {
  return (
    <motion.div
      className="flex flex-col gap-3.5 px-4 pb-32 pt-4"
      variants={container}
      initial="hidden"
      animate={booted ? 'show' : 'hidden'}
    >
      <motion.div variants={item}>
        <HeartCard />
      </motion.div>
      <motion.div variants={item}>
        <MoodCarousel onOpenDetail={onOpenMoodDetail} />
      </motion.div>
      <motion.div variants={item}>
        <QuickActions onOpenSettings={onOpenQuickActions} />
      </motion.div>
      <motion.div variants={item}>
        <TodoToday />
      </motion.div>
      <motion.div variants={item}>
        <MemoryDiary />
      </motion.div>
    </motion.div>
  )
}
