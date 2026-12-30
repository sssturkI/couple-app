import { motion } from 'motion/react'
import { SPRING } from '../lib/motion'

/** Тумблер-капсула: розовый в положении «вкл», пружинный шарик. */
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label?: string
}) {
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      whileTap={{ scale: 0.92 }}
      transition={SPRING}
      onClick={() => onChange(!checked)}
      className={`relative flex h-[26px] w-[46px] shrink-0 cursor-pointer items-center rounded-full border outline-none transition-colors ${
        checked ? 'border-pink/60 bg-pink/90' : 'border-line bg-surface2'
      }`}
    >
      <motion.span
        layout
        transition={SPRING}
        className={`h-[18px] w-[18px] rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.4)] ${
          checked ? 'bg-ink' : 'bg-mute'
        }`}
        style={{ marginLeft: checked ? 24 : 3 }}
      />
    </motion.button>
  )
}
