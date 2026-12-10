import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STATUS_IDS } from '../../game/types'
import type { Element } from '../../game/types'
import type { FxBurstKind } from './index'
import { makeRand } from './curves'
import { createFxEngine, MAX_PARTICLES } from './engine'
import type { LiveFloater } from './engine'

const ELEMENTS: Element[] = ['physique', 'feu', 'glace', 'foudre', 'poison', 'arcane']
const BURSTS: FxBurstKind[] = ['block', 'heal', 'xp', 'death', 'summon', 'buff', 'debuff', 'energy', 'power', 'lucky', ...ELEMENTS]
const at = { x: 800, y: 300 }
const hit = { element: 'physique' as Element, amount: 7, blocked: 2, crit: false, dodged: false, kind: 'attack' as const }

describe('sans couche montée (tests, rendu serveur)', () => {
  it('aucun appel ne lève, les projectiles se résolvent aussitôt', async () => {
    const engine = createFxEngine()
    const { api } = engine
    for (const el of ELEMENTS) {
      api.impact(at, { ...hit, element: el })
      await expect(api.projectile(at, { x: 100, y: 700 }, el)).resolves.toBeUndefined()
    }
    for (const k of BURSTS) api.burst(at, k)
    for (const s of STATUS_IDS) api.status(at, s, 2)
    api.number(at, '+6', 'heal')
    api.shake('heavy')
    api.flash('level')
    expect(engine.stats()).toEqual({ particles: 0, flights: 0, running: false })
  })
})

describe('chiffres et pastilles', () => {
  it('impact : chiffre des PV perdus avec l’armure absorbée ; esquive ; pastille d’altération', () => {
    const floaters: LiveFloater[] = []
    const engine = createFxEngine({}, { rand: makeRand(1), now: () => 0 })
    engine.attach({ canvas: null, flash: null, onFloater: (f) => floaters.push(f) })
    engine.api.impact(at, hit)
    engine.api.impact({ x: 100, y: 100 }, { ...hit, dodged: true })
    engine.api.status(at, 'poison', 3)
    engine.api.status(at, 'poison', 0)
    engine.api.number(at, '+3 XP', 'xp')
    expect(floaters.map((f) => [f.kind, f.text, f.tone])).toEqual([
      ['number', '7', 'damage'],
      ['number', 'ESQUIVE', 'dodge'],
      ['status', '+3', 'status'],
      ['number', '+3 XP', 'xp'],
    ])
    expect(floaters[0].blocked).toBe(2)
    expect(floaters[2].status).toBe('poison')
    // Même point, même instant : décalés pour ne pas se recouvrir.
    expect(floaters[2].y).toBeLessThan(floaters[0].y)
    expect(new Set(floaters.map((f) => f.id)).size).toBe(4)
  })

  it('réduit : les chiffres restent, en fondu ; la vitesse les accélère', () => {
    const floaters: LiveFloater[] = []
    const engine = createFxEngine({ reduced: true, speed: 2 })
    engine.attach({ canvas: null, flash: null, onFloater: (f) => floaters.push(f) })
    engine.api.impact(at, hit)
    expect(floaters).toHaveLength(1)
    expect(floaters[0].motion.frames.every((k) => k.transform === undefined)).toBe(true)
    expect(floaters[0].motion.duration).toBe(240)
  })
})

// Environnement de navigateur minimal : fenêtre, rAF piloté à la main, canvas qui accepte tout.
interface FakeCanvas {
  width: number
  height: number
  hidden: boolean
  getContext(kind: string): unknown
}

function fakeContext() {
  const calls = { fill: 0, stroke: 0, fillRect: 0 }
  const target: Record<string, unknown> = {}
  const ctx = new Proxy(target, {
    get(t, key: string) {
      if (key in t) return t[key]
      return (..._args: unknown[]) => {
        if (key in calls) calls[key as keyof typeof calls] += 1
      }
    },
    set(t, key: string, value) {
      t[key] = value
      return true
    },
  })
  return { ctx, calls }
}

describe('avec un canvas (boucle d’animation)', () => {
  let frames: FrameRequestCallback[] = []
  let clock = 0
  let calls: ReturnType<typeof fakeContext>['calls']
  let canvas: FakeCanvas

  const frame = (step: number) => {
    clock += step
    const list = frames
    frames = []
    for (const cb of list) cb(clock)
  }
  const flush = (ms: number, step = 16) => {
    for (let t = 0; t < ms; t += step) frame(step)
  }
  /** Comme flush, en laissant passer les promesses après chaque image. */
  const flushAsync = async (ms: number, step = 16) => {
    for (let t = 0; t < ms; t += step) {
      frame(step)
      await Promise.resolve()
    }
  }

  beforeEach(() => {
    frames = []
    clock = 1000
    const fake = fakeContext()
    calls = fake.calls
    canvas = { width: 0, height: 0, hidden: false, getContext: () => fake.ctx }
    vi.stubGlobal('window', { innerWidth: 1600, innerHeight: 900, devicePixelRatio: 2, addEventListener() {}, removeEventListener() {} })
    vi.stubGlobal('document', { documentElement: {}, hidden: false })
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (name: string) => (name.startsWith('--c-') ? '#123456' : '') }))
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const make = (o: { reduced?: boolean; speed?: number } = {}) => {
    const engine = createFxEngine(o, { rand: makeRand(7), now: () => clock })
    engine.attach({ canvas: canvas as unknown as HTMLCanvasElement, flash: null, onFloater: () => {} })
    return engine
  }

  it('dessine tous les effets, puis s’arrête seule et cache le canvas au repos', () => {
    const engine = make()
    for (const el of ELEMENTS) engine.api.impact(at, { ...hit, element: el, crit: el === 'physique' })
    for (const k of BURSTS) engine.api.burst(at, k)
    expect(engine.stats().running).toBe(true)
    expect(canvas.hidden).toBe(false)
    expect(canvas.width).toBe(3200)
    flush(120)
    expect(calls.fill + calls.stroke).toBeGreaterThan(50)
    flush(1000)
    expect(engine.stats()).toEqual({ particles: 0, flights: 0, running: false })
    expect(canvas.hidden).toBe(true)
    expect(frames).toHaveLength(0)
  })

  it('plafond de particules tenu sous une avalanche d’impacts', () => {
    const engine = make()
    for (let i = 0; i < 80; i++) engine.api.impact(at, { ...hit, crit: true, element: ELEMENTS[i % 6] })
    expect(engine.stats().particles).toBeLessThanOrEqual(MAX_PARTICLES)
    flush(32)
    expect(engine.stats().particles).toBeLessThanOrEqual(MAX_PARTICLES)
  })

  it('projectile : se résout à l’arrivée (≈ 250 ms à vitesse 1, deux fois plus vite à 2)', async () => {
    for (const [speed, expected] of [
      [1, 250],
      [2, 125],
    ] as const) {
      const engine = make({ speed })
      let arrived = 0
      const p = engine.api.projectile({ x: 100, y: 700 }, { x: 1200, y: 250 }, 'feu').then(() => {
        arrived = clock
      })
      const start = clock
      expect(engine.stats().flights).toBe(1)
      await flushAsync(expected - 40)
      expect(arrived).toBe(0)
      await flushAsync(80)
      await p
      expect(arrived - start).toBeGreaterThanOrEqual(expected - 20)
      expect(arrived - start).toBeLessThanOrEqual(expected + 40)
      expect(engine.stats().particles).toBeGreaterThan(0)
      engine.detach()
    }
  })

  it('foudre : arc instantané ; détacher résout les projectiles en vol', async () => {
    const engine = make()
    await engine.api.projectile({ x: 0, y: 0 }, { x: 500, y: 0 }, 'foudre')
    expect(engine.stats().particles).toBeGreaterThan(0)
    const flying = engine.api.projectile({ x: 0, y: 0 }, { x: 500, y: 0 }, 'glace')
    engine.detach()
    await expect(flying).resolves.toBeUndefined()
    expect(engine.stats()).toEqual({ particles: 0, flights: 0, running: false })
  })

  it('réduit : ni particules ni projectile en vol', async () => {
    const engine = make({ reduced: true })
    engine.api.impact(at, hit)
    engine.api.burst(at, 'death')
    await engine.api.projectile(at, { x: 0, y: 0 }, 'poison')
    expect(engine.stats()).toEqual({ particles: 0, flights: 0, running: false })
    expect(frames).toHaveLength(0)
  })
})
