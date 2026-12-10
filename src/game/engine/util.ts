// Aides partagées du moteur : contexte de résolution, recherche des combattants, modificateurs.
import { RULES } from '../config'
import { getContent } from '../content'
import { randInt } from '../rng'
import type {
  CardInstance,
  Combatant,
  CombatEvent,
  CombatState,
  EnemyDef,
  EnemyState,
  Modifier,
  ModifierSide,
  PlayerState,
  StatusId,
  Step,
} from '../types'

export const PLAYER = 'player'
export const MAX_TRIGGER_DEPTH = 4
/** Compteurs remis à zéro au début de chaque tour du joueur. */
export const TURN_PREFIX = 'turn:'
export const EXTRA_DRAW_KEY = 'turn:extraDraw'
/** Énergie gagnée pendant la phase ennemie, ajoutée au prochain tour du joueur. */
export const BANKED_ENERGY_KEY = 'energy:banked'
/** Mana gardé par la Réserve à la fin du tour du joueur, ajouté au tour suivant. */
export const RESERVE_ENERGY_KEY = 'energy:reserve'
/** Part du mana du tour en cours venue de la Réserve (lecture seule : simulateur, interface). */
export const RESERVE_TURN_KEY = 'turn:reserve'

/** Contexte d'une résolution : un clone de l'état, modifié sur place, et les événements produits. */
export interface Ctx {
  state: CombatState
  events: CombatEvent[]
  /** Profondeur de déclenchements imbriqués. */
  depth: number
}

export function begin(state: CombatState): Ctx {
  return { state: structuredClone(state), events: [], depth: 0 }
}

/** Fin d'une étape. 'won' / 'lost' est toujours le dernier événement (le vol de vie peut suivre le coup fatal). */
export function done(ctx: Ctx): Step {
  const i = ctx.events.findIndex((e) => e.t === 'won' || e.t === 'lost')
  if (i >= 0 && i < ctx.events.length - 1) ctx.events.push(...ctx.events.splice(i, 1))
  return { state: ctx.state, events: ctx.events }
}

export function unchanged(state: CombatState): Step {
  return { state, events: [] }
}

export function isOver(state: CombatState): boolean {
  return state.phase === 'won' || state.phase === 'lost'
}

export function getCombatant(state: CombatState, uid: string): PlayerState | EnemyState | undefined {
  if (uid === PLAYER) return state.player
  return state.enemies.find((e) => e.uid === uid)
}

export function getEnemy(state: CombatState, uid: string): EnemyState | undefined {
  return state.enemies.find((e) => e.uid === uid)
}

/** Vivant : PV > 0 (et pas encore marqué mort pour un ennemi). */
export function isAlive(state: CombatState, uid: string): boolean {
  if (uid === PLAYER) return state.player.hp > 0
  const e = getEnemy(state, uid)
  return !!e && e.alive && e.hp > 0
}

export function livingEnemies(state: CombatState): EnemyState[] {
  return state.enemies.filter((e) => e.alive && e.hp > 0)
}

/** Source d'un effet de lieu actif : une par effet, pour ses compteurs et son rond du panneau (REGLES §2.10). */
export function placeSourceId(placeId: string, index: number): string {
  return `place:${placeId}:${index}`
}

/** Cible d'une carte ou d'un pouvoir qui vise un ennemi : la cible donnée si elle vit, sinon l'unique ennemi vivant. */
export function chosenTarget(state: CombatState, targetUid: string | undefined): string | undefined {
  if (targetUid && targetUid !== PLAYER && isAlive(state, targetUid)) return targetUid
  const living = livingEnemies(state)
  return living.length === 1 ? living[0].uid : undefined
}

/** Places libres pour une invocation : plafond du plateau et plafond des invocations vivantes. */
export function summonRoom(state: CombatState): number {
  const living = livingEnemies(state)
  const summons = living.filter((e) => e.tier === 'invocation').length
  return Math.max(0, Math.min(RULES.maxEnemies - living.length, RULES.maxSummons - summons))
}

/** Adversaires vivants de la source. */
export function adversaries(state: CombatState, uid: string): string[] {
  if (uid === PLAYER) return livingEnemies(state).map((e) => e.uid)
  return state.player.hp > 0 ? [PLAYER] : []
}

/** Alliés vivants de la source, hors elle-même. */
export function allies(state: CombatState, uid: string): string[] {
  if (uid === PLAYER) return []
  return livingEnemies(state)
    .filter((e) => e.uid !== uid)
    .map((e) => e.uid)
}

export function statusOf(c: Combatant, status: StatusId): number {
  return c.statuses[status] ?? 0
}

export function hpBelowPct(c: Combatant, pct: number): boolean {
  return c.hp * 100 <= pct * c.maxHp
}

/** Le modificateur s'applique-t-il au combattant (côté par défaut : joueur) ? */
export function sideMatches(side: ModifierSide | undefined, uid: string): boolean {
  const s = side ?? 'player'
  return s === 'all' || (s === 'player') === (uid === PLAYER)
}

export type ModifierOf<K extends Modifier['kind']> = Extract<Modifier, { kind: K }>

/** Tous les modificateurs actifs d'un type, toutes sources confondues. */
export function modifiers<K extends Modifier['kind']>(state: CombatState, kind: K): ModifierOf<K>[] {
  const out: ModifierOf<K>[] = []
  for (const src of state.sources) {
    for (const m of src.modifiers) if (m.kind === kind) out.push(m as ModifierOf<K>)
  }
  return out
}

export function enemyDef(defId: string): EnemyDef {
  const def = getContent().enemies[defId]
  if (!def) throw new Error(`moteur : ennemi inconnu « ${defId} »`)
  return def
}

/** Crée un ennemi prêt à combattre (PV tirés dans def.hp), sans intention. */
export function spawnEnemy(state: CombatState, def: EnemyDef, uid: string): EnemyState {
  const hp = randInt(state, def.hp[0], def.hp[1])
  return {
    uid,
    name: def.name,
    hp,
    maxHp: hp,
    block: def.startBlock ?? 0,
    statuses: { ...def.startStatuses },
    side: 'enemy',
    defId: def.id,
    tier: def.tier,
    alive: true,
    leader: !!def.leader,
    phase: -1,
    cursor: 0,
    history: [],
    intent: null,
  }
}

/** Une carte du combat, où qu'elle soit (main, pioche, défausse, éphémères). */
export function findCard(state: CombatState, uid: string): CardInstance | undefined {
  for (const pile of [state.hand, state.drawPile, state.discardPile, state.exhaustPile]) {
    const c = pile.find((x) => x.uid === uid)
    if (c) return c
  }
  return undefined
}

export function isCombatOver(state: CombatState): boolean {
  return isOver(state)
}
