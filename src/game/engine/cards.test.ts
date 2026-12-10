import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { FIXTURE } from './__fixtures__/content'
import { edit, enemy, eventTypes, give, hitsOf, patch, source, start, withSources } from './__fixtures__/helpers'
import {
  canPlayCard,
  endPlayerTurn,
  endTurn,
  getCardCost,
  needsTarget,
  playCard,
  resolveCard,
  startPlayerTurn,
} from './index'
import type { CombatState, Modifier } from '../types'

beforeAll(() => setContent(FIXTURE))

const mods = (...m: Modifier[]) => source('mods', { modifiers: m })

function play(state: CombatState, defId: string, target?: string) {
  const [s, uid] = give(state, defId)
  return playCard(s, uid, target)
}

describe('resolveCard : forge et transformation', () => {
  it('carte de base', () => {
    const c = resolveCard({ uid: 'x', defId: 'frappe', upgraded: false })
    expect(c).toMatchObject({ id: 'frappe', uid: 'x', defId: 'frappe', cost: 1, element: 'physique', upgraded: false })
    expect(c.effects).toEqual([{ kind: 'damage', amount: 6, target: 'target' }])
    expect('upgrade' in c).toBe(false)
  })

  it('forge : les champs fournis remplacent ceux de base', () => {
    const c = resolveCard({ uid: 'x', defId: 'frappe', upgraded: true })
    expect(c.cost).toBe(0)
    expect(c.effects).toEqual([{ kind: 'damage', amount: 9, target: 'target' }])
  })

  it('transformation : coût, dégâts, coups, perce, vol de vie, onHit, élément, effets ajoutés, éphémère', () => {
    const c = resolveCard({ uid: 'x', defId: 'frappe', upgraded: false, mod: 'embrasee' })
    expect(c).toMatchObject({ cost: 2, element: 'feu', ephemeral: true, modId: 'embrasee', modName: 'embrasée' })
    expect(c.effects).toEqual([
      { kind: 'damage', amount: 8, hits: 2, pierce: 2, lifesteal: 1, onHit: { status: 'brulure', stacks: 1 }, target: 'target' },
      { kind: 'draw', amount: 1 },
    ])
  })

  it('transformation sur une carte forgée, armure, onHit cumulé', () => {
    expect(resolveCard({ uid: 'x', defId: 'frappe', upgraded: true, mod: 'embrasee' })).toMatchObject({ cost: 1 })
    expect(resolveCard({ uid: 'x', defId: 'frappe', upgraded: true, mod: 'embrasee' }).effects[0]).toMatchObject({ amount: 11 })
    expect(resolveCard({ uid: 'x', defId: 'garde', upgraded: false, mod: 'embrasee' }).effects[0]).toEqual({ kind: 'block', amount: 8 })
    setContent({
      ...FIXTURE,
      cardMods: { ...FIXTURE.cardMods, brule: { id: 'brule', name: 'brûlée', appliesTo: ['tison'], damage: { onHit: { status: 'brulure', stacks: 3 } } } },
    })
    expect(resolveCard({ uid: 'x', defId: 'tison', upgraded: false, mod: 'brule' }).effects[0]).toMatchObject({
      onHit: { status: 'brulure', stacks: 5 },
    })
    setContent(FIXTURE)
  })

  it('transformation : coût plancher 0', () => {
    expect(resolveCard({ uid: 'x', defId: 'frappe', upgraded: false, mod: 'allegee' }).cost).toBe(0)
  })

  it('ne modifie pas la définition du contenu', () => {
    const before = JSON.stringify(FIXTURE.cards.frappe)
    resolveCard({ uid: 'x', defId: 'frappe', upgraded: true, mod: 'embrasee' }).effects.push({ kind: 'draw', amount: 9 })
    expect(JSON.stringify(FIXTURE.cards.frappe)).toBe(before)
  })
})

describe('coût effectif', () => {
  const cost = (s: CombatState, defId: string, extra = {}) => {
    const [s2, uid] = give(s, defId, extra)
    return getCardCost(s2, uid)
  }

  it('costDelta : additionné, plancher 0', () => {
    const s = withSources(start(), mods({ kind: 'costDelta', amount: -1 }))
    expect(cost(s, 'frappe')).toBe(0)
    expect(cost(s, 'enorme')).toBe(2)
    expect(cost(withSources(start(), mods({ kind: 'costDelta', amount: -5 })), 'enorme')).toBe(0)
  })

  it('costDelta : minCost porte sur le coût de base forge comprise', () => {
    const s = withSources(start(), mods({ kind: 'costDelta', amount: -1, minCost: 2 }))
    expect(cost(s, 'frappe')).toBe(1)
    expect(cost(s, 'enorme')).toBe(2)
    // Frappe transformée coûte 2, mais son coût de base est 1 : non concernée.
    expect(cost(s, 'frappe', { mod: 'embrasee' })).toBe(2)
  })

  it('costDelta : firstTurnOnly seulement au tour 1', () => {
    const s = withSources(start(), mods({ kind: 'costDelta', amount: -1, firstTurnOnly: true }))
    expect(cost(s, 'frappe')).toBe(0)
    expect(cost(endTurn(s).state, 'frappe')).toBe(1)
  })

  it('transformation + modificateurs, et carte hors main', () => {
    const s = withSources(start({ deck: ['frappe'] }), mods({ kind: 'costDelta', amount: 1 }))
    expect(cost(s, 'frappe', { mod: 'embrasee' })).toBe(3)
    expect(getCardCost(s, 'inconnue')).toBe(0)
  })
})

describe('jouer une carte', () => {
  it('refus : phase, carte absente, injouable, énergie, cible, plafond de cartes', () => {
    let s = start({ enemies: ['mannequin', 'mannequin'] })
    let uid: string
    ;[s, uid] = give(s, 'frappe')
    expect(canPlayCard(endPlayerTurn(s).state, uid, 'e1')).toEqual({ ok: false, reason: 'phase' })
    expect(canPlayCard(s, 'absente')).toEqual({ ok: false, reason: 'unplayable' })
    expect(canPlayCard(s, uid)).toEqual({ ok: false, reason: 'target' })
    expect(canPlayCard(patch(s, 'e1', { hp: 0 }), uid, 'e1')).toEqual({ ok: true })
    expect(canPlayCard(edit(s, (x) => (x.energy = 0)), uid, 'e1')).toEqual({ ok: false, reason: 'energy' })
    expect(canPlayCard(edit(s, (x) => (x.cardsPlayedThisTurn = RULES.maxCardsPerTurn)), uid, 'e1')).toEqual({
      ok: false,
      reason: 'limit',
    })
    const [s2, wound] = give(s, 'blessure')
    expect(canPlayCard(s2, wound)).toEqual({ ok: false, reason: 'unplayable' })
    // Cible morte alors que plusieurs ennemis vivent encore.
    const s3 = edit(start({ enemies: ['mannequin', 'mannequin', 'mannequin'] }), (x) => {
      x.enemies[0].alive = false
      x.enemies[0].hp = 0
    })
    const [s4, uid4] = give(s3, 'frappe')
    expect(canPlayCard(s4, uid4, 'e1')).toEqual({ ok: false, reason: 'target' })
    expect(canPlayCard(s4, uid4, 'e2')).toEqual({ ok: true })
  })

  it('refus : état inchangé (même référence), aucun événement', () => {
    const [s, uid] = give(edit(start(), (x) => (x.energy = 0)), 'frappe')
    const r = playCard(s, uid, 'e1')
    expect(r.state).toBe(s)
    expect(r.events).toEqual([])
  })

  it('ciblage : automatique s’il ne reste qu’un ennemi vivant', () => {
    const [s, uid] = give(start(), 'frappe')
    expect(needsTarget(s, uid)).toBe(false)
    const r = playCard(s, uid)
    expect(r.events.find((e) => e.t === 'play')).toMatchObject({ targetUid: 'e1' })
    const [s2, uid2] = give(start({ enemies: ['mannequin', 'mannequin'] }), 'frappe')
    expect(needsTarget(s2, uid2)).toBe(true)
    const [s3, uid3] = give(s2, 'garde')
    expect(needsTarget(s3, uid3)).toBe(false)
  })

  it('ordre : paiement, carte jouée, effets, défausse', () => {
    const [s, uid] = give(start(), 'frappe')
    const r = playCard(s, uid, 'e1')
    expect(eventTypes(r.events)).toEqual(['energy', 'play', 'hit', 'discard'])
    expect(r.events[0]).toEqual({ t: 'energy', delta: -1, total: 2 })
    expect(r.events[1]).toEqual({ t: 'play', uid, defId: 'frappe', targetUid: 'e1', element: 'physique', cardType: 'attaque' })
    expect(r.state.energy).toBe(2)
    expect(r.state.hand).toHaveLength(0)
    expect(r.state.discardPile.map((c) => c.uid)).toEqual([uid])
    expect(r.state.cardsPlayedThisTurn).toBe(1)
    expect(r.state.stats.cardsPlayed).toBe(1)
  })

  it('Éphémère : vers les cartes éphémères', () => {
    const [s, uid] = give(patch(start(), 'player', { hp: 10 }), 'soin')
    const r = playCard(s, uid)
    expect(r.state.exhaustPile.map((c) => c.uid)).toEqual([uid])
    expect(r.state.discardPile).toHaveLength(0)
    expect(r.events).toContainEqual({ t: 'exhaust', uid })
  })

  it('Pouvoir : vers les cartes éphémères, passif installé pour le reste du combat', () => {
    const [s, uid] = give(start(), 'aura')
    let r = playCard(s, uid)
    expect(r.state.exhaustPile.map((c) => c.uid)).toEqual([uid])
    expect(r.state.sources.at(-1)).toMatchObject({ id: `power:${uid}`, origin: 'power', name: 'Aura' })
    // Modificateur : Feu +2.
    expect(hitsOf(play(r.state, 'tison', 'e1').events)[0].amount).toBe(5)
    // Déclencheur 'turnStart' : 3 armure au tour suivant.
    r = endTurn(r.state)
    expect(r.state.player.block).toBe(3)
  })

  it('Pouvoir : ne réagit pas à sa propre carte', () => {
    const [s, uid] = give(start(), 'echo')
    const r = playCard(s, uid)
    expect(r.state.player.block).toBe(0)
    const r2 = play(r.state, 'frappe', 'e1')
    expect(r2.state.player.block).toBe(1)
    expect(r2.events).toContainEqual({ t: 'trigger', sourceId: `power:${uid}`, name: 'Écho' })
  })

  it('combat gagné en cours de carte : on s’arrête, « won » en dernier', () => {
    const s = patch(start(), 'e1', { hp: 3 })
    const r = play(s, 'coup_garde', 'e1')
    expect(r.state.phase).toBe('won')
    expect(r.state.player.block).toBe(0)
    expect(r.events.at(-1)).toEqual({ t: 'won' })
  })
})

describe('pioche, énergie, cartes créées, XP, soins', () => {
  it('début de tour : main de RULES.handSize cartes', () => {
    const s = start({ deck: Array(12).fill('garde') })
    expect(s.hand).toHaveLength(RULES.handSize)
    expect(s.drawPile).toHaveLength(12 - RULES.handSize)
  })

  it('remélange de la défausse quand la pioche est vide', () => {
    let s = start({ deck: Array(7).fill('garde') })
    s = endPlayerTurn(s).state
    s = edit(s, (x) => (x.phase = 'enemy'))
    const r = startPlayerTurn(s)
    const types = eventTypes(r.events)
    expect(types.filter((t) => t === 'draw')).toHaveLength(5)
    expect(r.events).toContainEqual({ t: 'shuffle', count: 5 })
    expect(types.indexOf('shuffle')).toBe(types.indexOf('draw') + 2)
    expect(r.state.drawPile).toHaveLength(2)
    expect(r.state.discardPile).toHaveLength(0)
  })

  it('pioche et défausse vides : on s’arrête', () => {
    const r = play(start(), 'pioche')
    expect(r.state.hand).toHaveLength(0)
    expect(r.events.filter((e) => e.t === 'draw')).toHaveLength(0)
  })

  it('main pleine : la pioche s’arrête', () => {
    let s = start({ deck: Array(20).fill('garde') })
    s = edit(s, (x) => {
      while (x.hand.length < RULES.maxHandSize - 1) x.hand.push(x.drawPile.shift()!)
    })
    const [s2, uid] = give(s, 'pioche')
    expect(s2.hand).toHaveLength(RULES.maxHandSize)
    const r = playCard(s2, uid)
    expect(r.state.hand).toHaveLength(RULES.maxHandSize)
    expect(r.events.filter((e) => e.t === 'draw')).toHaveLength(1)
  })

  it('pioche supplémentaire plafonnée par tour, remise à zéro au tour suivant', () => {
    let s = start({ deck: Array(60).fill('pioche') })
    let extra = 0
    for (let i = 0; i < 25 && s.hand.length > 0; i++) {
      const r = playCard(s, s.hand[0].uid)
      extra += r.events.filter((e) => e.t === 'draw').length
      s = r.state
    }
    expect(extra).toBe(RULES.maxExtraDrawPerTurn)
    s = endTurn(s).state
    const r = playCard(s, s.hand[0].uid)
    expect(r.events.filter((e) => e.t === 'draw')).toHaveLength(2)
  })

  it('énergie : maxEnergy au début du tour, +N par effet (au-delà du max)', () => {
    const s = start()
    expect(s.energy).toBe(3)
    const r = play(s, 'elan')
    expect(r.state.energy).toBe(4)
    expect(r.events).toContainEqual({ t: 'energy', delta: 1, total: 4 })
    expect(endTurn(r.state).state.energy).toBe(3)
  })

  it('perte de PV directe sur soi', () => {
    const r = play(withSources(start(), mods({ kind: 'damageBonus', amount: 5 })), 'sacrifice')
    expect(r.state.player.hp).toBe(67)
    expect(hitsOf(r.events)[0]).toMatchObject({ kind: 'direct', target: 'player', amount: 3 })
    expect(r.state.energy).toBe(5)
  })

  it('addCard : copie temporaire en main, en défausse si la main est pleine', () => {
    let r = play(start(), 'renfort')
    expect(r.state.hand).toEqual([{ uid: 't1', defId: 'frappe', upgraded: false, temporary: true }])
    expect(r.events).toContainEqual({ t: 'cardCreated', uid: 't1', defId: 'frappe', to: 'hand' })
    expect(r.state.nextUid).toBe(2)
    let s = start({ deck: Array(20).fill('garde') })
    s = edit(s, (x) => {
      while (x.hand.length < RULES.maxHandSize) x.hand.push(x.drawPile.shift()!)
    })
    s = edit(s, (x) => (x.hand[0] = { uid: 'r', defId: 'renfort', upgraded: false }))
    s = edit(s, (x) => x.hand.push({ uid: 'extra', defId: 'garde', upgraded: false }))
    r = playCard(s, 'r')
    expect(r.events).toContainEqual({ t: 'cardCreated', uid: 't1', defId: 'frappe', to: 'discard' })
    expect(r.state.discardPile.map((c) => c.uid)).toContain('t1')
  })

  it('XP : modifiée (xpPct cartes et toutes sources), arrondie bas, plafonnée par combat', () => {
    let r = play(start(), 'etude')
    expect(r.state.xpEarned).toBe(3)
    expect(r.events).toContainEqual({ t: 'xp', amount: 3 })
    const s = withSources(start(), mods({ kind: 'xpPct', pct: 30, source: 'cards' }, { kind: 'xpPct', pct: 20, source: 'all' }))
    r = play(s, 'etude')
    expect(r.state.xpEarned).toBe(4)
    let x = start()
    for (let i = 0; i < 5; i++) x = play(x, 'etude').state
    expect(x.xpEarned).toBe(RULES.maxCardXpPerCombat)
    const last = play(x, 'etude')
    expect(last.events.filter((e) => e.t === 'xp')).toHaveLength(0)
  })

  it('soins : modifiés par healPct du côté de la cible, arrondis bas, plafonnés aux PV max', () => {
    let r = play(patch(start(), 'player', { hp: 40 }), 'soin')
    expect(r.state.player.hp).toBe(46)
    r = play(patch(start({ placeId: 'sanctuaire' }), 'player', { hp: 40 }), 'soin')
    expect(r.state.player.hp).toBe(49)
    r = play(patch(withSources(start(), mods({ kind: 'healPct', pct: 25, side: 'enemies' })), 'player', { hp: 40 }), 'soin')
    expect(r.state.player.hp).toBe(46)
    r = play(patch(start(), 'player', { hp: 78 }), 'soin')
    expect(r.state.player.hp).toBe(80)
    expect(r.events).toContainEqual({ t: 'heal', target: 'player', amount: 2, hpAfter: 80 })
    r = play(start({ hp: 80 }), 'soin')
    expect(r.events.filter((e) => e.t === 'heal')).toHaveLength(0)
  })
})

describe('elementProc', () => {
  it('foudre : coup d’attaque normal sur la cible', () => {
    const r = play(withSources(start(), mods({ kind: 'damageBonus', amount: 1, element: 'foudre' })), 'etincelle', 'e1')
    expect(hitsOf(r.events)[0]).toMatchObject({ kind: 'attack', element: 'foudre', amount: 5, target: 'e1' })
  })

  it('glace : Gel sur la cible ; feu et poison : altération', () => {
    expect(enemy(play(start(), 'givre', 'e1').state).statuses.gel).toBe(2)
  })

  it('arcane : le joueur pioche', () => {
    const r = play(start({ deck: ['garde', 'garde', 'garde', 'garde', 'garde', 'garde'] }), 'savoir')
    expect(r.state.hand).toHaveLength(6)
  })

  it('élément explicite de l’effet', () => {
    setContent({
      ...FIXTURE,
      cards: {
        ...FIXTURE.cards,
        fiole: { ...FIXTURE.cards.givre, id: 'fiole', effects: [{ kind: 'elementProc', element: 'poison' }] },
      },
    })
    expect(enemy(play(start(), 'fiole', 'e1').state).statuses.poison).toBe(3)
    setContent(FIXTURE)
  })
})
