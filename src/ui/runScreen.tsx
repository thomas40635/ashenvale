// Écran de la run courante, d'après run.screen : partagé par le jeu (App.tsx) et la planche des écrans (?ecrans).
import type { ReactNode } from 'react'
import type { RunAction, RunState } from '../game/types'
import { ActCompleteScreen } from './screens/actComplete/ActCompleteScreen'
import { CardSelectScreen } from './screens/cardSelect/CardSelectScreen'
import { CombatScreen } from './screens/combat/CombatScreen'
import { EndScreen } from './screens/end/EndScreen'
import { EventScreen } from './screens/event/EventScreen'
import { LevelUpScreen } from './screens/levelup/LevelUpScreen'
import { MapScreen } from './screens/map/MapScreen'
import { RestScreen } from './screens/rest/RestScreen'
import { RewardScreen } from './screens/reward/RewardScreen'
import { ShopScreen } from './screens/shop/ShopScreen'
import { TreasureScreen } from './screens/treasure/TreasureScreen'
import type { Settings } from './settings'

export interface RunScreenHooks {
  dispatch: (action: RunAction) => void
  settings: Settings
  /** Ouvre l'arbre de compétences. */
  onTree: () => void
  /** Points d'arbre à dépenser (pastille du bouton de l'arbre). */
  treePoints: number
  /** Fin de run : nouvelle partie. */
  onNewGame: () => void
}

export function runScreen(run: RunState, { dispatch, settings, onTree, treePoints, onNewGame }: RunScreenHooks): ReactNode {
  switch (run.screen) {
    case 'map':
      return <MapScreen run={run} dispatch={dispatch} speed={settings.speed} />
    case 'combat':
      return run.combat ? <CombatScreen run={run} dispatch={dispatch} settings={settings} /> : null
    case 'reward':
      return <RewardScreen run={run} dispatch={dispatch} onTree={onTree} treePoints={treePoints} />
    case 'levelup':
      // Plus atteint en jeu (le niveau se montre sur la récompense) : seulement une run sauvegardée sur cet écran.
      return <LevelUpScreen run={run} dispatch={dispatch} onTree={onTree} treePoints={treePoints} />
    case 'shop':
      return <ShopScreen run={run} dispatch={dispatch} speed={settings.speed} />
    case 'event':
      return <EventScreen run={run} dispatch={dispatch} speed={settings.speed} />
    case 'rest':
      return <RestScreen run={run} dispatch={dispatch} speed={settings.speed} />
    case 'treasure':
      return <TreasureScreen run={run} dispatch={dispatch} speed={settings.speed} />
    case 'cardSelect':
      return <CardSelectScreen run={run} dispatch={dispatch} />
    case 'actComplete':
      return <ActCompleteScreen run={run} dispatch={dispatch} />
    case 'victory':
    case 'defeat':
      return <EndScreen run={run} onNewGame={onNewGame} onTree={onTree} treePoints={treePoints} />
  }
}
