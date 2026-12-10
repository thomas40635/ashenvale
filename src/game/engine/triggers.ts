// Déclencheurs (§5.2) : filtres, compteurs everyN / firstPerTurn / limit, sources des effets.
import { ELEMENTAL } from '../types'
import type {
  CombatState,
  Element,
  EnemyState,
  PassiveSource,
  ResolvedCard,
  Trigger,
  TriggerFilter,
  TriggerOn,
} from '../types'
import { applyEffects } from './effects'
import { resolveCard } from './resolve'
import { type Ctx, MAX_TRIGGER_DEPTH, PLAYER, findCard, isAlive, isOver, livingEnemies } from './util'

export interface TriggerInfo {
  /** Carte jouée (cardPlayed) : filtres, élément de 'elementProc'. */
  card?: ResolvedCard
  /** Cible de la carte déclenchante (ou l'attaquant pour 'playerHit'). */
  targetUid?: string
  /** Ennemi mort (enemyDied). */
  enemy?: EnemyState
  /** Passif ignoré : un pouvoir ne réagit pas à sa propre carte. */
  skipSourceId?: string
}

function filterPasses(f: TriggerFilter | undefined, info: TriggerInfo): boolean {
  if (!f) return true
  if (f.cardType && info.card?.type !== f.cardType) return false
  if (f.element && info.card?.element !== f.element) return false
  if (f.elemental && !(info.card && ELEMENTAL.includes(info.card.element))) return false
  if (f.notSummon && info.enemy?.tier === 'invocation') return false
  if (f.notLeader && info.enemy?.leader) return false
  return true
}

export function triggerKey(sourceId: string, index: number): string {
  return `${sourceId}#${index}`
}

/** Applique everyN, firstPerTurn et limit ; met à jour les compteurs. Vrai si le déclencheur part. */
function passesCounters(state: CombatState, key: string, trig: Trigger): boolean {
  const c = state.counters
  const every = trig.filter?.everyN ?? 1
  if (every > 1) {
    const n = (c[`every:${key}`] ?? 0) + 1
    c[`every:${key}`] = n
    if (n % every !== 0) return false
  }
  if (trig.filter?.firstPerTurn && c[`turn:fired:${key}`]) return false
  if (trig.limit !== undefined && (c[`fired:${key}`] ?? 0) >= trig.limit) return false
  c[`fired:${key}`] = (c[`fired:${key}`] ?? 0) + 1
  c[`turn:fired:${key}`] = 1
  return true
}

/** Élément par défaut des effets d'un passif : celui de la carte Pouvoir qui l'a installé, sinon physique. */
function sourceElement(state: CombatState, src: PassiveSource): Element {
  if (src.origin !== 'power' || !src.id.startsWith('power:')) return 'physique'
  const inst = findCard(state, src.id.slice('power:'.length))
  return inst ? resolveCard(inst).element : 'physique'
}

function runTrigger(ctx: Ctx, src: PassiveSource, trig: Trigger, info: TriggerInfo): void {
  const side = trig.side ?? 'player'
  const enemies = livingEnemies(ctx.state).map((e) => e.uid)
  const uids = side === 'player' ? [PLAYER] : side === 'enemies' ? enemies : [PLAYER, ...enemies]
  const element = sourceElement(ctx.state, src)
  // Source neutre : une altération posée par un lieu ne reçoit aucun bonus (§2.10).
  const neutral = src.origin === 'place'
  for (const uid of uids) {
    if (isOver(ctx.state)) return
    if (!isAlive(ctx.state, uid)) continue
    applyEffects(ctx, uid, trig.effects, { card: info.card, targetUid: info.targetUid, randomTarget: true, element, neutral })
  }
}

export function fireTriggers(ctx: Ctx, on: TriggerOn, info: TriggerInfo = {}): void {
  if (ctx.depth >= MAX_TRIGGER_DEPTH) return
  for (const src of ctx.state.sources.slice()) {
    if (src.id === info.skipSourceId) continue
    for (let i = 0; i < src.triggers.length; i++) {
      if (isOver(ctx.state)) return
      const trig = src.triggers[i]
      if (trig.on !== on || !filterPasses(trig.filter, info)) continue
      if (!passesCounters(ctx.state, triggerKey(src.id, i), trig)) continue
      ctx.events.push({ t: 'trigger', sourceId: src.id, name: src.name })
      ctx.depth += 1
      runTrigger(ctx, src, trig, info)
      ctx.depth -= 1
    }
  }
}

/** Progression d'un déclencheur everyN (occurrences comptées depuis le début du combat). */
export function triggerCount(state: CombatState, sourceId: string, index: number): number {
  return state.counters[`every:${triggerKey(sourceId, index)}`] ?? 0
}
