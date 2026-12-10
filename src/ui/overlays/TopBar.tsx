// Barre globale en haut à droite de la scène : son, animations, vitesse, arbre (hors combat), deck, accueil (hors combat),
// abandon. Icônes seules, détails en infobulle.
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode, Ref } from 'react'
import type { RunState } from '../../game/types'
import { playSfx } from '../audio/sfx'
import { Button } from '../components/Button'
import { Tooltip } from '../components/Tooltip'
import { cx } from '../components/util'
import type { CssVars } from '../components/util'
import { Icon } from '../icons/Icon'
import { tokenS } from '../screens/shared/motion'
import { PointsBadge } from '../screens/tree/TreeAccess'
import { pointsText, treeAccessLabel } from '../screens/tree/treeLook'
import { effectiveReduced } from '../settings'
import type { Settings } from '../settings'
import { TOPBAR_ZONE } from '../stage'
import { DeckViewer } from './DeckViewer'
import { trapTab, useEscape } from './escape'
import { FlagGlyph } from './glyphs'
import { nextSpeed, speedLabel } from './speed'
import styles from './TopBar.module.css'

/**
 * Bouton de coin haut droit (barre de la partie, planches et paramètres de l'accueil) : rond avec une icône seule, ou
 * allongé avec un texte après l'icône (`text`), à la même hauteur. Détail en infobulle.
 */
export function BarButton({
  tip,
  label,
  pressed,
  off,
  wide,
  text,
  onClick,
  children,
  ref,
}: {
  tip: string
  label: string
  pressed?: boolean
  off?: boolean
  wide?: boolean
  /** Texte après l'icône : le bouton s'allonge. */
  text?: string
  onClick: () => void
  children: ReactNode
  ref?: Ref<HTMLButtonElement>
}) {
  return (
    <Tooltip content={tip} placement="bottom">
      <button
        ref={ref}
        type="button"
        className={cx(styles.btn, off && styles.off, (wide || text) && styles.wide)}
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
      >
        {children}
        {text ? <span className={styles.text}>{text}</span> : null}
      </button>
    </Tooltip>
  )
}

function ConfirmQuit({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const no = useRef<HTMLButtonElement>(null)
  useEscape(onNo)
  useEffect(() => {
    no.current?.focus({ preventScroll: true })
  }, [])
  return (
    <motion.div
      ref={root}
      className={styles.confirm}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="quit-q"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: tokenS('--t-fast', 120) }}
      onKeyDown={(e) => trapTab(e, root.current)}
    >
      <span id="quit-q" className={styles.question}>
        Abandonner ?
      </span>
      <div className={styles.answers}>
        <Button variant="danger" size="sm" onClick={onYes}>
          Oui
        </Button>
        <Button ref={no} variant="ghost" size="sm" onClick={onNo}>
          Non
        </Button>
      </div>
    </motion.div>
  )
}

export interface TopBarProps {
  run: RunState
  settings: Settings
  onSettings: (patch: Partial<Settings>) => void
  onQuit: () => void
  /** Le système demande des animations réduites : elles le restent quel que soit le réglage du jeu. */
  systemReduced?: boolean
  /** Faux sur l'écran de fin : la run est déjà terminée. */
  canQuit?: boolean
  /** Ouvre l'arbre de compétences. Le bouton n'apparaît pas à l'écran du combat. */
  onTree?: () => void
  /** Points d'arbre à dépenser (pastille du bouton). */
  treePoints?: number
  /** Retour à l'accueil, la partie gardée. Le bouton n'apparaît ni au combat ni sur l'écran de fin. */
  onHome?: () => void
}

export function TopBar({ run, settings, onSettings, onQuit, systemReduced = false, canQuit = true, onTree, treePoints = 0, onHome }: TopBarProps) {
  const [deckOpen, setDeckOpen] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const deckBtn = useRef<HTMLButtonElement>(null)
  const quitBtn = useRef<HTMLButtonElement>(null)
  const vars: CssVars = { '--tb-w': `${TOPBAR_ZONE.width}px`, '--tb-h': `${TOPBAR_ZONE.height}px` }
  const full = !effectiveReduced(settings, systemReduced)
  const motionTip = full ? 'Animations pleines' : systemReduced ? 'Animations réduites par le système' : 'Animations réduites'
  const count = run.deck.length
  // Jamais à l'écran du combat : l'arbre se modifie hors combat.
  const treeShown = onTree !== undefined && run.screen !== 'combat'
  const homeShown = onHome !== undefined && canQuit && run.screen !== 'combat'

  const closeDeck = () => {
    setDeckOpen(false)
    deckBtn.current?.focus({ preventScroll: true })
  }
  const closeConfirm = () => {
    setConfirm(false)
    quitBtn.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <nav className={styles.bar} style={vars} aria-label="Réglages et deck">
        <BarButton
          tip={settings.sound ? 'Son activé' : 'Son coupé'}
          label="Son"
          pressed={settings.sound}
          off={!settings.sound}
          onClick={() => onSettings({ sound: !settings.sound })}
        >
          <Icon name={settings.sound ? 'son-on' : 'son-off'} />
        </BarButton>
        <BarButton
          tip={motionTip}
          label="Animations pleines"
          pressed={full}
          off={!full}
          onClick={() => onSettings({ animations: settings.animations === 'full' ? 'reduced' : 'full' })}
        >
          <Icon name="animations" />
        </BarButton>
        <BarButton
          tip={`Vitesse ${speedLabel(settings.speed)}`}
          label={`Vitesse ${speedLabel(settings.speed)}`}
          onClick={() => onSettings({ speed: nextSpeed(settings.speed) })}
        >
          <span className={styles.speed}>{speedLabel(settings.speed)}</span>
        </BarButton>
        {treeShown ? (
          <BarButton
            tip={treePoints > 0 ? `Arbre · ${pointsText(treePoints)} à dépenser` : 'Arbre'}
            label={treeAccessLabel(treePoints)}
            onClick={() => {
              playSfx('click')
              setConfirm(false)
              onTree?.()
            }}
          >
            <Icon name="arbre" />
            <PointsBadge points={treePoints} />
          </BarButton>
        ) : null}
        <BarButton
          ref={deckBtn}
          tip="Deck"
          label={`Deck : ${count} carte${count > 1 ? 's' : ''}`}
          wide
          onClick={() => {
            playSfx('click')
            setConfirm(false)
            setDeckOpen(true)
          }}
        >
          <Icon name="deck" />
          <span className={styles.count}>{count}</span>
        </BarButton>
        {homeShown ? (
          <BarButton
            tip="Accueil · la partie est gardée"
            label="Retour à l'accueil, la partie est gardée"
            onClick={() => {
              playSfx('click')
              setConfirm(false)
              onHome?.()
            }}
          >
            <Icon name="accueil" />
          </BarButton>
        ) : null}
        {canQuit ? (
          <BarButton ref={quitBtn} tip="Abandonner" label="Abandonner la partie" onClick={() => setConfirm((c) => !c)}>
            <FlagGlyph />
          </BarButton>
        ) : null}
      </nav>
      <AnimatePresence>
        {confirm && canQuit ? (
          <ConfirmQuit
            key="confirm"
            onYes={() => {
              setConfirm(false)
              onQuit()
            }}
            onNo={closeConfirm}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>{deckOpen ? <DeckViewer key="deck" run={run} onClose={closeDeck} /> : null}</AnimatePresence>
    </>
  )
}
