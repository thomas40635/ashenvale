import { describe, expect, it } from 'vitest'
import type { Element } from '../../game/types'
import type { FxBurstKind } from './index'
import { makeRand } from './curves'
import { FX_COLORS } from './particles'
import type { ParticleSpec } from './particles'
import { boltSpecs, burstSpecs, dodgeSpecs, impactSpecs, trailSpecs } from './presets'
import { MAX_PARTICLES } from './engine'

const ELEMENTS: Element[] = ['physique', 'feu', 'glace', 'foudre', 'poison', 'arcane']
const BURSTS: FxBurstKind[] = ['block', 'heal', 'xp', 'death', 'summon', 'buff', 'debuff', 'energy', 'power', 'lucky', ...ELEMENTS]
const COLORS = new Set<string>(FX_COLORS)

function checkSpecs(list: ParticleSpec[]) {
  expect(list.length).toBeGreaterThan(0)
  for (const p of list) {
    // Effets courts : moins de 600 ms de vie, et bien moins de 750 ms délai compris.
    expect(p.life).toBeLessThanOrEqual(600)
    expect(p.life + (p.delay ?? 0)).toBeLessThanOrEqual(720)
    expect(COLORS.has(p.color)).toBe(true)
    if (p.color2) expect(COLORS.has(p.color2)).toBe(true)
    for (const v of [p.x, p.y, p.vx ?? 0, p.vy ?? 0, p.size, p.sizeEnd ?? 0, p.len ?? 0, p.width ?? 0, p.rot ?? 0]) {
      expect(Number.isFinite(v)).toBe(true)
    }
    expect(p.size).toBeGreaterThan(0)
    expect(p.alpha ?? 1).toBeLessThanOrEqual(1)
  }
}

describe('impacts', () => {
  it('chaque élément produit des particules valides, courtes, aux couleurs des jetons', () => {
    for (const el of ELEMENTS) checkSpecs(impactSpecs(el, 400, 300, { rand: makeRand(5) }))
  })

  it('reproductibles à graine égale', () => {
    for (const el of ELEMENTS) {
      expect(impactSpecs(el, 10, 10, { rand: makeRand(9) })).toEqual(impactSpecs(el, 10, 10, { rand: makeRand(9) }))
    }
  })

  it('coup double : plus de matière et plus grand ; physique : deux traits de taille croisés', () => {
    for (const el of ELEMENTS) {
      const normal = impactSpecs(el, 0, 0, { rand: makeRand(2) })
      const crit = impactSpecs(el, 0, 0, { rand: makeRand(2), power: 1.5 })
      expect(crit.length).toBeGreaterThanOrEqual(normal.length)
      const big = (l: ParticleSpec[]) => Math.max(...l.map((p) => Math.max(p.size, p.sizeEnd ?? 0, p.len ?? 0)))
      expect(big(crit)).toBeGreaterThan(big(normal))
    }
    const slashes = (power: number) => impactSpecs('physique', 0, 0, { rand: makeRand(1), power }).filter((p) => p.shape === 'slash').length
    expect(slashes(1)).toBe(1)
    expect(slashes(1.5)).toBe(2)
  })

  it('signature de chaque élément', () => {
    const shapes = (el: Element) => new Set(impactSpecs(el, 0, 0, { rand: makeRand(4) }).map((p) => p.shape))
    expect(shapes('physique')).toContain('slash')
    expect(shapes('physique')).toContain('splat')
    expect(shapes('feu')).toContain('ember')
    expect(shapes('feu')).toContain('flame')
    expect(shapes('glace')).toContain('shard')
    expect(shapes('glace')).toContain('frost')
    expect(shapes('foudre')).toContain('bolt')
    expect(shapes('poison')).toContain('puff')
    expect(shapes('arcane')).toContain('ring')
    // Les braises montent.
    const embers = impactSpecs('feu', 0, 0, { rand: makeRand(4) }).filter((p) => p.shape === 'ember')
    expect(embers.every((p) => (p.vy ?? 0) < 0)).toBe(true)
  })

  it('foudre après un arc : pas de second éclair', () => {
    const list = impactSpecs('foudre', 0, 0, { rand: makeRand(4), skyBolt: false })
    expect(list.some((p) => p.shape === 'bolt')).toBe(false)
    expect(list.length).toBeGreaterThan(0)
  })

  it('l’échelle de la scène agrandit les particules', () => {
    const at = (scale: number) => impactSpecs('glace', 0, 0, { rand: makeRand(6), scale })
    const a = at(1)
    const b = at(0.5)
    a.forEach((p, i) => expect(b[i].size).toBeCloseTo(p.size * 0.5))
  })

  it('une dizaine d’impacts simultanés tiennent sous le plafond de particules', () => {
    const worst = Math.max(...ELEMENTS.map((el) => impactSpecs(el, 0, 0, { rand: makeRand(3), power: 1.9 }).length))
    expect(worst * 10).toBeLessThan(MAX_PARTICLES)
  })
})

describe('gerbes', () => {
  it('chaque sorte produit des particules valides', () => {
    for (const kind of BURSTS) checkSpecs(burstSpecs(kind, 200, 200, { rand: makeRand(8) }))
  })

  it('formes attendues', () => {
    const shapes = (k: FxBurstKind) => new Set(burstSpecs(k, 0, 0, { rand: makeRand(8) }).map((p) => p.shape))
    expect(shapes('block')).toContain('shield')
    expect(shapes('energy')).toContain('diamond')
    expect(shapes('buff')).toContain('chevron')
    expect(shapes('debuff')).toContain('drop')
    expect(shapes('death')).toContain('fragment')
    expect(shapes('summon')).toContain('puff')
    expect(shapes('heal')).toContain('spark')
  })

  it('sens du mouvement : soin et XP montent, mort et malédiction tombent', () => {
    const vy = (k: FxBurstKind) => burstSpecs(k, 0, 0, { rand: makeRand(8) })
    expect(vy('heal').filter((p) => p.shape === 'spark').every((p) => (p.vy ?? 0) < 0)).toBe(true)
    expect(vy('xp').every((p) => (p.vy ?? 0) < -300)).toBe(true)
    expect(vy('death').filter((p) => p.shape === 'fragment').every((p) => (p.gy ?? 0) > 0)).toBe(true)
    expect(vy('debuff').every((p) => (p.vy ?? 0) > 0 && (p.gy ?? 0) > 0)).toBe(true)
    expect(vy('buff').every((p) => (p.vy ?? 0) < 0)).toBe(true)
  })

  it('esquive : traits de vitesse horizontaux', () => {
    const list = dodgeSpecs(0, 0, { rand: makeRand(1) })
    checkSpecs(list)
    expect(list.every((p) => p.shape === 'spark' && Math.abs(p.vx ?? 0) > 0 && !p.vy)).toBe(true)
  })
})

describe('projectiles', () => {
  it('traînée pour chaque élément sauf la foudre (arc instantané)', () => {
    for (const el of ELEMENTS) {
      const list = trailSpecs(el, 0, 0, 0, { rand: makeRand(2) })
      if (el === 'foudre') expect(list).toEqual([])
      else checkSpecs(list)
    }
  })

  it('l’arc de foudre relie exactement les deux points', () => {
    const list = boltSpecs(0, 0, 300, 120, { rand: makeRand(2) })
    checkSpecs(list)
    const main = list.find((p) => p.shape === 'bolt')!
    expect(main.pts!.slice(0, 2)).toEqual([0, 0])
    expect(main.pts!.slice(-2)).toEqual([300, 120])
  })
})
