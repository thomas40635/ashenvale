// Récompense : « VICTOIRE », or et relique (carte carrée, butin d'élite), XP qui se remplit, trois cartes à choisir (quatre sur un coup de chance :
// la dernière porte le trèfle) ou « Passer ». Un niveau gagné se tamponne à droite de la barre d'XP quand elle le
// franchit, avec l'accès à l'arbre : plus d'écran de niveau à passer ensuite, le choix d'une carte ramène à la carte.
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { xpProgress } from '../../../game/run'
import type { RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { CardView } from '../../components/CardView'
import { RelicCard } from '../../components/RelicCard'
import { LUCKY_TIPS } from '../../components/labels'
import { XpBar } from '../../components/XpBar'
import { useFx } from '../../fx'
import { TreeButton } from '../tree/TreeAccess'
import { offerFace } from '../shared/cards'
import { focusEntry } from '../shared/focus'
import { Gold } from '../shared/Gold'
import { isReducedMotion, tokenMs, tokenS } from '../shared/motion'
import { Stamp } from '../shared/Stamp'
import { luckyChoice } from './rewardLook'
import { xpBefore, xpSteps } from './xpTrack'
import styles from './RewardScreen.module.css'

/** Côté de la carte de relique du butin, en px : plus petite que les cartes à choisir, qu'elle ne doit pas éclipser. */
const RELIC_SIZE = 150

export interface RewardScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
  /** Ouvre l'arbre par-dessus l'écran (proposé quand un niveau est gagné). */
  onTree?: () => void
  /** Points d'arbre à dépenser (pastille du bouton). */
  treePoints?: number
}

/** Étapes de la barre d'XP, jouées l'une après l'autre ; éclat à chaque niveau gagné. */
function useXpSteps(run: RunState, gained: number) {
  const fx = useFx()
  const fxRef = useRef(fx)
  useEffect(() => {
    fxRef.current = fx
  })
  const steps = useMemo(() => xpSteps(xpBefore(run, gained), xpProgress(run)), [run, gained])
  const reduced = isReducedMotion()
  const [index, setIndex] = useState(reduced ? steps.length : -1)
  const [burst, setBurst] = useState(0)

  useEffect(() => {
    if (reduced) return
    const timers: number[] = []
    const beat = tokenMs('--t-slow', 480)
    const start = beat * 1.4
    steps.forEach((_, i) => {
      timers.push(
        window.setTimeout(() => {
          setIndex(i)
          if (i > 0) {
            setBurst((b) => b + 1)
            playSfx('levelUp')
            fxRef.current.flash('level')
          } else if (gained > 0) playSfx('xp')
        }, start + i * beat * 1.3),
      )
    })
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [steps, reduced, gained])

  const start = xpBefore(run, gained)
  const shown = index < 0 ? start : steps[Math.min(index, steps.length - 1)]
  return { shown, burst, start }
}

export function RewardScreen({ run, dispatch, onTree, treePoints = 0 }: RewardScreenProps) {
  const reward = run.reward
  const choices = useMemo(() => (reward?.cardChoices ?? []).map((id) => offerFace(id, 'recompense')), [reward])
  const xp = useXpSteps(run, reward?.xp ?? 0)
  const firstCard = useRef<HTMLDivElement>(null)
  const skip = useRef<HTMLButtonElement>(null)
  const d = tokenS('--t-med', 240)

  const gotGold = (reward?.gold ?? 0) > 0
  useEffect(() => {
    playSfx('victory')
    if (gotGold) playSfx('gold')
    focusEntry(firstCard.current ?? skip.current)
  }, [gotGold])

  if (!reward) return null
  const pick = (cardId: string | null) => {
    playSfx(cardId ? 'select' : 'click')
    dispatch({ type: 'pickCardReward', cardId })
  }

  return (
    <div className={styles.screen}>
      <Stamp size="lg">Victoire</Stamp>

      <motion.div
        className={styles.loot}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: d, delay: d * 1.4 }}
      >
        {reward.gold > 0 ? (
          <span className={styles.chip}>
            <Gold amount={reward.gold} gain size="lg" />
          </span>
        ) : null}
        {reward.relicId ? <RelicCard relicId={reward.relicId} size={RELIC_SIZE} /> : null}
      </motion.div>

      <motion.div
        className={styles.xp}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: d, delay: d * 2 }}
      >
        {reward.xp > 0 ? <span className={styles.xpGain}>{`+${reward.xp}`}</span> : null}
        <span className={styles.xpBar}>
          <XpBar key={xp.shown.level} level={xp.shown.level} xp={xp.shown.xp} toNext={xp.shown.toNext} />
          {xp.burst > 0 ? <span key={xp.burst} className={styles.burst} aria-hidden="true" /> : null}
        </span>
        {/* Niveau franchi par la barre : tampon et accès à l'arbre, posés à droite sans rien déplacer. */}
        {xp.shown.level > xp.start.level ? (
          <span className={styles.level}>
            <Stamp key={xp.shown.level} as="p" size="sm" tone="cyan" className={styles.levelStamp}>
              {`Niveau ${xp.shown.level}`}
            </Stamp>
            {onTree ? (
              <TreeButton
                size="sm"
                variant="ghost"
                points={treePoints}
                onClick={() => {
                  playSfx('click')
                  onTree()
                }}
              />
            ) : null}
          </span>
        ) : null}
      </motion.div>

      <div className={styles.cards}>
        {choices.map(({ card, text }, i) => {
          // Éventail centré, quel que soit le nombre de cartes (3, ou 4 sur un coup de chance).
          const offset = i - (choices.length - 1) / 2
          return (
            <motion.div
              key={card.defId}
              initial={{ opacity: 0, y: 40, rotate: offset * 4 }}
              animate={{ opacity: 1, y: 0, rotate: offset * 1.5 }}
              transition={{ duration: d * 1.6, delay: d * 2.4 + i * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <CardView
                ref={i === 0 ? firstCard : undefined}
                card={card}
                text={text}
                cost={card.cost}
                size="lg"
                interactive
                lucky={luckyChoice(reward, i)}
                luckyTip={LUCKY_TIPS.reward}
                onPointerEnter={() => playSfx('hover')}
                onClick={() => pick(card.defId)}
              />
            </motion.div>
          )
        })}
      </div>

      <Button ref={skip} variant="ghost" size="sm" className={styles.skip} onClick={() => pick(null)}>
        {choices.length ? 'Passer' : 'Continuer'}
      </Button>
    </div>
  )
}
