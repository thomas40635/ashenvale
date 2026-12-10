// Bot tactique, hors combat : chemin sur la carte, récompenses, marchand, repos, événements (l'arbre : treePolicy.ts).
// Heuristiques simples d'un joueur correct : prendre une carte seulement si elle améliore le deck, se soigner quand
// les PV sont bas, viser les élites quand les PV le permettent.
import { getContent } from '../content'
import { resolveCard } from '../engine'
import { availableNodes, currentNode, effectiveDeck, effectivePrice, eventChoiceAvailable, nodeById, selectableCards } from '../run'
import type { MapNode, RunAction, RunState } from '../types'
import { cardGain, cardScore, deckProfile, forgeGain, outcomeValue, relicValue } from './value'

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** Perte de PV attendue par sorte de combat et par acte (repères d'équilibrage). */
function expectedLoss(kind: MapNode['kind'], act: number): number {
  if (kind === 'combat') return 8 + 3 * (act - 1)
  if (kind === 'elite') return 18 + 5 * (act - 1)
  if (kind === 'boss') return 25 + 6 * (act - 1)
  return 0
}

/** Valeur d'un chemin depuis ce nœud jusqu'au boss, avec une estimation des PV en route. */
function routeValue(run: RunState, node: MapNode, hp: number, gold: number, depth = 0): number {
  const max = run.maxHp
  let value = 0
  let h = hp
  switch (node.kind) {
    case 'combat':
    case 'elite': {
      h -= expectedLoss(node.kind, run.act)
      value += node.kind === 'combat' ? 11 : 24
      gold += node.kind === 'combat' ? 15 : 32
      break
    }
    case 'repos': {
      const heal = Math.min(Math.floor(max * 0.3), max - h)
      if (h < max * 0.6) {
        value += heal * 1.3
        h += heal
      } else value += 7
      break
    }
    case 'marchand':
      value += gold >= 75 ? 6 + Math.min(gold, 200) / 25 : 1
      gold = Math.max(0, gold - 120)
      break
    case 'evenement':
      value += 5
      break
    case 'tresor':
      value += 14
      break
    case 'boss':
      h -= expectedLoss('boss', run.act)
      break
  }
  const frac = h / max
  if (frac < 0.3) value -= (0.3 - frac) * 220
  if (node.kind === 'boss' || depth > 10) return value + h * 0.35
  let best = -Infinity
  for (const id of node.next) {
    const next = nodeById(run.map, id)
    if (next) best = Math.max(best, routeValue(run, next, h, gold, depth + 1))
  }
  return value + (best === -Infinity ? h * 0.35 : best)
}

function chooseNode(run: RunState): string {
  const next = availableNodes(run)
  let best = next[0]
  let bestValue = -Infinity
  for (const id of next) {
    const node = nodeById(run.map, id)
    if (!node) continue
    const v = routeValue(run, node, run.hp, run.gold)
    if (v > bestValue) {
      bestValue = v
      best = id
    }
  }
  return best
}

function chooseReward(run: RunState): string | null {
  const profile = deckProfile(run)
  let best: string | null = null
  let bestGain = 0.3
  for (const id of run.reward?.cardChoices ?? []) {
    const gain = cardGain(id, run, profile)
    if (gain > bestGain) {
      bestGain = gain
      best = id
    }
  }
  return best
}

/** Carte la plus faible du deck (retrait), les cartes de départ d'abord. */
function weakestCard(run: RunState, uids: string[]): string | undefined {
  const profile = deckProfile(run)
  let worst: string | undefined
  let worstScore = Infinity
  for (const uid of uids) {
    const inst = run.deck.find((c) => c.uid === uid)
    if (!inst) continue
    const card = resolveCard(inst)
    const score = cardScore(card, run.heroId, profile) + (card.rarity === 'base' ? 0 : 3) + (inst.upgraded ? 2 : 0)
    if (score < worstScore) {
      worstScore = score
      worst = uid
    }
  }
  return worst
}

function bestForge(run: RunState, uids: string[]): string | undefined {
  let best: string | undefined
  let bestGain = -Infinity
  for (const uid of uids) {
    const inst = run.deck.find((c) => c.uid === uid)
    if (!inst) continue
    const gain = forgeGain(inst, run.heroId)
    if (gain > bestGain) {
      bestGain = gain
      best = uid
    }
  }
  return best
}

function shopAction(run: RunState): RunAction {
  const shop = run.shop
  if (!shop) return { type: 'leaveShop' }
  const profile = deckProfile(run)
  // Prix payés : Marchandage compris (effectivePrice).
  const price = (p: number) => effectivePrice(run, p)
  // 1. Retirer une carte de départ faible.
  if (!shop.removeUsed && run.gold >= price(shop.removePrice) && run.deck.length > 8) {
    const worst = weakestCard(run, run.deck.map((c) => c.uid))
    const inst = run.deck.find((c) => c.uid === worst)
    if (inst && resolveCard(inst).rarity === 'base') return { type: 'shopRemoveCard' }
  }
  // 2. La meilleure carte qui améliore vraiment le deck.
  let bestIndex = -1
  let bestGain = 1
  shop.cards.forEach((c, i) => {
    if (c.sold || price(c.price) > run.gold) return
    const gain = cardGain(c.cardId, run, profile)
    if (gain > bestGain) {
      bestGain = gain
      bestIndex = i
    }
  })
  if (bestIndex >= 0) return { type: 'shopBuyCard', index: bestIndex }
  // 3. La relique si elle vaut son prix.
  const relic = shop.relic
  if (relic && !relic.sold && price(relic.price) <= run.gold) {
    const def = getContent().relics[relic.relicId]
    if (def && relicValue(def, run, profile) >= 5) return { type: 'shopBuyRelic' }
  }
  return { type: 'leaveShop' }
}

function eventAction(run: RunState): RunAction {
  const event = run.event
  if (!event || event.chosen !== null) return { type: 'eventContinue' }
  const def = getContent().events[event.eventId]
  if (!def) return { type: 'eventContinue' }
  const profile = deckProfile(run)
  let best = -1
  let bestValue = -Infinity
  def.choices.forEach((choice, i) => {
    if (!eventChoiceAvailable(run, i)) return
    const v = sum(choice.outcomes.map((o) => outcomeValue(o, run, profile)))
    if (v > bestValue) {
      bestValue = v
      best = i
    }
  })
  return best >= 0 ? { type: 'eventChoice', index: best } : { type: 'eventContinue' }
}

function restAction(run: RunState): RunAction {
  const node = currentNode(run)
  const beforeBoss = !!node?.next.some((id) => nodeById(run.map, id)?.kind === 'boss')
  const frac = run.hp / run.maxHp
  // Cartes forgées en direct par l'arbre (Savoir-faire) comprises : la forge ne les propose pas.
  const canForge = effectiveDeck(run).some((c) => !c.upgraded)
  if (!canForge || frac < 0.5 || (beforeBoss && frac < 0.72)) return { type: 'rest', choice: 'heal' }
  return { type: 'rest', choice: 'forge' }
}

/** Action de run du bot tactique sur l'écran courant (hors combat en cours). */
export function chooseStrategicAction(run: RunState): RunAction | null {
  switch (run.screen) {
    case 'map':
      return { type: 'selectNode', nodeId: chooseNode(run) }
    case 'reward':
      return { type: 'pickCardReward', cardId: chooseReward(run) }
    case 'shop':
      return shopAction(run)
    case 'rest':
      return restAction(run)
    case 'event':
      return eventAction(run)
    case 'cardSelect': {
      const uids = selectableCards(run)
      const purpose = run.cardSelect?.purpose
      const uid = purpose === 'remove' ? weakestCard(run, uids) : bestForge(run, uids)
      if (uid) return { type: 'selectCard', uid }
      return run.cardSelect?.cancellable ? { type: 'cancelCardSelect' } : null
    }
    default:
      return null
  }
}
