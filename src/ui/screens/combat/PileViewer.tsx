// Visionneuse d'une pile : voile sombre et grille de cartes, rien d'autre. Échap ou clic dans le vide ferme.
import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { Button, CardView } from '../../components'
import { PILE_LABELS } from './piles'
import type { PileName, ViewerCard } from './piles'
import styles from './CombatScreen.module.css'

export interface PileViewerProps {
  pile: PileName
  cards: ViewerCard[]
  fade: number
  onClose: () => void
}

const FOCUSABLE = 'button, [href], [tabindex]:not([tabindex="-1"])'

export function PileViewer({ pile, cards, fade, onClose }: PileViewerProps) {
  const box = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    close.current?.focus()
    return () => previous?.focus()
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !box.current) return
    const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const title = PILE_LABELS[pile]
  return (
    <motion.div
      ref={box}
      className={styles.viewer}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} : ${cards.length} carte${cards.length > 1 ? 's' : ''}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: fade }}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <header className={styles.viewerHead}>
        <h2 className={styles.viewerTitle}>
          {title}
          <span className={styles.viewerCount}>{cards.length}</span>
        </h2>
        <Button ref={close} variant="ghost" icon="fermer" aria-label="Fermer" onClick={onClose} />
      </header>
      <div
        className={styles.viewerGrid}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        {cards.map((c) => (
          <CardView key={c.card.uid} card={c.card} text={c.text} cost={c.cost} costTone={c.costTone} affordable size="md" />
        ))}
      </div>
    </motion.div>
  )
}
