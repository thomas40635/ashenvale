// Cartes en combat : coût effectif (§6), ciblage, conditions et résolution d'une carte jouée (§2.3).
import { RULES } from '../config'
import { getContent } from '../content'
import type { CardInstance, CombatState, PlayCheck, Step } from '../types'
import { applyEffects } from './effects'
import { forgedCost, resolveCard } from './resolve'
import { setStatus } from './statuses'
import { fireTriggers } from './triggers'
import { PLAYER, begin, chosenTarget, done, findCard, isOver, livingEnemies, modifiers, statusOf, unchanged } from './util'

function costOf(state: CombatState, inst: CardInstance): number {
  const base = forgedCost(inst)
  const mod = inst.mod ? getContent().cardMods[inst.mod] : undefined
  let cost = base + (mod?.costDelta ?? 0)
  for (const m of modifiers(state, 'costDelta')) {
    if (base < (m.minCost ?? 0)) continue
    if (m.firstTurnOnly && state.turn !== 1) continue
    cost += m.amount
  }
  return Math.max(0, cost)
}

export function getCardCost(state: CombatState, uid: string): number {
  const inst = findCard(state, uid)
  return inst ? costOf(state, inst) : 0
}

/** Cible effective d'une carte qui vise un ennemi : la cible donnée si elle vit, sinon l'unique ennemi vivant. */
const cardTarget = chosenTarget

export function needsTarget(state: CombatState, uid: string): boolean {
  const inst = state.hand.find((c) => c.uid === uid)
  if (!inst) return false
  return resolveCard(inst).target === 'enemy' && livingEnemies(state).length > 1
}

export function canPlayCard(state: CombatState, uid: string, targetUid?: string): PlayCheck {
  if (state.phase !== 'player') return { ok: false, reason: 'phase' }
  const inst = state.hand.find((c) => c.uid === uid)
  if (!inst) return { ok: false, reason: 'unplayable' }
  const card = resolveCard(inst)
  if (card.unplayable) return { ok: false, reason: 'unplayable' }
  if (state.cardsPlayedThisTurn >= RULES.maxCardsPerTurn) return { ok: false, reason: 'limit' }
  if (costOf(state, inst) > state.energy) return { ok: false, reason: 'energy' }
  if (card.target === 'enemy' && !cardTarget(state, targetUid)) return { ok: false, reason: 'target' }
  return { ok: true }
}

export function playCard(state: CombatState, uid: string, targetUid?: string): Step {
  if (!canPlayCard(state, uid, targetUid).ok) return unchanged(state)
  const ctx = begin(state)
  const s = ctx.state
  const index = s.hand.findIndex((c) => c.uid === uid)
  const inst = s.hand[index]
  const card = resolveCard(inst)
  const target = card.target === 'enemy' ? cardTarget(s, targetUid) : undefined

  // 1. Paiement, carte retirée de la main.
  const cost = costOf(s, inst)
  if (cost > 0) {
    s.energy -= cost
    ctx.events.push({ t: 'energy', delta: -cost, total: s.energy })
  }
  s.hand.splice(index, 1)
  ctx.events.push({ t: 'play', uid, defId: inst.defId, targetUid: target, element: card.element, cardType: card.type })

  // 2. Effets. 3. Rage et Fantôme consommés par une carte Attaque : seuls les cumuls présents au début de la carte
  // partent ; ceux qu'elle pose (Coup de bélier : Rage 3) ou qu'un déclencheur pose pendant elle restent.
  const isAttack = card.type === 'attaque'
  const rageBefore = isAttack ? statusOf(s.player, 'rage') : 0
  // Fantôme : chaque effet 'damage' de la carte elle-même frappe N fois de plus (pas les bonus qu'elle déclenche).
  const ghost = isAttack ? statusOf(s.player, 'fantome') : 0
  const effects =
    ghost > 0 ? card.effects.map((e) => (e.kind === 'damage' ? { ...e, hits: Math.max(0, e.hits ?? 1) + ghost } : e)) : card.effects
  applyEffects(ctx, PLAYER, effects, { card, targetUid: target, rage: isAttack, element: card.element })
  // Combat terminé en cours de route : la carte est rangée sans événement ('won' / 'lost' reste le dernier).
  const over = isOver(s)
  if (rageBefore > 0 && !over) setStatus(ctx, PLAYER, 'rage', statusOf(s.player, 'rage') - rageBefore)
  if (ghost > 0 && !over) setStatus(ctx, PLAYER, 'fantome', statusOf(s.player, 'fantome') - ghost)

  // 4. Défausse, ou cartes éphémères (Éphémère, Aura). Une Aura (type 'pouvoir') installe son passif.
  const exhaust = !!card.ephemeral || card.type === 'pouvoir'
  if (exhaust) s.exhaustPile.push(inst)
  else s.discardPile.push(inst)
  if (!over) ctx.events.push(exhaust ? { t: 'exhaust', uid } : { t: 'discard', uid })
  let powerId: string | undefined
  if (card.type === 'pouvoir' && card.power) {
    powerId = `power:${uid}`
    s.sources.push({
      id: powerId,
      name: card.name,
      origin: 'power',
      modifiers: card.power.modifiers ?? [],
      triggers: card.power.triggers ?? [],
    })
  }

  // 5. Déclencheurs. 6. Compteurs.
  if (!over) fireTriggers(ctx, 'cardPlayed', { card, targetUid: target, skipSourceId: powerId })
  s.cardsPlayedThisTurn += 1
  s.stats.cardsPlayed += 1
  return done(ctx)
}
