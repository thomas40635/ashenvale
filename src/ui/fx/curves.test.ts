import { describe, expect, it } from 'vitest'
import { ease, envelope, flicker, hash01, makeRand, projectilePath, shakeOffsets, zigzag } from './curves'
import type { Ease } from './curves'

const EASES: Ease[] = ['linear', 'out', 'in', 'inOut', 'back', 'pulse']

describe('courbes', () => {
  it('chaque courbe part de 0 ; toutes finissent à 1 sauf la pulsation (0 aux deux bouts, 1 au milieu)', () => {
    for (const k of EASES) {
      expect(ease(k, 0)).toBeCloseTo(0, 6)
      if (k === 'pulse') {
        expect(ease(k, 1)).toBeCloseTo(0, 6)
        expect(ease(k, 0.5)).toBeCloseTo(1, 6)
      } else expect(ease(k, 1)).toBeCloseTo(1, 6)
      expect(ease(k, -3)).toBe(ease(k, 0))
      expect(ease(k, 7)).toBe(ease(k, 1))
    }
    expect(ease('back', 0.7)).toBeGreaterThan(1)
  })

  it('enveloppe : montée, plateau, descente jusqu’à 0', () => {
    expect(envelope(0, 0, 0.6)).toBe(1)
    expect(envelope(0.05, 0.1, 0.6)).toBeCloseTo(0.5)
    expect(envelope(0.4, 0.1, 0.6)).toBe(1)
    expect(envelope(0.8, 0.1, 0.6)).toBeCloseTo(0.5)
    expect(envelope(1, 0.1, 0.6)).toBe(0)
  })

  it('scintillement en marches, éteint à la fin', () => {
    expect(flicker(0)).toBe(1)
    expect(flicker(1)).toBe(0)
    const seen = new Set(Array.from({ length: 50 }, (_, i) => flicker(i / 50)))
    expect(seen.size).toBeGreaterThan(3)
  })

  it('bruit et tirages déterministes, dans [0, 1[', () => {
    expect(hash01(7, 3)).toBe(hash01(7, 3))
    expect(hash01(7, 3)).not.toBe(hash01(7, 4))
    const a = makeRand(42)
    const b = makeRand(42)
    for (let i = 0; i < 200; i++) {
      const v = a()
      expect(v).toBe(b())
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
      const h = hash01(i, i * 3)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThan(1)
    }
  })
})

describe('éclair en zigzag', () => {
  it('extrémités exactes, un point par segment, écarts bornés', () => {
    const pts = zigzag(0, 0, 0, 200, 8, 20, makeRand(1))
    expect(pts.length).toBe((8 + 1) * 2)
    expect(pts.slice(0, 2)).toEqual([0, 0])
    expect(pts.slice(-2)).toEqual([0, 200])
    for (let i = 2; i < pts.length - 2; i += 2) expect(Math.abs(pts[i])).toBeLessThanOrEqual(20)
    expect(pts.some((v, i) => i % 2 === 0 && v !== 0)).toBe(true)
  })
})

describe('trajectoire de projectile', () => {
  const from = { x: 100, y: 600 }
  const to = { x: 1100, y: 600 }

  it('part du départ et arrive au but', () => {
    const a = projectilePath(from, to, 0)
    const b = projectilePath(from, to, 1)
    expect(a.x).toBeCloseTo(100)
    expect(a.y).toBeCloseTo(600)
    expect(b.x).toBeCloseTo(1100)
    expect(b.y).toBeCloseTo(600)
  })

  it('se bombe vers le haut de l’écran, accélère, angle défini', () => {
    const mid = projectilePath(from, to, 0.5)
    expect(mid.y).toBeLessThan(600)
    expect(mid.x).toBeLessThan(600)
    expect(Number.isFinite(mid.angle)).toBe(true)
    // Tir montant en diagonale : la courbe passe au-dessus de la ligne droite.
    for (const u of [0.25, 0.5, 0.75]) {
      const p = projectilePath({ x: 300, y: 700 }, { x: 900, y: 200 }, u)
      expect(p.y).toBeLessThan(700 - ((p.x - 300) * 500) / 600)
    }
    expect(projectilePath(from, to, 0.5).x).toBeLessThan(projectilePath(from, to, 0.75).x)
  })
})

describe('secousse', () => {
  it('commence et finit au repos, amplitude bornée et amortie', () => {
    for (const s of ['light', 'heavy'] as const) {
      const offs = shakeOffsets(s, 10, makeRand(3))
      expect(offs[0]).toEqual([0, 0])
      expect(offs[offs.length - 1]).toEqual([0, 0])
      const mags = offs.map(([x, y]) => Math.hypot(x, y))
      for (const m of mags) expect(m).toBeLessThanOrEqual(10.01)
      const half = Math.floor(mags.length / 2)
      expect(Math.max(...mags.slice(half))).toBeLessThan(Math.max(...mags.slice(0, half)))
    }
    expect(shakeOffsets('heavy', 10, makeRand(3)).length).toBeGreaterThan(shakeOffsets('light', 10, makeRand(3)).length)
  })
})
