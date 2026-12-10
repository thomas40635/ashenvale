// Visionneuse du deck : voile sombre et grille des cartes ; Échap ou clic hors de la grille pour fermer. Les cartes
// sont celles du combat suivant de l'arbre en vigueur (transformations et forges en direct) : une carte changée par
// l'arbre porte sa marque, le nœud qui la change au survol.
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef } from 'react'
import { describeCard } from '../../game/engine'
import { resolvedDeck } from '../../game/run'
import type { RunState } from '../../game/types'
import { CardView } from '../components/CardView'
import { EffectDisc } from '../components/EffectBadge'
import { TipBody, Tooltip } from '../components/Tooltip'
import { Icon } from '../icons/Icon'
import { tokenS } from '../screens/shared/motion'
import { treeMarkText, treeMarks } from './deckMarks'
import type { TreeMark } from './deckMarks'
import { sortDeck } from './deckSort'
import { trapTab, useEscape } from './escape'
import styles from './DeckViewer.module.css'

export interface DeckViewerProps {
  run: RunState
  onClose: () => void
}

/** Au-delà de ce nombre de cartes, la grille passe en petites cartes. */
const ROOMY = 14

/** Marque de l'arbre au coin d'une carte : le glyphe de l'arbre, la transformation ou la forge en infobulle. */
function TreeMarkBadge({ marks }: { marks: TreeMark[] }) {
  const lines = marks.map(treeMarkText)
  return (
    <Tooltip content={<TipBody title="Arbre">{lines.join('. ')}</TipBody>} focusable className={styles.mark}>
      <span role="img" aria-label={lines.join('. ')}>
        <EffectDisc icon="arbre" tone="good" size="md" />
      </span>
    </Tooltip>
  )
}

export function DeckViewer({ run, onClose }: DeckViewerProps) {
  const root = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const cards = useMemo(() => sortDeck(resolvedDeck(run)).map((card) => ({ card, text: describeCard(card) })), [run])
  const marks = useMemo(() => treeMarks(run), [run])
  useEscape(onClose)
  useEffect(() => {
    close.current?.focus({ preventScroll: true })
  }, [])

  return (
    <motion.div
      ref={root}
      className={styles.veil}
      role="dialog"
      aria-modal="true"
      aria-label={`Deck : ${cards.length} cartes`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: tokenS('--t-fast', 120) }}
      onKeyDown={(e) => trapTab(e, root.current)}
      onClick={(e) => {
        if (!grid.current?.contains(e.target as Node)) onClose()
      }}
    >
      <div className={styles.head} aria-hidden="true">
        <Icon name="deck" className={styles.deckIcon} />
        <span className={styles.count}>{cards.length}</span>
      </div>
      <button ref={close} type="button" className={styles.close} aria-label="Fermer" onClick={onClose}>
        <Icon name="fermer" />
      </button>
      <div className={styles.scroll}>
        <div ref={grid} className={styles.grid}>
          {cards.map(({ card, text }, i) => {
            const mark = marks.get(card.uid)
            return (
              <motion.div
                key={card.uid}
                className={styles.slot}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: tokenS('--t-med', 240), delay: Math.min(i, 24) * 0.012 }}
              >
                <CardView card={card} text={text} cost={card.cost} size={cards.length > ROOMY ? 'sm' : 'md'} />
                {mark ? <TreeMarkBadge marks={mark} /> : null}
              </motion.div>
            )
          })}
        </div>
      </div>
    </motion.div>
  )
}
