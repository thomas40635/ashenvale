// Pilote des étapes : chaque action appelle le moteur, récupère des étapes et les anime une à une.
// L'état affiché suit les événements au moment où ils sont mis en scène, puis devient l'état final de l'étape.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
// usePower du moteur n'est pas un crochet React : renommé pour la lecture (et pour la règle des crochets).
import { playCard, usePower as applyPower } from '../../../game/engine'
import type { CombatEvent, CombatState } from '../../../game/types'
import type { CueContext } from './cues'
import { endTurnSteps, isOver, resumeSteps } from './flow'
import type { FlowStep } from './flow'
import { applyEvent } from './patch'
import { playPlan, playSequence } from './sequence'
import type { Clock, SequenceEnd } from './sequence'
import { planStep, scaled } from './timeline'
import type { Pace, Tempo } from './timeline'

export interface DirectorHooks {
  /** Avant d'appliquer l'événement : la carte jouée est encore dans la main (mesures, raison de sortie). */
  before: (ev: CombatEvent, view: CombatState, ctx: CueContext, final: CombatState) => void
  /** Après l'avoir appliqué : effets, sons, états visuels. */
  after: (ev: CombatEvent, view: CombatState, ctx: CueContext, final: CombatState) => void
  /** Fin d'une étape (annonce, nettoyage). */
  stepEnd: (step: FlowStep) => void
  /** État sauvegardable atteint (tour du joueur, victoire, défaite). */
  persist: (state: CombatState) => void
  /** Combat terminé : tampon, puis fin. */
  finish: (state: CombatState, wait: (ms: number) => Promise<void>) => Promise<void>
}

export interface Director {
  view: CombatState
  /** Animations en cours : tout est bloqué sauf le survol. */
  busy: boolean
  /** Même chose, lu à l'instant (l'état React suit au rendu suivant). */
  isBusy: () => boolean
  /** État réel (celui du moteur) : seule base des actions. */
  real: RefObject<CombatState>
  play: (uid: string, target?: string) => boolean
  /** Utilise le pouvoir de l'emplacement `slot` (indice dans CombatState.powers) ; faux s'il est refusé. */
  power: (slot: number, target?: string) => boolean
  endTurn: () => boolean
}

export function useDirector(initial: CombatState, hooks: RefObject<DirectorHooks>, tempo: RefObject<Tempo>, pace: RefObject<Pace>): Director {
  const [view, setView] = useState(initial)
  const viewRef = useRef(initial)
  const real = useRef(initial)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const alive = useRef(true)
  const started = useRef(false)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Les minuteries ne sont jamais annulées : au démontage, la séquence s'arrête d'elle-même au réveil suivant.
  const wait = useCallback((ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(0, ms))), [])

  const show = useCallback((s: CombatState) => {
    viewRef.current = s
    setView(s)
  }, [])

  const clock = useRef<Clock>({ wait, alive: () => alive.current })

  const animate = useCallback(
    async (step: FlowStep) => {
      const plan = planStep(step.events, pace.current, tempo.current)
      const ok = await playPlan(plan, clock.current, (item) => {
        const ctx: CueContext = { events: step.events, index: item.index, reduced: tempo.current.reduced, playerUid: step.state.player.uid }
        hooks.current.before(item.event, viewRef.current, ctx, step.state)
        show(applyEvent(viewRef.current, item.event, step.state))
        hooks.current.after(item.event, viewRef.current, ctx, step.state)
      })
      if (!ok) return false
      real.current = step.state
      show(step.state)
      hooks.current.stepEnd(step)
      return true
    },
    [hooks, pace, show, tempo],
  )

  const run = useCallback(
    async (steps: Iterable<FlowStep>) => {
      busyRef.current = true
      setBusy(true)
      let end: SequenceEnd = 'aborted'
      try {
        end = await playSequence(
          steps,
          {
            animate,
            persist: (s) => hooks.current.persist(s),
            finish: (s) => hooks.current.finish(s, wait),
            enemyPause: () => scaled(pace.current.enemyGap, tempo.current),
          },
          clock.current,
        )
      } finally {
        // Après la fin du combat, la table reste bloquée jusqu'au changement d'écran.
        if (end !== 'finished') {
          busyRef.current = false
          if (alive.current) setBusy(false)
        }
      }
    },
    [animate, hooks, pace, tempo, wait],
  )

  // Reprise au montage : ancienne sauvegarde en phase ennemie, ou combat déjà fini (tampon puis fin).
  useEffect(() => {
    if (started.current) return
    started.current = true
    const s = real.current
    if (s.phase === 'enemy') void run(resumeSteps(s))
    else if (isOver(s)) void run([{ state: s, events: [] }])
  }, [run])

  const play = useCallback(
    (uid: string, target?: string) => {
      if (busyRef.current) return false
      const step = playCard(real.current, uid, target)
      if (step.events.length === 0) return false
      void run([step])
      return true
    },
    [run],
  )

  const power = useCallback(
    (slot: number, target?: string) => {
      if (busyRef.current) return false
      const step = applyPower(real.current, slot, target)
      if (step.events.length === 0) return false
      void run([step])
      return true
    },
    [run],
  )

  const endTurn = useCallback(() => {
    if (busyRef.current || real.current.phase !== 'player') return false
    void run(endTurnSteps(real.current))
    return true
  }, [run])

  const isBusy = useCallback(() => busyRef.current, [])

  return { view, busy, isBusy, real, play, power, endTurn }
}
