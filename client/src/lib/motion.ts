/* Единая хореография приложения: только пружины и кривая [0.22, 1, 0.36, 1].
 * linear / ease / ease-in-out запрещены дизайн-системой. */
import type { Transition } from 'motion/react'

export const SPRING: Transition = { type: 'spring', stiffness: 350, damping: 28, mass: 0.85 }
export const SPRING_SOFT: Transition = { type: 'spring', stiffness: 300, damping: 32, mass: 0.9 }
export const SPRING_TIGHT: Transition = { type: 'spring', stiffness: 420, damping: 26, mass: 0.8 }

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

/** Короткое появление/исчезание без «резкости». */
export const FADE: Transition = { duration: 0.18, ease: EASE }
