// Cœur du pilotage, sans React (testé) : jouer une étape événement par événement, enchaîner les étapes,
// sauvegarder aux bons moments, finir le combat.
import type { CombatState } from '../../../game/types'
import { isOver, shouldPersist } from './flow'
import type { FlowStep } from './flow'
import type { StepPlan, TimedEvent } from './timeline'

export interface Clock {
  wait: (ms: number) => Promise<void>
  /** Faux après le démontage : la séquence s'arrête au réveil suivant. */
  alive: () => boolean
}

/** Joue les événements d'un plan à leur instant, puis attend la fin de l'étape. Faux si interrompu. */
export async function playPlan(plan: StepPlan, clock: Clock, onEvent: (item: TimedEvent) => void): Promise<boolean> {
  let t = 0
  for (const item of plan.items) {
    if (item.at > t) {
      await clock.wait(item.at - t)
      t = item.at
    }
    if (!clock.alive()) return false
    onEvent(item)
  }
  if (plan.total > t) await clock.wait(plan.total - t)
  return clock.alive()
}

export interface SequenceHooks {
  /** Anime une étape (résout à la fin de son animation). Faux si interrompue. */
  animate: (step: FlowStep) => Promise<boolean>
  persist: (state: CombatState) => void
  finish: (state: CombatState) => Promise<void>
  /** Pause après l'action d'un ennemi. */
  enemyPause: () => number
}

export type SequenceEnd = 'done' | 'finished' | 'aborted'

/**
 * Enchaîne les étapes : chacune est animée, puis sauvegardée si son état le permet (jamais au milieu de la
 * phase ennemie). Victoire ou défaite : fin du combat, la séquence s'arrête là.
 */
export async function playSequence(steps: Iterable<FlowStep>, hooks: SequenceHooks, clock: Clock): Promise<SequenceEnd> {
  for (const step of steps) {
    if (!clock.alive()) return 'aborted'
    if (!(await hooks.animate(step))) return 'aborted'
    if (shouldPersist(step.state)) hooks.persist(step.state)
    if (isOver(step.state)) {
      await hooks.finish(step.state)
      return 'finished'
    }
    if (step.actor) await clock.wait(hooks.enemyPause())
  }
  return clock.alive() ? 'done' : 'aborted'
}
