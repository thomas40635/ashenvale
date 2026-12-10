// API publique de la run. Signatures figées : l'interface dépend de ces fonctions.
export { newRun, syncRun } from './state'
export type { NewRunOptions } from './state'
export { runReducer } from './reducer'
export { availableNodes, currentNode, nodeById } from './map'
export { buildSources } from './sources'
export { levelUpInfo, xpProgress } from './xp'
export { saveRun, loadRun, loadRuns, saveHeroRun, clearHeroRun, heroRunKey, recordRunEnd, loadHistory } from './save'
export type { HeroRuns, RunRecord } from './save'

// Aides pour l'interface (lecture seule, sans effet sur l'état).
export { resolvedDeck } from './combat'
export {
  eventActionIndex,
  eventChoiceAvailable,
  eventChoiceFace,
  eventChoiceGamble,
  eventChoiceLabel,
  eventLeaveIndex,
  eventResultFace,
  isLeaveChoice,
} from './events'
export type { ChoiceRow, ResultRow } from './events'
export { restHealAmount } from './rest'
export { actHealAmount } from './state'
export { removePrice } from './shop'
export { selectableCards } from './select'
export { runLuck } from './luck'

// Arbre de compétences en vigueur dans la run (lu en direct, rien n'est inscrit dans le deck ni dans les PV).
export {
  activeVersions,
  allocationCost,
  effectiveDeck,
  effectivePrice,
  equippedPowers,
  forkPartner,
  isValidAllocation,
  nodeText,
  nodeVersion,
  runCard,
  runTreeTarget,
  sameAllocation,
  treeNode,
  treeNodes,
  treePending,
} from './tree'

// Profil du joueur : l'arbre gardé d'une run à l'autre (fonctions pures, plus le stockage protégé).
export {
  PROFILE_KEY,
  buyNode,
  canBuyNode,
  closeRunInProfile,
  creditRun,
  editTree,
  emptyProfile,
  loadProfile,
  repairProfile,
  resetTree,
  saveProfile,
  treeEditable,
  treeView,
} from './profile'
export type { BuyCheck, NodeState, TreeBranchView, TreeEdit, TreeEditRefusal, TreeNodeView, TreeView } from './profile'
