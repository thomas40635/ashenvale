// Pouvoirs du héros (REGLES §2.8) : hors deck, un coût en mana et un délai. Un pouvoir n'est pas une carte : aucun
// déclencheur cardPlayed, ni Rage ni Fantôme, ni costDelta, ni compteur everyN ; il ne compte pas dans les cartes jouées.
import { RULES } from '../config'
import { getContent } from '../content'
import type { CombatState, Effect, HeroPowerDef, PowerCheck, PowerState, ResolvedPower, Step } from '../types'
import { applyEffects } from './effects'
import { statusCap } from './statuses'
import {
  type Ctx,
  PLAYER,
  begin,
  chosenTarget,
  done,
  getCombatant,
  livingEnemies,
  statusOf,
  unchanged,
} from './util'

function powerDef(id: string): HeroPowerDef {
  const def = getContent().powers?.[id]
  if (!def) throw new Error(`moteur : pouvoir inconnu « ${id} »`)
  return def
}

/** Pouvoir effectif : définition + amélioration (coût, délai de base, effets). */
export function resolvePower(id: string, upgraded: boolean): ResolvedPower {
  const { upgrade, ...base } = structuredClone(powerDef(id))
  if (!upgraded) return { ...base, upgraded }
  return {
    ...base,
    upgraded,
    cost: upgrade.cost ?? base.cost,
    cooldown: upgrade.cooldown ?? base.cooldown,
    effects: upgrade.effects ?? base.effects,
  }
}

/** Pouvoir équipé au début du combat : délai effectif (jamais sous RULES.minPowerCooldown), prêt (wait 0). */
export function equipPower(p: { id: string; upgraded: boolean }, cooldownDelta = 0): PowerState {
  const r = resolvePower(p.id, p.upgraded)
  return { id: p.id, upgraded: p.upgraded, cooldown: Math.max(RULES.minPowerCooldown, r.cooldown + cooldownDelta), wait: 0 }
}

function slotPower(state: CombatState, slot: number): { power: PowerState; def: ResolvedPower } | undefined {
  const power = state.powers[slot]
  if (!power || !getContent().powers?.[power.id]) return undefined
  return { power, def: resolvePower(power.id, power.upgraded) }
}

/** Cible effective d'un pouvoir : pour un pouvoir qui vise un ennemi, la cible donnée si elle vit, sinon l'unique ennemi. */
function powerTarget(state: CombatState, def: ResolvedPower, targetUid: string | undefined): string | undefined {
  return def.target === 'enemy' ? chosenTarget(state, targetUid) : undefined
}

/** L'effet a-t-il une prise ? Sans prise, le pouvoir est refusé ('nothing') pour ne pas gâcher son délai. */
function hasHold(state: CombatState, e: Effect, targetUid: string | undefined): boolean {
  const player = state.player
  const target = targetUid ? getCombatant(state, targetUid) : undefined
  switch (e.kind) {
    case 'multiplyStatus': {
      const cur = statusOf(player, e.status)
      return cur > 0 && Math.min(statusCap(e.status), Math.floor(cur * e.factor)) !== cur
    }
    case 'blockToDamage':
      return player.block + (e.bonus ?? 0) > 0 && !!target
    case 'spreadStatus': {
      if (!target) return false
      const others = livingEnemies(state).filter((o) => o.uid !== target.uid)
      return e.statuses.some((status) => {
        const n = Math.floor(statusOf(target, status) * (e.ratio ?? 1))
        return n > 0 && others.some((o) => statusOf(o, status) < statusCap(status))
      })
    }
    case 'recall': {
      const cards = getContent().cards
      return state.hand.length < RULES.maxHandSize && state.discardPile.some((c) => cards[c.defId]?.type === e.cardType)
    }
    case 'detonate':
      return !!target && statusOf(target, e.status) > 0
    case 'status':
      // Fantôme, Réserve, Écho : refus au plafond (Écho déjà en attente).
      if (e.target === 'self') return statusOf(player, e.status) < statusCap(e.status)
      return e.target !== 'target' || !!target
    case 'damage':
      return e.target !== 'target' || !!target
    case 'resetPowers':
      return state.powers.some((p) => p.wait > 0)
    default:
      return true
  }
}

/** Vrai si le pouvoir vise un ennemi et que plusieurs ennemis vivent (le joueur doit choisir). */
export function powerNeedsTarget(state: CombatState, slot: number): boolean {
  const p = slotPower(state, slot)
  return !!p && p.def.target === 'enemy' && livingEnemies(state).length > 1
}

/** Vrai si un de ses effets a une prise maintenant (avec cette cible, ou l'unique ennemi vivant). */
export function powerHasEffect(state: CombatState, slot: number, targetUid?: string): boolean {
  const p = slotPower(state, slot)
  if (!p) return false
  const target = powerTarget(state, p.def, targetUid)
  return p.def.effects.some((e) => hasHold(state, e, target))
}

/** Conditions d'usage (§2.8), dans l'ordre : phase, emplacement, délai, mana, cible, prise. */
export function canUsePower(state: CombatState, slot: number, targetUid?: string): PowerCheck {
  if (state.phase !== 'player') return { ok: false, reason: 'phase' }
  const p = slotPower(state, slot)
  if (!p) return { ok: false, reason: 'empty' }
  if (p.power.wait > 0) return { ok: false, reason: 'cooldown' }
  if (p.def.cost > state.energy) return { ok: false, reason: 'energy' }
  const target = powerTarget(state, p.def, targetUid)
  if (p.def.target === 'enemy' && !target) return { ok: false, reason: 'target' }
  if (!p.def.effects.some((e) => hasHold(state, e, target))) return { ok: false, reason: 'nothing' }
  return { ok: true }
}

/** Ennemis sur lesquels le pouvoir peut servir maintenant (pouvoir qui vise un ennemi ; sinon aucun). */
export function powerTargets(state: CombatState, slot: number): string[] {
  const p = slotPower(state, slot)
  if (!p || p.def.target !== 'enemy') return []
  return livingEnemies(state)
    .map((e) => e.uid)
    .filter((uid) => canUsePower(state, slot, uid).ok)
}

/**
 * Utilise le pouvoir de l'emplacement `slot` (indice dans state.powers). Sans effet (état inchangé, aucun événement)
 * si canUsePower échoue. Ordre : mana payé (événement energy), délai posé, événement power, puis les effets (source :
 * le joueur ; coups d'attaque physiques normaux, sans la Rage).
 */
export function usePower(state: CombatState, slot: number, targetUid?: string): Step {
  if (!canUsePower(state, slot, targetUid).ok) return unchanged(state)
  const ctx = begin(state)
  const s = ctx.state
  const power = s.powers[slot]
  const def = resolvePower(power.id, power.upgraded)
  const target = powerTarget(s, def, targetUid)
  if (def.cost > 0) {
    s.energy -= def.cost
    ctx.events.push({ t: 'energy', delta: -def.cost, total: s.energy })
  }
  power.wait = power.cooldown
  ctx.events.push(target ? { t: 'power', slot, powerId: power.id, targetUid: target } : { t: 'power', slot, powerId: power.id })
  applyEffects(ctx, PLAYER, def.effects, { targetUid: target, rage: false, element: 'physique' })
  return done(ctx)
}

/** Début d'un tour du joueur à partir du tour 2 : chaque délai baisse de 1 (plancher 0) ; un pouvoir prêt le signale. */
export function tickPowers(ctx: Ctx): void {
  ctx.state.powers.forEach((p, slot) => {
    if (p.wait <= 0) return
    p.wait -= 1
    if (p.wait === 0) ctx.events.push({ t: 'powerReady', slot })
  })
}
