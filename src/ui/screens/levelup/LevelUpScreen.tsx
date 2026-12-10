// Montée de niveau : « NIVEAU N » tamponné sur un voile, les points d'arbre gagnés, « Ouvrir l'arbre » et « Continuer ».
// Plus de choix : l'arbre de compétences porte tous les gains (les points sont déjà versés au profil).
import { useEffect, useRef } from 'react'
import { levelUpInfo } from '../../../game/run'
import type { RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { focusEntry } from '../shared/focus'
import { Stamp } from '../shared/Stamp'
import { TreeButton } from '../tree/TreeAccess'
import { pointsGainText } from '../tree/treeLook'
import styles from './LevelUpScreen.module.css'

export interface LevelUpScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
  /** Ouvre l'arbre par-dessus l'écran. Absent : seulement « Continuer ». */
  onTree?: () => void
  /** Points d'arbre à dépenser (pastille du bouton). */
  treePoints?: number
}

export function LevelUpScreen({ run, dispatch, onTree, treePoints = 0 }: LevelUpScreenProps) {
  const info = levelUpInfo(run)
  const first = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    playSfx('levelUp')
    focusEntry(first.current)
  }, [])

  const close = () => {
    playSfx('select')
    dispatch({ type: 'closeLevelUp' })
  }

  return (
    <div className={styles.screen}>
      <Stamp size="lg" tone="cyan">{`Niveau ${info.level}`}</Stamp>
      {info.points > 0 ? <p className={styles.count}>{pointsGainText(info.points)}</p> : null}
      <div className={styles.actions}>
        {onTree ? (
          <TreeButton
            ref={first}
            size="lg"
            text="Ouvrir l’arbre"
            points={treePoints}
            onClick={() => {
              playSfx('click')
              onTree()
            }}
          />
        ) : null}
        <Button ref={onTree ? undefined : first} size="lg" variant={onTree ? 'ghost' : 'primary'} onClick={close}>
          Continuer
        </Button>
      </div>
    </div>
  )
}
