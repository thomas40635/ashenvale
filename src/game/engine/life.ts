// Points de vie : pertes directes, soins, mort, victoire et défaite.
import type { CombatState, Element, HitKind } from '../types'
import { checkPhase } from './intents'
import { fireTriggers } from './triggers'
import { type Ctx, PLAYER, getCombatant, getEnemy, isAlive, isOver, livingEnemies, modifiers, sideMatches } from './util'

export function recordDamage(ctx: Ctx, targetUid: string, lost: number): void {
  if (lost <= 0) return
  if (targetUid === PLAYER) ctx.state.stats.damageTaken += lost
  else ctx.state.stats.damageDealt += lost
}

/** Perte de PV qui ignore armure, Esquive et modificateurs (Poison, Brûlure, Saignement, Épines, loseHp). */
export function loseHp(
  ctx: Ctx,
  sourceUid: string,
  targetUid: string,
  amount: number,
  kind: HitKind,
  element: Element = 'physique',
): number {
  const t = getCombatant(ctx.state, targetUid)
  if (!t || amount <= 0 || !isAlive(ctx.state, targetUid)) return 0
  const before = t.hp
  t.hp = Math.max(0, t.hp - amount)
  recordDamage(ctx, targetUid, before - t.hp)
  ctx.events.push({
    t: 'hit',
    source: sourceUid,
    target: targetUid,
    amount,
    blocked: 0,
    element,
    kind,
    crit: false,
    dodged: false,
    hpAfter: t.hp,
    blockAfter: t.block,
  })
  return amount
}

/** Soins modifiés par les 'healPct' du côté de la cible, arrondis bas, plafonnés aux PV max. */
export function healAmount(state: CombatState, targetUid: string, amount: number): number {
  let pct = 0
  for (const m of modifiers(state, 'healPct')) if (sideMatches(m.side, targetUid)) pct += m.pct
  return Math.floor(amount * (1 + pct / 100))
}

/** Soigne (au plus `cap` PV après modificateurs) et renvoie les PV rendus. */
export function heal(ctx: Ctx, targetUid: string, amount: number, cap = Infinity): number {
  const t = getCombatant(ctx.state, targetUid)
  if (!t || amount <= 0 || !isAlive(ctx.state, targetUid)) return 0
  const gained = Math.min(healAmount(ctx.state, targetUid, amount), t.maxHp - t.hp, cap)
  if (gained <= 0) return 0
  t.hp += gained
  ctx.events.push({ t: 'heal', target: targetUid, amount: gained, hpAfter: t.hp })
  return gained
}

export function checkVictory(ctx: Ctx): void {
  if (isOver(ctx.state) || livingEnemies(ctx.state).length > 0) return
  ctx.state.phase = 'won'
  ctx.events.push({ t: 'won' })
}

/** Mort éventuelle (§2.7) : chef qui emporte ses invocations, déclencheurs 'enemyDied', victoire ou défaite. */
export function checkDeath(ctx: Ctx, uid: string): void {
  const s = ctx.state
  if (uid === PLAYER) {
    if (s.player.hp > 0 || isOver(s)) return
    ctx.events.push({ t: 'death', uid: PLAYER })
    s.phase = 'lost'
    ctx.events.push({ t: 'lost' })
    return
  }
  const e = getEnemy(s, uid)
  if (!e || !e.alive || e.hp > 0) return
  e.alive = false
  ctx.events.push({ t: 'death', uid })
  const dead = [e]
  if (e.leader) {
    for (const o of s.enemies) {
      if (!o.alive || o.tier !== 'invocation') continue
      o.alive = false
      o.hp = 0
      ctx.events.push({ t: 'death', uid: o.uid })
      dead.push(o)
    }
  }
  for (const d of dead) fireTriggers(ctx, 'enemyDied', { enemy: d })
  checkVictory(ctx)
}

/** À appeler après chaque perte de PV : mort, sinon changement de phase d'un ennemi. */
export function afterHpLoss(ctx: Ctx, uid: string): void {
  checkDeath(ctx, uid)
  if (uid !== PLAYER && isAlive(ctx.state, uid) && !isOver(ctx.state)) checkPhase(ctx, uid)
}
