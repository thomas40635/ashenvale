import { describe, expect, it } from 'vitest'
import { THUNDER, glowKeyframes, nextThunderDelay, thunderStrike } from './thunder'

const fixed = (v: number) => () => v

describe('orage de l’accueil', () => {
  it('espacé : un premier éclair après quelques secondes, puis rarement', () => {
    expect(nextThunderDelay(fixed(0), true)).toBe(THUNDER.first[0])
    expect(nextThunderDelay(fixed(0.999), true)).toBeLessThan(THUNDER.first[1])
    expect(nextThunderDelay(fixed(0), false)).toBeGreaterThanOrEqual(15000)
  })

  it('discret : éclairs plus faibles que l’orage d’un lieu, tonnerre après l’éclair', () => {
    for (const r of [0, 0.5, 0.999]) {
      const s = thunderStrike(fixed(r))
      expect(s.power).toBeLessThan(0.9)
      expect(s.rumbleMs).toBeGreaterThan(0)
      expect(s.x).toBeGreaterThan(0)
      expect(s.x).toBeLessThan(1)
    }
  })

  it('la lueur sur la brume reste pâle, deux éclats, et s’éteint', () => {
    const k = glowKeyframes(THUNDER.power[1])
    const peaks = k.map((f) => Number(f.opacity))
    expect(Math.max(...peaks)).toBeLessThanOrEqual(0.12)
    expect(peaks[0]).toBe(0)
    expect(peaks.at(-1)).toBe(0)
  })
})
