// Couches de la table au-dessus de la main : carte en vol, carte tirée au glisser, remélange, tampon de fin.
import { AnimatePresence, motion } from 'motion/react'
import type { MotionValue } from 'motion/react'
import type { ResolvedCard, TextLine } from '../../../game/types'
import { CardBack, CardView, UI_STAMP } from '../../components'
import { CARD_H, CARD_W, HAND, PILE_H, PILE_W, pileCenter } from './layout'
import type { Bleed, Point } from './layout'
import { EASE_BACK, EASE_OUT } from './timeline'
import styles from './CombatScreen.module.css'

export interface FlightCard {
  /** Clé unique du vol (une carte peut être rejouée plus tard). */
  key: string
  uid: string
  card: ResolvedCard
  text: TextLine[]
  cost: number
  from: Point & { scale: number; rot: number }
  to: Point
  end: 'discard' | 'exhaust' | 'none'
  /** Carte qui agit sur le héros : elle ne passe plus par lui, elle file droit sur sa pile (son effet s'y joue). */
  direct: boolean
}

/**
 * Carte jouée : elle file vers sa cible (la ligne des ennemis, un ennemi), puis se pose sur sa pile ; une carte qui agit
 * sur le héros file droit sur sa défausse ou ses éphémères (une Aura, sans pile, s'installe encore sur lui).
 */
export function FlightLayer({ flight, flightS, moveS, bleed }: { flight: FlightCard | null; flightS: number; moveS: number; bleed: Bleed }) {
  const land = (pile: 'discard' | 'exhaust') => {
    const p = pileCenter(pile, bleed)
    // Défausse et éphémères sont face visible : la carte s'y pose droite, à la taille de la pile, et en devient le dessus.
    return { x: p.x, y: p.y, scale: PILE_W / CARD_W, rotate: 0, opacity: 1, transition: { duration: moveS, ease: EASE_OUT } }
  }
  return (
    <div className={styles.flightLayer} aria-hidden="true" inert>
      <AnimatePresence>
        {flight ? (
          <motion.div
            key={flight.key}
            className={styles.flying}
            style={{ left: -CARD_W / 2, top: -CARD_H / 2, width: CARD_W }}
            initial={{ x: flight.from.x, y: flight.from.y, scale: flight.from.scale, rotate: flight.from.rot, opacity: 1 }}
            animate={
              flight.direct && flight.end !== 'none'
                ? { ...land(flight.end), transition: { duration: flightS, ease: EASE_OUT } }
                : { x: flight.to.x, y: flight.to.y, scale: HAND.flight, rotate: 0, opacity: 1 }
            }
            exit={
              flight.end === 'exhaust'
                ? { ...land('exhaust'), filter: 'brightness(1.6)' }
                : flight.end === 'discard'
                  ? land('discard')
                  : { opacity: 0, transition: { duration: moveS * 0.5 } }
            }
            transition={{ duration: flightS, ease: EASE_OUT }}
          >
            <CardView card={flight.card} text={flight.text} cost={flight.cost} affordable size={CARD_W} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

export interface GhostCard {
  uid: string
  card: ResolvedCard
  text: TextLine[]
  cost: number
}

/** Carte tirée hors de la main au glisser-déposer : elle suit le pointeur. */
export function DragGhost({ ghost, x, y, armed }: { ghost: GhostCard | null; x: MotionValue<number>; y: MotionValue<number>; armed: boolean }) {
  if (!ghost) return null
  return (
    <div className={styles.flightLayer} aria-hidden="true" inert>
      <motion.div
        className={styles.ghost}
        data-armed={armed || undefined}
        style={{ left: -CARD_W / 2, top: -CARD_H / 2, width: CARD_W, x, y, scale: armed ? 0.86 : 0.8 }}
      >
        <CardView card={ghost.card} text={ghost.text} cost={ghost.cost} affordable size={CARD_W} />
      </motion.div>
    </div>
  )
}

/** Remélange : quelques dos de carte filent de la défausse vers la pioche, sa voisine de gauche. */
export function ShuffleLayer({ tick, count, moveS, bleed }: { tick: number; count: number; moveS: number; bleed: Bleed }) {
  const from = pileCenter('discard', bleed)
  const to = pileCenter('draw', bleed)
  const n = Math.min(5, Math.max(1, count))
  return (
    <div className={styles.flightLayer} aria-hidden="true" inert>
      <AnimatePresence>
        {tick > 0
          ? Array.from({ length: n }, (_, i) => (
              <motion.div
                key={`${tick}-${i}`}
                className={styles.shuffleCard}
                style={{ left: -PILE_W / 2, top: -PILE_H / 2 }}
                initial={{ x: from.x, y: from.y, rotate: 8, opacity: 0 }}
                animate={{ x: [from.x, (from.x + to.x) / 2, to.x], y: [from.y, from.y - 80, to.y], rotate: [8, -6, -2], opacity: [0, 1, 0] }}
                transition={{ duration: moveS * 2.2, delay: i * moveS * 0.25, ease: EASE_OUT }}
              >
                <CardBack size={PILE_W} />
              </motion.div>
            ))
          : null}
      </AnimatePresence>
    </div>
  )
}

/** Tampon plein écran : VICTOIRE ou DÉFAITE. */
export function Stamp({ outcome, inS }: { outcome: 'won' | 'lost' | null; inS: number }) {
  return (
    <AnimatePresence>
      {outcome ? (
        <motion.div
          key={outcome}
          className={styles.stampVeil}
          data-outcome={outcome}
          role="status"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: inS }}
        >
          <motion.span
            className={styles.stamp}
            style={{ filter: `url(#${UI_STAMP})` }}
            initial={{ scale: 1.8, rotate: -14, opacity: 0 }}
            animate={{ scale: 1, rotate: -6, opacity: 1 }}
            transition={{ duration: inS, ease: EASE_BACK }}
          >
            {outcome === 'won' ? 'Victoire' : 'Défaite'}
          </motion.span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
