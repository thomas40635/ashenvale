// Runs fabriquées pour les tests du réducteur (à utiliser avec le faux moteur de ./engine).
import type { CombatState, HeroId, MapNode, NodeKind, RunAction, RunState } from '../../types'
import { runReducer } from '../reducer'
import { newRun, syncRun } from '../state'

export const node = (id: string, row: number, kind: NodeKind, next: string[], extra: Partial<MapNode> = {}): MapNode => ({
  id,
  row,
  x: 0.5,
  kind,
  next,
  ...extra,
})

/**
 * Carte de trois nœuds : 'a' (le type demandé, rangée 0) → 'b' (combat) → 'boss'.
 * Pour tester le boss : `craft('repos')` puis `run.nodeId = 'b'`.
 */
export function craft(kind: NodeKind, extra: Partial<MapNode> = {}, heroId: HeroId = 'sentinelle', seed = 42): RunState {
  const run = newRun(heroId, seed)
  run.map = {
    act: 1,
    rows: 3,
    nodes: [
      node('a', 0, kind, ['b'], extra),
      node('b', 1, 'combat', ['boss'], { encounterId: 'e1-combat-1', placeId: 'foret' }),
      node('boss', 2, 'boss', [], { encounterId: 'e1-boss-1', placeId: 'ruines' }),
    ],
  }
  return run
}

/** Réduit une action et vérifie qu'elle a été acceptée (nouvel état). */
export function accept(run: RunState, action: RunAction): RunState {
  const next = runReducer(run, action)
  if (next === run) throw new Error(`action refusée : ${JSON.stringify(action)} (écran ${run.screen})`)
  return next
}

/** Termine le combat en cours : combatUpdate puis combatFinish. */
export function endCombat(
  run: RunState,
  result: { phase?: 'won' | 'lost'; hp?: number; xpEarned?: number; stats?: Partial<CombatState['stats']> } = {},
): RunState {
  const combat = run.combat
  if (!combat) throw new Error('aucun combat en cours')
  const updated: CombatState = {
    ...combat,
    phase: result.phase ?? 'won',
    xpEarned: result.xpEarned ?? 0,
    player: { ...combat.player, hp: result.hp ?? combat.player.hp },
    stats: { ...combat.stats, ...result.stats },
  }
  return accept(accept(run, { type: 'combatUpdate', combat: updated }), { type: 'combatFinish' })
}

/** Entre dans un combat du type donné depuis une carte fabriquée. */
export function enterFight(kind: 'combat' | 'elite' | 'boss', heroId: HeroId = 'sentinelle', seed = 42): RunState {
  if (kind === 'boss') {
    const run = craft('repos', {}, heroId, seed)
    run.nodeId = 'b'
    return accept(run, { type: 'selectNode', nodeId: 'boss' })
  }
  const run = craft(kind, { encounterId: `e1-${kind}-1`, placeId: 'foret' }, heroId, seed)
  return accept(run, { type: 'selectNode', nodeId: 'a' })
}

/** Fixe les PV affichés (PV perdus = PV max − PV) : la vérité des PV est hpLost (REGLES §7.14). */
export function setHp(run: RunState, hp: number): RunState {
  run.hpLost = Math.max(0, run.maxHp - hp)
  syncRun(run)
  return run
}
