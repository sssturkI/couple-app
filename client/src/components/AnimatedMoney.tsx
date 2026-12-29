import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect } from 'react'
import { formatMoney } from '../lib/money'
import { SPRING } from '../lib/motion'

/**
 * «Живая» денежная сумма: при изменении значения цифры плавно
 * пересчитываются пружиной, а tabular-nums не даёт им прыгать по ширине.
 */
export function AnimatedMoney({
  value,
  prefix = '',
  className = '',
}: {
  value: number
  prefix?: string
  className?: string
}) {
  const motionValue = useMotionValue(value)

  useEffect(() => {
    const controls = animate(motionValue, value, SPRING)
    return () => controls.stop()
  }, [motionValue, value])

  const text = useTransform(motionValue, (latest) => formatMoney(Math.round(latest)))

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      <motion.span>{text}</motion.span>
    </span>
  )
}
