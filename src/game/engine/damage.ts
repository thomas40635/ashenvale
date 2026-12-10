// Calcul d'un coup d'attaque (§3, 16 étapes) et effets 'damage' (coups multiples, cibles, vol de vie).
import { RULES } from '../config'
import { pick, rand } from '../rng'
import type { Combatant, CombatState, Effect, Element, OnHitStatus } from '../types'
import type { Origin } from './effects'
import { resolveTargets } from './effects'
import { afterHpLoss, heal, healAmount, loseHp, recordDamage } from './life'
import { addStatus, setStatus } from './statuses'
import { fireTriggers } from './triggers'
import {
  type Ctx,
  type ModifierOf,
  PLAYER,
  adversaries,
  allies,
  getCombatant,
  hpBelowPct,
  isAlive,
  isOver,
  modifiers,
  sideMatches,
  statusOf,
} from './util'

export type DamageEffect = Extract<Effect, { kind: 'damage' }>

/** Compteur des PV rendus au joueur par le vol de vie dans ce combat. */
export const LIFESTEAL_KEY = 'lifesteal'

/** Paramètres d'un coup, communs à tous les coups d'un même effet. */
export interface HitSpec {
  amount: number
  element: Element
  pierce: number
  bonusVsBlock: number
  scalePerAlly: number
  onHit?: OnHitStatus
  /** Carte Attaque du joueur : la Rage s'ajoute. */
  rage: boolean
}

export function damageSpec(e: DamageEffect, origin: Origin): HitSpec {
  return {
    amount: e.amount,
    element: e.element ?? origin.element ?? 'physique',
    pierce: e.pierce ?? 0,
    bonusVsBlock: e.bonusVsBlock ?? 0,
    scalePerAlly: e.scalePerAlly ?? 0,
    onHit: e.onHit,
    rage: !!origin.rage,
  }
}

function damageBonusApplies(
  m: ModifierOf<'damageBonus'>,
  src: Combatant,
  tgt: Combatant | null,
  element: Element,
): boolean {
  if (!sideMatches(m.side, src.uid)) return false
  if (m.element && m.element !== element) return false
  if (m.vsStatus && (!tgt || statusOf(tgt, m.vsStatus) <= 0)) return false
  if (m.whenSelfHpBelowPct !== undefined && !hpBelowPct(src, m.whenSelfHpBelowPct)) return false
  if (m.vsTargetHpBelowPct !== undefined && (!tgt || !hpBelowPct(tgt, m.vsTargetHpBelowPct))) return false
  return true
}

/**
 * Étapes 1 à 8 : valeur d'un coup avant coup double, Esquive et armure. Sans aléatoire, sans modifier l'état.
 * Sans cible, les étapes qui dépendent d'elle (bonusVsBlock, Marque, vsStatus, seuil de PV de la cible) sont ignorées.
 */
export function hitAmount(state: CombatState, src: Combatant, tgt: Combatant | null, spec: HitSpec): number {
  let v = spec.amount
  v += statusOf(src, 'force')
  if (spec.rage && src.uid === PLAYER) v += statusOf(src, 'rage')
  for (const m of modifiers(state, 'damageBonus')) if (damageBonusApplies(m, src, tgt, spec.element)) v += m.amount
  if (tgt && tgt.block > 0) v += spec.bonusVsBlock
  v += spec.scalePerAlly * allies(state, src.uid).length
  if (tgt) v += statusOf(tgt, 'marque')
  v -= statusOf(src, 'gel')
  return Math.max(0, v)
}

export function critChance(state: CombatState): number {
  let pct = 0
  for (const m of modifiers(state, 'critChance')) pct += m.pct
  return Math.min(RULES.maxCritPct, pct)
}

/** Un coup complet de la source vers la cible (étapes 1 à 16). Renvoie les PV perdus par le coup lui-même. */
export function performHit(ctx: Ctx, sourceUid: string, targetUid: string, spec: HitSpec): number {
  const s = ctx.state
  const src = getCombatant(s, sourceUid)
  const tgt = getCombatant(s, targetUid)
  if (!src || !tgt) return 0
  let amount = hitAmount(s, src, tgt, spec)
  // 9. Coup double (joueur seulement).
  let crit = false
  if (sourceUid === PLAYER) {
    const chance = critChance(s)
    if (chance > 0 && rand(s) * 100 < chance) {
      amount *= 2
      crit = true
    }
  }
  // 10. Esquive : le coup est annulé, rien d'autre ne se produit.
  const dodge = statusOf(tgt, 'esquive')
  if (dodge > 0) {
    setStatus(ctx, targetUid, 'esquive', dodge - 1)
    ctx.events.push({
      t: 'hit',
      source: sourceUid,
      target: targetUid,
      amount: 0,
      blocked: 0,
      element: spec.element,
      kind: 'attack',
      crit,
      dodged: true,
      hpAfter: tgt.hp,
      blockAfter: tgt.block,
    })
    return 0
  }
  // 11. Armure, perce non consommée.
  const blocked = Math.min(amount, Math.max(0, tgt.block - spec.pierce))
  tgt.block -= blocked
  // 12. Perte de PV.
  const loss = amount - blocked
  const before = tgt.hp
  tgt.hp = Math.max(0, tgt.hp - loss)
  recordDamage(ctx, targetUid, before - tgt.hp)
  ctx.events.push({
    t: 'hit',
    source: sourceUid,
    target: targetUid,
    amount: loss,
    blocked,
    element: spec.element,
    kind: 'attack',
    crit,
    dodged: false,
    hpAfter: tgt.hp,
    blockAfter: tgt.block,
  })
  // 13. Saignement, même si le coup a été absorbé.
  const bleed = statusOf(tgt, 'saignement')
  if (bleed > 0) loseHp(ctx, sourceUid, targetUid, bleed, 'status')
  // 14. Altération à l'impact.
  if (spec.onHit) addStatus(ctx, sourceUid, targetUid, spec.onHit.status, spec.onHit.stacks)
  // 15. Épines.
  const thorns = statusOf(tgt, 'epines')
  if (thorns > 0) loseHp(ctx, targetUid, sourceUid, thorns, 'thorns')
  // 16. Mort de la cible, puis de la source ; changement de phase.
  afterHpLoss(ctx, targetUid)
  if (thorns > 0) afterHpLoss(ctx, sourceUid)
  if (targetUid === PLAYER && sourceUid !== PLAYER && loss > 0 && !isOver(s) && isAlive(s, PLAYER)) {
    fireTriggers(ctx, 'playerHit', { targetUid: sourceUid })
  }
  return loss
}

/** Effet 'damage' : tous ses coups, selon la cible, puis le vol de vie (une fois). */
export function applyDamage(ctx: Ctx, sourceUid: string, e: DamageEffect, origin: Origin): void {
  const s = ctx.state
  const spec = damageSpec(e, origin)
  const hits = Math.max(0, e.hits ?? 1)
  const active = () => !isOver(s) && isAlive(s, sourceUid)
  let lost = 0
  if (e.target === 'randomEnemy') {
    for (let i = 0; i < hits && active(); i++) {
      const pool = adversaries(s, sourceUid)
      if (pool.length === 0) break
      lost += performHit(ctx, sourceUid, pick(s, pool), spec)
    }
  } else if (e.target === 'target' || e.target === 'self') {
    const [t] = resolveTargets(ctx, sourceUid, e.target, origin)
    for (let i = 0; t && i < hits && active() && isAlive(s, t); i++) lost += performHit(ctx, sourceUid, t, spec)
  } else {
    const list = resolveTargets(ctx, sourceUid, e.target, origin)
    for (let i = 0; i < hits && active(); i++) {
      for (const t of list) {
        if (!active()) break
        if (isAlive(s, t)) lost += performHit(ctx, sourceUid, t, spec)
      }
    }
  }
  // Le vol de vie est la fin de l'effet : il s'applique même si ce coup a gagné le combat.
  if (!e.lifesteal || lost <= 0 || s.phase === 'lost' || !isAlive(s, sourceUid)) return
  if (sourceUid !== PLAYER) {
    heal(ctx, sourceUid, e.lifesteal)
    return
  }
  s.counters[LIFESTEAL_KEY] = (s.counters[LIFESTEAL_KEY] ?? 0) + heal(ctx, PLAYER, e.lifesteal, lifestealRoom(s))
}

/** PV que le vol de vie du joueur peut encore rendre dans ce combat (REGLES §6). */
export function lifestealRoom(state: CombatState): number {
  return Math.max(0, RULES.maxLifestealPerCombat - (state.counters[LIFESTEAL_KEY] ?? 0))
}

/** Vol de vie effectif du joueur : bonus de soin compris, dans la limite du plafond par combat. */
export function playerLifesteal(state: CombatState, amount: number): number {
  return Math.min(healAmount(state, PLAYER, amount), lifestealRoom(state))
}
