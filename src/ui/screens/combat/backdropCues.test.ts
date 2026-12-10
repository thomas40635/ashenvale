import { describe, expect, it } from 'vitest'
import type { Cue } from './cues'
import { FULL_HIT, backdropImpulse } from './backdropCues'

const hit = (uid: string, amount: number, extra: Partial<Extract<Cue, { k: 'impact' }>['hit']> = {}): Cue => ({
  k: 'impact',
  uid,
  hit: { element: 'physique', amount, blocked: 0, crit: false, dodged: false, kind: 'attack', ...extra },
})

describe('réactions du lieu en fond', () => {
  it('le héros qui perd des PV fait trembler le lieu, d’autant plus que le coup est lourd', () => {
    expect(backdropImpulse(hit('p', 4), 'p')).toEqual({ kind: 'hurt', power: 4 / FULL_HIT })
    expect(backdropImpulse(hit('p', 40), 'p')).toEqual({ kind: 'hurt', power: 1 })
  })

  it('un coup paré ou esquivé par le héros ne fait rien', () => {
    expect(backdropImpulse(hit('p', 0, { blocked: 6 }), 'p')).toBeNull()
    expect(backdropImpulse(hit('p', 9, { dodged: true }), 'p')).toBeNull()
  })

  it('un ennemi touché : onde depuis lui, avec l’élément du coup ; le coup double pèse plus', () => {
    const plain = backdropImpulse(hit('e1', 6, { element: 'feu' }), 'p')
    expect(plain).toMatchObject({ kind: 'hit', uid: 'e1', element: 'feu' })
    const crit = backdropImpulse(hit('e1', 6, { element: 'feu', crit: true }), 'p')
    expect(crit && crit.kind === 'hit' && plain && plain.kind === 'hit' && crit.power > plain.power).toBe(true)
  })

  it('un coup entièrement absorbé par l’armure d’un ennemi secoue encore un peu le lieu', () => {
    expect(backdropImpulse(hit('e1', 0, { blocked: 8 }), 'p')).toMatchObject({ kind: 'hit', uid: 'e1' })
    expect(backdropImpulse(hit('e1', 0), 'p')).toBeNull()
  })

  it('mort, invocation, effet du lieu, boss qui change de phase', () => {
    expect(backdropImpulse({ k: 'dying', uid: 'e2' }, 'p')).toEqual({ kind: 'kill', uid: 'e2' })
    expect(backdropImpulse({ k: 'summoned', uid: 'e3' }, 'p')).toEqual({ kind: 'summon', uid: 'e3' })
    expect(backdropImpulse({ k: 'sourceFlash', sourceId: 'place:foret:1' }, 'p')).toEqual({ kind: 'flare' })
    expect(backdropImpulse({ k: 'sourceFlash', sourceId: 'relic:ancre' }, 'p')).toBeNull()
    expect(backdropImpulse({ k: 'flash', tone: 'hit' }, 'p')).toEqual({ kind: 'rage' })
  })

  it('le reste de la mise en scène ne touche pas le lieu', () => {
    expect(backdropImpulse({ k: 'sfx', name: 'draw' }, 'p')).toBeNull()
    expect(backdropImpulse({ k: 'shuffle', count: 5 }, 'p')).toBeNull()
    expect(backdropImpulse({ k: 'flash', tone: 'heal' }, 'p')).toBeNull()
  })
})
