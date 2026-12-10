import { beforeAll, describe, expect, it } from 'vitest'
import '../../../game/data'
import { getContent } from '../../../game/content'
import { newRun } from '../../../game/run'
import { HOME, HOME_ENTRY, heroActionText, heroEntryRanks, heroLabel, heroSpots, homeHeroes, litKnots, progressText } from './homeLook'

let count = 0
beforeAll(() => {
  count = Object.keys(getContent().heroes).length
})

describe('accueil : héros et partie', () => {
  it('un héros par héros du contenu, dans l’ordre ; la partie en cours seulement pour ceux qui en ont une', () => {
    const run = { ...newRun('traqueuse', 2), act: 3 as const, level: 7 }
    const heroes = homeHeroes({ traqueuse: run })
    expect(heroes.map((h) => h.id)).toEqual(Object.keys(getContent().heroes))
    const t = heroes.find((h) => h.id === 'traqueuse')!
    expect(t.progress).toEqual({ act: 3, level: 7, hp: run.hp, maxHp: run.maxHp })
    expect(heroes.filter((h) => h.progress)).toHaveLength(1)
    expect(heroActionText(t)).toBe('Continuer')
    expect(heroActionText({ progress: null })).toBe('Nouvelle partie')
  })

  it('textes : état de la partie en une ligne, nom accessible avec l’action', () => {
    const p = { act: 2, level: 5, hp: 42, maxHp: 80 }
    expect(progressText(p)).toBe('Acte 2 · niveau 5 · 42/80 PV')
    const hero = { id: 'ombre' as const, name: 'L’Ombre', title: 'x', art: 'hero-ombre' as const, progress: p }
    expect(heroLabel(hero)).toBe('L’Ombre : continuer la partie, acte 2 · niveau 5 · 42/80 pv')
    expect(heroLabel({ ...hero, progress: null })).toBe('L’Ombre : nouvelle partie')
  })

  it('places : autant de chaque côté de l’arbre, symétriques, des plus proches aux plus éloignés, sans toucher l’arbre', () => {
    const xs = heroSpots(count)
    expect(xs).toHaveLength(count)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    expect(xs.filter((x) => x < 0)).toHaveLength(Math.floor(count / 2))
    expect(xs[0]).toBeCloseTo(-xs[xs.length - 1])
    for (const x of xs) expect(Math.abs(x)).toBeGreaterThanOrEqual(HOME.inner)
    expect(heroSpots(4)).toEqual([-HOME.outer, -HOME.inner, HOME.inner, HOME.outer])
    expect(heroSpots(1)).toEqual([HOME.inner])
  })

  it('arbre : un nœud allumé par point à dépenser, au plus tous', () => {
    expect(litKnots(0, 9)).toBe(0)
    expect(litKnots(3, 9)).toBe(3)
    expect(litKnots(40, 9)).toBe(9)
    expect(litKnots(-2, 9)).toBe(0)
  })
})

describe('arrivée de l’accueil', () => {
  it('les héros sortent de la brume du centre vers les bords, deux par deux', () => {
    expect(heroEntryRanks(heroSpots(4))).toEqual([1, 0, 0, 1])
    expect(heroEntryRanks(heroSpots(5))).toEqual([1, 0, 0, 1, 2])
    expect(HOME_ENTRY.tree.delay).toBeLessThan(HOME_ENTRY.hero.delay)
    expect(HOME_ENTRY.bar.delay).toBeGreaterThan(HOME_ENTRY.hero.delay + HOME_ENTRY.hero.step)
  })
})
