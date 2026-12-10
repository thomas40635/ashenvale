// Pilotage par étapes (pur, testé) : la fin de tour se découpe en étapes animées une à une
// (fin du tour du joueur, chaque ennemi, début du tour suivant). Le même enchaînement que endTurn du moteur.
import { endPlayerTurn, enemyActionOrder, resolveEnemyTurn, startPlayerTurn } from '../../../game/engine'
import type { CombatState, Step } from '../../../game/types'

export interface FlowStep extends Step {
  /** Ennemi qui agit pendant cette étape. */
  actor?: string
}

/** États sauvegardables : jamais au milieu de la phase ennemie (une reprise repart du dernier tour du joueur). */
export function shouldPersist(state: CombatState): boolean {
  return state.phase === 'player' || state.phase === 'won' || state.phase === 'lost'
}

export function isOver(state: CombatState): boolean {
  return state.phase === 'won' || state.phase === 'lost'
}

/** Phase ennemie depuis un état en phase 'enemy' : chaque ennemi agit, puis le tour du joueur s'ouvre. */
export function* enemySteps(state: CombatState): Generator<FlowStep> {
  if (state.phase !== 'enemy') return
  let s = state
  for (const uid of enemyActionOrder(s)) {
    if (s.phase !== 'enemy') return
    const step = resolveEnemyTurn(s, uid)
    s = step.state
    if (step.events.length > 0) yield { ...step, actor: uid }
  }
  if (s.phase !== 'enemy') return
  const next = startPlayerTurn(s)
  if (next.state !== s) yield next
}

/** Fin de tour complète : rien si le joueur ne peut pas finir son tour (mauvaise phase). */
export function* endTurnSteps(state: CombatState): Generator<FlowStep> {
  const first = endPlayerTurn(state)
  if (first.state === state) return
  yield first
  yield* enemySteps(first.state)
}

/**
 * Reprise au montage. Une ancienne sauvegarde en phase 'enemy' (faite avant cette version) ne dit pas quels
 * ennemis ont déjà agi : on rejoue la phase ennemie entière depuis cet état, comme juste après la fin du tour
 * du joueur, puis le tour suivant s'ouvre. Rien à reprendre dans les autres phases.
 */
export function resumeSteps(state: CombatState): Generator<FlowStep> {
  return enemySteps(state)
}
