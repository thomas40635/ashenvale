import { describe, expect, it } from 'vitest'
import { RULES } from '../../../game/config'
import { playCard } from '../../../game/engine'
import type { CombatState } from '../../../game/types'
import { startCombat } from './__fixtures__/combats'
import { openingLucky } from './luck'

/** Premier combat (graines 1 à 60) dont le tour 1 a eu son coup de chance, à Chance 10. */
function luckyStart(): CombatState | undefined {
  for (let seed = 1; seed <= 60; seed++) {
    const s = startCombat('ombre', ['squelette'], seed, { luck: 10 })
    if (s.hand.length === RULES.handSize + 1) return s
  }
  return undefined
}

describe('coup de chance du premier tour (la mise en place n’est pas animée)', () => {
  const lucky = luckyStart()

  it('la carte en plus est la dernière de la main de départ', () => {
    expect(lucky).toBeDefined()
    if (!lucky) return
    expect(openingLucky(lucky)).toBe(lucky.hand[RULES.handSize].uid)
  })

  it('on ne devine pas : Chance nulle, main ordinaire, carte déjà jouée, passif qui pioche au début', () => {
    const plain = startCombat('ombre', ['squelette'], 2)
    expect(openingLucky(plain)).toBeNull()
    if (!lucky) return
    expect(openingLucky({ ...lucky, luck: 0 })).toBeNull()
    const card = lucky.hand.find((c) => c.defId === 'voile') ?? lucky.hand[0]
    expect(openingLucky(playCard(lucky, card.uid, lucky.enemies[0].uid).state)).toBeNull()
    const drawer = { id: 'relic:test', name: 'Test', origin: 'relic' as const, modifiers: [], triggers: [{ on: 'turnStart' as const, effects: [{ kind: 'draw' as const, amount: 1 }] }] }
    expect(openingLucky({ ...lucky, sources: [...lucky.sources, drawer] })).toBeNull()
    expect(openingLucky({ ...lucky, turn: 2 })).toBeNull()
  })
})
