import { describe, expect, it } from 'vitest'
import { makeRand } from '../fx/curves'
import { AMBIENCE_NAMES, AMBIENCES, nextBellDelay, pickBell } from './ambience'
import { createLimiter } from './limiter'
import type { AmbienceName, SfxName } from './sfx'
import { bell, DEFAULT_MIN_GAP, MIN_GAP, PRIORITY, SFX_NAMES, sfxVoices, voicesDuration } from './voices'

// Liste exhaustive vérifiée par le typage : un son ajouté au type sans recette ferait échouer la compilation.
const ALL: Record<SfxName, true> = {
  hover: true,
  select: true,
  click: true,
  draw: true,
  shuffle: true,
  play: true,
  hit: true,
  hitHeavy: true,
  crit: true,
  block: true,
  dodge: true,
  heal: true,
  status: true,
  fire: true,
  ice: true,
  shock: true,
  poison: true,
  death: true,
  turn: true,
  enemyTurn: true,
  xp: true,
  levelUp: true,
  gold: true,
  victory: true,
  defeat: true,
  power: true,
  powerReady: true,
  lucky: true,
  treeBuy: true,
  mapRaise: true,
  mapMark: true,
  mapLower: true,
  thunder: true,
}
const AMB: Record<AmbienceName, true> = { titre: true, carte: true, combat: true, boss: true, repos: true }

describe('recettes des sons', () => {
  it('un son par nom, sans doublon', () => {
    expect([...SFX_NAMES].sort()).toEqual(Object.keys(ALL).sort())
  })

  it('chaque son a des voix valides : gains doux, fréquences audibles, enveloppes cohérentes', () => {
    for (const name of SFX_NAMES) {
      const voices = sfxVoices(name, makeRand(3))
      expect(voices.length, name).toBeGreaterThan(0)
      expect(voices.length, name).toBeLessThanOrEqual(32)
      for (const v of voices) {
        expect(v.gain, name).toBeGreaterThan(0)
        expect(v.gain, name).toBeLessThanOrEqual(0.6)
        expect(v.at, name).toBeGreaterThanOrEqual(0)
        expect(v.dur, name).toBeGreaterThan(0)
        expect(v.attack ?? 0, name).toBeLessThan(v.dur)
        if (v.pan != null) expect(Math.abs(v.pan)).toBeLessThanOrEqual(1)
        if (v.kind === 'tone') {
          for (const f of [v.freq, v.freqEnd ?? v.freq]) {
            expect(f, name).toBeGreaterThanOrEqual(20)
            expect(f, name).toBeLessThanOrEqual(16000)
          }
        }
        if (v.filter) {
          for (const f of [v.filter.freq, v.filter.freqEnd ?? v.filter.freq]) {
            expect(f, name).toBeGreaterThanOrEqual(20)
            expect(f, name).toBeLessThanOrEqual(16000)
          }
        }
      }
    }
  })

  it('durées : interface très brève, jingles courts', () => {
    const d = (n: SfxName) => voicesDuration(sfxVoices(n, makeRand(1)))
    expect(d('hover')).toBeLessThanOrEqual(0.05)
    for (const n of ['select', 'click', 'draw', 'play', 'hit', 'block', 'dodge'] as const) expect(d(n), n).toBeLessThanOrEqual(0.4)
    for (const n of SFX_NAMES) expect(d(n), n).toBeLessThanOrEqual(2.2)
    expect(d('victory')).toBeGreaterThan(d('xp'))
    expect(d('defeat')).toBeGreaterThan(1)
  })

  it('caractère : coups graves, cloches et carillons aigus, glissando descendant à la mort', () => {
    const low = (n: SfxName) => Math.min(...sfxVoices(n, makeRand(1)).flatMap((v) => (v.kind === 'tone' ? [v.freqEnd ?? v.freq] : [])))
    expect(low('hit')).toBeLessThan(80)
    expect(low('hitHeavy')).toBeLessThan(low('hit'))
    const death = sfxVoices('death', makeRand(1)).filter((v) => v.kind === 'tone')
    expect(death.every((v) => v.kind === 'tone' && (v.freqEnd ?? v.freq) < v.freq)).toBe(true)
    const xp = sfxVoices('xp', makeRand(1)).map((v) => (v.kind === 'tone' ? v.freq : 0))
    expect(xp).toEqual([...xp].sort((a, b) => a - b))
    expect(sfxVoices('shuffle', makeRand(1)).every((v) => v.kind === 'noise')).toBe(true)
  })

  it('variations : deux coups ne sont pas identiques, mais reproductibles à graine égale', () => {
    expect(sfxVoices('hit', makeRand(1))).toEqual(sfxVoices('hit', makeRand(1)))
    expect(sfxVoices('hit', makeRand(1))).not.toEqual(sfxVoices('hit', makeRand(2)))
  })

  it('cloche : fondamentale d’abord, partiels plus aigus et plus brefs', () => {
    const b = bell(0, 440, 0.1, 1)
    expect(b[0].freq).toBe(440)
    for (let i = 1; i < b.length; i++) {
      expect(b[i].freq).toBeGreaterThan(b[i - 1].freq)
      expect(b[i].dur).toBeLessThanOrEqual(b[0].dur)
    }
  })
})

describe('anti-rafale et plafond de voix', () => {
  const make = () => createLimiter({ maxVoices: 4, maxPerName: 2, minGap: DEFAULT_MIN_GAP, gaps: MIN_GAP, priority: PRIORITY })

  it('pas plus d’une instance d’un même son toutes les ~40 ms', () => {
    const l = make()
    expect(l.admit('hit', 0, 200)).not.toBeNull()
    expect(l.admit('hit', 20, 200)).toBeNull()
    expect(l.admit('hit', 39, 200)).toBeNull()
    expect(l.admit('hit', 41, 200)).not.toBeNull()
    expect(l.admit('block', 41, 200)).not.toBeNull()
  })

  it('écarts propres : le survol est plus espacé', () => {
    const l = make()
    expect(l.admit('hover', 0, 20)).not.toBeNull()
    expect(l.admit('hover', 50, 20)).toBeNull()
    expect(l.admit('hover', 75, 20)).not.toBeNull()
  })

  it('même son trop nombreux : le plus ancien est coupé', () => {
    const l = make()
    const a = l.admit('draw', 0, 1000)!
    l.admit('draw', 50, 1000)
    const c = l.admit('draw', 100, 1000)!
    expect(c.evict).toEqual([a.id])
    expect(l.active(100)).toBe(2)
  })

  it('plafond atteint : les sons ordinaires sont ignorés, les sons prioritaires prennent la place', () => {
    const l = make()
    const first = l.admit('hit', 0, 1000)!
    l.admit('block', 0, 1000)
    l.admit('fire', 0, 1000)
    l.admit('ice', 0, 1000)
    expect(l.admit('select', 10, 100)).toBeNull()
    const v = l.admit('victory', 10, 1000)!
    expect(v.evict).toEqual([first.id])
    expect(l.active(10)).toBe(4)
  })

  it('les voix terminées libèrent leur place', () => {
    const l = make()
    for (const n of ['a', 'b', 'c', 'd']) l.admit(n, 0, 100)
    expect(l.admit('e', 50, 100)).toBeNull()
    expect(l.active(150)).toBe(0)
    expect(l.admit('e', 150, 100)).not.toBeNull()
  })
})

describe('nappes d’ambiance', () => {
  it('une nappe par nom, discrète', () => {
    expect([...AMBIENCE_NAMES].sort()).toEqual(Object.keys(AMB).sort())
    for (const n of AMBIENCE_NAMES) {
      const d = AMBIENCES[n]
      expect(d.drone.freqs.length).toBeGreaterThan(0)
      expect(d.drone.gain).toBeLessThanOrEqual(0.08)
      expect(d.wind.gain).toBeLessThanOrEqual(0.05)
      expect(d.bell.gain).toBeLessThanOrEqual(0.03)
      expect(d.bell.minGap).toBeGreaterThan(3)
      expect(d.bell.maxGap).toBeGreaterThan(d.bell.minGap)
    }
    // Le boss gronde plus bas que le reste.
    expect(Math.min(...AMBIENCES.boss.drone.freqs)).toBeLessThan(Math.min(...AMBIENCES.carte.drone.freqs))
  })

  it('cloche lointaine : délai aléatoire borné, jamais deux fois la même note d’affilée', () => {
    const rand = makeRand(11)
    for (const n of AMBIENCE_NAMES) {
      const d = AMBIENCES[n]
      let last = -1
      for (let i = 0; i < 100; i++) {
        const delay = nextBellDelay(d, rand)
        expect(delay).toBeGreaterThanOrEqual(d.bell.minGap)
        expect(delay).toBeLessThanOrEqual(d.bell.maxGap)
        const k = pickBell(d, rand, last)
        expect(k).toBeGreaterThanOrEqual(0)
        expect(k).toBeLessThan(d.bell.notes.length)
        expect(k).not.toBe(last)
        last = k
      }
    }
  })
})
