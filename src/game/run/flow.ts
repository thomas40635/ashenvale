// Suite commune après une récompense, un événement, une montée de niveau ou un lieu (REGLES §7.5).
import type { RunState } from '../types'
import { currentNode } from './map'
import { lastAct } from './state'

/**
 * Après le boss → 'actComplete' / 'victory' ; sinon → 'map'. Plus d'écran 'levelup' au passage : les niveaux gagnés
 * se montrent là où ils sont gagnés (récompense, événement) et leurs points sont déjà versés ; ils sont donc vus.
 * L'écran 'levelup' ne reste que pour les runs sauvegardées dessus.
 */
export function continueFlow(run: RunState): void {
  run.reward = null
  run.event = null
  run.shop = null
  run.treasure = null
  run.cardSelect = null
  run.combat = null
  run.pendingLevelUps = 0
  if (currentNode(run)?.kind === 'boss') {
    run.screen = run.act < lastAct() ? 'actComplete' : 'victory'
    return
  }
  run.screen = 'map'
}
