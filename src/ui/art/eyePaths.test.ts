import { describe, expect, it } from 'vitest'
import { almondPath, glintPath, pupilPath, raysPath, sidesPath } from './eyePaths'

/** Points (x, y) d'un tracé fait de M, L, Q et Z. */
function points(d: string): { x: number; y: number }[] {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
  const out: { x: number; y: number }[] = []
  for (let i = 0; i + 1 < n.length; i += 2) out.push({ x: n[i], y: n[i + 1] })
  return out
}

const bounds = (d: string) => {
  const p = points(d)
  return {
    left: Math.min(...p.map((q) => q.x)),
    right: Math.max(...p.map((q) => q.x)),
    top: Math.min(...p.map((q) => q.y)),
    bottom: Math.max(...p.map((q) => q.y)),
  }
}

/** Bord haut de l'amande (demi-largeur w, centrée en 0) à l'abscisse x : y < 0 au-dessus du centre. */
const almondTop = (x: number, w: number) => -0.43 * w * (1 - (x / w) ** 2)

describe('œil de la marque', () => {
  const w = 50

  it('amande à pointes : de −w à +w, demi-hauteur 0,43 w', () => {
    expect(almondPath(0, 0, 10)).toBe('M-10 0Q0 -8.6 10 0Q0 8.6 -10 0Z')
    const b = bounds(almondPath(100, 80, w))
    expect([b.left, b.right]).toEqual([100 - w, 100 + w])
  })

  it('pupille, étincelles et reflet restent dans l’amande', () => {
    for (const d of [pupilPath(0, 0, w), sidesPath(0, 0, w), glintPath(0, 0, w)]) {
      for (const p of points(d)) {
        expect(Math.abs(p.x)).toBeLessThan(w)
        expect(Math.abs(p.y)).toBeLessThanOrEqual(-almondTop(p.x, w) + 1e-6)
      }
    }
  })

  it('cinq rayons symétriques, au-dessus de l’amande et sans la toucher', () => {
    const d = raysPath(0, 0, w)
    expect(d.match(/M/g)).toHaveLength(5)
    const b = bounds(d)
    expect(b.left).toBeCloseTo(-b.right, 1)
    expect(b.right).toBeLessThanOrEqual(1.42 * w)
    expect(b.top).toBeGreaterThanOrEqual(-1.5 * w)
    for (const p of points(d)) {
      expect(p.y).toBeLessThan(0)
      if (Math.abs(p.x) < w) expect(p.y).toBeLessThan(almondTop(p.x, w) - 0.2 * w)
    }
  })
})
