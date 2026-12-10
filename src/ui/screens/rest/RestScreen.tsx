// Repos, dans le cadre des rencontres (EncounterScene) : le campement en décor, « Repos » au coin haut gauche, le feu
// en haut au centre sur une carte couchée avec sa bulle ; dessous, deux cartes, « Repos » (+N PV) et « Forge ». Le
// repos ramène à la carte en avançant dans le décor ; la forge ouvre la sélection d'une carte.
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { restHealAmount, runCard } from '../../../game/run'
import type { RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Tooltip } from '../../components/Tooltip'
import { Icon } from '../../icons/Icon'
import { ChoiceCard } from '../shared/ChoiceCard'
import { HOSTS, KIND_DECORS } from '../shared/encounter'
import { EncounterScene } from '../shared/EncounterScene'
import { focusEntry, takeReturn } from '../shared/focus'
import { tokenS } from '../shared/motion'
import { useEncounterExit } from '../shared/useEncounterExit'
import styles from './RestScreen.module.css'

export interface RestScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
  /** Vitesse des animations (réglage) : celle du décor. */
  speed?: number
}

/** Largeur des cartes de choix : celle des cartes de la victoire (--card-w-lg). */
const CARD_W = 204

export function RestScreen({ run, dispatch, speed = 1 }: RestScreenProps) {
  const first = useRef<HTMLButtonElement>(null)
  const forgeCard = useRef<HTMLButtonElement>(null)
  const heal = restHealAmount(run)
  // Les cartes forgées en direct par l'arbre (Savoir-faire) ne se forgent pas.
  const canForge = run.deck.some((c) => !runCard(run, c).upgraded)
  const d = tokenS('--t-med', 240)
  const { backdrop, leaving, exit } = useEncounterExit(speed)
  // Retour de la forge annulée : on est déjà au campement, le décor ne rejoue pas son arrivée.
  const [returning] = useState(() => takeReturn('rest') === 'upgrade')
  const appear = returning ? 0 : d * 3
  const host = HOSTS.repos

  // Arrivée : « Repos » ; retour de la forge annulée : « Forge ».
  useEffect(() => {
    focusEntry(returning ? forgeCard.current : first.current)
  }, [returning])

  return (
    <EncounterScene
      run={run}
      kind="repos"
      decor={KIND_DECORS.repos}
      art="feu-de-camp"
      speaker={host.speaker}
      name={host.name}
      text={host.text}
      backdrop={backdrop}
      speed={speed}
      enter={!returning}
      leaving={leaving}
    >
      <div className={styles.choices}>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: d * 1.5, delay: appear }}>
          <ChoiceCard
            ref={first}
            palette="cyan"
            art="lune"
            title="Repos"
            width={CARD_W}
            onPointerEnter={() => playSfx('hover')}
            onClick={() => {
              if (leaving) return
              playSfx('heal')
              exit(() => dispatch({ type: 'rest', choice: 'heal' }))
            }}
          >
            <span className={styles.gain}>
              <Icon name="coeur" className={styles.heart} />
              {`+${heal}`}
              <span className="sr-only"> PV</span>
            </span>
          </ChoiceCard>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: d * 1.5, delay: appear + 0.08 }}
        >
          <Tooltip content={canForge ? null : 'Aucune carte à forger'}>
            <ChoiceCard
              ref={forgeCard}
              palette="sombre"
              art="masse"
              title="Forge"
              width={CARD_W}
              disabled={!canForge}
              onPointerEnter={() => playSfx('hover')}
              onClick={() => {
                if (leaving) return
                playSfx('click')
                dispatch({ type: 'rest', choice: 'forge' })
              }}
            >
              <span className={styles.gain}>
                <span className={styles.plus} aria-hidden="true">
                  +
                </span>
                <span className={styles.forgeText}>Améliorer une carte</span>
              </span>
            </ChoiceCard>
          </Tooltip>
        </motion.div>
      </div>
    </EncounterScene>
  )
}
