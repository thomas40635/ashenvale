// Choix d'un nœud de la carte (REGLES §7.3) et trésor.
import type { RunState } from '../types'
import { startCombat } from './combat'
import { continueFlow } from './flow'
import { availableNodes, isFight, nodeById } from './map'
import { runLuck } from './luck'
import { addRelic } from './outcomes'
import { LOOT_RELICS, rollRelic } from './rewards'
import { generateShop } from './shop'

export function selectNode(run: RunState, nodeId: string): boolean {
  if (run.screen !== 'map' || !availableNodes(run).includes(nodeId)) return false
  const node = nodeById(run.map, nodeId)
  if (!node) return false
  run.nodeId = node.id
  run.visited.push(node.id)
  run.stats.floorsClimbed += 1

  if (isFight(node.kind)) return startCombat(run, node.encounterId, node.placeId)
  switch (node.kind) {
    case 'evenement':
      // Sans événement disponible dans le contenu, le nœud est simplement franchi.
      if (node.eventId) {
        run.event = { eventId: node.eventId, chosen: null }
        run.screen = 'event'
      }
      return true
    case 'marchand':
      run.shop = generateShop(run)
      run.screen = 'shop'
      return true
    case 'repos':
      run.screen = 'rest'
      return true
    case 'tresor': {
      // Rares relevées par la Chance (REGLES §7.13).
      const relicId = rollRelic(run, run.relics, LOOT_RELICS, runLuck(run))
      run.treasure = relicId ? { relicId, taken: false } : null
      run.screen = 'treasure'
      return true
    }
  }
  return false
}

/**
 * Ouvrir le coffre : la carte se retourne et montre la relique, gagnée aussitôt. On reste sur l'écran pour la voir ;
 * « Continuer » (leaveTreasure) ramène à la carte.
 */
export function takeTreasure(run: RunState): boolean {
  const treasure = run.treasure
  if (run.screen !== 'treasure' || !treasure || treasure.taken) return false
  if (!addRelic(run, treasure.relicId)) return false
  treasure.taken = true
  return true
}

/** Quitte le trésor : après l'avoir ouvert, ou vide. */
export function leaveTreasure(run: RunState): boolean {
  if (run.screen !== 'treasure') return false
  continueFlow(run)
  return true
}
