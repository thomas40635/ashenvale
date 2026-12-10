// Main en éventail : les cartes arrivent de la pioche, se soulèvent au survol, filent vers la défausse (face visible).
// Positions calculées (layout.ts) et animées par Motion ; la scène étant mise à l'échelle par l'application,
// rien n'est mesuré : les décalages sont en px logiques.
import { AnimatePresence, motion } from 'motion/react'
import type { PointerEvent } from 'react'
import type { ResolvedCard, TextLine } from '../../../game/types'
import { CardView, LUCKY_TIPS } from '../../components'
import type { ExitReason } from './cues'
import type { Binder } from './dom'
import { CARD_H, CARD_W, HAND, PILE_W, handBase, handOffset, handSlots, pileCenter } from './layout'
import type { Bleed } from './layout'
import { EASE_OUT, scaled } from './timeline'
import type { Pace, Tempo } from './timeline'
import styles from './CombatScreen.module.css'

export interface HandCard {
  uid: string
  card: ResolvedCard
  text: TextLine[]
  cost: number
  costTone?: 'up' | 'down'
  affordable: boolean
  playable: boolean
}

export interface HandProps {
  cards: HandCard[]
  hovered: string | null
  selected: string | null
  /** Carte tirée hors de la main (glisser-déposer) : masquée ici. */
  hidden: string | null
  exitReasons: Record<string, ExitReason>
  created: Record<string, true>
  /** Cartes reprises de la défausse (Récupération) : elles arrivent de la défausse. */
  recalled: Record<string, true>
  /** Cartes piochées par un coup de chance ce tour : trèfle et éclat cyan (CardView). */
  lucky: Record<string, true>
  /** Première donne : les cartes arrivent l'une après l'autre. */
  dealing: boolean
  /** Débord de la surface : la main suit son bas, les piles ses bords (layout.ts). */
  bleed: Bleed
  tempo: Tempo
  pace: Pace
  bind: Binder
  onHover: (uid: string | null) => void
  /** Focus clavier sur une carte. */
  onCardFocus: (uid: string) => void
  /** Le focus quitte une carte ; `next` : l'élément qui le reçoit (null s'il est perdu). */
  onCardBlur: (next: EventTarget | null) => void
  /** keyboard : activée au clavier (Entrée / Espace sur la carte focalisée). */
  onCardClick: (uid: string, keyboard: boolean) => void
  onCardPointerDown: (uid: string, e: PointerEvent<HTMLDivElement>) => void
}

/** Échelle d'une carte à la taille des piles. */
const PILE_SCALE = PILE_W / CARD_W

export function Hand({
  cards,
  hovered,
  selected,
  hidden,
  exitReasons,
  created,
  recalled,
  lucky,
  dealing,
  bleed,
  tempo,
  pace,
  bind,
  onHover,
  onCardFocus,
  onCardBlur,
  onCardClick,
  onCardPointerDown,
}: HandProps) {
  const hi = hovered ? cards.findIndex((c) => c.uid === hovered) : -1
  const si = selected ? cards.findIndex((c) => c.uid === selected) : -1
  const slots = handSlots(cards.length, hi >= 0 ? hi : null, si >= 0 ? si : null)
  const move = scaled(pace.move, tempo) / 1000
  const fast = scaled(pace.fast, tempo) / 1000
  const base = handBase(bleed)
  const from = handOffset(pileCenter('draw', bleed), PILE_SCALE, bleed)
  const discard = handOffset(pileCenter('discard', bleed), PILE_SCALE, bleed)
  const exhaust = handOffset(pileCenter('exhaust', bleed), PILE_SCALE, bleed)

  // Défausse et éphémères sont face visible : la carte s'y pose droite et devient la carte du dessus.
  const exitFor = (reason: ExitReason | undefined) => {
    switch (reason) {
      case 'play':
        return { opacity: 0, transition: { duration: 0 } }
      case 'fade':
        return { opacity: 0, transition: { duration: fast } }
      case 'exhaust':
        return { x: exhaust.x, y: exhaust.y, scale: PILE_SCALE, rotate: 0, rotateX: 0, filter: 'brightness(1.6)', transition: { duration: move, ease: EASE_OUT } }
      default:
        return { x: discard.x, y: discard.y, scale: PILE_SCALE, rotate: 0, rotateX: 0, transition: { duration: move, ease: EASE_OUT } }
    }
  }

  return (
    <div className={styles.hand} style={{ left: base.x, top: base.y }} role="group" aria-label="Main">
      <AnimatePresence custom={exitReasons}>
        {cards.map((c, i) => {
          const slot = slots[i]
          const key = i < 9 ? String(i + 1) : i === 9 ? '0' : undefined
          return (
            <motion.div
              key={c.uid}
              ref={bind(`card:${c.uid}`)}
              className={styles.slot}
              data-card={c.uid}
              style={{ left: -CARD_W / 2, top: -CARD_H, width: CARD_W, zIndex: slot.z, originX: 0.5, originY: 1, transformPerspective: 900 }}
              custom={exitReasons}
              variants={{
                drawn: { x: from.x, y: from.y, scale: PILE_SCALE, rotate: -14, rotateX: 0, opacity: 0 },
                created: { x: 0, y: -CARD_H * 0.9, scale: HAND.rest * 0.6, rotate: 0, rotateX: 0, opacity: 0 },
                recalled: { x: discard.x, y: discard.y, scale: PILE_SCALE, rotate: 0, rotateX: 0, opacity: 0.4 },
                exit: (reasons: Record<string, ExitReason> | undefined) => exitFor(reasons?.[c.uid]),
              }}
              initial={created[c.uid] ? 'created' : recalled[c.uid] ? 'recalled' : 'drawn'}
              animate={{
                x: slot.x,
                y: slot.y,
                rotate: slot.rot,
                scale: slot.scale,
                rotateX: slot.lifted ? 0 : HAND.tilt,
                opacity: hidden === c.uid ? 0 : 1,
              }}
              exit="exit"
              transition={{ duration: move, ease: EASE_OUT, delay: dealing ? (i * pace.beat * 0.5) / 1000 / tempo.speed : 0 }}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') onHover(c.uid)
              }}
              onPointerLeave={() => onHover(null)}
            >
              <CardView
                ref={bind(`face:${c.uid}`)}
                card={c.card}
                text={c.text}
                cost={c.cost}
                costTone={c.costTone}
                affordable={c.affordable}
                dimmed={!c.playable}
                selected={selected === c.uid}
                lucky={Boolean(lucky[c.uid])}
                luckyTip={LUCKY_TIPS.draw}
                interactive
                size={CARD_W}
                aria-keyshortcuts={key}
                onClick={(e) => onCardClick(c.uid, e.detail === 0)}
                onPointerDown={(e) => onCardPointerDown(c.uid, e)}
                onFocus={() => onCardFocus(c.uid)}
                onBlur={(e) => onCardBlur(e.relatedTarget)}
              />
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
