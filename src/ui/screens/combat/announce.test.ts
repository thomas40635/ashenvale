import { describe, expect, it } from 'vitest'
import type { CombatEvent } from '../../../game/types'
import { startCombat } from './__fixtures__/combats'
import { LUCKY_DRAW, announce, announceStep, targetLabel } from './announce'

const s = startCombat('sentinelle', ['squelette', 'rat'], 1)
const hit = (target: string, over: Partial<Extract<CombatEvent, { t: 'hit' }>> = {}): CombatEvent => ({
  t: 'hit',
  source: target === 'player' ? 'e1' : 'player',
  target,
  amount: 6,
  blocked: 0,
  element: 'physique',
  kind: 'attack',
  crit: false,
  dodged: false,
  hpAfter: 4,
  blockAfter: 0,
  ...over,
})

describe('annonces', () => {
  it('coups, esquives, armure', () => {
    expect(announce(hit('e1'), s)).toBe('Squelette subit 6 dégâts')
    expect(announce(hit('player'), s)).toBe('Vous subissez 6 dégâts')
    expect(announce(hit('player', { kind: 'status', amount: 3 }), s)).toBe('Vous perdez 3 PV')
    expect(announce(hit('e2', { dodged: true, amount: 0 }), s)).toBe('Rat des cryptes esquive')
    expect(announce(hit('e1', { amount: 0, blocked: 5 }), s)).toBe('Squelette bloque 5')
  })

  it('tour, mort, invocation, fin du combat ; le reste se tait', () => {
    expect(announce({ t: 'turnStart', turn: 2 }, s)).toBe('Votre tour')
    expect(announce({ t: 'death', uid: 'e2' }, s)).toBe('Rat des cryptes est vaincu')
    expect(announce({ t: 'won' }, s)).toBe('Victoire')
    expect(announce({ t: 'lost' }, s)).toBe('Défaite')
    expect(announce({ t: 'lost', reason: 'turns' }, s)).toBe('Le temps est écoulé')
    expect(announce({ t: 'draw', uid: 'd1' }, s)).toBeNull()
    expect(announce({ t: 'status', target: 'e1', status: 'poison', delta: 2, total: 2 }, s)).toBeNull()
  })

  it('pouvoirs, coup de chance, carte reprise, pari', () => {
    const w = startCombat('traqueuse', ['squelette'], 2, { powers: [{ id: 'recuperation', upgraded: false }] })
    expect(announce({ t: 'power', slot: 0, powerId: 'recuperation' }, w)).toBe('Récupération')
    expect(announce({ t: 'powerReady', slot: 0 }, w)).toBe('Récupération est prêt')
    expect(announce({ t: 'draw', uid: w.hand[0].uid, lucky: true }, w)).toBe(LUCKY_DRAW)
    expect(announce({ t: 'recall', uid: w.hand[0].uid }, w)).toMatch(/ revient en main$/)
    expect(announce({ t: 'gamble', pct: 60, won: true }, w)).toBe('Pari gagné')
    expect(announce({ t: 'gamble', pct: 60, won: false }, w)).toBe('Pari perdu')
  })

  it('une étape : phrases dans l’ordre, sans répétition immédiate, la dernière toujours gardée', () => {
    expect(announceStep([hit('e1'), hit('e1'), { t: 'death', uid: 'e1' }], s)).toBe('Squelette subit 6 dégâts. Squelette est vaincu')
    const many: CombatEvent[] = [...Array.from({ length: 8 }, (_, i) => hit('e1', { amount: i + 1 })), { t: 'won' }]
    const out = announceStep(many, s, 4).split('. ')
    expect(out).toHaveLength(4)
    expect(out[3]).toBe('Victoire')
  })

  it('cible : rang parmi les homonymes et PV', () => {
    const twins = startCombat('sentinelle', ['squelette', 'squelette'], 1)
    const [a, b] = twins.enemies
    expect(targetLabel(twins, b.uid)).toBe(`Squelette 2, ${b.hp} PV`)
    expect(targetLabel(twins, a.uid)).toBe(`Squelette 1, ${a.hp} PV`)
    expect(targetLabel(s, 'e2')).toBe(`Rat des cryptes, ${s.enemies[1].hp} PV`)
  })
})
