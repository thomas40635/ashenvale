// Sélection d'une carte du deck (retrait ou forge) : clic pour choisir, puis confirmation ; annulation si possible.
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { runCard, selectableCards } from '../../../game/run'
import type { RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { CardView } from '../../components/CardView'
import { cx } from '../../components/util'
import { sortDeck } from '../../overlays/deckSort'
import { useEscape } from '../../overlays/escape'
import { cardFace } from '../shared/cards'
import type { CardFace } from '../shared/cards'
import { focusEntry, markReturn } from '../shared/focus'
import { Gold } from '../shared/Gold'
import { tokenS } from '../shared/motion'
import { Stamp } from '../shared/Stamp'
import styles from './CardSelectScreen.module.css'

export interface CardSelectScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
}

/** Au-delà de ce nombre de cartes, la grille passe en petites cartes. */
const ROOMY = 14

export function CardSelectScreen({ run, dispatch }: CardSelectScreenProps) {
  const select = run.cardSelect
  const forge = select?.purpose === 'upgrade'
  const faces = useMemo(() => {
    const allowed = new Set(selectableCards(run))
    // Cartes effectives : transformations et forges de l'arbre en vigueur comprises.
    const list = run.deck.filter((c) => allowed.has(c.uid)).map((c) => cardFace(runCard(run, c)))
    const order = sortDeck(list.map((f) => f.card)).map((c) => c.uid)
    return order.map((uid) => list.find((f) => f.card.uid === uid)).filter((f): f is CardFace => f !== undefined)
  }, [run])
  const [chosen, setChosen] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const d = tokenS('--t-med', 240)

  const previewUid = chosen ?? hovered
  const preview = useMemo(() => {
    if (!forge || !previewUid) return null
    const inst = run.deck.find((c) => c.uid === previewUid)
    return inst ? cardFace({ ...runCard(run, inst), upgraded: true }) : null
  }, [forge, previewUid, run])

  const cancel = () => {
    if (chosen) setChosen(null)
    else if (select?.cancellable) {
      // L'écran d'où l'on vient redonnera le focus au contrôle qui a ouvert la sélection (Retrait, Forge).
      markReturn(select.cancelTo, select.purpose)
      dispatch({ type: 'cancelCardSelect' })
    }
  }
  useEscape(cancel)

  useEffect(() => {
    focusEntry(grid.current?.querySelector<HTMLElement>('[role="button"]'))
  }, [])

  if (!select) return null
  const confirm = () => {
    if (!chosen) return
    playSfx(forge ? 'levelUp' : 'click')
    dispatch({ type: 'selectCard', uid: chosen })
  }

  return (
    <div className={cx(styles.screen, forge && styles.forge)}>
      <header className={styles.head}>
        <Stamp size="sm" tone={forge ? 'creme' : 'rouge'} as="h2">
          {forge ? 'Forge' : 'Retrait'}
        </Stamp>
        {select.price !== undefined ? <Gold amount={select.price} size="md" /> : null}
        {/* Réplique de l'événement qui a ouvert la sélection : elle mène droit à la carte, on la lit ici. */}
        {select.note ? <p className={styles.note}>{select.note}</p> : null}
      </header>

      <div ref={grid} className={styles.grid} onPointerLeave={() => setHovered(null)}>
        <div className={styles.gridInner}>
          {faces.map(({ card, text }, i) => (
            <motion.div
              key={card.uid}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: d, delay: Math.min(i, 30) * 0.015 }}
              onPointerEnter={() => setHovered(card.uid)}
              onFocus={() => setHovered(card.uid)}
            >
              <CardView
                card={card}
                text={text}
                cost={card.cost}
                size={faces.length > ROOMY ? 'sm' : 'md'}
                interactive
                selected={chosen === card.uid}
                onClick={() => {
                  playSfx('select')
                  setChosen((c) => (c === card.uid ? null : card.uid))
                }}
              />
            </motion.div>
          ))}
        </div>
      </div>

      {forge ? (
        <aside className={styles.preview}>
          <AnimatePresence mode="wait">
            {preview ? (
              <motion.div
                key={preview.card.uid}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: tokenS('--t-fast', 120) }}
              >
                <CardView card={preview.card} text={preview.text} cost={preview.card.cost} size="lg" />
              </motion.div>
            ) : (
              <motion.div key="empty" className={styles.previewSlot} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                +
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      ) : null}

      <footer className={styles.actions}>
        {select.cancellable ? (
          <Button
            variant="ghost"
            onClick={() => {
              // Comme Échap : l'écran d'où l'on vient sait qu'on y revient (focus, décor déjà là).
              markReturn(select.cancelTo, select.purpose)
              dispatch({ type: 'cancelCardSelect' })
            }}
          >
            Annuler
          </Button>
        ) : null}
        <AnimatePresence>
          {chosen ? (
            <motion.div
              key="ok"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: d }}
            >
              <Button variant={forge ? 'primary' : 'danger'} size="lg" onClick={confirm}>
                {forge ? 'Forger' : 'Retirer'}
              </Button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </footer>
    </div>
  )
}
