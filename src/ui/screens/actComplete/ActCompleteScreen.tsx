// Fin d'acte : « ACTE N TERMINÉ », le nom de l'acte suivant, le soin reçu, « Continuer ».
import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { getContent } from '../../../game/content'
import { actHealAmount } from '../../../game/run'
import type { RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { Icon } from '../../icons/Icon'
import { roman } from '../../scene'
import { focusEntry } from '../shared/focus'
import { tokenS } from '../shared/motion'
import { Stamp } from '../shared/Stamp'
import styles from './ActCompleteScreen.module.css'

export interface ActCompleteScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
}

export function ActCompleteScreen({ run, dispatch }: ActCompleteScreenProps) {
  const next = getContent().acts.find((a) => a.id === run.act + 1)
  const heal = actHealAmount(run)
  const go = useRef<HTMLButtonElement>(null)
  const d = tokenS('--t-med', 240)

  useEffect(() => {
    playSfx('victory')
    focusEntry(go.current)
  }, [])

  return (
    <div className={styles.screen}>
      <Stamp size="lg">{`Acte ${roman(run.act)} terminé`}</Stamp>
      <motion.div
        className={styles.next}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: d * 1.5, delay: d * 1.5 }}
      >
        {next ? (
          <>
            <span className={styles.nextAct}>{`Acte ${roman(next.id)}`}</span>
            <span className={styles.nextName}>{next.name}</span>
          </>
        ) : null}
        {heal > 0 ? (
          <span className={styles.heal}>
            <Icon name="coeur" className={styles.heart} />
            {`+${heal}`}
            <span className="sr-only"> PV</span>
          </span>
        ) : null}
      </motion.div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: d, delay: d * 2.5 }}>
        <Button ref={go} size="lg" onClick={() => dispatch({ type: 'nextAct' })}>
          Continuer
        </Button>
      </motion.div>
    </div>
  )
}
