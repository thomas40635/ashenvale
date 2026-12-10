// Marchand (REGLES §7.8, §7.13).
import { RULES } from '../config'
import { getContent } from '../content'
import { luckyRoll } from '../engine'
import { randInt } from '../rng'
import type { HasRng } from '../rng'
import type { RunState, ShopState } from '../types'
import { continueFlow } from './flow'
import { luckWeights, runLuck } from './luck'
import { addCardToDeck, addRelic } from './outcomes'
import { CARD_RARITY_WEIGHTS, commonPool, drawFromPools, heroPool, LOOT_RELICS, rollRelic } from './rewards'
import { openCardSelect } from './select'
import { effectivePrice, shopExtraCards, unlockedNodes } from './tree'

/** Cartes du pool du héros dans la boutique ; le reste vient du pool commun. */
export const SHOP_HERO_CARDS = RULES.shopHeroCards

/** Prix ± RULES.shopPriceSpreadPct %. */
function vary(rng: HasRng, base: number): number {
  const spread = RULES.shopPriceSpreadPct / 100
  return randInt(rng, Math.round(base * (1 - spread)), Math.round(base * (1 + spread)))
}

/** Prix tiré du retrait (sans Marchandage ; prix payé : effectivePrice). */
export function removePrice(run: RunState): number {
  return RULES.prices.remove + RULES.prices.removeStep * run.removals
}

/**
 * Boutique : RULES.shopCards cartes (raretés relevées par la Chance, cartes débloquées par l'arbre en vigueur), plus
 * shopExtraCards du pool commun (Colporteur) ; puis un coup de chance fait d'une carte au hasard une bonne affaire
 * (prix × RULES.luckBargainPct %, arrondi) ; puis la relique (rares relevées par la Chance). Les prix gardés sont
 * ceux sans Marchandage : achat et affichage passent par effectivePrice.
 */
export function generateShop(run: RunState): ShopState {
  const content = getContent()
  const luck = runLuck(run)
  const unlocked = unlockedNodes(run)
  const hero = heroPool(run.heroId, unlocked)
  const common = commonPool(unlocked)
  const weights = luckWeights(CARD_RARITY_WEIGHTS.combat, luck)
  const picked = new Set<string>()
  const cards: ShopState['cards'] = []
  const total = RULES.shopCards + shopExtraCards(run)
  for (let i = 0; i < total; i++) {
    const [first, second] = i < SHOP_HERO_CARDS ? [hero, common] : [common, hero]
    const cardId = drawFromPools(run, first, second, weights, picked)
    if (!cardId) break
    picked.add(cardId)
    const rarity = content.cards[cardId].rarity
    cards.push({ cardId, price: vary(run, rarity === 'base' ? RULES.prices.commune : RULES.prices[rarity]), sold: false })
  }
  if (cards.length && luckyRoll(run, luck)) {
    const item = cards[randInt(run, 0, cards.length - 1)]
    item.price = Math.round((item.price * RULES.luckBargainPct) / 100)
    item.lucky = true
  }
  const relicId = rollRelic(run, run.relics, LOOT_RELICS, luck)
  return {
    cards,
    relic: relicId ? { relicId, price: vary(run, RULES.prices.relic), sold: false } : null,
    removePrice: removePrice(run),
    removeUsed: false,
  }
}

export function buyCard(run: RunState, index: number): boolean {
  const item = run.screen === 'shop' ? run.shop?.cards[index] : undefined
  if (!item || item.sold) return false
  const price = effectivePrice(run, item.price)
  if (run.gold < price || !addCardToDeck(run, item.cardId)) return false
  run.gold -= price
  item.sold = true
  return true
}

export function buyRelic(run: RunState): boolean {
  const item = run.screen === 'shop' ? run.shop?.relic : null
  if (!item || item.sold || run.relics.includes(item.relicId)) return false
  const price = effectivePrice(run, item.price)
  if (run.gold < price) return false
  run.gold -= price
  item.sold = true
  addRelic(run, item.relicId)
  return true
}

/** Ouvre la sélection ; le prix (Marchandage compris) est payé à la validation. */
export function openShopRemove(run: RunState): boolean {
  const shop = run.shop
  if (run.screen !== 'shop' || !shop || shop.removeUsed) return false
  const price = effectivePrice(run, shop.removePrice)
  if (run.gold < price) return false
  return openCardSelect(run, {
    purpose: 'remove',
    returnTo: 'shop',
    cancelTo: 'shop',
    price,
    cancellable: true,
  })
}

export function leaveShop(run: RunState): boolean {
  if (run.screen !== 'shop') return false
  continueFlow(run)
  return true
}
