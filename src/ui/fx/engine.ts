// Moteur des effets : réserve de particules, projectiles, boucle d'animation et chiffres flottants.
// Sans canvas attaché (tests, avant montage), les appels ne font rien et les projectiles se résolvent aussitôt.
import type { Element, StatusId } from '../../game/types'
import type { FxApi, FxBurstKind, FxNumberTone, FxPoint } from './index'
import { projectilePath } from './curves'
import { drawHead, drawParticle } from './draw'
import { createStacker, floaterMotion, impactContent, impactPower, signed } from './floaters'
import type { Floater, FloaterMotion, HitInfo } from './floaters'
import { createPool } from './particles'
import type { ParticleSpec } from './particles'
import { boltSpecs, burstSpecs, dodgeSpecs, impactSpecs, trailSpecs } from './presets'
import { runShake, stageScale } from './shake'
import { readFxTokens } from './tokens'
import type { FxTokens } from './tokens'

/** Plafond de particules vivantes (au-delà, les plus anciennes sont recyclées). */
export const MAX_PARTICLES = 700

export interface LiveFloater extends Floater {
  motion: FloaterMotion
}

export interface FxSurface {
  canvas: HTMLCanvasElement | null
  flash: HTMLElement | null
  /** Nouveau chiffre ou pastille, rendu par la couche React. */
  onFloater: (f: LiveFloater) => void
}

export interface FxOptions {
  reduced: boolean
  speed: number
}

export interface FxEngine {
  readonly api: FxApi
  configure(o: Partial<FxOptions>): void
  attach(surface: FxSurface): void
  detach(): void
  /** État interne (contrôle, tests). */
  stats(): { particles: number; flights: number; running: boolean }
}

interface Flight {
  from: FxPoint
  to: FxPoint
  element: Element
  start: number
  dur: number
  k: number
  lx: number
  ly: number
  angle: number
  acc: number
  done: boolean
  timer: ReturnType<typeof setTimeout> | null
  resolve: () => void
}

interface EngineDeps {
  rand?: () => number
  now?: () => number
}

const hasWindow = () => typeof window !== 'undefined'

export function createFxEngine(init: Partial<FxOptions> = {}, deps: EngineDeps = {}): FxEngine {
  const rand = deps.rand ?? Math.random
  const now = deps.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()))
  const opts: FxOptions = { reduced: init.reduced ?? false, speed: init.speed ?? 1 }
  const pool = createPool(MAX_PARTICLES)
  const flights: Flight[] = []
  const stacker = createStacker()
  let surface: FxSurface | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let tokens: FxTokens = readFxTokens()
  let tokensAt = 0
  let floaterSeq = 0
  let rafId = 0
  let last = 0
  let running = false
  let dpr = 1
  let sizeDirty = true
  let releaseTimer: ReturnType<typeof setTimeout> | null = null
  let lastArc: { x: number; y: number; t: number } | null = null

  const speed = () => (opts.speed > 0 ? opts.speed : 1)

  function freshTokens() {
    const t = now()
    if (!tokens.colors.encre && t - tokensAt > 1000) {
      tokens = readFxTokens()
      tokensAt = t
    }
    return tokens
  }

  function resize(canvas: HTMLCanvasElement) {
    if (!hasWindow()) return
    dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1))
    // Taille CSS réelle de la couche (hors barres de défilement), sinon celle de la fenêtre.
    const cssW = canvas.clientWidth || window.innerWidth
    const cssH = canvas.clientHeight || window.innerHeight
    const w = Math.max(1, Math.round(cssW * dpr))
    const h = Math.max(1, Math.round(cssH * dpr))
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    sizeDirty = false
  }

  function ensureCanvas(): boolean {
    const canvas = surface?.canvas
    if (!canvas) return false
    if (!ctx) {
      try {
        ctx = canvas.getContext('2d')
      } catch {
        ctx = null
      }
    }
    if (!ctx) return false
    if (releaseTimer) {
      clearTimeout(releaseTimer)
      releaseTimer = null
    }
    canvas.hidden = false
    if (sizeDirty || canvas.width <= 1) resize(canvas)
    return true
  }

  function clearCanvas() {
    const canvas = surface?.canvas
    if (!ctx || !canvas) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  function stop() {
    running = false
    if (rafId && hasWindow()) cancelAnimationFrame(rafId)
    rafId = 0
    clearCanvas()
    const canvas = surface?.canvas
    if (canvas) {
      canvas.hidden = true
      // Au repos prolongé, on rend la mémoire du canvas (il sera réalloué au prochain effet).
      if (releaseTimer) clearTimeout(releaseTimer)
      releaseTimer = setTimeout(() => {
        releaseTimer = null
        if (!running && surface?.canvas) {
          surface.canvas.width = 1
          surface.canvas.height = 1
          sizeDirty = true
        }
      }, 4000)
    }
  }

  function start() {
    if (running || !hasWindow() || typeof requestAnimationFrame !== 'function') return
    if (!ensureCanvas()) return
    running = true
    last = now()
    rafId = requestAnimationFrame(tick)
  }

  function finish(f: Flight) {
    if (f.done) return
    f.done = true
    if (f.timer) clearTimeout(f.timer)
    const i = flights.indexOf(f)
    if (i >= 0) flights.splice(i, 1)
    f.resolve()
  }

  function stepFlights(t: number) {
    for (const f of flights.slice()) {
      const u = (t - f.start) / f.dur
      const pos = projectilePath(f.from, f.to, Math.min(1, u))
      const dx = pos.x - f.lx
      const dy = pos.y - f.ly
      const dist = Math.hypot(dx, dy)
      const spacing = 9 * f.k
      f.acc += dist
      while (f.acc >= spacing && dist > 0) {
        f.acc -= spacing
        const back = f.acc / dist
        for (const spec of trailSpecs(f.element, pos.x - dx * back, pos.y - dy * back, pos.angle, { rand, scale: f.k })) pool.spawn(spec)
      }
      f.lx = pos.x
      f.ly = pos.y
      f.angle = pos.angle
      if (u >= 1) finish(f)
    }
  }

  function tick(t: number) {
    rafId = 0
    if (!running) return
    const canvas = surface?.canvas
    if (!ctx || !canvas) {
      running = false
      return
    }
    const realDt = Math.min(50, Math.max(0, t - last))
    last = t
    if (sizeDirty) resize(canvas)
    pool.step(realDt * speed())
    stepFlights(t)
    clearCanvas()
    const { colors } = tokens
    for (const p of pool.alive) drawParticle(ctx, p, colors, dpr)
    for (const f of flights) drawHead(ctx, f.element, f.lx, f.ly, f.angle, f.k, t - f.start, colors, dpr)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    if (pool.alive.length === 0 && flights.length === 0) {
      stop()
      return
    }
    rafId = requestAnimationFrame(tick)
  }

  function spawn(specs: ParticleSpec[]) {
    if (opts.reduced || !surface?.canvas || specs.length === 0) return
    freshTokens()
    for (const s of specs) pool.spawn(s)
    start()
    if (!running) pool.clear()
  }

  function pushFloater(f: Omit<Floater, 'id' | 'rot'> & { rot?: number }) {
    if (!surface) return
    const t = freshTokens()
    const place = stacker.place(f.x, f.y, now(), f.k)
    const tilt = f.tone === 'crit' ? 9 : f.tone === 'damage' ? 6 : 3
    floaterSeq += 1
    const floater: Floater = { ...f, ...place, id: floaterSeq, rot: f.rot ?? Math.round((rand() * 2 - 1) * tilt) }
    const motion = floaterMotion(floater, opts.reduced, speed(), {
      number: t.timings.number,
      numberReduced: t.timings.numberReduced,
      status: t.timings.status,
      ease: t.ease,
    })
    surface.onFloater({ ...floater, motion })
  }

  const api: FxApi = {
    impact(at, hit: HitInfo) {
      const k = stageScale()
      const content = impactContent(hit)
      pushFloater({ kind: 'number', x: at.x, y: at.y, k, ...content })
      if (opts.reduced) return
      const o = { rand, scale: k, power: impactPower(hit) }
      if (hit.dodged) spawn(dodgeSpecs(at.x, at.y, o))
      else if (content.tone === 'block') spawn(burstSpecs('block', at.x, at.y, { rand, scale: k * 0.8 }))
      else {
        const arc = lastArc && now() - lastArc.t < 200 && Math.hypot(lastArc.x - at.x, lastArc.y - at.y) < 60 * k
        spawn(impactSpecs(hit.element, at.x, at.y, { ...o, skyBolt: !arc }))
      }
    },

    number(at, text: string, tone: FxNumberTone) {
      pushFloater({ kind: 'number', x: at.x, y: at.y, k: stageScale(), text, tone, big: tone === 'heal' })
    },

    projectile(from, to, element: Element) {
      if (opts.reduced || !surface?.canvas || !hasWindow() || (typeof document !== 'undefined' && document.hidden)) {
        return Promise.resolve()
      }
      const k = stageScale()
      if (element === 'foudre') {
        spawn(boltSpecs(from.x, from.y, to.x, to.y, { rand, scale: k }))
        lastArc = { x: to.x, y: to.y, t: now() }
        return Promise.resolve()
      }
      return new Promise<void>((resolve) => {
        const dur = freshTokens().timings.projectile / speed()
        const f: Flight = { from, to, element, start: now(), dur, k, lx: from.x, ly: from.y, angle: 0, acc: 0, done: false, timer: null, resolve }
        f.timer = setTimeout(() => finish(f), dur + 120)
        flights.push(f)
        start()
        if (!running) finish(f)
      })
    },

    burst(at, kind: FxBurstKind) {
      if (opts.reduced) return
      spawn(burstSpecs(kind, at.x, at.y, { rand, scale: stageScale() }))
    },

    status(at, status: StatusId, delta: number) {
      if (!delta) return
      pushFloater({ kind: 'status', x: at.x, y: at.y, k: stageScale(), text: signed(delta), tone: 'status', status, rot: 0 })
    },

    shake(strength) {
      if (opts.reduced) return
      const t = freshTokens().timings
      const duration = (strength === 'heavy' ? t.shakeHeavy : t.shakeLight) / speed()
      // En px logiques : la cible est dans la scène mise à l'échelle, la secousse suit donc l'échelle.
      runShake(strength, strength === 'heavy' ? 10 : 4, duration, rand)
    },

    flash(tone) {
      const el = surface?.flash
      if (opts.reduced || !el || typeof el.animate !== 'function') return
      const t = freshTokens().timings
      el.dataset.tone = tone
      try {
        el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 0 }], {
          duration: (tone === 'level' ? t.flashLevel : t.flash) / speed(),
          easing: 'ease-out',
        })
      } catch {
        // animations indisponibles : pas de voile
      }
    },
  }

  const onResize = () => {
    sizeDirty = true
  }

  return {
    api,
    configure(o) {
      if (o.reduced != null) opts.reduced = o.reduced
      if (o.speed != null && o.speed > 0) opts.speed = o.speed
      if (opts.reduced) {
        pool.clear()
        for (const f of flights.slice()) finish(f)
      }
    },
    attach(s) {
      surface = s
      ctx = null
      sizeDirty = true
      tokens = readFxTokens()
      tokensAt = now()
      if (s.canvas) s.canvas.hidden = true
      if (hasWindow()) window.addEventListener('resize', onResize)
    },
    detach() {
      if (hasWindow()) window.removeEventListener('resize', onResize)
      for (const f of flights.slice()) finish(f)
      pool.clear()
      stop()
      if (releaseTimer) clearTimeout(releaseTimer)
      releaseTimer = null
      stacker.reset()
      surface = null
      ctx = null
    },
    stats: () => ({ particles: pool.alive.length, flights: flights.length, running }),
  }
}
