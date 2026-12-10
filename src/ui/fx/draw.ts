// Dessin des particules sur le canvas : aplats d'encre, contours d'encre, couche décalée façon
// repérage de sérigraphie, trames de points. Aucune lueur, aucun mode de fusion additif.
import type { Element } from '../../game/types'
import { clamp01, ease, flicker, hash01 } from './curves'
import { currentAlpha, currentSize, progress } from './particles'
import type { FxColor, Particle } from './particles'

export type Palette = Record<FxColor, string>

type Ctx = CanvasRenderingContext2D

const TAU = Math.PI * 2

/** Origine locale au point (x, y), axe x tourné de `rot`, en tenant compte de la densité de pixels. */
function place(ctx: Ctx, dpr: number, x: number, y: number, rot: number) {
  const c = Math.cos(rot) * dpr
  const s = Math.sin(rot) * dpr
  ctx.setTransform(c, s, -s, c, x * dpr, y * dpr)
}

function blobPath(ctx: Ctx, ox: number, oy: number, r: number, seed: number, n: number, spread: number) {
  const pts: number[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU
    const rr = r * (1 - spread / 2 + spread * hash01(seed, i))
    pts.push(ox + Math.cos(a) * rr, oy + Math.sin(a) * rr)
  }
  ctx.beginPath()
  const mx = (pts[2 * (n - 1)] + pts[0]) / 2
  const my = (pts[2 * (n - 1) + 1] + pts[1]) / 2
  ctx.moveTo(mx, my)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    ctx.quadraticCurveTo(pts[2 * i], pts[2 * i + 1], (pts[2 * i] + pts[2 * j]) / 2, (pts[2 * i + 1] + pts[2 * j + 1]) / 2)
  }
  ctx.closePath()
}

function polyPath(ctx: Ctx, pts: readonly number[], close = true) {
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  if (close) ctx.closePath()
}

function shardPath(ctx: Ctx, len: number, w: number) {
  polyPath(ctx, [len * 0.6, 0, 0, -w, -len * 0.4, 0, 0, w])
}

function dropPath(ctx: Ctx, r: number, len: number) {
  const tip = Math.max(r * 1.7, len * 0.7)
  ctx.beginPath()
  ctx.moveTo(tip, 0)
  ctx.quadraticCurveTo(r * 0.6, -r, 0, -r)
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, true)
  ctx.quadraticCurveTo(r * 0.6, r, tip, 0)
  ctx.closePath()
}

function flamePath(ctx: Ctx, r: number, wob: number, oy = 0) {
  ctx.beginPath()
  ctx.moveTo(wob, oy - r * 1.9)
  ctx.bezierCurveTo(r * 0.55, oy - r * 1.05, r * 1.05, oy - r * 0.35, r * 0.78, oy + r * 0.35)
  ctx.bezierCurveTo(r * 0.55, oy + r * 0.95, -r * 0.55, oy + r * 0.95, -r * 0.78, oy + r * 0.35)
  ctx.bezierCurveTo(-r * 1.05, oy - r * 0.35, -r * 0.55, oy - r * 1.05, wob, oy - r * 1.9)
  ctx.closePath()
}

function starPath(ctx: Ctx, r: number, points: number, inner: number, seed: number) {
  const pts: number[] = []
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU
    const rr = i % 2 === 0 ? r * (0.7 + 0.3 * hash01(seed, i)) : r * inner
    pts.push(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  polyPath(ctx, pts)
}

function crossPath(ctx: Ctx, r: number) {
  const w = r * 0.36
  polyPath(ctx, [-w, -r, w, -r, w, -w, r, -w, r, w, w, w, w, r, -w, r, -w, w, -r, w, -r, -w, -w, -w])
}

function shieldPath(ctx: Ctx, r: number) {
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.lineTo(r * 0.85, -r * 0.68)
  ctx.quadraticCurveTo(r * 0.85, r * 0.45, 0, r * 1.05)
  ctx.quadraticCurveTo(-r * 0.85, r * 0.45, -r * 0.85, -r * 0.68)
  ctx.closePath()
}

function circle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, Math.max(0.1, r), 0, TAU)
}

/** Fond puis contour d'encre extérieur (trait large dessous, aplat dessus). */
function inked(ctx: Ctx, fill: string, ink: string, outline: number) {
  if (outline > 0 && ink) {
    ctx.strokeStyle = ink
    ctx.lineWidth = outline * 2
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
  ctx.fillStyle = fill
  ctx.fill()
}

function slash(ctx: Ctx, p: Particle, t: number, c1: string, c2: string) {
  const head = ease('out', t / 0.4)
  const tail = ease('in', (t - 0.22) / 0.78)
  if (head - tail <= 0.01) return
  const L = p.len
  const w = currentSize(p)
  const bend = (hash01(p.seed, 1) - 0.5) * 0.5 + 0.35
  const n = 14
  const top: number[] = []
  const bottom: number[] = []
  for (let i = 0; i <= n; i++) {
    const s = tail + ((head - tail) * i) / n
    const x = (s - 0.5) * L
    const y = -bend * (1 - (2 * s - 1) ** 2) * L * 0.08
    const local = Math.sin((Math.PI * i) / n) ** 0.7
    const th = (w * Math.sin(Math.PI * s) ** 0.6 * (0.35 + 0.65 * local)) / 2
    top.push(x, y - th)
    bottom.push(x, y + th)
  }
  const pts = top
  for (let i = bottom.length - 2; i >= 0; i -= 2) pts.push(bottom[i], bottom[i + 1])
  if (c2) {
    ctx.save()
    ctx.translate(w * 0.28, w * 0.28)
    polyPath(ctx, pts)
    ctx.fillStyle = c2
    ctx.fill()
    ctx.restore()
  }
  polyPath(ctx, pts)
  ctx.fillStyle = c1
  ctx.fill()
}

function puff(ctx: Ctx, p: Particle, r: number, a: number, c1: string, c2: string) {
  ctx.globalAlpha = a * 0.42
  blobPath(ctx, 0, 0, r, p.seed, 9, 0.45)
  ctx.fillStyle = c1
  ctx.fill()
  if (!c2) return
  ctx.globalAlpha = a
  ctx.fillStyle = c2
  const g = Math.min(7, Math.max(3, r / 3.2))
  const reach = Math.ceil(r / g)
  ctx.beginPath()
  for (let gy = -reach; gy <= reach; gy++) {
    for (let gx = -reach; gx <= reach; gx++) {
      const x = (gx + (gy % 2 ? 0.5 : 0)) * g
      const y = gy * g * 0.87
      const ang = Math.atan2(y, x)
      const edge = r * (0.78 + 0.3 * hash01(p.seed, Math.floor(((ang + Math.PI) / TAU) * 9)))
      const d = Math.hypot(x, y) / edge
      if (d >= 1) continue
      const dr = g * 0.5 * (1 - d) ** 0.55
      if (dr < 0.3) continue
      ctx.moveTo(x + dr, y)
      ctx.arc(x, y, dr, 0, TAU)
    }
  }
  ctx.fill()
}

function ring(ctx: Ctx, p: Particle, r: number, t: number, c1: string, c2: string) {
  const n = 32
  const pts: number[] = []
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU
    const rr = r * (1 + (hash01(p.seed, i) - 0.5) * 0.09)
    pts.push(Math.cos(ang) * rr, Math.sin(ang) * rr)
  }
  const w = Math.max(0.6, p.width * (1 - t * 0.7))
  ctx.lineJoin = 'round'
  if (c2) {
    ctx.save()
    ctx.translate(w * 0.5, w * 0.5)
    polyPath(ctx, pts)
    ctx.strokeStyle = c2
    ctx.lineWidth = w
    ctx.stroke()
    ctx.restore()
  }
  polyPath(ctx, pts)
  ctx.strokeStyle = c1
  ctx.lineWidth = w
  ctx.stroke()
}

/** Dessine une particule. Les couleurs absentes de la palette (jeton illisible) ne sont pas dessinées. */
export function drawParticle(ctx: Ctx, p: Particle, pal: Palette, dpr: number): void {
  if (p.delay > 0) return
  const t = progress(p)
  let a = currentAlpha(p)
  if (p.flicker) a *= p.shape === 'ember' ? 0.7 + 0.3 * Math.sin(p.age * 0.05 + p.seed) : flicker(t)
  if (a <= 0.01) return
  const c1 = pal[p.color]
  if (!c1) return
  const c2 = pal[p.color2]
  const ink = pal.encre
  const r = currentSize(p)
  ctx.globalAlpha = clamp01(a)

  if (p.shape === 'bolt') {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (p.pts.length < 4) return
    polyPath(ctx, p.pts, false)
    ctx.lineJoin = 'miter'
    ctx.lineCap = 'round'
    if (c2) {
      ctx.strokeStyle = c2
      ctx.lineWidth = p.width * 2 + 2
      ctx.stroke()
    }
    ctx.strokeStyle = c1
    ctx.lineWidth = p.width
    ctx.stroke()
    return
  }
  if (r <= 0.05) return
  place(ctx, dpr, p.x, p.y, p.rot)

  switch (p.shape) {
    case 'splat':
    case 'fragment': {
      const draw = (ox: number, oy: number) => {
        if (p.shape === 'splat') blobPath(ctx, ox, oy, r, p.seed, 10, 0.6)
        else {
          const n = 3 + Math.floor(hash01(p.seed, 0) * 2)
          const pts: number[] = []
          for (let i = 0; i < n; i++) {
            const ang = (i / n) * TAU + hash01(p.seed, i + 3) * 0.9
            const rr = r * (0.5 + 0.6 * hash01(p.seed, i + 9))
            pts.push(ox + Math.cos(ang) * rr, oy + Math.sin(ang) * rr)
          }
          polyPath(ctx, pts)
        }
      }
      if (c2) {
        draw(r * 0.16, r * 0.14)
        ctx.fillStyle = c2
        ctx.fill()
      }
      draw(0, 0)
      ctx.fillStyle = c1
      ctx.fill()
      return
    }
    case 'dot':
      circle(ctx, 0, 0, r)
      ctx.fillStyle = c1
      ctx.fill()
      return
    case 'drop':
      if (c2) {
        ctx.save()
        ctx.translate(r * 0.3, r * 0.3)
        dropPath(ctx, r, p.len)
        ctx.fillStyle = c2
        ctx.fill()
        ctx.restore()
      }
      dropPath(ctx, r, p.len)
      ctx.fillStyle = c1
      ctx.fill()
      return
    case 'shard':
      shardPath(ctx, p.len, r)
      inked(ctx, c1, ink, Math.max(0.8, r * 0.32))
      if (c2 && c2 !== c1) {
        ctx.beginPath()
        ctx.moveTo(-p.len * 0.2, -r * 0.2)
        ctx.lineTo(p.len * 0.42, -r * 0.05)
        ctx.strokeStyle = c2
        ctx.lineWidth = Math.max(0.6, r * 0.35)
        ctx.stroke()
      }
      return
    case 'slash':
      slash(ctx, p, t, c1, c2)
      return
    case 'ember':
      ctx.fillStyle = c1
      ctx.fillRect(-r, -r, r * 2, r * 2)
      return
    case 'flame': {
      const wob = Math.sin(p.age * 0.03 + p.seed) * r * 0.25
      flamePath(ctx, r, wob)
      inked(ctx, c1, ink, Math.max(0.8, r * 0.1))
      if (c2) {
        flamePath(ctx, r * 0.52, wob * 0.6, r * 0.38)
        ctx.fillStyle = c2
        ctx.fill()
      }
      return
    }
    case 'puff':
      puff(ctx, p, r, a, c1, c2)
      return
    case 'ring':
      ring(ctx, p, r, t, c1, c2)
      return
    case 'spark': {
      const speed = Math.hypot(p.vx, p.vy)
      const len = p.len * (0.3 + 0.7 * clamp01(speed / 220))
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(-len, 0)
      ctx.strokeStyle = c1
      ctx.lineWidth = p.width
      ctx.lineCap = 'round'
      ctx.stroke()
      return
    }
    case 'frost': {
      ctx.beginPath()
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI) / 3
        const cx = Math.cos(ang) * r
        const cy = Math.sin(ang) * r
        ctx.moveTo(-cx, -cy)
        ctx.lineTo(cx, cy)
        for (const sgn of [1, -1]) {
          const bx = cx * 0.55 * sgn
          const by = cy * 0.55 * sgn
          for (const turn of [0.7, -0.7]) {
            const b = ang + (sgn > 0 ? 0 : Math.PI) + turn
            ctx.moveTo(bx, by)
            ctx.lineTo(bx + Math.cos(b) * r * 0.32, by + Math.sin(b) * r * 0.32)
          }
        }
      }
      ctx.lineCap = 'round'
      if (ink) {
        ctx.strokeStyle = ink
        ctx.lineWidth = p.width + 2
        ctx.stroke()
      }
      ctx.strokeStyle = c1
      ctx.lineWidth = p.width
      ctx.stroke()
      return
    }
    case 'chevron':
      ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr)
      polyPath(ctx, [-r, r * 0.55, 0, -r * 0.45, r, r * 0.55], false)
      ctx.lineJoin = 'miter'
      ctx.lineCap = 'butt'
      if (ink) {
        ctx.strokeStyle = ink
        ctx.lineWidth = p.width + 3
        ctx.stroke()
      }
      ctx.strokeStyle = c1
      ctx.lineWidth = p.width
      ctx.stroke()
      return
    case 'diamond':
      polyPath(ctx, [0, -r * 1.3, r, 0, 0, r * 1.3, -r, 0])
      inked(ctx, c1, ink, Math.max(0.8, r * 0.22))
      return
    case 'shield': {
      ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr)
      shieldPath(ctx, r)
      ctx.globalAlpha = clamp01(a) * 0.5
      ctx.fillStyle = c1
      ctx.fill()
      ctx.globalAlpha = clamp01(a)
      ctx.lineJoin = 'round'
      if (ink) {
        ctx.strokeStyle = ink
        ctx.lineWidth = p.width + 3
        ctx.stroke()
      }
      ctx.strokeStyle = c2 || c1
      ctx.lineWidth = p.width
      ctx.stroke()
      return
    }
    case 'bubble':
      circle(ctx, 0, 0, r)
      ctx.strokeStyle = c1
      ctx.lineWidth = p.width
      ctx.stroke()
      circle(ctx, -r * 0.35, -r * 0.35, r * 0.22)
      ctx.fillStyle = c1
      ctx.fill()
      return
    case 'star':
      starPath(ctx, r, 8, 0.36, p.seed)
      inked(ctx, c1, c2 ? ink : '', Math.max(0.8, r * 0.08))
      return
    case 'cross':
      ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr)
      crossPath(ctx, r)
      inked(ctx, c1, ink, Math.max(0.8, r * 0.18))
      return
  }
}

/** Tête d'un projectile en vol (la traînée est faite de particules). */
export function drawHead(ctx: Ctx, element: Element, x: number, y: number, angle: number, k: number, age: number, pal: Palette, dpr: number): void {
  const ink = pal.encre
  ctx.globalAlpha = 1
  place(ctx, dpr, x, y, angle)
  switch (element) {
    case 'physique':
      if (!pal.blanc) return
      shardPath(ctx, 24 * k, 4.5 * k)
      inked(ctx, pal.blanc, ink, 1.4 * k)
      return
    case 'feu': {
      if (!pal.feu) return
      blobPath(ctx, 0, 0, 8.5 * k, Math.floor(age / 40), 8, 0.35)
      inked(ctx, pal.feu, ink, 1.4 * k)
      if (pal['feu-2']) {
        circle(ctx, 2.5 * k, 0, 4 * k)
        ctx.fillStyle = pal['feu-2']
        ctx.fill()
      }
      return
    }
    case 'glace':
      if (!pal.glace) return
      shardPath(ctx, 28 * k, 6 * k)
      inked(ctx, pal.glace, ink, 1.4 * k)
      if (pal['glace-2']) {
        ctx.beginPath()
        ctx.moveTo(-4 * k, -1.2 * k)
        ctx.lineTo(12 * k, -0.4 * k)
        ctx.strokeStyle = pal['glace-2']
        ctx.lineWidth = 2 * k
        ctx.stroke()
      }
      return
    case 'poison':
      if (!pal.poison) return
      blobPath(ctx, 0, 0, 8 * k, 5 + Math.floor(age / 60), 8, 0.3)
      inked(ctx, pal.poison, ink, 1.4 * k)
      if (pal['poison-2']) {
        circle(ctx, 1.5 * k, -2.5 * k, 2.6 * k)
        ctx.fillStyle = pal['poison-2']
        ctx.fill()
      }
      return
    case 'arcane':
      if (!pal.cyan) return
      circle(ctx, 0, 0, 5.5 * k)
      inked(ctx, pal.cyan, ink, 1.2 * k)
      circle(ctx, 0, 0, 11 * k)
      ctx.strokeStyle = pal.cyan
      ctx.lineWidth = 2 * k
      ctx.stroke()
      return
    case 'foudre':
      return
  }
}
