import { describe, expect, it } from 'vitest'
import { RULES } from '../../game/config'
import type { PassiveSource } from '../../game/types'
import { critPct, heroStatRows, manaPips } from './heroLook'

const states = (current: number, max: number, spend?: number) => manaPips(current, max, spend).map((p) => p.state)

describe('losanges du mana', () => {
  it('un losange par point, au moins autant que le max ; le mana en plus du max est marqué', () => {
    expect(states(2, 3)).toEqual(['full', 'full', 'empty'])
    expect(states(0, 3)).toEqual(['empty', 'empty', 'empty'])
    const bonus = manaPips(5, 3)
    expect(bonus.map((p) => p.state)).toEqual(['full', 'full', 'full', 'full', 'full'])
    expect(bonus.map((p) => p.extra)).toEqual([false, false, false, true, true])
  })

  it('aperçu d’une carte payable : les derniers losanges pleins sont ceux qu’elle dépense', () => {
    expect(states(3, 3, 1)).toEqual(['full', 'full', 'spend'])
    expect(states(3, 3, 2)).toEqual(['full', 'spend', 'spend'])
    expect(states(2, 3, 2)).toEqual(['spend', 'spend', 'empty'])
    expect(states(3, 3, 0)).toEqual(['full', 'full', 'full'])
  })

  it('carte trop chère : tous les pleins sont dépensés, les manquants suivent, au-delà du max si besoin', () => {
    expect(states(1, 3, 2)).toEqual(['spend', 'missing', 'empty'])
    expect(states(0, 3, 3)).toEqual(['missing', 'missing', 'missing'])
    const over = manaPips(2, 3, 4)
    expect(over.map((p) => p.state)).toEqual(['spend', 'spend', 'missing', 'missing'])
    expect(over[3].extra).toBe(true)
  })

  it('les losanges ne changent jamais de place : l’aperçu ne fait qu’en ajouter à droite', () => {
    for (let spend = 0; spend <= 5; spend++) {
      const pips = manaPips(2, 3, spend)
      expect(pips.length).toBeGreaterThanOrEqual(3)
      expect(pips.slice(0, 2).every((p) => p.state !== 'empty')).toBe(true)
    }
  })
})

describe('panneau de statistiques du héros', () => {
  const source = (pct: number): PassiveSource => ({ id: `s${pct}`, name: 's', origin: 'upgrade', modifiers: [{ kind: 'critChance', pct }], triggers: [] })

  it('coup double : somme des passifs, plafonnée', () => {
    expect(critPct([])).toBe(0)
    expect(critPct([source(10)])).toBe(10)
    expect(critPct([source(10), source(10), source(10)])).toBe(RULES.maxCritPct)
  })

  it('en combat : PV, armure, Force, coup double, mana et cartes par tour, dans cet ordre', () => {
    const rows = heroStatRows({ hp: 70, maxHp: 80, block: 12, force: 2, critPct: 10, mana: 3 })
    expect(rows.map((r) => r.label)).toEqual(['PV', 'Armure', 'Force', 'Coup double', 'Mana par tour', 'Cartes par tour'])
    expect(rows.map((r) => r.value)).toEqual(['70/80', '12', '2', '10 %', '3', String(RULES.handSize)])
  })

  it('hors combat : ni armure ni Force', () => {
    const rows = heroStatRows({ hp: 50, maxHp: 80, critPct: 0, mana: 4 })
    expect(rows.map((r) => r.id)).toEqual(['pv', 'coup-double', 'mana', 'pioche'])
  })
})
