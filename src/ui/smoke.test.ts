// Test de fumée de l'interface (environnement node, sans DOM) : chaque module s'importe sans planter, et chaque
// écran se rend en chaîne statique à partir de vraies runs (newRun puis des actions passées à runReducer).
import { createElement } from 'react'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import '../game/data'
import { availableNodes, newRun, runReducer } from '../game/run'
import { playRun } from '../game/sim/bot'
import type { BotKind } from '../game/sim/bot'
import type { HeroId, RunAction, RunState, Screen } from '../game/types'
import App from './App'
import { tableAmbiance } from './scene'
import { Stage } from './Stage.tsx'
import type { StageProps } from './Stage.tsx'
import { DeckViewer } from './overlays/DeckViewer'
import { TopBar } from './overlays/TopBar'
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
import { TitleScreen } from './screens/title/TitleScreen'
import { TreasureScreen } from './screens/treasure/TreasureScreen'
import type { Settings } from './settings'

const settings: Settings = { animations: 'full', sound: false, speed: 1 }
const reduced: Settings = { animations: 'reduced', sound: false, speed: 2 }
const dispatch = (_action: RunAction) => {}
const noop = () => {}

/** Écrans que les vraies runs atteignent. 'levelup' n'est plus atteint (le niveau se montre sur la récompense) : il
 * n'est relu que d'une sauvegarde, et son échantillon est fabriqué plus bas. */
const SCREENS: readonly Screen[] = [
  'map',
  'combat',
  'reward',
  'shop',
  'event',
  'rest',
  'treasure',
  'cardSelect',
  'actComplete',
  'victory',
  'defeat',
]

/** Même aiguillage que l'application (App.tsx), avec les réglages donnés. */
function screenElement(run: RunState, s: Settings = settings): ReactElement | null {
  switch (run.screen) {
    case 'map':
      return createElement(MapScreen, { run, dispatch })
    case 'combat':
      return run.combat ? createElement(CombatScreen, { run, dispatch, settings: s }) : null
    case 'reward':
      return createElement(RewardScreen, { run, dispatch })
    case 'levelup':
      return createElement(LevelUpScreen, { run, dispatch })
    case 'shop':
      return createElement(ShopScreen, { run, dispatch })
    case 'event':
      return createElement(EventScreen, { run, dispatch })
    case 'rest':
      return createElement(RestScreen, { run, dispatch })
    case 'treasure':
      return createElement(TreasureScreen, { run, dispatch })
    case 'cardSelect':
      return createElement(CardSelectScreen, { run, dispatch })
    case 'actComplete':
      return createElement(ActCompleteScreen, { run, dispatch })
    case 'victory':
    case 'defeat':
      return createElement(EndScreen, { run, onNewGame: noop })
  }
}

/** L'écran dans la scène, avec la barre globale, comme dans l'application. */
function inStage(run: RunState, s: Settings = settings): ReactElement {
  const bar = createElement(TopBar, { run, settings: s, onSettings: noop, onQuit: noop, canQuit: run.screen !== 'victory' && run.screen !== 'defeat' })
  // Les enfants passent en arguments (comme en JSX) : la prop children de StageProps est remplie par createElement.
  return createElement(Stage, { ambiance: tableAmbiance(run) } as StageProps, screenElement(run, s), bar)
}

/** Variantes visitées : l'écran, plus le type de combat et le but d'une sélection de cartes. */
function variant(run: RunState): string {
  if (run.screen === 'combat' && run.combat) return `combat:${run.combat.kind}:${run.combat.phase}`
  if (run.screen === 'cardSelect' && run.cardSelect) return `cardSelect:${run.cardSelect.purpose}:${run.cardSelect.cancelTo}`
  if (run.screen === 'event' && run.event) return `event:${run.event.chosen === null ? 'choix' : 'résultat'}`
  return run.screen
}

/** Premiers états rencontrés pour chaque variante, en jouant de vraies runs avec le bot. */
const samples = new Map<string, RunState>()

function collect(heroId: HeroId, seed: number, bot: BotKind | 'explore'): void {
  const report = playRun(heroId, seed, {
    bot: bot === 'explore' ? 'simple' : bot,
    explore: bot === 'explore',
    after(_prev, next) {
      const key = variant(next)
      if (!samples.has(key)) samples.set(key, structuredClone(next))
    },
  })
  const key = variant(report.run)
  if (!samples.has(key)) samples.set(key, structuredClone(report.run))
}

/** Écrans (et sortes de combat) pas encore visités. */
const missing = () =>
  [...SCREENS, 'combat:combat', 'combat:elite', 'combat:boss'].filter((s) => ![...samples.keys()].some((k) => k === s || k.startsWith(`${s}:`)))

beforeAll(() => {
  const start = newRun('sentinelle', 1)
  samples.set('map', start)
  samples.set('levelup:sauvegarde', { ...structuredClone(start), screen: 'levelup', pendingLevelUps: 1 })
  samples.set('combat:départ', runReducer(start, { type: 'selectNode', nodeId: availableNodes(start)[0] }))
  // Le bot simple perd vite (défaite) ; le bot tactique gagne une run sur deux (fin d'acte, victoire) ;
  // l'explorateur ajoute les sélections de cartes et les choix d'événements.
  collect('sentinelle', 1, 'simple')
  collect('ombre', 2, 'explore')
  const heroes: HeroId[] = ['sentinelle', 'traqueuse', 'heretique', 'ombre']
  for (let seed = 1; seed <= 24 && missing().length > 0; seed++) {
    collect(heroes[seed % heroes.length], seed, seed % 3 === 0 ? 'explore' : 'tactique')
  }
}, 120_000)

describe("fumée : l'interface s'importe et se rend sans navigateur", () => {
  it("l'application se rend (écran titre) sans planter", () => {
    expect(typeof App).toBe('function')
    expect(renderToStaticMarkup(createElement(App))).toContain('<')
  })

  it('les planches de contrôle ?kit et ?fx se rendent', async () => {
    const [{ default: KitPreview }, { default: FxPreview }] = await Promise.all([import('./kit/KitPreview'), import('./fx/FxPreview')])
    expect(renderToStaticMarkup(createElement(KitPreview)).length).toBeGreaterThan(0)
    expect(renderToStaticMarkup(createElement(FxPreview)).length).toBeGreaterThan(0)
  })

  it('l’accueil se rend, avec ou sans partie en cours', () => {
    for (const saves of [{}, { ombre: newRun('ombre', 3) }]) {
      const out = renderToStaticMarkup(createElement(TitleScreen, { saves, wins: 2, onContinue: noop, onStart: noop, onReset: noop }))
      expect(out.length).toBeGreaterThan(0)
    }
  })

  it('les vraies runs atteignent chaque type d’écran et chaque sorte de combat', () => {
    expect(missing()).toEqual([])
  })

  it('chaque écran visité se rend dans la scène, avec la barre globale, en animations complètes et réduites', () => {
    expect(samples.size).toBeGreaterThanOrEqual(SCREENS.length)
    for (const [key, run] of samples) {
      for (const s of [settings, reduced]) {
        let out = ''
        expect(() => (out = renderToStaticMarkup(inStage(run, s))), key).not.toThrow()
        expect(out.length, key).toBeGreaterThan(0)
      }
    }
  })

  it('événement : le texte du résultat est relié au bouton « Continuer » (lu avec lui)', () => {
    const sample = samples.get('event:résultat')
    expect(sample?.event).toBeTruthy()
    const run = structuredClone(sample!)
    run.event!.result = run.event!.result ?? 'Une chaleur étrange vous traverse.'
    const out = renderToStaticMarkup(createElement(EventScreen, { run, dispatch: noop }))
    const id = /<p id="([^"]+)"/.exec(out)?.[1]
    expect(id).toBeTruthy()
    expect(out).toContain(`aria-describedby="${id}"`)
  })

  it('la visionneuse de deck se rend pour chaque état visité', () => {
    for (const [key, run] of samples) {
      expect(() => renderToStaticMarkup(createElement(DeckViewer, { run, onClose: noop })), key).not.toThrow()
    }
  })
})
