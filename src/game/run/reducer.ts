// Réducteur de la run : pur, une action invalide ou hors écran renvoie l'état reçu (même référence).
import type { RunAction, RunState } from '../types'
import { finishCombat } from './combat'
import { chooseEvent, leaveEvent } from './events'
import { continueFlow } from './flow'
import { addCardToDeck } from './outcomes'
import { rest } from './rest'
import { leaveTreasure, selectNode, takeTreasure } from './nodes'
import { cancelCardSelect, selectCard } from './select'
import { buyCard, buyRelic, leaveShop, openShopRemove } from './shop'
import { nextAct, syncRun } from './state'
import { isValidAllocation, normalizeAllocation, sameAllocation } from './tree'

function updateCombat(run: RunState, combat: RunState['combat']): boolean {
  if (run.screen !== 'combat' || !run.combat || !combat) return false
  run.combat = structuredClone(combat)
  return true
}

function pickCardReward(run: RunState, cardId: string | null): boolean {
  const reward = run.reward
  if (run.screen !== 'reward' || !reward || reward.cardPicked) return false
  if (cardId !== null && (!reward.cardChoices.includes(cardId) || !addCardToDeck(run, cardId))) return false
  reward.cardPicked = true
  continueFlow(run)
  return true
}

/** Les points des niveaux gagnés sont déjà comptés (treePoints) : l'écran se ferme sans choix. */
function closeLevelUp(run: RunState): boolean {
  if (run.screen !== 'levelup') return false
  run.pendingLevelUps = 0
  continueFlow(run)
  return true
}

/**
 * Allocation du profil, appliquée au début du prochain combat (nextTree ; null si elle égale celle en vigueur).
 * Refusée pendant un combat (écran 'combat'), pour une allocation invalide, ou quand rien ne change.
 */
function setTree(run: RunState, nodes: unknown): boolean {
  if (run.screen === 'combat' || !isValidAllocation(nodes)) return false
  const next = normalizeAllocation(nodes)
  const pending = sameAllocation(next, run.tree) ? null : next
  const current = run.nextTree
  if (pending === null ? current === null : current !== null && sameAllocation(pending, current)) return false
  run.nextTree = pending
  return true
}

/** Applique l'action sur l'état (déjà cloné). Faux si l'action est refusée. */
function apply(run: RunState, action: RunAction): boolean {
  switch (action.type) {
    case 'selectNode':
      return selectNode(run, action.nodeId)
    case 'combatUpdate':
      return updateCombat(run, action.combat)
    case 'combatFinish':
      return finishCombat(run)
    case 'pickCardReward':
      return pickCardReward(run, action.cardId)
    case 'closeLevelUp':
      return closeLevelUp(run)
    case 'setTree':
      return setTree(run, action.nodes)
    case 'shopBuyCard':
      return buyCard(run, action.index)
    case 'shopBuyRelic':
      return buyRelic(run)
    case 'shopRemoveCard':
      return openShopRemove(run)
    case 'leaveShop':
      return leaveShop(run)
    case 'eventChoice':
      return chooseEvent(run, action.index)
    case 'eventContinue':
      return leaveEvent(run)
    case 'rest':
      return rest(run, action.choice)
    case 'selectCard':
      return selectCard(run, action.uid)
    case 'cancelCardSelect':
      return cancelCardSelect(run)
    case 'takeTreasure':
      return takeTreasure(run)
    case 'leaveTreasure':
      return leaveTreasure(run)
    case 'nextAct':
      return nextAct(run)
    default:
      return false
  }
}

/** Réducteur pur. Une action invalide renvoie l'état inchangé (même référence). PV recalculés après toute action. */
export function runReducer(run: RunState, action: RunAction): RunState {
  if (!action || typeof action !== 'object') return run
  const next = structuredClone(run)
  if (!apply(next, action)) return run
  syncRun(next)
  return next
}
