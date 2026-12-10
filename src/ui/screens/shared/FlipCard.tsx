// Carte qui se retourne : son verso (le choix à faire, ou le coffre fermé) puis, une fois le choix fait, son recto
// (le résultat, ou le butin). Rotation en 3D autour de l'axe vertical, la carte se soulève à mi-course ; sans
// animation (mouvement réduit), le recto remplace le verso. La face cachée sort de l'ordre de tabulation.
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cx } from '../../components/util'
import { isReducedMotion } from './motion'
import styles from './FlipCard.module.css'

export interface FlipCardProps {
  /** Vrai : le recto est montré. */
  flipped: boolean
  /** Verso : il donne sa taille à la carte. */
  back: ReactNode
  /** Recto, posé exactement sur le verso (même taille). */
  front: ReactNode
  /** Durée du retournement, en secondes. */
  duration: number
  /** Appelé quand le recto est montré (fin du retournement). */
  onFlipped?: () => void
  className?: string
}

export function FlipCard({ flipped, back, front, duration, onFlipped, className }: FlipCardProps) {
  const reduced = isReducedMotion()
  return (
    <div className={cx(styles.flip, className)}>
      <motion.div
        className={styles.inner}
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0, scale: flipped && !reduced ? [1, 1.1, 1] : 1 }}
        transition={{ duration: reduced ? 0 : duration, ease: [0.45, 0, 0.2, 1] }}
        onAnimationComplete={() => {
          if (flipped) onFlipped?.()
        }}
      >
        <div className={styles.side} inert={flipped || undefined} aria-hidden={flipped || undefined}>
          {back}
        </div>
        <div className={cx(styles.side, styles.front)} inert={!flipped || undefined} aria-hidden={!flipped || undefined}>
          {front}
        </div>
      </motion.div>
    </div>
  )
}
