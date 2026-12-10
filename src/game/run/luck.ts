// Chance hors combat (REGLES §7.13) : butin, marchand, paris des événements. Le tirage (luckyRoll) et le pari
// (luckGamble) sont ceux du moteur (engine/luck.ts), avec le générateur de la run ; à Chance 0, aucun tirage.
import { RULES } from '../config'
import { getContent } from '../content'
import { luckGamble } from '../engine'
import type { Rarity, RelicDef, RunState } from '../types'
import { buildSources, sumModifiers } from './sources'

type CardRarity = Exclude<Rarity, 'base'>

const clampLuck = (luck: number) => Math.max(0, Math.min(RULES.maxLuck, luck))

/**
 * Chance hors combat : base du héros + Chance gagnée en route (RunState.luck) + modificateurs 'luck' des sources hors
 * combat (nœuds de l'arbre en vigueur sans `combatKinds`, reliques), bornée à [0, RULES.maxLuck].
 */
export function runLuck(run: Pick<RunState, 'heroId' | 'luck' | 'upgrades' | 'relics' | 'tree'>): number {
  const base = (getContent().heroes[run.heroId]?.luck ?? 0) + run.luck
  return clampLuck(base + sumModifiers(buildSources(run), (m) => (m.kind === 'luck' ? m.amount : 0)))
}

/** Poids de rareté des cartes relevés par la Chance : rare × (1 + 5 × Chance / 100), légendaire × (1 + 12 × Chance / 100). */
export function luckWeights(weights: Record<CardRarity, number>, luck: number): Record<CardRarity, number> {
  const l = clampLuck(luck)
  if (l <= 0) return weights
  return {
    commune: weights.commune,
    rare: weights.rare * (1 + (RULES.luckRarityPct.rare * l) / 100),
    legendaire: weights.legendaire * (1 + (RULES.luckRarityPct.legendaire * l) / 100),
  }
}

/** Poids d'une relique au tirage : 1, sauf une rare avec de la Chance, 1 + 5 × Chance / 100 (les boss restent uniformes). */
export function relicWeight(rarity: RelicDef['rarity'], luck: number): number {
  return rarity === 'rare' ? 1 + (RULES.luckRarityPct.rare * clampLuck(luck)) / 100 : 1
}

/** Pourcentage effectif d'un pari d'événement, avec la Chance de la run (luckGamble, plafond RULES.luckGambleCap). */
export function eventGamblePct(run: Parameters<typeof runLuck>[0], pct: number): number {
  return luckGamble(pct, runLuck(run))
}

export { luckGamble, luckyRoll } from '../engine'
