// Trésor, dans le cadre des rencontres (EncounterScene) : la crypte en décor, « Trésor » au coin haut gauche, le coffre
// et sa phrase ; dessous, une carte face cachée, carrée, au coffre dessiné. Un clic l'ouvre : elle se retourne sur la
// relique (carte carrée), gagnée aussitôt, et « Continuer » ramène à la carte en avançant dans le décor. Coffre vide :
// sa phrase et « Partir ».
import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getContent } from '../../../game/content'
import type { RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { RelicCard } from '../../components/RelicCard'
import { ChoiceCard } from '../shared/ChoiceCard'
import { EMPTY_TREASURE, HOSTS, KIND_DECORS } from '../shared/encounter'
import { EncounterScene } from '../shared/EncounterScene'
import { FlipCard } from '../shared/FlipCard'
import { focusEntry } from '../shared/focus'
import { tokenS } from '../shared/motion'
import { useEncounterExit } from '../shared/useEncounterExit'
import styles from './TreasureScreen.module.css'

/** Côté de la carte du coffre et de la relique révélée, en px (largeur des cartes de la victoire). */
const RELIC_SIZE = 204

export interface TreasureScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
  /** Vitesse des animations (réglage) : celle du décor. */
  speed?: number
}

export function TreasureScreen({ run, dispatch, speed = 1 }: TreasureScreenProps) {
  const treasure = run.treasure
  const relic = treasure ? getContent().relics[treasure.relicId] : undefined
  const chest = useRef<HTMLButtonElement>(null)
  const leave = useRef<HTMLButtonElement>(null)
  const d = tokenS('--t-med', 240)
  const { backdrop, leaving, exit } = useEncounterExit(speed)
  const host = HOSTS.tresor
  const opened = treasure?.taken ?? false
  // Relique montrée (fin du retournement) : « Continuer » arrive avec elle ; déjà ouvert au chargement, tout est là.
  const [revealed, setRevealed] = useState(opened)

  useEffect(() => {
    focusEntry(chest.current ?? leave.current)
  }, [])
  const focusOnMount = useCallback((el: HTMLButtonElement | null) => focusEntry(el), [])

  const open = () => {
    if (!relic || opened || leaving) return
    playSfx('draw')
    dispatch({ type: 'takeTreasure' })
  }
  const go = () => {
    playSfx('click')
    exit(() => dispatch({ type: 'leaveTreasure' }))
  }

  return (
    <EncounterScene
      run={run}
      kind="tresor"
      decor={KIND_DECORS.tresor}
      art="coffre"
      speaker={host.speaker}
      name={host.name}
      text={relic ? host.text : EMPTY_TREASURE}
      backdrop={backdrop}
      speed={speed}
      leaving={leaving}
      corner={
        relic ? undefined : (
          <Button ref={leave} variant="primary" onClick={go}>
            Partir
          </Button>
        )
      }
    >
      {relic && treasure ? (
        <>
          <motion.div
            className={styles.relic}
            initial={{ opacity: 0, y: 40, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: d * 2, delay: opened ? 0 : d * 3, ease: [0.3, 1.4, 0.5, 1] }}
          >
            <FlipCard
              flipped={opened}
              duration={d * 2.4}
              onFlipped={() => {
                setRevealed(true)
                playSfx('gold')
              }}
              back={
                <ChoiceCard
                  ref={chest}
                  verso
                  square
                  palette="sombre"
                  art="coffre"
                  artTone="creme"
                  width={RELIC_SIZE}
                  label="Ouvrir le coffre"
                  onPointerEnter={() => playSfx('hover')}
                  onClick={open}
                />
              }
              front={<RelicCard relicId={treasure.relicId} size={RELIC_SIZE} />}
            />
          </motion.div>
          <div className={styles.actions}>
            {revealed ? (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: d }}>
                <Button ref={focusOnMount} size="md" onClick={go}>
                  Continuer
                </Button>
              </motion.div>
            ) : null}
          </div>
        </>
      ) : null}
    </EncounterScene>
  )
}
