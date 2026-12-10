// Coin haut droit de l'accueil (seulement là) : les trois planches de contrôle, icône et nom (Lieux, Kit, FX), puis les
// paramètres tout à droite, icône seule ; ils s'ouvrent dessous (son, animations, vitesse). Mêmes boutons que la barre
// d'une partie.
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { playSfx } from '../../audio/sfx'
import { Icon } from '../../icons/Icon'
import { useEscape } from '../../overlays/escape'
import { BarButton } from '../../overlays/TopBar'
import type { Settings } from '../../settings'
import { tokenS } from '../shared/motion'
import { HOME_ENTRY } from './homeLook'
import { SettingsFace } from './SettingsFace'
import styles from './HomeBar.module.css'

/** Planches de contrôle : ?ecrans (lieux et écrans), ?kit, ?fx. */
export type Board = 'ecrans' | 'kit' | 'fx'

const BOARDS: readonly { id: Board; text: string; tip: string; icon: 'lieux' | 'kit' | 'fx' }[] = [
  { id: 'ecrans', text: 'Lieux', tip: 'Tous les écrans', icon: 'lieux' },
  { id: 'kit', text: 'Kit', tip: 'Cartes et dessins', icon: 'kit' },
  { id: 'fx', text: 'FX', tip: 'Effets et réactions', icon: 'fx' },
]

export interface HomeBarProps {
  onBoard: (board: Board) => void
  /** Réglages : le bouton « Paramètres » n'apparaît qu'avec eux. */
  settings?: Settings
  onSettings?: (patch: Partial<Settings>) => void
  systemReduced?: boolean
}

export function HomeBar({ onBoard, settings, onSettings, systemReduced = false }: HomeBarProps) {
  const [open, setOpen] = useState(false)
  const gear = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLButtonElement>(null)

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) gear.current?.focus({ preventScroll: true })
  }
  useEscape(() => close(), open)

  // Ouverts : le premier réglage prend le focus ; un geste hors du panneau (et de son bouton) le referme.
  useEffect(() => {
    if (!open) return
    first.current?.focus({ preventScroll: true })
    const outside = (e: PointerEvent) => {
      const t = e.target as Node
      if (!panel.current?.contains(t) && !gear.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [open])

  return (
    <>
      {/* Arrivée : après l'arbre et les héros, sans bruit (HOME_ENTRY). */}
      <motion.nav
        className={styles.bar}
        aria-label="Planches et paramètres"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: tokenS('--t-slow', 480) * HOME_ENTRY.bar.dur,
          delay: tokenS('--t-slow', 480) * HOME_ENTRY.bar.delay,
          ease: [0.2, 0.8, 0.2, 1],
        }}
      >
        {BOARDS.map((b) => (
          <BarButton
            key={b.id}
            tip={b.tip}
            label={`${b.text} : ${b.tip.toLowerCase()}`}
            text={b.text}
            onClick={() => {
              playSfx('click')
              onBoard(b.id)
            }}
          >
            <Icon name={b.icon} />
          </BarButton>
        ))}
        {settings && onSettings ? (
          <BarButton
            ref={gear}
            tip="Paramètres"
            label="Paramètres"
            pressed={open}
            onClick={() => {
              playSfx('click')
              setOpen((o) => !o)
            }}
          >
            <Icon name="reglages" />
          </BarButton>
        ) : null}
      </motion.nav>
      <AnimatePresence>
        {open && settings && onSettings ? (
          <motion.div
            key="settings"
            ref={panel}
            className={styles.panel}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: tokenS('--t-fast', 120) }}
          >
            <SettingsFace
              settings={settings}
              systemReduced={systemReduced}
              onSettings={onSettings}
              onClose={() => close()}
              firstRef={first}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}
