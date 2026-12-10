// Particules : description (préréglages), réserve réutilisable et simulation (purs, sans DOM).
import { ease, envelope, lerp } from './curves'
import type { Ease } from './curves'

/** Jetons de couleur utilisables par les effets (--c-<nom> de tokens.css). */
export const FX_COLORS = [
  'feu',
  'feu-2',
  'glace',
  'glace-2',
  'foudre',
  'poison',
  'poison-2',
  'cyan',
  'brume',
  'accent',
  'rouge',
  'rouge-3',
  'blanc',
  'creme',
  'encre',
  'or',
  'gris-1',
  'gris-2',
  'gris-3',
] as const

export type FxColor = (typeof FX_COLORS)[number]

export type Shape =
  | 'splat' // éclaboussure d'encre irrégulière (double passage décalé)
  | 'dot' // moucheture
  | 'drop' // goutte, pointe dans le sens du mouvement
  | 'shard' // éclat losangé allongé
  | 'slash' // trait de taille effilé, tracé puis rattrapé
  | 'ember' // braise carrée qui vacille
  | 'flame' // petite flamme en goutte inversée
  | 'puff' // bouffée de fumée tramée
  | 'ring' // anneau au pinceau
  | 'bolt' // éclair en ligne brisée
  | 'spark' // étincelle en trait
  | 'frost' // givre : étoile à six branches
  | 'chevron' // chevron montant
  | 'diamond' // losange (énergie)
  | 'shield' // écu
  | 'fragment' // éclat d'encre anguleux
  | 'bubble' // bulle
  | 'star' // éclat en étoile (éclair bref)
  | 'cross' // croix de soin

export interface ParticleSpec {
  shape: Shape
  x: number
  y: number
  /** Vitesse en px/s. */
  vx?: number
  vy?: number
  /** Accélération en px/s². */
  gx?: number
  gy?: number
  /** Frottement exponentiel (1/s). */
  drag?: number
  rot?: number
  vrot?: number
  /** Oriente la forme selon sa vitesse. */
  align?: boolean
  /** Taille principale (rayon, demi-largeur) en px. */
  size: number
  sizeEnd?: number
  grow?: Ease
  /** Longueur (traits, éclats) en px. */
  len?: number
  /** Épaisseur de trait en px. */
  width?: number
  /** Durée de vie en ms (temps de simulation). */
  life: number
  delay?: number
  color: FxColor
  color2?: FxColor
  alpha?: number
  fadeIn?: number
  fadeOut?: number
  flicker?: boolean
  seed?: number
  /** Points absolus [x0, y0, x1, y1, …] (éclairs). */
  pts?: number[]
}

export interface Particle {
  shape: Shape
  x: number
  y: number
  vx: number
  vy: number
  gx: number
  gy: number
  drag: number
  rot: number
  vrot: number
  align: boolean
  size: number
  sizeEnd: number
  grow: Ease
  len: number
  width: number
  life: number
  delay: number
  age: number
  color: FxColor
  color2: FxColor
  alpha: number
  fadeIn: number
  fadeOut: number
  flicker: boolean
  seed: number
  pts: number[]
}

function blank(): Particle {
  return {
    shape: 'dot',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    gx: 0,
    gy: 0,
    drag: 0,
    rot: 0,
    vrot: 0,
    align: false,
    size: 1,
    sizeEnd: 1,
    grow: 'linear',
    len: 0,
    width: 1,
    life: 1,
    delay: 0,
    age: 0,
    color: 'blanc',
    color2: 'encre',
    alpha: 1,
    fadeIn: 0,
    fadeOut: 0.6,
    flicker: false,
    seed: 0,
    pts: [],
  }
}

function assign(p: Particle, s: ParticleSpec, seed: number): Particle {
  p.shape = s.shape
  p.x = s.x
  p.y = s.y
  p.vx = s.vx ?? 0
  p.vy = s.vy ?? 0
  p.gx = s.gx ?? 0
  p.gy = s.gy ?? 0
  p.drag = s.drag ?? 0
  p.rot = s.rot ?? 0
  p.vrot = s.vrot ?? 0
  p.align = s.align ?? false
  p.size = s.size
  p.sizeEnd = s.sizeEnd ?? s.size
  p.grow = s.grow ?? 'linear'
  p.len = s.len ?? s.size * 2
  p.width = s.width ?? Math.max(1, s.size * 0.3)
  p.life = Math.max(1, s.life)
  p.delay = s.delay ?? 0
  p.age = 0
  p.color = s.color
  p.color2 = s.color2 ?? 'encre'
  p.alpha = s.alpha ?? 1
  p.fadeIn = s.fadeIn ?? 0
  p.fadeOut = s.fadeOut ?? 0.6
  p.flicker = s.flicker ?? false
  p.seed = s.seed ?? seed
  p.pts.length = 0
  if (s.pts) for (const v of s.pts) p.pts.push(v)
  return p
}

/** Progression de la vie dans [0, 1]. */
export const progress = (p: Particle) => (p.age <= 0 ? 0 : p.age >= p.life ? 1 : p.age / p.life)

export const currentSize = (p: Particle) => lerp(p.size, p.sizeEnd, ease(p.grow, progress(p)))

export const currentAlpha = (p: Particle) => p.alpha * envelope(progress(p), p.fadeIn, p.fadeOut)

/** Avance une particule de dt ms. Renvoie false quand elle a fini sa vie. */
export function stepParticle(p: Particle, dt: number): boolean {
  if (p.delay > 0) {
    p.delay -= dt
    if (p.delay > 0) return true
    dt = -p.delay
    p.delay = 0
  }
  p.age += dt
  if (p.age >= p.life) return false
  const s = dt / 1000
  p.vx += p.gx * s
  p.vy += p.gy * s
  if (p.drag > 0) {
    const k = Math.exp(-p.drag * s)
    p.vx *= k
    p.vy *= k
  }
  p.x += p.vx * s
  p.y += p.vy * s
  if (p.align && (p.vx !== 0 || p.vy !== 0)) p.rot = Math.atan2(p.vy, p.vx)
  else p.rot += p.vrot * s
  return true
}

export interface ParticlePool {
  /** Particules vivantes, dans l'ordre d'apparition (ordre de dessin). */
  readonly alive: readonly Particle[]
  readonly capacity: number
  /** Ajoute une particule ; au plafond, la plus ancienne est recyclée. */
  spawn(spec: ParticleSpec): Particle
  step(dt: number): void
  clear(): void
  /** Objets alloués au total (vivants + libres) : borné par la capacité. */
  allocated(): number
}

export function createPool(capacity: number): ParticlePool {
  const alive: Particle[] = []
  const free: Particle[] = []
  let seq = 1
  return {
    alive,
    capacity,
    spawn(spec) {
      let p = free.pop()
      if (!p) p = alive.length >= capacity ? alive.shift()! : blank()
      seq = (seq + 1) % 0x7fffffff
      alive.push(assign(p, spec, seq))
      return p
    },
    step(dt) {
      let w = 0
      for (let i = 0; i < alive.length; i++) {
        const p = alive[i]
        if (stepParticle(p, dt)) alive[w++] = p
        else free.push(p)
      }
      alive.length = w
    },
    clear() {
      while (alive.length) free.push(alive.pop()!)
    },
    allocated: () => alive.length + free.length,
  }
}
