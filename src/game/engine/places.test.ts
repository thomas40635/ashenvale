// Lieux en combat (REGLES §2.10), avec le vrai contenu : l'acte N applique les N premiers effets, une source par
// effet (compteurs séparés), source neutre pour les altérations posées par un lieu, intentions exactes.
import { beforeAll, describe, expect, it } from 'vitest'
import { setContent } from '../content'
import { CONTENT } from '../data'
import type { CombatState, Content, HeroId, PassiveSource } from '../types'
import { FIXTURE } from './__fixtures__/content'
import { edit, enemy, give, hitsOf, makeSetup, patch, source } from './__fixtures__/helpers'
import type { SetupOptions } from './__fixtures__/helpers'
import { createCombat, endPlayerTurn, endTurn, livingEnemies, playCard, previewIntent, resolveEnemyTurn } from './index'

const TEST_CONTENT: Content = { ...CONTENT, enemies: { ...CONTENT.enemies, mannequin: FIXTURE.enemies.mannequin } }

beforeAll(() => setContent(TEST_CONTENT))

const deck = (id: string, n = 10) => Array.from({ length: n }, (_, i) => ({ uid: `d${i + 1}`, defId: id, upgraded: false }))
const fight = (opts: SetupOptions = {}): CombatState => createCombat(makeSetup({ deck: deck('epee'), ...opts })).state
const placeIds = (s: CombatState) => s.sources.filter((x) => x.origin === 'place').map((x) => x.id)

/** Achève un ennemi avec une Épée (PV ramenés à 1, sans armure). */
function kill(state: CombatState, uid: string): CombatState {
  const weak = edit(state, (s) => {
    const e = s.enemies.find((x) => x.uid === uid)!
    e.hp = 1
    e.block = 0
    s.energy = 3
  })
  const [s, card] = give(weak, 'epee')
  return playCard(s, card, uid).state
}

describe('lieux : un effet par acte, une source par effet', () => {
  it('acte 1 : une source ; acte 3 : trois ; identifiants place:<id>:<i>, nom du lieu ; sans acte : acte 1', () => {
    expect(placeIds(fight({ placeId: 'cimetiere', act: 1 }))).toEqual(['place:cimetiere:0'])
    expect(placeIds(fight({ placeId: 'cimetiere', act: 2 }))).toEqual(['place:cimetiere:0', 'place:cimetiere:1'])
    const three = fight({ placeId: 'cimetiere', act: 3 })
    expect(placeIds(three)).toEqual(['place:cimetiere:0', 'place:cimetiere:1', 'place:cimetiere:2'])
    expect(three.sources.filter((x) => x.origin === 'place').every((x) => x.name === 'Cimetière maudit')).toBe(true)
    expect(three).toMatchObject({ act: 3, placeId: 'cimetiere' })
    expect(placeIds(fight({ placeId: 'cimetiere' }))).toEqual(['place:cimetiere:0'])
    // Un lieu à deux effets en acte 3 : ses deux effets seulement.
    expect(placeIds(fight({ placeId: 'foret', act: 3 }))).toEqual(['place:foret:0', 'place:foret:1'])
  })

  it('Cimetière, acte 3 : chaque effet a son compteur ; le 1er mort se relève, le 2e aussi, le 3e non ; +2 XP par mort', () => {
    let s = fight({ placeId: 'cimetiere', act: 3, enemies: ['rat', 'rat', 'rat'] })
    s = kill(s, 'e1')
    expect(livingEnemies(s).map((e) => e.defId)).toEqual(['rat', 'rat', 'squelette-invoque'])
    expect(s.xpEarned).toBe(2)
    s = kill(s, 'e2')
    expect(livingEnemies(s).map((e) => e.defId)).toEqual(['rat', 'squelette-invoque', 'squelette-invoque'])
    s = kill(s, 'e3')
    expect(livingEnemies(s).map((e) => e.defId)).toEqual(['squelette-invoque', 'squelette-invoque'])
    expect(s.xpEarned).toBe(6)
    // Un squelette relevé n'en relève pas d'autre et ne rapporte pas d'XP.
    s = kill(s, 'e4')
    expect(s.enemies).toHaveLength(5)
    expect(s.xpEarned).toBe(6)
    // Acte 2 : un seul mort se relève.
    let two = fight({ placeId: 'cimetiere', act: 2, enemies: ['rat', 'rat', 'rat'] })
    two = kill(kill(two, 'e1'), 'e2')
    expect(two.enemies.filter((e) => e.defId === 'squelette-invoque')).toHaveLength(1)
  })
})

describe('lieux : source neutre', () => {
  const ombre = (extra: PassiveSource[]) => {
    const p = CONTENT.heroes.ombre.passive
    return [source('hero:ombre', { origin: 'hero', triggers: p.triggers ?? [] }), ...extra]
  }
  /** Deux Toxines et Maître toxique : +4 cumuls à chaque Poison que pose l'Ombre. */
  const toxic = [
    source('upgrade:toxines:1', { origin: 'upgrade', modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 1 }] }),
    source('upgrade:toxines:2', { origin: 'upgrade', modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 1 }] }),
    source('power:maitre', { origin: 'power', modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 2 }] }),
  ]

  it('Marais, acte 2 : l’Ombre aux Toxines et au Maître toxique reçoit Poison 2 exactement ; ses propres Poisons gardent leurs bonus', () => {
    const r = createCombat(makeSetup({ heroId: 'ombre' as HeroId, placeId: 'marais', act: 2, sources: ombre(toxic), enemies: ['mannequin'], deck: deck('voile') }))
    expect(r.events).toContainEqual({ t: 'status', target: 'player', status: 'poison', delta: 2, total: 2 })
    // Posé avant l'ouverture du tour 1, il agit aussitôt : 2 PV, puis 1 au tour 2.
    const s = r.state
    expect(s.player.hp).toBe(70 - 2)
    expect(s.player.statuses.poison).toBe(1)
    expect(endTurn(s).state.player.hp).toBe(70 - 3)
    // Lame enduite : Poison 3 + 1 (Marais) + 2 (Toxines) + 2 (Maître toxique).
    const [g, uid] = give(s, 'lame-enduite')
    expect(enemy(playCard(g, uid, 'e1').state).statuses.poison).toBe(8)
  })

  it('Forêt, acte 2 : un seul ennemi au hasard esquive 1 coup, même avec un bonus d’Esquive', () => {
    const dodge = source('b', { modifiers: [{ kind: 'statusBonus', status: 'esquive', amount: 2, side: 'all' }] })
    for (let seed = 0; seed < 10; seed++) {
      const s = fight({ seed, placeId: 'foret', act: 2, sources: [dodge], enemies: ['mannequin', 'mannequin', 'mannequin'] })
      const dodging = s.enemies.filter((e) => e.statuses.esquive)
      expect(dodging, String(seed)).toHaveLength(1)
      expect(dodging[0].statuses.esquive).toBe(1)
    }
    // Acte 1 : pas d'Esquive.
    expect(fight({ placeId: 'foret', act: 1, enemies: ['mannequin', 'mannequin'] }).enemies.some((e) => e.statuses.esquive)).toBe(false)
  })
})

describe('lieux : effets de départ et intentions exactes', () => {
  it('Cavernes, acte 3 : Gel 1 sur le héros au tour 1, 6 armure aux ennemis jusqu’à leur tour', () => {
    const s = fight({ placeId: 'caverne', act: 3, enemies: ['rat', 'rat'] })
    expect(s.player.statuses.gel).toBe(1)
    expect(s.enemies.map((e) => e.block)).toEqual([6, 6])
    const [g, uid] = give(s, 'epee')
    const hit = hitsOf(playCard(g, uid, 'e1').events, { source: 'player', kind: 'attack' })[0]
    expect(hit.amount + hit.blocked).toBe(5)
    const after = endPlayerTurn(s).state
    expect(after.player.statuses.gel).toBeUndefined()
    expect(resolveEnemyTurn(after, 'e1').state.enemies[0].block).toBe(0)
  })

  it('Terres volcaniques, acte 3 : Force 1 pour tous au départ, comptée par l’intention et égale au coup réel', () => {
    for (let seed = 0; seed < 6; seed++) {
      const s = fight({ seed, placeId: 'volcan', act: 3, enemies: ['rat', 'squelette'], deck: deck('bouclier') })
      expect(s.player.statuses.force).toBe(1)
      expect(s.enemies.every((e) => e.statuses.force === 1)).toBe(true)
      let phase = endPlayerTurn(s).state
      for (const e of livingEnemies(phase)) {
        const preview = previewIntent(phase, e.uid)
        const step = resolveEnemyTurn(phase, e.uid)
        const hits = hitsOf(step.events, { source: e.uid, kind: 'attack' })
        if (preview?.damage !== undefined && hits.length > 0) expect(hits[0].amount + hits[0].blocked, `${seed} ${e.uid}`).toBe(preview.damage)
        phase = step.state
      }
    }
  })

  it('Citadelle damnée, acte 3 : −1 mana au tour 1 (Entrave retirée ensuite), Chance 4', () => {
    const s = fight({ placeId: 'citadelle', act: 3 })
    expect(s.energy).toBe(2)
    expect(s.player.statuses.entrave).toBeUndefined()
    expect(endTurn(s).state.energy).toBe(3)
    expect(fight({ placeId: 'citadelle', act: 2 }).energy).toBe(3)
  })

  it('Bibliothèque : XP +50 % sur l’XP des cartes', () => {
    const s = fight({ placeId: 'bibliotheque', act: 1 })
    const [g, uid] = give(patch(s, 'player', {}), 'volonte')
    expect(playCard(g, uid).state.xpEarned).toBe(4)
  })
})
