// Courbes et petits outils numériques des effets (purs, sans DOM).

export type Ease = 'linear' | 'out' | 'in' | 'inOut' | 'back' | 'pulse'

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t)

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function ease(kind: Ease, t: number): number {
  const u = clamp01(t)
  switch (kind) {
    case 'linear':
      return u
    case 'out':
      return 1 - (1 - u) ** 3
    case 'in':
      return u * u
    case 'inOut':
      return u * u * (3 - 2 * u)
    case 'back': {
      const c = 1.9
      return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2
    }
    case 'pulse':
      return Math.sin(Math.PI * u)
  }
}

/**
 * Enveloppe d'opacité : montée sur la fraction `fadeIn` de la vie, plateau, puis descente
 * à partir de la fraction `fadeOut`. Vaut 0 aux deux bouts (sauf fadeIn = 0 : 1 au départ).
 */
export function envelope(t: number, fadeIn: number, fadeOut: number): number {
  const u = clamp01(t)
  if (fadeIn > 0 && u < fadeIn) return u / fadeIn
  if (u <= fadeOut) return 1
  if (fadeOut >= 1) return 1
  return 1 - (u - fadeOut) / (1 - fadeOut)
}

/** Scintillement en marches (éclairs) : quelques alternances franches puis extinction. */
const FLICKER = [1, 0.25, 1, 0.85, 0.15, 0.9, 0.5, 0] as const
export function flicker(t: number): number {
  const u = clamp01(t)
  return FLICKER[Math.min(FLICKER.length - 1, Math.floor(u * FLICKER.length))]
}

/** Bruit déterministe dans [0, 1[ pour une graine et un indice (formes irrégulières stables d'une image à l'autre). */
export function hash01(seed: number, i: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 1, 0xc2b2ae35)
  h ^= h >>> 15
  h = Math.imul(h, 0x27d4eb2f)
  h ^= h >>> 13
  return (h >>> 0) / 0x100000000
}

/** Générateur pseudo-aléatoire à graine (mulberry32), pour les tests et les rendus reproductibles. */
export function makeRand(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Ligne brisée d'un éclair, de (x0, y0) à (x1, y1) : extrémités exactes, points intermédiaires
 * décalés perpendiculairement (plus au milieu qu'aux bouts). Renvoie [x0, y0, x1, y1, …].
 */
export function zigzag(x0: number, y0: number, x1: number, y1: number, segments: number, jitter: number, rand: () => number): number[] {
  const n = Math.max(1, Math.round(segments))
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const pts: number[] = [x0, y0]
  for (let i = 1; i < n; i++) {
    const s = i / n
    const off = (rand() * 2 - 1) * jitter * (0.35 + 0.65 * Math.sin(Math.PI * s))
    pts.push(x0 + dx * s + nx * off, y0 + dy * s + ny * off)
  }
  pts.push(x1, y1)
  return pts
}

/**
 * Trajectoire d'un projectile : courbe de Bézier quadratique qui se bombe vers le haut de l'écran,
 * parcourue en accélérant légèrement. u dans [0, 1].
 */
export function projectilePath(from: { x: number; y: number }, to: { x: number; y: number }, u: number): { x: number; y: number; angle: number } {
  const k = clamp01(u)
  const s = 0.35 * k + 0.65 * k * k
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dist = Math.hypot(dx, dy) || 1
  let nx = -dy / dist
  let ny = dx / dist
  if (ny > 0) {
    nx = -nx
    ny = -ny
  }
  const lift = Math.min(120, dist * 0.16)
  const cx = from.x + dx / 2 + nx * lift
  const cy = from.y + dy / 2 + ny * lift
  const a = 1 - s
  const x = a * a * from.x + 2 * a * s * cx + s * s * to.x
  const y = a * a * from.y + 2 * a * s * cy + s * s * to.y
  const tx = 2 * a * (cx - from.x) + 2 * s * (to.x - cx)
  const ty = 2 * a * (cy - from.y) + 2 * s * (to.y - cy)
  return { x, y, angle: Math.atan2(ty, tx) }
}

/** Décalages d'une secousse amortie, de 0 à 0 : [x, y] en px. */
export function shakeOffsets(strength: 'light' | 'heavy', amplitude: number, rand: () => number): [number, number][] {
  const steps = strength === 'heavy' ? 9 : 6
  const out: [number, number][] = [[0, 0]]
  let angle = rand() * Math.PI * 2
  for (let i = 1; i < steps; i++) {
    const decay = (1 - i / steps) ** 1.4
    angle += Math.PI * (0.6 + rand() * 0.8)
    const r = amplitude * decay
    out.push([Math.round(Math.cos(angle) * r * 10) / 10, Math.round(Math.sin(angle) * r * 0.75 * 10) / 10])
  }
  out.push([0, 0])
  return out
}
