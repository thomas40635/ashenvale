import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setContent } from '../content'
import { seedState } from '../rng'
import type { CardDef, Content, HeroId } from '../types'
import { FIXTURE } from './__fixtures__/content'
import { CARD_RARITY_WEIGHTS, randomCard, rollCardChoices, rollRelic } from './rewards'
import type { RewardKind } from './rewards'

beforeAll(() => setContent(FIXTURE))
afterEach(() => setContent(FIXTURE))

const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1)
const HEROES: HeroId[] = ['sentinelle', 'ombre']
const KINDS: RewardKind[] = ['combat', 'elite', 'boss']
const card = (id: string): CardDef => FIXTURE.cards[id]
const roll = (seed: number, hero: HeroId, kind: RewardKind) => rollCardChoices({ rngState: seedState(seed) }, hero, kind).cards

describe('rollCardChoices', () => {
  it('propose trois cartes distinctes, jamais de base, du pool du héros ou du pool commun', () => {
    for (const hero of HEROES) {
      for (const kind of KINDS) {
        for (const seed of SEEDS) {
          const choices = roll(seed, hero, kind)
          expect(choices).toHaveLength(3)
          expect(new Set(choices).size).toBe(3)
          for (const id of choices) {
            const def = card(id)
            expect(def.rarity).not.toBe('base')
            expect(def.hero === undefined || def.hero === hero).toBe(true)
          }
        }
      }
    }
  })

  it('tire environ 70 % des cartes dans le pool du héros', () => {
    const all = SEEDS.flatMap((seed) => roll(seed, 'sentinelle', 'combat'))
    const share = all.filter((id) => card(id).hero === 'sentinelle').length / all.length
    expect(share).toBeGreaterThan(0.55)
    expect(share).toBeLessThan(0.85)
  })

  it('suit les raretés de chaque type de combat', () => {
    const rarities = (kind: RewardKind) => SEEDS.flatMap((seed) => roll(seed, 'sentinelle', kind)).map((id) => card(id).rarity)
    const share = (list: string[], r: string) => list.filter((x) => x === r).length / list.length
    const combat = rarities('combat')
    const elite = rarities('elite')
    const boss = rarities('boss')
    expect(share(combat, 'commune')).toBeGreaterThan(share(elite, 'commune'))
    expect(share(elite, 'legendaire')).toBeGreaterThan(share(combat, 'legendaire'))
    expect(boss).not.toContain('commune')
    expect(boss).toContain('rare')
    expect(boss).toContain('legendaire')
    expect(CARD_RARITY_WEIGHTS.elite).toEqual({ commune: 50, rare: 40, legendaire: 10 })
    expect(CARD_RARITY_WEIGHTS.boss).toEqual({ commune: 0, rare: 70, legendaire: 30 })
  })

  it("se replie sur une autre rareté ou l'autre pool quand le tirage est vide", () => {
    const onlyCommons: Content = {
      ...FIXTURE,
      cards: Object.fromEntries(Object.entries(FIXTURE.cards).filter(([, c]) => c.rarity === 'base' || c.rarity === 'commune')),
    }
    setContent(onlyCommons)
    for (const seed of SEEDS.slice(0, 50)) {
      const choices = roll(seed, 'sentinelle', 'boss')
      expect(choices).toHaveLength(3)
      for (const id of choices) expect(card(id).rarity).toBe('commune')
    }
    const tiny: Content = {
      ...FIXTURE,
      cards: { frappe: card('frappe'), eclat: card('eclat'), rempart: card('rempart') },
    }
    setContent(tiny)
    for (const seed of SEEDS.slice(0, 50)) expect(roll(seed, 'sentinelle', 'combat').sort()).toEqual(['eclat', 'rempart'])
  })

  it("préfère l'autre pool à une rareté sans poids (pas de commune au boss tant que possible)", () => {
    const heroCommonsOnly: Content = {
      ...FIXTURE,
      cards: Object.fromEntries(Object.entries(FIXTURE.cards).filter(([, c]) => !c.hero || c.rarity === 'commune')),
    }
    setContent(heroCommonsOnly)
    for (const seed of SEEDS.slice(0, 100)) {
      const choices = roll(seed, 'sentinelle', 'boss')
      expect(choices).toHaveLength(3)
      for (const id of choices) {
        expect(card(id).hero).toBeUndefined()
        expect(card(id).rarity).not.toBe('commune')
      }
    }
  })

  it('est déterministe pour un même état du rng', () => {
    for (const seed of SEEDS.slice(0, 50)) expect(roll(seed, 'ombre', 'elite')).toEqual(roll(seed, 'ombre', 'elite'))
  })
})

describe('randomCard', () => {
  it('tire dans le pool du héros à la rareté demandée', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const id = randomCard({ rngState: seedState(seed) }, 'sentinelle', 'rare')!
      expect(card(id).hero).toBe('sentinelle')
      expect(card(id).rarity).toBe('rare')
    }
  })

  it('se replie sur le pool commun', () => {
    const noHeroRare: Content = {
      ...FIXTURE,
      cards: Object.fromEntries(Object.entries(FIXTURE.cards).filter(([, c]) => !(c.hero && c.rarity === 'rare'))),
    }
    setContent(noHeroRare)
    const id = randomCard({ rngState: 1 }, 'sentinelle', 'rare')!
    expect(card(id).hero).toBeUndefined()
    expect(card(id).rarity).toBe('rare')
  })
})

describe('rollRelic', () => {
  it('tire une relique non possédée des rangs demandés', () => {
    for (const seed of SEEDS.slice(0, 100)) {
      const id = rollRelic({ rngState: seedState(seed) }, ['amulette', 'talisman'], ['commune', 'rare'])!
      expect(['bourse', 'grimoire', 'sablier']).toContain(id)
      const boss = rollRelic({ rngState: seedState(seed) }, [], ['boss'])!
      expect(FIXTURE.relics[boss].rarity).toBe('boss')
    }
  })

  it('ne renvoie rien quand tout est possédé', () => {
    expect(rollRelic({ rngState: 1 }, ['couronne', 'orbe'], ['boss'])).toBeUndefined()
  })
})
