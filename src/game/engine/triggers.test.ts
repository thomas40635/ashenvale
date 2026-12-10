import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { seedState } from '../rng'
import { FIXTURE } from './__fixtures__/content'
import { edit, enemy, eventTypes, give, hitsOf, makeSetup, patch, source, start } from './__fixtures__/helpers'
import { createCombat, endPlayerTurn, endTurn, playCard, resolveEnemyTurn, startPlayerTurn } from './index'
import type { CombatState, Effect, PassiveSource, Trigger } from '../types'

beforeAll(() => setContent(FIXTURE))

const relic = (...triggers: Trigger[]): PassiveSource => source('relique', { name: 'Relique', triggers })
const block = (amount: number): Effect => ({ kind: 'block', amount })

function play(state: CombatState, defId: string, target?: string) {
  const [s, uid] = give(state, defId)
  return playCard(s, uid, target)
}

const fired = (events: { t: string }[]) => events.filter((e) => e.t === 'trigger').length

describe('moments des déclencheurs', () => {
  it('combatStart : une fois, avant la première pioche', () => {
    const r = createCombat(
      makeSetup({ deck: Array(8).fill('garde'), sources: [relic({ on: 'combatStart', effects: [{ kind: 'status', status: 'force', stacks: 1, target: 'self' }, { kind: 'draw', amount: 1 }] })] }),
    )
    expect(r.state.player.statuses.force).toBe(1)
    const types = eventTypes(r.events)
    expect(types.indexOf('trigger')).toBeLessThan(types.indexOf('turnStart'))
    // 1 carte piochée par le déclencheur, puis la main normale.
    expect(r.state.hand).toHaveLength(6)
    expect(fired(endTurn(r.state).events)).toBe(0)
  })

  it('turnStart : après la pioche, à chaque tour', () => {
    const r = createCombat(makeSetup({ deck: ['garde'], sources: [relic({ on: 'turnStart', effects: [block(3)] })] }))
    const types = eventTypes(r.events)
    expect(types.indexOf('trigger')).toBeGreaterThan(types.lastIndexOf('draw'))
    expect(r.state.player.block).toBe(3)
    expect(endTurn(r.state).state.player.block).toBe(3)
  })

  it('turnEnd : avant la défausse', () => {
    const s = start({ deck: ['garde'], sources: [relic({ on: 'turnEnd', effects: [block(2)] })] })
    const r = endPlayerTurn(s)
    expect(r.state.player.block).toBe(2)
    const types = eventTypes(r.events)
    expect(types.indexOf('trigger')).toBeLessThan(types.indexOf('discard'))
  })

  it('roundEnd : au début du tour suivant (pas au tour 1), avant le retrait des Marques', () => {
    const s = start({ sources: [relic({ on: 'roundEnd', effects: [{ kind: 'damage', amount: 1, target: 'allEnemies' }] })] })
    expect(enemy(s).hp).toBe(40)
    const marked = edit(endPlayerTurn(s).state, (x) => (x.enemies[0].statuses.marque = 2))
    const r = startPlayerTurn(marked)
    // 1 + Marque 2 : la Marque est encore là quand le déclencheur agit.
    expect(enemy(r.state).hp).toBe(37)
    expect(eventTypes(r.events).indexOf('trigger')).toBeLessThan(eventTypes(r.events).indexOf('turnStart'))
  })

  it('cardPlayed : après la résolution complète de la carte', () => {
    const s = start({ sources: [relic({ on: 'cardPlayed', effects: [block(1)] })] })
    const r = play(s, 'frappe', 'e1')
    expect(eventTypes(r.events)).toEqual(['energy', 'play', 'hit', 'discard', 'trigger', 'block'])
  })

  it('playerHit : quand le joueur perd des PV sur un coup ennemi, la cible est l’attaquant', () => {
    const src = relic({ on: 'playerHit', effects: [{ kind: 'damage', amount: 1, target: 'target' }] })
    const s = endPlayerTurn(start({ enemies: ['brute', 'mannequin'], sources: [src] })).state
    const r = resolveEnemyTurn(s, 'e1')
    expect(fired(r.events)).toBe(1)
    expect(hitsOf(r.events, { source: 'player' })[0].target).toBe('e1')
    // Coup absorbé : pas de déclenchement.
    expect(fired(resolveEnemyTurn(patch(s, 'player', { block: 20 }), 'e1').events)).toBe(0)
    // Perte de PV hors attaque (Brûlure) : pas de déclenchement.
    const burnt = start({ sources: [src] })
    expect(fired(endPlayerTurn(edit(burnt, (x) => (x.player.statuses.brulure = 2))).events)).toBe(0)
  })

  it('enemyDied : notSummon ignore les invocations', () => {
    const src = relic({ on: 'enemyDied', filter: { notSummon: true }, effects: [block(5)] })
    let s = start({ enemies: ['chef', 'serviteur'], sources: [src] })
    s = patch(s, 'e2', { hp: 1 })
    let r = play(s, 'frappe', 'e2')
    expect(fired(r.events)).toBe(0)
    r = play(patch(s, 'e1', { hp: 1 }), 'frappe', 'e1')
    expect(fired(r.events)).toBe(1)
  })
})

describe('filtres et compteurs', () => {
  it('cardType, element, elemental', () => {
    const s = start({
      sources: [
        source('a', { triggers: [{ on: 'cardPlayed', filter: { cardType: 'attaque' }, effects: [block(1)] }] }),
        source('f', { triggers: [{ on: 'cardPlayed', filter: { element: 'feu' }, effects: [block(10)] }] }),
        source('e', { triggers: [{ on: 'cardPlayed', filter: { elemental: true }, effects: [block(100)] }] }),
      ],
    })
    expect(play(s, 'frappe', 'e1').state.player.block).toBe(1)
    expect(play(s, 'garde').state.player.block).toBe(5)
    expect(play(s, 'tison', 'e1').state.player.block).toBe(111)
    expect(play(s, 'etincelle', 'e1').state.player.block).toBe(100)
    expect(play(s, 'savoir').state.player.block).toBe(0)
  })

  it('everyN : une occurrence sur N, compteur sur tout le combat', () => {
    let s = start({ sources: [relic({ on: 'cardPlayed', filter: { cardType: 'attaque', everyN: 3 }, effects: [block(4)] })] })
    const counts: number[] = []
    for (let i = 0; i < 2; i++) {
      const r = play(s, 'frappe', 'e1')
      counts.push(fired(r.events))
      s = r.state
    }
    s = endTurn(s).state
    for (let i = 0; i < 4; i++) {
      const r = play(edit(s, (x) => (x.energy = 3)), 'frappe', 'e1')
      counts.push(fired(r.events))
      s = r.state
    }
    // Les Défenses ne comptent pas.
    s = play(s, 'garde').state
    expect(counts).toEqual([0, 0, 1, 0, 0, 1])
    expect(s.counters['every:relique#0']).toBe(6)
  })

  it('firstPerTurn : au plus une fois par tour, remis à zéro au tour suivant', () => {
    let s = start({ sources: [relic({ on: 'cardPlayed', filter: { firstPerTurn: true }, effects: [block(2)] })] })
    s = play(s, 'garde').state
    s = play(s, 'garde').state
    expect(s.player.block).toBe(12)
    s = endTurn(s).state
    s = play(s, 'garde').state
    expect(s.player.block).toBe(7)
  })

  it('limit : nombre maximum de déclenchements par combat', () => {
    let s = start({ sources: [relic({ on: 'cardPlayed', limit: 2, effects: [block(1)] })] })
    let total = 0
    for (let i = 0; i < 3; i++) {
      const r = play(s, 'elan')
      total += fired(r.events)
      s = r.state
    }
    s = endTurn(s).state
    total += fired(play(s, 'elan').events)
    expect(total).toBe(2)
  })

  it('événement trigger puis effets ; source joueur par défaut', () => {
    const r = play(start({ sources: [relic({ on: 'cardPlayed', effects: [block(1)] })] }), 'elan')
    const i = r.events.findIndex((e) => e.t === 'trigger')
    expect(r.events[i]).toEqual({ t: 'trigger', sourceId: 'relique', name: 'Relique' })
    expect(r.events[i + 1]).toEqual({ t: 'block', target: 'player', amount: 1, blockAfter: 1 })
  })

  it('cible : celle de la carte déclenchante si elle vit, sinon un ennemi aléatoire', () => {
    const src = relic({ on: 'cardPlayed', effects: [{ kind: 'damage', amount: 2, target: 'target' }] })
    const s = start({ enemies: ['mannequin', 'mannequin', 'mannequin'], sources: [src] })
    const r = play(s, 'marque', 'e2')
    expect(hitsOf(r.events)[0].target).toBe('e2')
    const targets = new Set<string>()
    for (let seed = 0; seed < 30; seed++) {
      const x = edit(patch(s, 'e2', { hp: 6 }), (y) => (y.rngState = seedState(seed)))
      const rr = play(x, 'frappe', 'e2')
      const hits = hitsOf(rr.events)
      expect(hits[0].target).toBe('e2')
      expect(hits[1].target).not.toBe('e2')
      targets.add(hits[1].target)
    }
    expect([...targets].sort()).toEqual(['e1', 'e3'])
  })

  it('profondeur de déclenchements imbriqués plafonnée à 4', () => {
    const src = relic({ on: 'enemyDied', effects: [{ kind: 'damage', amount: 1, target: 'randomEnemy' }] })
    let s = start({ enemies: Array(6).fill('mannequin'), sources: [src] })
    s = edit(s, (x) => x.enemies.forEach((e) => (e.hp = 1)))
    const r = play(s, 'frappe', 'e1')
    expect(fired(r.events)).toBe(4)
    expect(r.state.enemies.filter((e) => e.alive)).toHaveLength(1)
    expect(r.state.phase).toBe('player')
  })

  it('elementProc déclenché : élément de la carte déclenchante', () => {
    const src = relic({ on: 'cardPlayed', filter: { elemental: true }, effects: [{ kind: 'elementProc' }] })
    const r = play(start({ sources: [src] }), 'tison', 'e1')
    expect(enemy(r.state).statuses.brulure).toBe(5)
    const r2 = play(start({ sources: [src] }), 'givre', 'e1')
    // Givre applique Gel 2 lui-même, puis le déclencheur Gel 2 (dans la limite du plafond du Gel).
    expect(enemy(r2.state).statuses.gel).toBe(Math.min(4, RULES.maxGelStacks))
    expect(RULES.maxGelStacks).toBeLessThan(4)
  })
})

describe('lieux : side', () => {
  it('side « enemies » : chaque ennemi vivant devient source', () => {
    const s = start({ enemies: ['mannequin', 'mannequin'], placeId: 'rempart' })
    expect(s.sources.at(-1)).toMatchObject({ id: 'place:rempart:0', origin: 'place', name: 'Rempart' })
    expect(s.enemies.map((e) => e.block)).toEqual([2, 2])
    expect(s.player.block).toBe(0)
  })

  it('side « all » : le joueur puis chaque ennemi, en fin de round', () => {
    const s = endPlayerTurn(start({ enemies: ['mannequin', 'mannequin'], placeId: 'volcan' })).state
    const r = startPlayerTurn(s)
    expect(r.state.player.hp).toBe(68)
    expect(r.state.enemies.map((e) => e.hp)).toEqual([38, 38])
    expect(hitsOf(r.events).map((h) => h.target)).toEqual(['player', 'e1', 'e2'])
    expect(fired(r.events)).toBe(1)
  })

  it('un lieu peut finir le combat en fin de round', () => {
    const s = endPlayerTurn(patch(start({ placeId: 'volcan' }), 'e1', { hp: 2 })).state
    const r = startPlayerTurn(s)
    expect(r.state.phase).toBe('won')
    expect(r.state.turn).toBe(1)
  })
})
