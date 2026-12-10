// Fin de run : grand tampon, les points d'arbre gagnés, trois chiffres (étages, niveau, combats gagnés), « Arbre » et
// « Nouvelle partie ».
import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { TIMED_OUT } from '../combat/announce'
import { focusEntry } from '../shared/focus'
import { tokenS } from '../shared/motion'
import { Stamp } from '../shared/Stamp'
import { TreeButton } from '../tree/TreeAccess'
import { endFigures, endPointsText } from './endFigures'
import styles from './EndScreen.module.css'

export interface EndScreenProps {
  run: RunState
  onNewGame: () => void
  /** Ouvre l'arbre par-dessus l'écran (les points de la run y sont déjà versés). */
  onTree?: () => void
  /** Points d'arbre à dépenser (pastille du bouton). */
  treePoints?: number
}

export function EndScreen({ run, onNewGame, onTree, treePoints = 0 }: EndScreenProps) {
  const won = run.screen === 'victory'
  const go = useRef<HTMLButtonElement>(null)
  const d = tokenS('--t-med', 240)
  const points = endPointsText(run.treePoints)

  useEffect(() => {
    playSfx(won ? 'victory' : 'defeat')
    focusEntry(go.current)
  }, [won])

  return (
    <div className={styles.screen}>
      <div className={styles.head}>
        <Stamp size="xl" tone={won ? 'cyan' : 'rouge'}>
          {won ? 'Victoire' : 'Défaite'}
        </Stamp>
        {!won && run.timedOut ? (
          <motion.p className={styles.cause} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: d, delay: d * 2 }}>
            {TIMED_OUT}
          </motion.p>
        ) : null}
        {points ? (
          <motion.p className={styles.points} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: d, delay: d * 2.4 }}>
            {points}
          </motion.p>
        ) : null}
      </div>
      <dl className={styles.figures}>
        {endFigures(run).map((f, i) => (
          <motion.div
            key={f.label}
            className={styles.figure}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: d * 1.4, delay: d * 2 + i * 0.1 }}
          >
            <dt className={styles.label}>{f.label}</dt>
            <dd className={styles.value}>{f.value}</dd>
          </motion.div>
        ))}
      </dl>
      <motion.div className={styles.actions} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: d, delay: d * 3.5 }}>
        <Button ref={go} size="lg" onClick={onNewGame}>
          Nouvelle partie
        </Button>
        {onTree ? (
          <TreeButton
            size="lg"
            variant="ghost"
            points={treePoints}
            onClick={() => {
              playSfx('click')
              onTree()
            }}
          />
        ) : null}
      </motion.div>
    </div>
  )
}
