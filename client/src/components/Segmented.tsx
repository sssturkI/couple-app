import { motion } from 'motion/react'
import { SPRING } from '../lib/motion'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
}

/**
 * Сегментированный переключатель с физически «плавающей» розовой капсулой:
 * капсула (layoutId) перетекает из одного положения в другое, а не
 * исчезает и появляется заново.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  className = '',
}: {
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (next: T) => void
  layoutId: string
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div
      className={`flex items-center rounded-full border border-line bg-surface2 ${
        size === 'sm' ? 'p-0.5' : 'p-1'
      } ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`relative flex-1 cursor-pointer rounded-full outline-none ${
              size === 'sm' ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-2 text-[12.5px]'
            } font-medium`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-full bg-pink"
                transition={SPRING}
              />
            )}
            <span className={`relative z-10 ${active ? 'text-ink' : 'text-mute'}`}>
              {option.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}
