import { describe, expect, it } from 'vitest'
import { createPool, currentAlpha, currentSize, stepParticle } from './particles'
import type { ParticleSpec } from './particles'

const spec = (over: Partial<ParticleSpec> = {}): ParticleSpec => ({ shape: 'dot', x: 0, y: 0, size: 4, life: 300, color: 'encre', ...over })

describe('réserve de particules', () => {
  it('plafond : jamais plus de particules vivantes ni d’objets alloués que la capacité', () => {
    const pool = createPool(50)
    for (let i = 0; i < 400; i++) pool.spawn(spec({ x: i }))
    expect(pool.alive.length).toBe(50)
    expect(pool.allocated()).toBe(50)
    // Les plus anciennes sont recyclées : les dernières nées restent.
    expect(pool.alive[pool.alive.length - 1].x).toBe(399)
  })

  it('les particules mortes sont rendues à la réserve et réutilisées', () => {
    const pool = createPool(100)
    for (let i = 0; i < 30; i++) pool.spawn(spec({ life: 100 }))
    pool.step(50)
    expect(pool.alive.length).toBe(30)
    pool.step(60)
    expect(pool.alive.length).toBe(0)
    expect(pool.allocated()).toBe(30)
    for (let i = 0; i < 30; i++) pool.spawn(spec())
    expect(pool.allocated()).toBe(30)
  })

  it('une particule réutilisée ne garde rien de sa vie précédente', () => {
    const pool = createPool(1)
    pool.spawn(spec({ shape: 'bolt', pts: [1, 2, 3, 4], vx: 100, flicker: true, life: 10 }))
    pool.step(20)
    const p = pool.spawn(spec())
    expect(p.pts).toEqual([])
    expect(p.vx).toBe(0)
    expect(p.flicker).toBe(false)
    expect(p.age).toBe(0)
  })

  it('vider la réserve', () => {
    const pool = createPool(10)
    pool.spawn(spec())
    pool.clear()
    expect(pool.alive.length).toBe(0)
  })
})

describe('simulation', () => {
  it('délai : immobile tant qu’elle n’est pas née, puis vit le reste du pas', () => {
    const pool = createPool(4)
    const p = pool.spawn(spec({ vx: 1000, delay: 100 }))
    stepParticle(p, 60)
    expect(p.x).toBe(0)
    expect(p.age).toBe(0)
    stepParticle(p, 60)
    expect(p.age).toBeCloseTo(20)
    expect(p.x).toBeCloseTo(20)
  })

  it('gravité, frottement, orientation selon la vitesse', () => {
    const pool = createPool(4)
    const g = pool.spawn(spec({ gy: 1000, life: 2000 }))
    stepParticle(g, 100)
    expect(g.vy).toBeCloseTo(100)
    const d = pool.spawn(spec({ vx: 100, drag: 5, life: 2000 }))
    stepParticle(d, 200)
    expect(d.vx).toBeLessThan(100)
    expect(d.vx).toBeGreaterThan(0)
    const a = pool.spawn(spec({ vy: 50, align: true }))
    stepParticle(a, 16)
    expect(a.rot).toBeCloseTo(Math.PI / 2)
  })

  it('taille et opacité suivent la vie', () => {
    const pool = createPool(2)
    const p = pool.spawn(spec({ size: 10, sizeEnd: 0, life: 100, fadeOut: 0.5 }))
    expect(currentSize(p)).toBe(10)
    expect(currentAlpha(p)).toBe(1)
    stepParticle(p, 75)
    expect(currentSize(p)).toBeCloseTo(2.5)
    expect(currentAlpha(p)).toBeCloseTo(0.5)
    expect(stepParticle(p, 30)).toBe(false)
  })
})
