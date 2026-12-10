import { describe, expect, it } from 'vitest'
import '../../game/data'
import { resolvedDeck, newRun } from '../../game/run'
import type { ResolvedCard } from '../../game/types'
import { sortDeck } from './deckSort'
import { createEscapeStack } from './escape'
import { nextSpeed, speedLabel } from './speed'

const card = (uid: string, type: ResolvedCard['type'], cost: number, name: string, upgraded = false) =>
  ({ uid, type, cost, name, upgraded }) as ResolvedCard

describe('sortDeck', () => {
  it('trie par type, puis coût, puis nom', () => {
    const sorted = sortDeck([
      card('a', 'pouvoir', 1, 'Rage'),
      card('b', 'defense', 1, 'Bouclier'),
      card('c', 'attaque', 2, 'Hache'),
      card('d', 'attaque', 1, 'Épée'),
      card('e', 'competence', 0, 'Parade'),
      card('f', 'attaque', 1, 'Dague'),
    ])
    expect(sorted.map((c) => c.uid)).toEqual(['f', 'd', 'c', 'b', 'e', 'a'])
  })

  it('ne modifie pas la liste reçue et garde toutes les cartes du deck', () => {
    const deck = resolvedDeck(newRun('ombre', 5))
    const copy = [...deck]
    const sorted = sortDeck(deck)
    expect(deck).toEqual(copy)
    expect(sorted).toHaveLength(deck.length)
    expect(new Set(sorted.map((c) => c.uid))).toEqual(new Set(deck.map((c) => c.uid)))
  })

  it('les cartes forgées après les autres, à nom égal', () => {
    const sorted = sortDeck([card('d2', 'attaque', 1, 'Épée', true), card('d1', 'attaque', 1, 'Épée')])
    expect(sorted.map((c) => c.uid)).toEqual(['d1', 'd2'])
  })
})

describe('pile Échap', () => {
  it('seule la couche du dessus répond, puis la précédente', () => {
    const stack = createEscapeStack()
    const calls: string[] = []
    const offScreen = stack.push(() => calls.push('écran'))
    const offDeck = stack.push(() => calls.push('deck'))
    expect(stack.fire()).toBe(true)
    offDeck()
    stack.fire()
    offScreen()
    expect(stack.fire()).toBe(false)
    expect(calls).toEqual(['deck', 'écran'])
  })

  it('retirer deux fois est sans effet', () => {
    const stack = createEscapeStack()
    const off = stack.push(() => {})
    off()
    off()
    expect(stack.size()).toBe(0)
  })
})

describe('vitesse', () => {
  it('boucle 1×, 1,5×, 2×', () => {
    expect(nextSpeed(1)).toBe(1.5)
    expect(nextSpeed(1.5)).toBe(2)
    expect(nextSpeed(2)).toBe(1)
    expect([1, 1.5, 2].map(speedLabel)).toEqual(['1×', '1,5×', '2×'])
  })
})
