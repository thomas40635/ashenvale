import { describe, expect, it } from 'vitest'
import { MAX_RIPPLES, REST, RIPPLE_LIFE, addRipple, ageRipples, decay, enterCamera, idleCamera, leaveCamera, toImage } from './motion'
import { PLACES } from '../../game/data/places'
import { placeLook } from './looks'

describe('caméra du fond de lieu', () => {
  it('l’arrivée part du noir, en retrait, et se pose exactement au repos', () => {
    const start = enterCamera(0)
    expect(start.bright).toBe(0)
    expect(start.dolly).toBeLessThan(0)
    expect(start.haze).toBe(1)
    const end = enterCamera(1)
    expect(end.panX).toBeCloseTo(0, 6)
    expect(end.panY).toBeCloseTo(0, 6)
    expect(end.dolly).toBeCloseTo(0, 6)
    expect(end.bright).toBe(1)
    expect(end.haze).toBe(0)
  })

  it('arrivée et départ restent centrés : aucune dérive de côté', () => {
    for (let p = 0; p <= 1; p += 0.05) {
      expect(enterCamera(p).panX).toBe(0)
      expect(leaveCamera(p, 'won').panX).toBe(0)
      expect(leaveCamera(p, 'lost').panX).toBe(0)
    }
  })

  it('le travelling avant de l’arrivée ne recule jamais', () => {
    let prev = enterCamera(0).dolly
    for (let p = 0.05; p <= 1; p += 0.05) {
      const d = enterCamera(p).dolly
      expect(d).toBeGreaterThanOrEqual(prev - 1e-9)
      prev = d
    }
  })

  it('victoire : on avance dans le lieu ; défaite : il pâlit, rougit et s’éteint', () => {
    expect(leaveCamera(0, 'won')).toMatchObject({ dolly: 0, bright: 1 })
    const won = leaveCamera(1, 'won')
    expect(won.dolly).toBeGreaterThan(0.1)
    expect(won.bright).toBeLessThan(0.6)
    const lost = leaveCamera(1, 'lost')
    expect(lost.desat).toBeGreaterThan(0.5)
    expect(lost.red).toBeGreaterThan(0)
    expect(lost.bright).toBeLessThan(0.6)
  })

  it('la respiration au repos reste minuscule', () => {
    for (let t = 0; t < 600; t += 7) {
      const c = idleCamera(t)
      expect(Math.abs(c.panX)).toBeLessThan(0.01)
      expect(Math.abs(c.panY)).toBeLessThan(0.005)
      expect(Math.abs(c.dolly)).toBeLessThan(0.01)
    }
    expect(REST.bright).toBe(1)
  })
})

describe('réactions qui s’éteignent', () => {
  it('une valeur est divisée par deux à chaque demi-vie, puis tombe à zéro', () => {
    expect(decay(1, 0.2, 0.2)).toBeCloseTo(0.5)
    expect(decay(0.00001, 0.016, 0.2)).toBe(0)
  })

  it('au plus quatre ondes : la plus ancienne cède sa place', () => {
    let ripples = Array.from({ length: MAX_RIPPLES }, (_, i) => ({ x: 0, y: 0, age: 0.1 * (MAX_RIPPLES - i), power: 1 }))
    ripples = addRipple(ripples, { x: 1, y: 1, age: 0, power: 1 })
    expect(ripples).toHaveLength(MAX_RIPPLES)
    expect(Math.max(...ripples.map((r) => r.age))).toBeCloseTo(0.1 * (MAX_RIPPLES - 1))
    expect(ageRipples(ripples, RIPPLE_LIFE)).toHaveLength(0)
  })

  it('un point de l’écran tombe au même endroit de l’image, agrandie autour du point de fuite', () => {
    const frame = { width: 1600, imageHeight: 900, top: 0 }
    const p = toImage({ x: 800, y: 300 }, frame, [0.5, 0.45], 1.06)
    expect(p.x).toBeCloseTo(0.5)
    // Au-dessus du point de fuite, l'agrandissement rapproche le point de celui-ci.
    expect(p.y).toBeGreaterThan(300 / 900)
    expect(p.y).toBeLessThan(0.45)
  })
})

describe('chaque lieu a son fond', () => {
  it('chaque lieu du jeu a une illustration, une ou deux lumières et des réglages dans les bornes', () => {
    for (const place of Object.values(PLACES)) {
      const look = placeLook(place.art)
      expect(look, place.id).not.toBeNull()
      if (!look) continue
      expect(look.image).toBeTruthy()
      expect(look.lights.length).toBeGreaterThanOrEqual(1)
      expect(look.lights.length).toBeLessThanOrEqual(2)
      for (const v of [look.vanish[0], look.vanish[1], look.fog.density, look.particles.density]) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
      for (const c of [look.particles.color, ...look.lights.map((l) => l.color)]) expect(c.startsWith('--')).toBe(true)
    }
  })
})
