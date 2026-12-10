import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { randInt, seedState } from '../rng'
import { FIXTURE } from './__fixtures__/content'
import { deepFreeze, edit, enemy, eventTypes, give, makeSetup, patch, source, start, withSources } from './__fixtures__/helpers'
import {
  canPlayCard,
  createCombat,
  describeCard,
  endPlayerTurn,
  endTurn,
  enemyActionOrder,
  getCardCost,
  needsTarget,
  playCard,
  previewIntent,
  resolveCard,
  resolveEnemyTurn,
  startPlayerTurn,
} from './index'
import type { CombatEvent, CombatSetup, CombatState, Step } from '../types'

beforeAll(() => setContent(FIXTURE))

describe('mise en place', () => {
  it('joueur, ennemis, pioche, sources, intentions, tour 1', () => {
    const setup = makeSetup({
      enemies: ['cuirasse', 'variable', 'brute'],
      deck: Array(10).fill('garde'),
      placeId: 'sanctuaire',
      sources: [source('hero', { origin: 'hero' })],
      kind: 'elite',
    })
    const { state: s, events } = createCombat(setup)
    expect(s.player).toEqual({
      uid: 'player',
      name: 'Héros sentinelle',
      hp: 70,
      maxHp: 80,
      block: 0,
      statuses: {},
      side: 'player',
      heroId: 'sentinelle',
    })
    expect(s.enemies.map((e) => e.uid)).toEqual(['e1', 'e2', 'e3'])
    expect(enemy(s, 'e1')).toMatchObject({ block: 8, statuses: { force: 2 }, hp: 30, maxHp: 30, tier: 'commun', phase: -1 })
    expect(enemy(s, 'e2').hp).toBeGreaterThanOrEqual(10)
    expect(enemy(s, 'e2').hp).toBeLessThanOrEqual(20)
    expect(enemy(s, 'e2').maxHp).toBe(enemy(s, 'e2').hp)
    expect(s.enemies.map((e) => e.intent)).toEqual(['coup', 'attente', 'coup'])
    expect(s.sources.map((x) => [x.id, x.origin])).toEqual([
      ['hero', 'hero'],
      ['place:sanctuaire:0', 'place'],
    ])
    expect(s).toMatchObject({ kind: 'elite', turn: 1, phase: 'player', energy: 3, maxEnergy: 3, placeId: 'sanctuaire' })
    // Sans acte, ni Chance, ni pouvoir : acte 1, Chance 0, aucun pouvoir.
    expect(s).toMatchObject({ act: 1, luck: 0, powers: [] })
    expect(s.hand).toHaveLength(5)
    expect(s.drawPile).toHaveLength(5)
    expect(s.stats.turns).toBe(1)
    expect(eventTypes(events)).toEqual(['intent', 'intent', 'intent', 'turnStart', 'energy', ...Array(5).fill('draw')])
    // Le deck reçu n'est pas modifié et la pioche est mélangée.
    expect(setup.deck.map((c) => c.uid)).toEqual(Array.from({ length: 10 }, (_, i) => `d${i + 1}`))
  })

  it('PV des ennemis tirés dans def.hp avec la graine', () => {
    const hps = new Set<number>()
    for (let seed = 0; seed < 40; seed++) hps.add(enemy(start({ enemies: ['variable'], seed })).hp)
    expect(Math.min(...hps)).toBeGreaterThanOrEqual(10)
    expect(Math.max(...hps)).toBeLessThanOrEqual(20)
    expect(hps.size).toBeGreaterThan(5)
  })

  it('sans ennemi : victoire immédiate', () => {
    const r = createCombat(makeSetup({ enemies: [] }))
    expect(r.state.phase).toBe('won')
    expect(r.events.at(-1)).toEqual({ t: 'won' })
  })
})

describe('déroulé des tours', () => {
  it('fin du tour du joueur : main défaussée, phase ennemie', () => {
    const s = start({ deck: Array(6).fill('garde') })
    const r = endPlayerTurn(s)
    expect(r.state.phase).toBe('enemy')
    expect(r.state.hand).toHaveLength(0)
    expect(r.state.discardPile).toHaveLength(5)
    expect(r.events.filter((e) => e.t === 'discard')).toHaveLength(5)
    expect(endPlayerTurn(r.state).state).toBe(r.state)
  })

  it('tour d’un ennemi : événements dans l’ordre', () => {
    const s = endPlayerTurn(start({ enemies: ['brute'] })).state
    const r = resolveEnemyTurn(s, 'e1')
    expect(eventTypes(r.events)).toEqual(['enemyTurn', 'move', 'hit', 'intent'])
    expect(r.events[1]).toEqual({ t: 'move', uid: 'e1', moveId: 'coup', icons: ['attaque'] })
    expect(r.state.player.hp).toBe(64)
    expect(r.state.stats.damageTaken).toBe(6)
    expect(enemy(r.state).history).toEqual(['coup'])
    expect(enemy(r.state).intent).toBe('double')
    // Refus : phase joueur, ennemi mort ou inconnu.
    expect(resolveEnemyTurn(start({ enemies: ['brute'] }), 'e1').events).toEqual([])
    expect(resolveEnemyTurn(patch(s, 'e1', { hp: 0 }), 'e1').events).toEqual([])
    expect(resolveEnemyTurn(s, 'e7').events).toEqual([])
  })

  it('début du tour suivant : tour +1, pioche, phase joueur', () => {
    const s0 = start({ deck: Array(12).fill('garde') })
    const s = endPlayerTurn(playCard(s0, s0.hand[0].uid).state).state
    const r = startPlayerTurn(s)
    expect(r.state).toMatchObject({ turn: 2, phase: 'player', energy: 3, cardsPlayedThisTurn: 0 })
    expect(r.state.hand).toHaveLength(5)
    expect(r.state.stats.turns).toBe(2)
    expect(r.events.slice(0, 2)).toEqual([
      { t: 'turnStart', turn: 2 },
      { t: 'energy', delta: 1, total: 3 },
    ])
    expect(startPlayerTurn(r.state).state).toBe(r.state)
  })

  it('endTurn : joueur, chaque ennemi dans l’ordre, puis tour suivant', () => {
    const s = start({ enemies: ['brute', 'mannequin', 'brute'] })
    expect(enemyActionOrder(s)).toEqual(['e1', 'e2', 'e3'])
    const r = endTurn(patch(s, 'e2', { hp: 0 }))
    expect(r.events.filter((e) => e.t === 'enemyTurn')).toEqual([
      { t: 'enemyTurn', uid: 'e1' },
      { t: 'enemyTurn', uid: 'e3' },
    ])
    expect(r.state.turn).toBe(2)
    expect(r.state.player.hp).toBe(58)
  })

  it('défaite : le joueur tombe à 0 PV pendant la phase ennemie, la suite est ignorée', () => {
    const s = patch(start({ enemies: ['brute', 'brute'] }), 'player', { hp: 6 })
    const r = endTurn(s)
    expect(r.state.phase).toBe('lost')
    expect(r.state.player.hp).toBe(0)
    expect(r.events.filter((e) => e.t === 'enemyTurn')).toHaveLength(1)
    expect(r.events.slice(-2)).toEqual([{ t: 'death', uid: 'player' }, { t: 'lost' }])
    expect(r.state.turn).toBe(1)
  })

  it('victoire : plus aucun ennemi vivant, plus aucune action ensuite', () => {
    const [s, uid] = give(patch(start({ deck: ['frappe'] }), 'e1', { hp: 6 }), 'frappe')
    const r = playCard(s, uid, 'e1')
    expect(r.state.phase).toBe('won')
    expect(r.events.slice(-2)).toEqual([{ t: 'death', uid: 'e1' }, { t: 'won' }])
    const [w, uid2] = give(r.state, 'frappe')
    expect(canPlayCard(w, uid2, 'e1')).toEqual({ ok: false, reason: 'phase' })
    for (const step of [playCard(w, uid2), endTurn(w), endPlayerTurn(w), startPlayerTurn(w), resolveEnemyTurn(w, 'e1')]) {
      expect(step.state).toBe(w)
      expect(step.events).toEqual([])
    }
  })

  it('limite : au-delà de RULES.maxTurns, défaite, avec sa cause', () => {
    let s = edit(endPlayerTurn(start()).state, (x) => (x.turn = RULES.maxTurns - 1))
    let r = startPlayerTurn(s)
    expect(r.state).toMatchObject({ turn: RULES.maxTurns, phase: 'player' })
    expect(r.state.timedOut).toBeUndefined()
    s = endPlayerTurn(r.state).state
    r = startPlayerTurn(s)
    expect(r.state.phase).toBe('lost')
    expect(r.state.timedOut).toBe(true)
    expect(r.events.at(-1)).toEqual({ t: 'lost', reason: 'turns' })
  })

  it('limite annoncée : dès RULES.enrageTurn, chaque ennemi gagne RULES.enrageForce Force par round', () => {
    expect(RULES.enrageTurn).toBeLessThan(RULES.maxTurns)
    let s = edit(endPlayerTurn(start({ enemies: ['brute', 'brute'] })).state, (x) => (x.turn = RULES.enrageTurn - 2))
    s = startPlayerTurn(s).state
    expect(s.enemies.map((e) => e.statuses.force ?? 0)).toEqual([0, 0])
    const r = startPlayerTurn(endPlayerTurn(s).state)
    expect(r.state.turn).toBe(RULES.enrageTurn)
    expect(r.state.enemies.map((e) => e.statuses.force)).toEqual([RULES.enrageForce, RULES.enrageForce])
    expect(r.events).toContainEqual({ t: 'status', target: 'e1', status: 'force', delta: RULES.enrageForce, total: RULES.enrageForce })
    s = startPlayerTurn(endPlayerTurn(r.state).state).state
    expect(s.enemies[0].statuses.force).toBe(2 * RULES.enrageForce)
  })

  it('énergie gagnée pendant la phase ennemie : ajoutée au tour suivant (Trophée sur une mort par Poison)', () => {
    const trophy = source('trophee', { triggers: [{ on: 'enemyDied', effects: [{ kind: 'energy', amount: 1 }] }] })
    let s = withSources(start({ enemies: ['brute', 'brute'] }), trophy)
    s = endPlayerTurn(s).state
    s = edit(s, (x) => {
      x.enemies[0].hp = 2
      x.enemies[0].statuses.poison = 5
    })
    const r = resolveEnemyTurn(s, 'e1')
    expect(r.state.enemies[0].alive).toBe(false)
    expect(r.state.energy).toBe(s.energy)
    const next = startPlayerTurn(resolveEnemyTurn(r.state, 'e2').state)
    expect(next.state.energy).toBe(next.state.maxEnergy + 1)
    expect(next.state.counters['energy:banked']).toBeUndefined()
  })

  it('mana d’un déclencheur turnStart (Maîtrise, Sablier) : pour le tour même, à chaque tour', () => {
    const maitrise = source('maitrise', { triggers: [{ on: 'turnStart', effects: [{ kind: 'energy', amount: 1 }] }] })
    const sablier = source('sablier', { triggers: [{ on: 'turnStart', filter: { everyN: 3 }, effects: [{ kind: 'energy', amount: 1 }] }] })
    let s = createCombat(makeSetup({ enemies: ['mannequin'], sources: [maitrise, sablier] })).state
    const mana = [s.energy]
    let step: Step = { state: s, events: [] }
    for (let turn = 2; turn <= 4; turn++) {
      step = endTurn(s)
      s = step.state
      mana.push(s.energy)
    }
    // Tours 1 à 4 (3 mana de base) : Maîtrise chaque tour, le Sablier au tour 3 ; rien n'attend le tour suivant.
    expect(mana).toEqual([4, 4, 5, 4])
    expect(s.counters['energy:banked']).toBeUndefined()
    // L'événement energy du mana gagné à l'ouverture suit la pioche du tour.
    expect(step.events.filter((e) => e.t === 'energy').at(-1)).toMatchObject({ delta: 1, total: s.energy })
  })

  it('garde-fou : RULES.maxCardsPerTurn cartes par tour', () => {
    let s = start({ deck: Array(40).fill('elan') })
    let played = 0
    for (let i = 0; i < 40; i++) {
      s = edit(s, (x) => {
        if (x.hand.length === 0) x.hand.push({ uid: `x${i}`, defId: 'elan', upgraded: false })
      })
      const r = playCard(s, s.hand[0].uid)
      if (r.events.length === 0) break
      played++
      s = r.state
    }
    expect(played).toBe(RULES.maxCardsPerTurn)
    expect(canPlayCard(s, s.hand[0].uid)).toEqual({ ok: false, reason: 'limit' })
    expect(canPlayCard(endTurn(s).state, endTurn(s).state.hand[0].uid)).toEqual({ ok: true })
  })
})

/** Partie scriptée : joue au hasard (avec une graine de script) jusqu'à la fin ou n étapes. */
function simulate(setup: CombatSetup, scriptSeed: number, maxSteps = 200): { states: CombatState[]; events: CombatEvent[] } {
  const g = { rngState: seedState(scriptSeed) }
  let step: Step = createCombat(setup)
  const states = [step.state]
  const events = [...step.events]
  for (let i = 0; i < maxSteps && (step.state.phase === 'player' || step.state.phase === 'enemy'); i++) {
    const s = step.state
    const playable = s.hand.filter((c) => canPlayCard(s, c.uid, enemyActionOrder(s)[0]).ok)
    if (playable.length > 0 && randInt(g, 0, 3) > 0) {
      const card = playable[randInt(g, 0, playable.length - 1)]
      const targets = enemyActionOrder(s)
      step = playCard(s, card.uid, targets[randInt(g, 0, targets.length - 1)])
    } else {
      step = endTurn(s)
    }
    states.push(step.state)
    events.push(...step.events)
  }
  return { states, events }
}

const bigSetup = (seed: number) =>
  makeSetup({
    seed,
    hp: 80,
    enemies: ['chef', 'brute', 'colosse'],
    placeId: 'volcan',
    deck: ['frappe', 'garde', 'triple', 'balayage', 'rafale', 'tison', 'morsure', 'aura', 'pioche', 'renfort', 'soin', 'echo', 'percee', 'etincelle'].map(
      (defId, i) => ({ uid: `d${i + 1}`, defId, upgraded: i % 3 === 0, mod: defId === 'frappe' ? 'embrasee' : undefined }),
    ),
    sources: [
      source('crit', { modifiers: [{ kind: 'critChance', pct: 20 }] }),
      source('relique', { triggers: [{ on: 'cardPlayed', filter: { everyN: 2 }, effects: [{ kind: 'damage', amount: 2, target: 'randomEnemy' }] }] }),
    ],
  })

describe('déterminisme et pureté', () => {
  it('même graine + mêmes actions = même résultat', () => {
    for (const seed of [1, 2, 3, 99]) {
      const a = simulate(bigSetup(seed), seed)
      const b = simulate(bigSetup(seed), seed)
      expect(JSON.stringify(a)).toBe(JSON.stringify(b))
      expect(a.states.length).toBeGreaterThan(5)
    }
    // Une autre graine de combat change le déroulé.
    expect(JSON.stringify(simulate(bigSetup(1), 1).events)).not.toBe(JSON.stringify(simulate(bigSetup(2), 1).events))
  })

  it('les parties se terminent (victoire ou défaite) et restent cohérentes', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { states } = simulate(bigSetup(seed), seed, 400)
      for (const s of states) {
        const total = s.hand.length + s.drawPile.length + s.discardPile.length + s.exhaustPile.length
        const created = s.nextUid - 1
        expect(total).toBe(14 + created)
        expect(s.hand.length).toBeLessThanOrEqual(RULES.maxHandSize)
        expect(s.player.hp).toBeGreaterThanOrEqual(0)
        expect(s.enemies.filter((e) => e.alive).length).toBeLessThanOrEqual(RULES.maxEnemies)
        for (const e of s.enemies) if (!e.alive) expect(e.hp).toBeLessThanOrEqual(0)
      }
      expect(['won', 'lost']).toContain(states.at(-1)?.phase)
    }
  })

  it('pureté : un état gelé en profondeur n’est jamais modifié', () => {
    const setup = deepFreeze(bigSetup(5))
    const first = createCombat(setup)
    let s = first.state
    for (let i = 0; i < 60 && (s.phase === 'player' || s.phase === 'enemy'); i++) {
      const frozen = deepFreeze(structuredClone(s))
      const snapshot = JSON.stringify(frozen)
      const target = enemyActionOrder(frozen)[0]
      for (const c of frozen.hand) {
        getCardCost(frozen, c.uid)
        needsTarget(frozen, c.uid)
        canPlayCard(frozen, c.uid, target)
        describeCard(resolveCard(c), { state: frozen, targetUid: target })
      }
      for (const e of frozen.enemies) previewIntent(frozen, e.uid)
      const next =
        frozen.hand.length > 0 && i % 3 !== 2 ? playCard(frozen, frozen.hand[0].uid, target) : endTurn(frozen)
      if (frozen.phase === 'player') {
        const ended = endPlayerTurn(frozen)
        for (const uid of enemyActionOrder(ended.state)) resolveEnemyTurn(deepFreeze(ended.state), uid)
        startPlayerTurn(deepFreeze(ended.state))
      }
      expect(JSON.stringify(frozen)).toBe(snapshot)
      s = next.state
    }
    expect(JSON.stringify(setup)).toBe(JSON.stringify(bigSetup(5)))
  })
})
