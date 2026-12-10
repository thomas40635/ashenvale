// Événement, dans le cadre des rencontres (EncounterScene) : le décor du lieu, « Événement » au coin haut gauche, le
// personnage ou le lieu rencontré en haut au centre et sa proposition ; en dessous, UN seul dilemme : la carte du choix,
// face cachée (son verso porte le verbe, l'illustration, le gain, le prix et le risque), et la carte « Partir » à sa
// droite. Accepter retourne la carte : son recto montre ce qui est arrivé (gagné, perdu, la suite), tamponné « Réussi »
// ou « Raté » pour un pari ; la carte « Partir » s'en va, la relique ou la carte gagnée arrive à sa place, un niveau
// gagné se tamponne dessous, la bulle donne la réplique, et « Continuer » (« Combattre » si un combat suit) apparaît.
// « Partir » repart aussitôt en avançant dans le décor.
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { getContent } from '../../../game/content'
import { describeCard } from '../../../game/engine'
import {
  eventActionIndex,
  eventChoiceAvailable,
  eventChoiceFace,
  eventChoiceLabel,
  eventResultFace,
  isLeaveChoice,
  levelUpInfo,
  resolvedDeck,
} from '../../../game/run'
import type { ChoiceRow, ResultRow } from '../../../game/run'
import type { RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { CardView } from '../../components/CardView'
import { RelicCard } from '../../components/RelicCard'
import { Tooltip } from '../../components/Tooltip'
import { cx, keepUnits } from '../../components/util'
import { Icon } from '../../icons/Icon'
import { ChoiceCard } from '../shared/ChoiceCard'
import { eventDecor } from '../shared/encounter'
import { EncounterScene } from '../shared/EncounterScene'
import { FlipCard } from '../shared/FlipCard'
import { focusEntry } from '../shared/focus'
import { tokenS } from '../shared/motion'
import { Stamp } from '../shared/Stamp'
import { useEncounterExit } from '../shared/useEncounterExit'
import { RESULT_TAGS, ROW_TAGS, choiceLabel, missingRequirement, resultLabel } from './eventLook'
import styles from './EventScreen.module.css'

/** Largeur des cartes : celle des cartes de la victoire (--card-w-lg). */
const CARD_W = 204

/** Lignes du verso : « Gain », « Prix », « Risque », la probabilité d'un pari à droite (trèfle si la Chance l'a changée). */
function Rows({ rows }: { rows: ChoiceRow[] }) {
  return (
    <span className={styles.rows} aria-hidden="true">
      {rows.map((r) => (
        <span key={r.kind + r.text} className={styles.row} data-kind={r.kind}>
          <span className={styles.tag}>{ROW_TAGS[r.kind]}</span>
          <span className={styles.value}>{keepUnits(r.text)}</span>
          {r.pct !== undefined ? (
            <span className={cx(styles.pct, r.luck && styles.luck)}>
              {r.luck ? <Icon name="effect-chance" className={styles.clover} /> : null}
              {keepUnits(`${r.pct} %`)}
            </span>
          ) : null}
        </span>
      ))}
    </span>
  )
}

/** Lignes du recto : « Gagné », « Perdu », « Suite ». */
function Results({ rows }: { rows: ResultRow[] }) {
  return (
    <span className={styles.rows} aria-hidden="true">
      {rows.map((r) => (
        <span key={r.kind + r.text} className={styles.row} data-kind={r.kind}>
          <span className={styles.tag}>{RESULT_TAGS[r.kind]}</span>
          <span className={styles.value}>{keepUnits(r.text)}</span>
        </span>
      ))}
    </span>
  )
}

export interface EventScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
  /** Vitesse des animations (réglage) : celle du décor. */
  speed?: number
}

export function EventScreen({ run, dispatch, speed = 1 }: EventScreenProps) {
  const state = run.event
  const def = state ? getContent().events[state.eventId] : undefined
  const root = useRef<HTMLDivElement>(null)
  const chosen = state?.chosen ?? null
  const d = tokenS('--t-med', 240)
  const flipD = d * 2.4
  const sayId = useId()
  const { backdrop, leaving, exit } = useEncounterExit(speed)
  // Retour d'une sélection de cartes ouverte par le choix : le décor est déjà là, la carte déjà retournée.
  const [back] = useState(() => chosen !== null)
  // Recto montré : la réplique, le gain posé à droite et « Continuer » arrivent avec lui.
  const [revealed, setRevealed] = useState(back)
  // Cartes gagnées ou forgées par le choix, telles qu'elles sont dans le deck (forge, transformation de l'arbre).
  const gainedCards = useMemo(() => {
    const uids = run.event?.cards ?? []
    if (!uids.length) return []
    const byUid = new Map(resolvedDeck(run).map((c) => [c.uid, c]))
    return uids.flatMap((uid) => {
      const card = byUid.get(uid)
      return card ? [{ card, text: describeCard(card) }] : []
    })
  }, [run])

  useEffect(() => {
    focusEntry(root.current?.querySelector<HTMLElement>('button:not([aria-disabled])'))
  }, [])
  // « Continuer » arrive avec le résultat : il prend le focus à son apparition.
  const focusOnMount = useCallback((el: HTMLButtonElement | null) => focusEntry(el), [])

  // Recto montré : l'issue d'un pari se fait entendre avec son tampon.
  const won = state?.won
  const onFlipped = useCallback(() => {
    setRevealed(true)
    playSfx(won === undefined ? 'select' : won ? 'lucky' : 'hit')
  }, [won])

  if (!state || !def) return null
  const actionIndex = eventActionIndex(def)
  const choice = def.choices[actionIndex]
  const leaveOk = chosen === null && def.choices.some((c, i) => isLeaveChoice(c) && eventChoiceAvailable(run, i))
  const blocked = chosen === null && def.choices.every((_, i) => !eventChoiceAvailable(run, i))
  const flipped = chosen !== null && chosen === actionIndex
  const done = (chosen !== null && revealed) || blocked
  const said = done && state.result ? state.result : def.text
  const relics = state.relics ?? []
  const gains = flipped && (relics.length > 0 || gainedCards.length > 0)

  const go = () => {
    playSfx('click')
    exit(() => dispatch({ type: 'eventContinue' }))
  }

  let card = null
  if (choice) {
    const rows = eventChoiceFace(run, state.eventId, actionIndex)
    const ok = chosen === null && eventChoiceAvailable(run, actionIndex)
    const why = chosen === null && !ok ? missingRequirement(choice, run) : null
    const title = eventChoiceLabel(run, state.eventId, actionIndex)
    const result = eventResultFace(run)
    card = (
      <motion.div
        key="choix"
        layout
        className={styles.slot}
        initial={{ opacity: 0, y: 40, rotate: -3 }}
        animate={{ opacity: 1, y: 0, rotate: flipped ? 0 : -1 }}
        transition={{ duration: d * 1.6, delay: back || chosen !== null ? 0 : d * 3, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <FlipCard
          flipped={flipped}
          duration={flipD}
          onFlipped={onFlipped}
          back={
            <Tooltip content={why} className={styles.tipAnchor}>
              <ChoiceCard
                verso
                palette="sombre"
                art={choice.art ?? def.art}
                title={title}
                width={CARD_W}
                className={styles.onDark}
                label={choiceLabel(title, rows, why)}
                disabled={!ok}
                onPointerEnter={() => {
                  if (ok) playSfx('hover')
                }}
                onClick={() => {
                  if (!ok || leaving) return
                  playSfx('draw')
                  dispatch({ type: 'eventChoice', index: actionIndex })
                }}
              >
                <Rows rows={rows} />
              </ChoiceCard>
            </Tooltip>
          }
          front={
            <div role="img" aria-label={resultLabel(title, result, state.won)}>
              <ChoiceCard palette="creme" art={choice.art ?? def.art} title={title} width={CARD_W}>
                <Results rows={result} />
              </ChoiceCard>
            </div>
          }
        />
        {revealed && flipped && state.won !== undefined ? (
          <span className={styles.verdict}>
            <Stamp as="p" size="md" tone={state.won ? 'cyan' : 'rouge'} className={styles.verdictStamp}>
              {state.won ? 'Réussi' : 'Raté'}
            </Stamp>
          </span>
        ) : null}
      </motion.div>
    )
  }

  return (
    <EncounterScene
      rootRef={root}
      run={run}
      kind="evenement"
      decor={eventDecor(state.eventId)}
      art={def.art}
      speaker={def.speaker ?? 'lieu'}
      name={def.title}
      text={said}
      sayId={sayId}
      backdrop={backdrop}
      speed={speed}
      enter={!back}
      leaving={leaving}
    >
      <div className={styles.cards}>
        {card}
        <AnimatePresence initial={false} mode="popLayout">
          {/* « Partir », à droite du choix : un dos de carte à l'œil, qui repart aussitôt. */}
          {leaveOk ? (
            <motion.div
              key="partir"
              layout
              className={styles.slot}
              initial={{ opacity: 0, y: 40, rotate: 3 }}
              animate={{ opacity: 1, y: 0, rotate: 1 }}
              exit={{ opacity: 0, x: 60, rotate: 6, transition: { duration: d * 1.2 } }}
              transition={{ duration: d * 1.6, delay: back ? 0 : d * 3 + 0.08, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <ChoiceCard
                verso
                palette="sombre"
                title="Partir"
                width={CARD_W}
                label="Partir"
                onPointerEnter={() => playSfx('hover')}
                onClick={() => {
                  if (!leaving) go()
                }}
              />
            </motion.div>
          ) : null}
          {/* Place tenue pendant le retournement : la carte choisie ne bouge pas, le gain vient à droite. */}
          {gains && !revealed ? <div key="place" className={styles.placeholder} aria-hidden="true" /> : null}
          {/* Relique gagnée : sa carte carrée arrive à droite de la carte retournée. */}
          {revealed
            ? relics.map((id, i) => (
                <motion.div
                  key={`relique-${id}`}
                  layout
                  className={styles.gained}
                  initial={{ opacity: 0, y: 30, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: d * 1.6, delay: i * 0.1, ease: [0.3, 1.4, 0.5, 1] }}
                >
                  <RelicCard relicId={id} size={CARD_W} />
                </motion.div>
              ))
            : null}
          {/* Carte gagnée (ou forgée au hasard) : elle arrive à droite, telle qu'elle entre dans le deck. */}
          {revealed
            ? gainedCards.map(({ card: c, text }, i) => (
                <motion.div
                  key={`carte-${c.uid}`}
                  layout
                  className={styles.gained}
                  initial={{ opacity: 0, y: 30, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: d * 1.6, delay: (relics.length + i) * 0.1, ease: [0.3, 1.4, 0.5, 1] }}
                >
                  <CardView card={c} text={text} cost={c.cost} size="lg" />
                </motion.div>
              ))
            : null}
        </AnimatePresence>
      </div>

      <div className={styles.actions}>
        {done ? <ResultActions run={run} delay={d} sayId={sayId} fight={Boolean(state.fight)} onGo={go} focus={focusOnMount} /> : null}
      </div>
    </EncounterScene>
  )
}

/** Sous le résultat : le niveau gagné tamponné (ses points sont déjà versés), puis « Continuer » ou « Combattre ». */
function ResultActions({
  run,
  delay,
  sayId,
  fight,
  onGo,
  focus,
}: {
  run: RunState
  delay: number
  sayId: string
  fight: boolean
  onGo: () => void
  focus: (el: HTMLButtonElement | null) => void
}) {
  const level = run.event?.chosen !== null ? levelUpInfo(run) : null
  return (
    <>
      {level && level.levels > 0 ? (
        <Stamp as="p" size="sm" tone="cyan" delay={delay} className={styles.level}>
          {`Niveau ${level.level}`}
        </Stamp>
      ) : null}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: delay }}>
        <Button ref={focus} size="md" aria-describedby={sayId} onClick={onGo}>
          {fight ? 'Combattre' : 'Continuer'}
        </Button>
      </motion.div>
    </>
  )
}
