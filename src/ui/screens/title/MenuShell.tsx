// Menu (écran titre, accueil) : un décor de lieu commun aux deux écrans, vivant comme ceux des lieux, sous un voile de
// la brume des lieux (App.tsx, useMistOut) ; les écrans du menu se tiennent devant la brume (portail vers la couche
// au-dessus d'elle), le décor dessous. Un orage lointain y passe de temps en temps (thunder.ts). On en part comme d'une
// rencontre (useEncounterExit) : on avance dans le décor, la brume s'épaissit, l'écran s'efface, puis la partie
// commence ; la carte d'acte se lève devant la brume, ou le lieu se dévoile.
import { AnimatePresence, motion } from 'motion/react'
import { useContext, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PlaceBackdrop } from '../../backdrop/PlaceBackdrop'
import { OverMistContext } from '../../mist/overMist'
// Extension explicite : « ./Stage » se confondrait avec stage.ts sur un disque insensible à la casse.
import { SafeArea } from '../../Stage.tsx'
import { tokenS } from '../shared/motion'
import { useEncounterExit } from '../shared/useEncounterExit'
import { useThunder } from './thunder'
import type { ThunderOpening } from './thunder'
import styles from './MenuShell.module.css'

/** Décor du menu (DECOR_LOOKS) : la route, son panneau et sa lanterne, à l'entrée de la vallée. */
export const MENU_DECOR = 'route'

export interface MenuShellProps {
  /** Écran du menu affiché : un changement croise les deux écrans, le décor reste. */
  screen: string
  /** Premier éclair de l'orage, donné par l'écran. */
  opening?: ThunderOpening
  speed: number
  reduced: boolean
  /** Le menu est caché (arbre ouvert par-dessus) : l'orage se tait. */
  paused?: boolean
  /** L'écran ; `leave(go)` : part vers la partie, puis `go` ; `leaving` : départ en cours. */
  children: (leave: (go: () => void) => void, leaving: boolean) => ReactNode
}

export function MenuShell({ screen, opening, speed, reduced, paused = false, children }: MenuShellProps) {
  const { backdrop, leaving, exit } = useEncounterExit(speed)
  const overMist = useContext(OverMistContext)
  const glow = useRef<HTMLDivElement>(null)
  useThunder(backdrop, glow, !reduced && !leaving && !paused, opening)
  const med = tokenS('--t-med', 240)
  const slow = tokenS('--t-slow', 480)
  // Le premier écran arrive sans fondu de la couche, mais ce qu'il contient joue sa propre arrivée. Pas d'initial={false}
  // sur AnimatePresence : motion le transmet à tout ce qui monte ensuite dans la couche, qui n'animerait plus son entrée.
  const [firstScreen] = useState(screen)
  const content = (
    <>
      {/* Lueur d'un éclair sur la brume : sous l'écran du menu, devant la brume. */}
      <div ref={glow} className={styles.glow} aria-hidden="true" />
      <AnimatePresence>
        <motion.div
          key={screen}
          className={styles.layer}
          initial={screen === firstScreen ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: leaving ? 0 : 1, y: 0 }}
          exit={{ opacity: 0, y: -8, pointerEvents: 'none' }}
          transition={{ duration: leaving ? slow : med, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {children(exit, leaving)}
        </motion.div>
      </AnimatePresence>
    </>
  )
  return (
    <motion.div className={styles.shell} exit={{ opacity: 0 }} transition={{ duration: slow }}>
      <SafeArea>
        <PlaceBackdrop ref={backdrop} art={MENU_DECOR} reduced={reduced} speed={speed} />
      </SafeArea>
      {/* Devant la brume ; rien avant que sa couche existe (un écran rendu dessous puis déplacé se remonterait). */}
      {overMist ? createPortal(content, overMist) : null}
    </motion.div>
  )
}
