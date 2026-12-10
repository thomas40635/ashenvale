// Altérations : application (bonus, plafonds) et leurs moments de début et de fin de tour.
import { RULES } from '../config'
import type { CombatState, StatusId } from '../types'
import { afterHpLoss, loseHp } from './life'
import { type Ctx, getCombatant, isAlive, modifiers, sideMatches, statusOf } from './util'

/** Fixe la valeur d'une altération (plancher 0) et émet l'événement si elle change. */
export function setStatus(ctx: Ctx, uid: string, status: StatusId, value: number): void {
  const c = getCombatant(ctx.state, uid)
  if (!c) return
  const before = statusOf(c, status)
  const after = Math.max(0, value)
  if (after === before) return
  if (after === 0) delete c.statuses[status]
  else c.statuses[status] = after
  ctx.events.push({ t: 'status', target: uid, status, delta: after - before, total: after })
}

export function statusCap(status: StatusId): number {
  if (status === 'esquive') return RULES.maxDodgeStacks
  if (status === 'gel') return RULES.maxGelStacks
  if (status === 'fantome') return RULES.maxFantome
  if (status === 'reserve') return RULES.maxReserve
  if (status === 'echo') return RULES.maxEcho
  return RULES.maxStatusStacks
}

/** Cumuls réellement posés par la source : cumuls + bonus 'statusBonus' de son côté. */
export function statusStacks(state: CombatState, sourceUid: string | null, status: StatusId, stacks: number): number {
  if (stacks <= 0 || sourceUid === null) return stacks
  let bonus = 0
  for (const m of modifiers(state, 'statusBonus')) {
    if (m.status === status && sideMatches(m.side, sourceUid)) bonus += m.amount
  }
  return stacks + bonus
}

export function addStatus(ctx: Ctx, sourceUid: string | null, targetUid: string, status: StatusId, stacks: number): void {
  const c = getCombatant(ctx.state, targetUid)
  if (!c || !isAlive(ctx.state, targetUid)) return
  const total = statusStacks(ctx.state, sourceUid, status, stacks)
  setStatus(ctx, targetUid, status, Math.min(statusCap(status), statusOf(c, status) + total))
}

/** Début du tour d'un combattant : armure à 0, Épines et Esquive retirées, Poison. */
export function startOfTurnStatuses(ctx: Ctx, uid: string): void {
  const c = getCombatant(ctx.state, uid)
  if (!c) return
  c.block = 0
  setStatus(ctx, uid, 'epines', 0)
  setStatus(ctx, uid, 'esquive', 0)
  const poison = statusOf(c, 'poison')
  if (poison > 0) {
    loseHp(ctx, uid, uid, poison, 'status', 'poison')
    setStatus(ctx, uid, 'poison', poison - 1)
    afterHpLoss(ctx, uid)
  }
}

/** Fin du tour d'un combattant : Brûlure (perd N, retirée), Saignement −1, Gel −1. */
export function endOfTurnStatuses(ctx: Ctx, uid: string): void {
  const c = getCombatant(ctx.state, uid)
  if (!c) return
  const burn = statusOf(c, 'brulure')
  if (burn > 0) {
    loseHp(ctx, uid, uid, burn, 'status', 'feu')
    setStatus(ctx, uid, 'brulure', 0)
    afterHpLoss(ctx, uid)
    if (!isAlive(ctx.state, uid)) return
  }
  setStatus(ctx, uid, 'saignement', statusOf(c, 'saignement') - 1)
  setStatus(ctx, uid, 'gel', statusOf(c, 'gel') - 1)
}
