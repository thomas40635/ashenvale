import { describe, expect, it } from 'vitest'
import { getCardCost, livingEnemies } from '../../../game/engine'
import { rand } from '../../../game/rng'
import type { CombatState, HeroId } from '../../../game/types'
import { startCombat } from './__fixtures__/combats'
import { FORECAST_SEEDS, forecastPlay } from './forecast'

/** Combat réel dont la main contient la carte donnée (uid 'x'), mana plein. */
function withCard(hero: HeroId, enemies: string[], defId: string, seed = 3): CombatState {
  const s = startCombat(hero, enemies, seed)
  return { ...s, energy: 9, hand: [{ uid: 'x', defId, upgraded: false }, ...s.hand] }
}

const card = (target?: string) => ({ kind: 'card' as const, uid: 'x', target })

describe('aperçu des effets d’une carte (vrai moteur, sans rien jouer)', () => {
  it('Bouclier : l’armure du héros monte de 5, rien chez les ennemis', () => {
    const s = withCard('sentinelle', ['squelette'], 'bouclier')
    const f = forecastPlay(s, card())
    expect(f).toEqual({ player: { block: s.player.block + 5 }, enemies: {} })
  })

  it('Épée sur un seul ennemi : sa cible est connue, ses PV baissent de 6', () => {
    const s = withCard('sentinelle', ['squelette'], 'epee')
    const [e] = livingEnemies(s)
    expect(forecastPlay(s, card())?.enemies[e.uid]).toEqual({ hp: e.hp - 6 })
  })

  it('Épée face à deux ennemis : rien tant qu’aucun n’est visé, puis l’ennemi visé seulement', () => {
    const s = withCard('sentinelle', ['squelette', 'squelette'], 'epee')
    const [a, b] = livingEnemies(s)
    expect(forecastPlay(s, card())).toBeNull()
    const f = forecastPlay(s, card(b.uid))
    expect(f?.enemies[b.uid]).toEqual({ hp: b.hp - 6 })
    expect(f?.enemies[a.uid]).toBeUndefined()
  })

  it('un coup qui tue le dit (PV à 0, mort certaine)', () => {
    const s = withCard('sentinelle', ['squelette'], 'epee')
    const [e] = livingEnemies(s)
    const low: CombatState = { ...s, enemies: s.enemies.map((x) => (x.uid === e.uid ? { ...x, hp: 4 } : x)) }
    expect(forecastPlay(low, card())?.enemies[e.uid]).toEqual({ hp: 0, dies: true })
  })

  it('l’armure de la cible absorbe d’abord : armure et PV annoncés', () => {
    const s = withCard('sentinelle', ['squelette'], 'epee')
    const [e] = livingEnemies(s)
    const guarded: CombatState = { ...s, enemies: s.enemies.map((x) => (x.uid === e.uid ? { ...x, block: 4 } : x)) }
    expect(forecastPlay(guarded, card())?.enemies[e.uid]).toEqual({ block: 0, hp: e.hp - 2 })
  })

  it('jamais de coup double dans l’aperçu, même avec 100 % de chances', () => {
    const s = withCard('sentinelle', ['squelette'], 'epee')
    const [e] = livingEnemies(s)
    const lucky: CombatState = {
      ...s,
      sources: [...s.sources, { id: 'test', name: 'Test', origin: 'relic', modifiers: [{ kind: 'critChance', pct: 100 }], triggers: [] }],
    }
    expect(forecastPlay(lucky, card())?.enemies[e.uid]).toEqual({ hp: e.hp - 6 })
  })

  it('cibles au hasard : rien de promis face à plusieurs ennemis, tout face à un seul', () => {
    const two = withCard('ombre', ['squelette', 'squelette'], 'lancer-de-dagues')
    expect(forecastPlay(two, card())).toBeNull()
    const one = withCard('ombre', ['squelette'], 'lancer-de-dagues')
    const [e] = livingEnemies(one)
    expect(forecastPlay(one, card())?.enemies[e.uid]).toEqual({ hp: e.hp - 6 })
  })

  it('carte trop chère ou hors du tour du joueur : aucun aperçu ; l’état n’est jamais modifié', () => {
    const s = withCard('sentinelle', ['squelette'], 'bouclier')
    const copy = structuredClone(s)
    forecastPlay(s, card())
    expect(s).toEqual(copy)
    expect(forecastPlay({ ...s, energy: getCardCost(s, 'x') - 1 }, card())).toBeNull()
    expect(forecastPlay({ ...s, phase: 'enemy' }, card())).toBeNull()
  })

  it('pouvoir Charge : l’armure du héros part, l’ennemi la prend en dégâts', () => {
    const base = startCombat('sentinelle', ['squelette'], 3, { powers: [{ id: 'sang-bouillant', upgraded: false }, { id: 'charge', upgraded: false }] })
    const s: CombatState = { ...base, player: { ...base.player, block: 10 } }
    const [e] = livingEnemies(s)
    const f = forecastPlay(s, { kind: 'power', slot: 1 })
    expect(f?.player).toEqual({ block: 0 })
    expect(f?.enemies[e.uid]?.hp).toBeLessThan(e.hp)
    // Sans armure, la Charge n'a aucune prise : rien à annoncer.
    expect(forecastPlay(base, { kind: 'power', slot: 1 })).toBeNull()
  })

  it('altérations : Rage gagnée par la carte Rage, puis consumée par l’Épée (0 : elle part)', () => {
    const s = withCard('sentinelle', ['squelette'], 'rage')
    expect(forecastPlay(s, card())?.player.statuses).toEqual({ rage: 4 })
    const raged = withCard('sentinelle', ['squelette'], 'epee')
    const angry: CombatState = { ...raged, player: { ...raged.player, statuses: { ...raged.player.statuses, rage: 4 } } }
    const [e] = livingEnemies(angry)
    const f = forecastPlay(angry, card())
    expect(f?.player.statuses).toEqual({ rage: 0 })
    expect(f?.enemies[e.uid]?.hp).toBe(e.hp - 10)
  })

  it('altérations sur l’ennemi visé seulement : Poison posé par la Fiole de venin ; rien sur un ennemi tué', () => {
    const s = withCard('ombre', ['squelette', 'squelette'], 'fiole-de-venin')
    const [a, b] = livingEnemies(s)
    expect(forecastPlay(s, card())).toBeNull()
    const f = forecastPlay(s, card(a.uid))
    expect(f?.enemies[a.uid]?.statuses?.poison).toBeGreaterThanOrEqual(6)
    expect(f?.enemies[b.uid]).toBeUndefined()
    const sword = withCard('sentinelle', ['squelette'], 'epee')
    const [e] = livingEnemies(sword)
    const low: CombatState = { ...sword, enemies: sword.enemies.map((x) => (x.uid === e.uid ? { ...x, hp: 2, statuses: { marque: 1 } } : x)) }
    expect(forecastPlay(low, card())?.enemies[e.uid]).toEqual({ hp: 0, dies: true })
  })

  it('les graines ont leurs deux premiers tirages aux extrêmes, dans les quatre combinaisons', () => {
    const draws = FORECAST_SEEDS.map((seed) => {
      const h = { rngState: seed }
      return [rand(h), rand(h)].map((r) => (r < 0.004 ? 'L' : r > 0.996 ? 'H' : '?')).join('')
    })
    expect(draws.sort()).toEqual(['HH', 'HL', 'LH', 'LL'])
  })
})
