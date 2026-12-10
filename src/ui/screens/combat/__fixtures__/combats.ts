// Combats réels pour les tests de l'écran : vrai contenu, vrai moteur, un joueur automatique très simple.
import '../../../../game/data'
import { canPlayCard, createCombat, livingEnemies, playCard } from '../../../../game/engine'
import { buildSources, newRun } from '../../../../game/run'
import type { CombatSetup, CombatState, HeroId, Step } from '../../../../game/types'
import { endTurnSteps, isOver } from '../flow'

export function startCombat(heroId: HeroId, enemies: string[], seed = 1, extra: Partial<CombatSetup> = {}): CombatState {
  const run = newRun(heroId, seed)
  return createCombat({
    seed,
    heroId,
    hp: run.hp,
    maxHp: run.maxHp,
    maxEnergy: run.maxEnergy,
    deck: run.deck,
    sources: buildSources(run),
    enemies,
    kind: 'combat',
    ...extra,
  }).state
}

export interface Recorded {
  before: CombatState
  step: Step
  kind: 'play' | 'turn'
}

/** Joue un combat entier (cartes payables sur le premier ennemi vivant, puis fin de tour) en notant chaque étape. */
export function recordCombat(state: CombatState, maxTurns = 12): Recorded[] {
  const out: Recorded[] = []
  let s = state
  for (let turn = 0; turn < maxTurns && !isOver(s); turn++) {
    for (let guard = 0; guard < 12 && !isOver(s); guard++) {
      const target = livingEnemies(s)[0]?.uid
      const card = s.hand.find((c) => canPlayCard(s, c.uid, target).ok)
      if (!card) break
      const step = playCard(s, card.uid, target)
      out.push({ before: s, step, kind: 'play' })
      s = step.state
    }
    if (isOver(s)) break
    for (const step of endTurnSteps(s)) {
      out.push({ before: s, step, kind: 'turn' })
      s = step.state
    }
  }
  return out
}

export const SCENARIOS: { hero: HeroId; enemies: string[]; seed: number; placeId?: string }[] = [
  { hero: 'sentinelle', enemies: ['squelette', 'squelette'], seed: 3 },
  { hero: 'ombre', enemies: ['rat', 'gobelin'], seed: 5, placeId: 'foret' },
  { hero: 'traqueuse', enemies: ['necromancien'], seed: 7 },
  { hero: 'heretique', enemies: ['tete-feu', 'hydre', 'tete-glace', 'tete-venin'], seed: 9 },
  { hero: 'sentinelle', enemies: ['reine-araignee'], seed: 11 },
  { hero: 'heretique', enemies: ['cultiste'], seed: 13, placeId: 'volcan' },
]

export function scenarioSteps(): Recorded[] {
  return SCENARIOS.flatMap((sc) => recordCombat(startCombat(sc.hero, sc.enemies, sc.seed, sc.placeId ? { placeId: sc.placeId } : {})))
}
