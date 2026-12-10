// Cartes et reliques proposées (REGLES §7.3, §7.4, §7.6, §7.8, §7.13).
import { RULES } from '../config'
import { getContent } from '../content'
import { luckyRoll } from '../engine'
import { pick, pickWeighted, rand } from '../rng'
import type { HasRng } from '../rng'
import type { CardDef, CombatKind, HeroId, Rarity, RelicDef } from '../types'
import { luckWeights, relicWeight } from './luck'
import { isCardUnlocked } from './tree'

export type RewardKind = CombatKind
export type CardRarity = Exclude<Rarity, 'base'>

const CARD_RARITIES: readonly CardRarity[] = ['commune', 'rare', 'legendaire']

export const CARD_RARITY_WEIGHTS: Record<RewardKind, Record<CardRarity, number>> = {
  combat: RULES.cardRarityWeights,
  elite: RULES.eliteCardRarityWeights,
  boss: RULES.bossCardRarityWeights,
}

/** Reliques d'élite, de trésor et de marchand. */
export const LOOT_RELICS: readonly RelicDef['rarity'][] = ['commune', 'rare']

const NONE: ReadonlySet<string> = new Set()

/**
 * Pool du héros : ses cartes hors départ. Une carte qui porte `unlock` n'y est que si son nœud est en vigueur
 * (`unlocked`, les nœuds de l'arbre de la run).
 */
export function heroPool(heroId: HeroId, unlocked: ReadonlySet<string> = NONE): CardDef[] {
  return Object.values(getContent().cards).filter((c) => c.rarity !== 'base' && c.hero === heroId && isCardUnlocked(c, unlocked))
}

/** Pool commun : les cartes de tous les héros hors départ, cartes débloquées par l'arbre comprises si leur nœud est en vigueur. */
export function commonPool(unlocked: ReadonlySet<string> = NONE): CardDef[] {
  return Object.values(getContent().cards).filter((c) => c.rarity !== 'base' && !c.hero && isCardUnlocked(c, unlocked))
}

/**
 * Une carte du pool, hors exclusions. La rareté est tirée parmi celles encore présentes dans le pool :
 * c'est le repli sur une autre rareté quand le tirage serait vide. `strict` : seulement les raretés de
 * poids positif (sinon, toute rareté présente, tirée uniformément si aucune n'a de poids).
 */
export function drawCard(
  rng: HasRng,
  pool: readonly CardDef[],
  weights: Record<CardRarity, number>,
  exclude: ReadonlySet<string>,
  strict = false,
): string | null {
  const avail = pool.filter((c) => c.rarity !== 'base' && !exclude.has(c.id))
  const present = CARD_RARITIES.filter((r) => avail.some((c) => c.rarity === r))
  const weighted = present.filter((r) => weights[r] > 0)
  if (!weighted.length && (strict || !present.length)) return null
  const rarity = weighted.length ? pickWeighted(rng, weighted, (r) => weights[r]) : pick(rng, present)
  return pick(
    rng,
    avail.filter((c) => c.rarity === rarity),
  ).id
}

/** Tire dans `first`, sinon dans `second`, en préférant les raretés de poids positif (ex. pas de commune au boss). */
export function drawFromPools(
  rng: HasRng,
  first: readonly CardDef[],
  second: readonly CardDef[],
  weights: Record<CardRarity, number>,
  exclude: ReadonlySet<string>,
): string | null {
  return (
    drawCard(rng, first, weights, exclude, true) ??
    drawCard(rng, second, weights, exclude, true) ??
    drawCard(rng, first, weights, exclude) ??
    drawCard(rng, second, weights, exclude)
  )
}

export interface CardChoiceOptions {
  /** Cartes proposées avant un coup de chance (défaut RULES.cardRewardChoices ; Flair : 4). */
  count?: number
  /** Chance du butin : poids de rareté relevés, puis un coup de chance pour une carte de plus. */
  luck?: number
  /** Nœuds de l'arbre en vigueur : cartes débloquées dans les pools. */
  unlocked?: ReadonlySet<string>
}

/**
 * Cartes distinctes : pool du héros avec la probabilité RULES.heroCardShare, sinon pool commun (repli sur l'autre).
 * Poids de rareté relevés par la Chance. Un coup de chance, tiré avant les cartes, en ajoute une (lucky), jamais
 * au-delà de RULES.maxCardRewardChoices : avec déjà 4 cartes (Flair), aucun tirage. À Chance 0, aucun tirage.
 */
export function rollCardChoices(
  rng: HasRng,
  heroId: HeroId,
  kind: RewardKind,
  options: CardChoiceOptions = {},
): { cards: string[]; lucky: boolean } {
  const count = options.count ?? RULES.cardRewardChoices
  const luck = options.luck ?? 0
  const lucky = count < RULES.maxCardRewardChoices && luckyRoll(rng, luck)
  const weights = luckWeights(CARD_RARITY_WEIGHTS[kind], luck)
  const hero = heroPool(heroId, options.unlocked)
  const common = commonPool(options.unlocked)
  const chosen: string[] = []
  for (let i = 0; i < count + (lucky ? 1 : 0); i++) {
    const [first, second] = rand(rng) < RULES.heroCardShare ? [hero, common] : [common, hero]
    const id = drawFromPools(rng, first, second, weights, new Set(chosen))
    if (!id) break
    chosen.push(id)
  }
  return { cards: chosen, lucky: lucky && chosen.length > count }
}

/** Carte aléatoire d'une rareté, tirée du pool du héros (repli : pool commun, puis toute rareté). */
export function randomCard(
  rng: HasRng,
  heroId: HeroId,
  rarity?: CardRarity,
  unlocked: ReadonlySet<string> = NONE,
): string | undefined {
  const hero = heroPool(heroId, unlocked)
  const common = commonPool(unlocked)
  const tiers = rarity
    ? [hero.filter((c) => c.rarity === rarity), common.filter((c) => c.rarity === rarity), hero, common]
    : [hero, common]
  const pool = tiers.find((t) => t.length)
  return pool ? pick(rng, pool).id : undefined
}

/**
 * Relique non possédée parmi les rangs donnés. Tirage uniforme ; avec de la Chance, une rare pèse
 * 1 + 5 × Chance / 100 (trésor, élite, marchand, issues sans rang écrit). Les reliques de boss restent uniformes.
 */
export function rollRelic(
  rng: HasRng,
  owned: readonly string[],
  rarities: readonly RelicDef['rarity'][],
  luck = 0,
): string | undefined {
  const pool = Object.values(getContent().relics).filter((r) => rarities.includes(r.rarity) && !owned.includes(r.id))
  if (!pool.length) return undefined
  // Sans Chance (ou sans rare), le tirage uniforme d'avant : même consommation du générateur, même résultat.
  if (luck <= 0 || !pool.some((r) => r.rarity === 'rare')) return pick(rng, pool).id
  return pickWeighted(rng, pool, (r) => relicWeight(r.rarity, luck)).id
}
