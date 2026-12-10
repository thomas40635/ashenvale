import { describe, expect, it } from 'vitest'
import { enterCamera } from '../../backdrop/motion'
import { ARRIVAL, arrivalKeyframes } from './arrival'

describe('arrivée dans le lieu : les ennemis viennent de loin', () => {
  it('de loin (petits, resserrés, vers l’horizon, voilés) à leur place exacte', () => {
    const k = arrivalKeyframes(240)
    expect(k.times[0]).toBe(0)
    expect(k.times.at(-1)).toBe(1)
    expect(k.scale[0]).toBe(ARRIVAL.far)
    expect(k.x[0]).toBeCloseTo(-240 * (1 - ARRIVAL.gather))
    expect(k.y[0]).toBe(ARRIVAL.rise)
    expect(k.opacity[0]).toBe(ARRIVAL.faint)
    expect({ x: k.x.at(-1), y: k.y.at(-1), scale: k.scale.at(-1), opacity: k.opacity.at(-1) }).toEqual({ x: 0, y: 0, scale: 1, opacity: 1 })
    for (const track of [k.x, k.y, k.scale, k.opacity]) expect(track).toHaveLength(k.times.length)
  })

  it('on avance sans reculer : ils grandissent toujours, et ralentissent comme le décor', () => {
    const k = arrivalKeyframes(-180)
    for (let i = 1; i < k.scale.length; i++) expect(k.scale[i]).toBeGreaterThanOrEqual(k.scale[i - 1])
    // Même courbe que le travelling du décor : la part du chemin restant suit son recul.
    const half = Math.floor(k.times.length / 2)
    const rest = (k.scale[half] - 1) / (ARRIVAL.far - 1)
    expect(rest).toBeCloseTo(enterCamera(k.times[half]).dolly / enterCamera(0).dolly, 2)
    // Ceux de gauche viennent de la droite (du centre), ceux de droite de la gauche.
    expect(k.x[0]).toBeGreaterThan(0)
    expect(arrivalKeyframes(180).x[0]).toBeLessThan(0)
  })

  it('les pas soulèvent la vue : au milieu d’un pas, ils sont plus hauts que sans pas ; plus rien à l’arrivée', () => {
    const k = arrivalKeyframes(0)
    const still = arrivalKeyframes(0, { ...ARRIVAL, bob: 0 })
    const mid = Math.round(k.times.length / (2 * ARRIVAL.steps))
    expect(k.y[mid]).toBeLessThan(still.y[mid] - 1)
    expect(Math.abs(k.y.at(-2) ?? 0)).toBeLessThan(2)
  })
})
