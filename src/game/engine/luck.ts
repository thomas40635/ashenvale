// Chance (REGLES §2.9) : valeur effective en combat, coup de chance, paris, rang de qualité d'une carte.
// À Chance 0, aucun tirage : le générateur n'avance pas, le jeu sans Chance est reproduit à l'identique.
import { RULES } from '../config'
import { rand } from '../rng'
import type { HasRng } from '../rng'
import type { CardInstance, CombatState, Rarity } from '../types'
import { resolveCard } from './resolve'
import { modifiers } from './util'

const clampLuck = (luck: number) => Math.max(0, Math.min(RULES.maxLuck, luck))

/** Chance effective du combat : base (CombatSetup.luck) + modificateurs 'luck' des sources, bornée à [0, maxLuck]. */
export function combatLuck(state: CombatState): number {
  let luck = state.luck
  for (const m of modifiers(state, 'luck')) luck += m.amount
  return clampLuck(luck)
}

/** Coup de chance : `rand × 100 < Chance × luckRollPct`. Aucun tirage (générateur inchangé) à Chance 0. */
export function luckyRoll(holder: HasRng, luck: number): boolean {
  const l = clampLuck(luck)
  if (l <= 0) return false
  return rand(holder) * 100 < l * RULES.luckRollPct
}

/** Coup de chance du combat, avec sa Chance effective (fait avancer state.rngState sauf à Chance 0). */
export function luckRoll(state: CombatState): boolean {
  return luckyRoll(state, combatLuck(state))
}

/** Pourcentage effectif d'un pari : pct + luckGamblePts par point de Chance, au plus luckGambleCap (déjà au plafond : inchangé). */
export function luckGamble(pct: number, luck: number): number {
  if (pct >= RULES.luckGambleCap) return pct
  return Math.min(RULES.luckGambleCap, pct + RULES.luckGamblePts * clampLuck(luck))
}

const RARITY_RANK: Record<Rarity, number> = { base: 0, commune: 1, rare: 2, legendaire: 3 }

/**
 * Rang de qualité d'une carte, comparé dans l'ordre : jouable avant injouable, rareté (départ < commune < rare <
 * légendaire), coût effectif le plus bas (forge et transformation comprises, sans modificateurs de combat), forgée
 * avant non forgée. À égalité, c'est la position qui décide (la plus proche du dessus de la pioche).
 */
export function cardQuality(inst: CardInstance): number[] {
  const card = resolveCard(inst)
  return [card.unplayable ? 0 : 1, RARITY_RANK[card.rarity], -card.cost, inst.upgraded ? 1 : 0]
}

/** Positif si `a` est meilleure que `b`, négatif si elle est moins bonne, 0 à égalité de rang. */
export function compareQuality(a: CardInstance, b: CardInstance): number {
  const qa = cardQuality(a)
  const qb = cardQuality(b)
  for (let i = 0; i < qa.length; i++) if (qa[i] !== qb[i]) return qa[i] - qb[i]
  return 0
}
