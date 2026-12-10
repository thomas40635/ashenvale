import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { UI_STAMP } from '../../components/UiDefs'
import { cx } from '../../components/util'
import { tokenS } from './motion'
import styles from './Stamp.module.css'

export interface StampProps {
  children: ReactNode
  size?: 'xl' | 'lg' | 'md' | 'sm'
  tone?: 'creme' | 'rouge' | 'cyan'
  /** Retard d'apparition, en secondes. */
  delay?: number
  className?: string
  as?: 'h1' | 'h2' | 'p'
}

/** Grand titre tamponné : capitales, graisse 900, bords rongés (filtre UI_STAMP), léger coup de tampon. */
export function Stamp({ children, size = 'lg', tone = 'creme', delay = 0, className, as = 'h1' }: StampProps) {
  const Tag = motion[as]
  return (
    <Tag
      className={cx(styles.stamp, styles[size], styles[tone], className)}
      style={{ filter: `url(#${UI_STAMP})` }}
      initial={{ opacity: 0, scale: 1.35, rotate: -4 }}
      animate={{ opacity: 1, scale: 1, rotate: -1.5 }}
      transition={{ duration: tokenS('--t-med', 240), delay, ease: [0.3, 1.4, 0.5, 1] }}
    >
      {children}
    </Tag>
  )
}
