// Préréglages des effets : quelles particules naissent pour un impact, une gerbe ou une traînée.
// Purs : ils ne font que décrire (positions absolues, jetons de couleur), le moteur les fait vivre.
// Style : encre sérigraphiée (aplats, contours d'encre, mouchetures, repérage décalé), jamais de lueur.
import type { Element } from '../../game/types'
import type { FxBurstKind } from './index'
import { zigzag } from './curves'
import type { FxColor, ParticleSpec } from './particles'

export interface PresetOptions {
  rand: () => number
  /** Échelle de la scène (1 = 1600 × 900 affichés à taille réelle). */
  scale?: number
  /** Intensité : 1 coup normal, 1.5 coup double, moins pour un petit coup (poison, épines). */
  power?: number
  /** Foudre : false quand un arc vient déjà d'arriver au point (projectile), pour ne pas doubler l'éclair. */
  skyBolt?: boolean
}

const TAU = Math.PI * 2

function setup(o: PresetOptions) {
  const r = o.rand
  const s = o.scale ?? 1
  const p = o.power ?? 1
  const range = (a: number, b: number) => a + (b - a) * r()
  const count = (n: number) => Math.max(1, Math.round(n * p))
  const pick = <T,>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(r() * list.length))]
  return { r, s, p, range, count, pick, sp: Math.sqrt(p) }
}

/** Éclaboussure d'encre : tache centrale, gouttelettes projetées, mouchetures crème. */
function inkSplash(x: number, y: number, o: PresetOptions, out: ParticleSpec[], strength = 1) {
  const { s, sp, range, count } = setup(o)
  out.push({
    shape: 'splat',
    x: x + range(-6, 6) * s,
    y: y + range(-6, 6) * s,
    size: 15 * s * sp * strength,
    sizeEnd: 21 * s * sp * strength,
    grow: 'out',
    rot: range(0, TAU),
    life: 430,
    fadeOut: 0.5,
    color: 'encre',
    color2: 'creme',
  })
  for (let i = 0, n = count(9 * strength); i < n; i++) {
    const a = range(0, TAU)
    const v = range(220, 540) * s * sp
    const size = range(2.2, 6) * s
    out.push({
      shape: size > 3.8 * s ? 'splat' : 'drop',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      gy: 700 * s,
      drag: 5,
      align: size <= 3.8 * s,
      rot: range(0, TAU),
      size,
      sizeEnd: size * 0.7,
      len: size * 2.6,
      life: range(280, 470),
      color: 'encre',
      color2: 'creme',
    })
  }
  for (let i = 0; i < 6; i++) {
    const a = range(0, TAU)
    const d = range(18, 46) * s * sp
    out.push({
      shape: 'dot',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d,
      size: range(1, 2.2) * s,
      life: range(260, 380),
      delay: range(0, 60),
      color: i % 2 ? 'creme' : 'encre',
      fadeOut: 0.4,
    })
  }
}

function physique(x: number, y: number, o: PresetOptions, out: ParticleSpec[]) {
  const { s, p, sp, range, count } = setup(o)
  const base = -0.62 + range(-0.22, 0.22)
  const slashes = p >= 1.4 ? [base, base + 1.25] : [base]
  slashes.forEach((rot, i) => {
    out.push({
      shape: 'slash',
      x,
      y,
      rot,
      size: 11 * s * sp,
      len: 150 * s * sp,
      life: 280,
      delay: i * 45,
      color: 'blanc',
      color2: 'encre',
      fadeOut: 0.55,
      seed: i + 1,
    })
  })
  inkSplash(x, y, o, out)
  for (let i = 0, n = count(5); i < n; i++) {
    const a = base + Math.PI / 2 + (i % 2 ? Math.PI : 0) + range(-0.5, 0.5)
    const v = range(320, 620) * s
    out.push({
      shape: 'shard',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      drag: 6,
      align: true,
      size: 2.6 * s,
      len: 11 * s,
      life: 250,
      color: 'blanc',
      color2: 'brume',
    })
  }
}

function feu(x: number, y: number, o: PresetOptions, out: ParticleSpec[]) {
  const { s, sp, range, count } = setup(o)
  out.push({
    shape: 'flame',
    x,
    y: y + 6 * s,
    vy: -50 * s,
    size: 24 * s * sp,
    sizeEnd: 4 * s,
    grow: 'in',
    life: 380,
    fadeOut: 0.7,
    color: 'feu',
    color2: 'feu-2',
    seed: 3,
  })
  for (let i = 0, n = count(16); i < n; i++) {
    const a = range(0, TAU)
    const d = range(0, 16) * s
    out.push({
      shape: 'ember',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d,
      vx: range(-170, 170) * s,
      vy: range(-440, -150) * s * sp,
      gy: -160 * s,
      drag: 2.4,
      vrot: range(-9, 9),
      rot: range(0, TAU),
      size: range(2.4, 5.4) * s,
      sizeEnd: 0.6 * s,
      life: range(360, 570),
      delay: range(0, 70),
      color: i % 3 === 0 ? 'feu-2' : 'feu',
      color2: 'encre',
      flicker: true,
    })
  }
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + range(-1.4, 1.4)
    const v = range(420, 680) * s * sp
    out.push({
      shape: 'spark',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      drag: 7,
      align: true,
      size: 1,
      width: 2 * s,
      len: 14 * s,
      life: 210,
      color: 'feu-2',
    })
  }
  for (let i = 0; i < 4; i++) {
    const a = range(0, TAU)
    const d = range(14, 34) * s
    out.push({ shape: 'dot', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vy: -30 * s, size: range(1.2, 2.4) * s, life: 360, color: 'encre' })
  }
}

function glace(x: number, y: number, o: PresetOptions, out: ParticleSpec[]) {
  const { s, sp, range, count } = setup(o)
  out.push({ shape: 'star', x, y, size: 20 * s * sp, sizeEnd: 6 * s, grow: 'out', rot: range(0, TAU), life: 150, color: 'glace-2', fadeOut: 0.3, seed: 6 })
  const n = count(10)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + range(-0.22, 0.22)
    const v = range(260, 540) * s * sp
    out.push({
      shape: 'shard',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      drag: 7,
      align: true,
      size: range(3.6, 6.4) * s,
      len: range(14, 26) * s * sp,
      life: range(320, 480),
      color: 'glace',
      color2: 'glace-2',
    })
  }
  for (let i = 0; i < 4; i++) {
    const a = range(0, TAU)
    const d = range(8, 30) * s * sp
    out.push({
      shape: 'frost',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d,
      rot: range(0, TAU),
      vrot: range(-1.2, 1.2),
      size: range(6, 11) * s,
      sizeEnd: range(7, 12) * s,
      width: 1.6 * s,
      life: range(420, 570),
      delay: range(20, 100),
      fadeIn: 0.15,
      color: 'glace-2',
    })
  }
  for (let i = 0; i < 8; i++) {
    const a = range(0, TAU)
    const v = range(80, 160) * s
    out.push({ shape: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2, size: range(1, 2) * s, life: range(380, 500), color: 'glace' })
  }
}

/** Éclair en ligne brisée de (x0, y0) à (x1, y1), avec deux branches et des étincelles au point d'arrivée. */
export function boltSpecs(x0: number, y0: number, x1: number, y1: number, o: PresetOptions): ParticleSpec[] {
  const { r, s, sp, range } = setup(o)
  const out: ParticleSpec[] = []
  const dist = Math.hypot(x1 - x0, y1 - y0)
  const segments = Math.max(4, Math.round(dist / (26 * s)))
  const main = zigzag(x0, y0, x1, y1, segments, 20 * s, r)
  out.push({ shape: 'bolt', x: x1, y: y1, pts: main, size: 1, width: 4 * s * sp, life: 210, color: 'foudre', color2: 'encre', flicker: true })
  for (let b = 0; b < 2; b++) {
    const k = 1 + Math.floor(range(0.25, 0.75) * (main.length / 2 - 2))
    const bx = main[k * 2]
    const by = main[k * 2 + 1]
    const side = b === 0 ? -1 : 1
    const ex = bx + side * range(30, 64) * s
    const ey = by + range(10, 44) * s
    out.push({
      shape: 'bolt',
      x: ex,
      y: ey,
      pts: zigzag(bx, by, ex, ey, 3, 9 * s, r),
      size: 1,
      width: 2 * s,
      life: 160,
      delay: 25,
      color: 'foudre',
      color2: 'encre',
      flicker: true,
    })
  }
  out.push(...boltSparks(x1, y1, o))
  return out
}

function boltSparks(x: number, y: number, o: PresetOptions): ParticleSpec[] {
  const { s, sp, range } = setup(o)
  return Array.from({ length: 8 }, () => {
    const a = range(0, TAU)
    const v = range(380, 720) * s * sp
    return { shape: 'spark' as const, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 8, align: true, size: 1, width: 2 * s, len: 12 * s, life: 190, color: 'foudre' as const }
  })
}

function foudre(x: number, y: number, o: PresetOptions, out: ParticleSpec[]) {
  const { s, sp, range } = setup(o)
  if (o.skyBolt === false) out.push(...boltSparks(x, y, o))
  else out.push(...boltSpecs(x + range(-36, 36) * s, y - 175 * s * sp, x, y, o))
  out.push({ shape: 'star', x, y, size: 30 * s * sp, sizeEnd: 8 * s, grow: 'out', rot: range(0, TAU), life: 120, color: 'foudre', color2: 'encre', fadeOut: 0.4, seed: 8 })
}

function poison(x: number, y: number, o: PresetOptions, out: ParticleSpec[]) {
  const { s, sp, range, count } = setup(o)
  for (let i = 0, n = count(6); i < n; i++) {
    const a = range(0, TAU)
    const d = range(0, 18) * s
    const size = range(10, 16) * s * sp
    out.push({
      shape: 'puff',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d,
      vx: range(-70, 70) * s,
      vy: range(-100, -30) * s,
      drag: 1.6,
      size,
      sizeEnd: size * 1.8,
      grow: 'out',
      life: range(420, 580),
      delay: range(0, 90),
      fadeIn: 0.12,
      fadeOut: 0.45,
      alpha: 0.9,
      color: 'poison',
      color2: 'poison-2',
    })
  }
  for (let i = 0; i < 5; i++) {
    out.push({
      shape: 'bubble',
      x: x + range(-22, 22) * s,
      y: y + range(-8, 14) * s,
      vx: range(-30, 30) * s,
      vy: range(-170, -80) * s,
      drag: 1,
      size: range(3, 6) * s,
      width: 1.5 * s,
      life: range(380, 520),
      delay: range(40, 160),
      color: 'poison-2',
    })
  }
  for (let i = 0; i < 4; i++) {
    const a = range(-0.4, Math.PI + 0.4)
    const v = range(120, 260) * s
    out.push({ shape: 'drop', x, y, vx: Math.cos(a) * v, vy: -Math.abs(Math.sin(a) * v), gy: 900 * s, align: true, size: range(2.4, 4) * s, len: 9 * s, life: 380, color: 'poison', color2: 'encre' })
  }
}

function arcane(x: number, y: number, o: PresetOptions, out: ParticleSpec[]) {
  const { s, sp, range } = setup(o)
  out.push({ shape: 'ring', x, y, size: 10 * s, sizeEnd: 72 * s * sp, grow: 'out', width: 5 * s * sp, life: 430, fadeOut: 0.35, color: 'cyan', color2: 'encre', seed: 11 })
  out.push({ shape: 'ring', x, y, size: 6 * s, sizeEnd: 46 * s * sp, grow: 'out', width: 2.4 * s, life: 380, delay: 70, fadeOut: 0.3, color: 'cyan', color2: 'encre', seed: 23 })
  out.push({ shape: 'star', x, y, size: 16 * s * sp, sizeEnd: 4 * s, grow: 'out', rot: range(0, TAU), life: 160, color: 'cyan', color2: 'encre', seed: 4 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + range(-0.3, 0.3)
    const v = range(160, 280) * s * sp
    out.push({ shape: 'diamond', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3, rot: a, size: range(2.6, 4) * s, sizeEnd: 1 * s, life: range(360, 460), color: 'cyan', color2: 'encre' })
  }
}

const ELEMENT_FX: Record<Element, (x: number, y: number, o: PresetOptions, out: ParticleSpec[]) => void> = {
  physique,
  feu,
  glace,
  foudre,
  poison,
  arcane,
}

/** Particules d'un impact de l'élément donné au point (x, y). */
export function impactSpecs(element: Element, x: number, y: number, o: PresetOptions): ParticleSpec[] {
  const out: ParticleSpec[] = []
  ELEMENT_FX[element](x, y, o, out)
  return out
}

/** Esquive : traits de vitesse qui filent de côté. */
export function dodgeSpecs(x: number, y: number, o: PresetOptions): ParticleSpec[] {
  const { s, range } = setup(o)
  const dir = o.rand() < 0.5 ? -1 : 1
  return [0, 1, 2].map((i) => ({
    shape: 'spark' as const,
    x: x - dir * 20 * s,
    y: y + (i - 1) * 16 * s + range(-3, 3) * s,
    vx: dir * range(520, 760) * s,
    drag: 6,
    align: true,
    size: 1,
    width: 2.4 * s,
    len: range(26, 40) * s,
    life: 220,
    delay: i * 25,
    color: 'brume' as const,
  }))
}

function chevrons(x: number, y: number, o: PresetOptions): ParticleSpec[] {
  const { s, range } = setup(o)
  return [-1, 0, 1].map((k, i) => ({
    shape: 'chevron' as const,
    x: x + k * 22 * s + range(-4, 4) * s,
    y: y + 26 * s + Math.abs(k) * 6 * s,
    vy: -170 * s,
    drag: 1.2,
    size: 10 * s,
    width: 3.4 * s,
    life: 460,
    delay: i * 70,
    fadeIn: 0.15,
    color: 'creme' as const,
    color2: 'encre' as const,
  }))
}

/**
 * Particules d'une gerbe ponctuelle (armure, soin, XP, mort, invocation, renfort, malédiction, énergie, pouvoir,
 * chance, élément).
 */
export function burstSpecs(kind: FxBurstKind, x: number, y: number, o: PresetOptions): ParticleSpec[] {
  const { s, range } = setup(o)
  const out: ParticleSpec[] = []
  switch (kind) {
    case 'block': {
      out.push({ shape: 'shield', x, y, size: 20 * s, sizeEnd: 30 * s, grow: 'back', width: 3 * s, life: 380, fadeOut: 0.5, color: 'brume', color2: 'blanc' })
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + range(-0.2, 0.2)
        const v = range(240, 380) * s
        out.push({
          shape: 'shard',
          x: x + Math.cos(a) * 18 * s,
          y: y + Math.sin(a) * 18 * s,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          drag: 7,
          align: true,
          size: 2.4 * s,
          len: 10 * s,
          life: 260,
          delay: 40,
          color: i % 2 ? 'blanc' : 'brume',
          color2: 'blanc',
        })
      }
      break
    }
    case 'heal': {
      for (let i = 0; i < 12; i++) {
        out.push({
          shape: 'spark',
          x: x + range(-34, 34) * s,
          y: y + range(-6, 24) * s,
          vx: range(-30, 30) * s,
          vy: range(-270, -140) * s,
          drag: 1.4,
          align: true,
          size: 1,
          width: 2.2 * s,
          len: 10 * s,
          life: range(380, 560),
          delay: range(0, 90),
          fadeIn: 0.1,
          color: i % 4 === 0 ? 'blanc' : 'cyan',
        })
      }
      for (let i = 0; i < 3; i++) {
        out.push({
          shape: 'cross',
          x: x + (i - 1) * 26 * s + range(-5, 5) * s,
          y: y + range(-6, 10) * s,
          vy: -95 * s,
          drag: 0.8,
          size: 6 * s,
          life: 500,
          delay: 40 + i * 60,
          fadeIn: 0.2,
          color: 'cyan',
          color2: 'encre',
        })
      }
      break
    }
    case 'xp': {
      for (let i = 0; i < 14; i++) {
        out.push({
          shape: 'spark',
          x: x + range(-26, 26) * s,
          y: y + range(-6, 10) * s,
          vx: range(-90, 90) * s,
          vy: range(-720, -420) * s,
          drag: 2,
          align: true,
          size: 1,
          width: 2 * s,
          len: 18 * s,
          life: range(320, 480),
          delay: range(0, 80),
          color: i % 3 === 0 ? 'glace-2' : 'cyan',
        })
      }
      break
    }
    case 'death': {
      for (let i = 0; i < 18; i++) {
        out.push({
          shape: 'fragment',
          x: x + range(-44, 44) * s,
          y: y + range(-56, 40) * s,
          vx: range(-130, 130) * s,
          vy: range(-230, -40) * s,
          gy: 1100 * s,
          vrot: range(-8, 8),
          rot: range(0, TAU),
          size: range(4, 10) * s,
          life: range(460, 600),
          delay: range(0, 60),
          fadeOut: 0.65,
          color: 'encre',
          color2: 'creme',
        })
      }
      for (let i = 0; i < 2; i++) {
        out.push({ shape: 'puff', x: x + (i ? 18 : -18) * s, y, vy: -40 * s, size: 18 * s, sizeEnd: 30 * s, grow: 'out', life: 520, fadeIn: 0.1, fadeOut: 0.4, alpha: 0.85, color: 'encre', color2: 'gris-2' })
      }
      break
    }
    case 'summon': {
      for (let i = 0; i < 7; i++) {
        const a = range(0, TAU)
        const v = range(40, 110) * s
        const size = range(12, 18) * s
        out.push({
          shape: 'puff',
          x: x + Math.cos(a) * 14 * s,
          y: y + Math.sin(a) * 10 * s,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v * 0.6 - 50 * s,
          drag: 1.4,
          size,
          sizeEnd: size * 2,
          grow: 'out',
          life: range(460, 580),
          delay: range(0, 80),
          fadeIn: 0.1,
          fadeOut: 0.35,
          alpha: 0.9,
          color: 'encre',
          color2: 'gris-2',
        })
      }
      inkSplash(x, y + 18 * s, o, out, 0.6)
      break
    }
    case 'buff':
      out.push(...chevrons(x, y, o))
      break
    case 'debuff': {
      for (let i = 0; i < 6; i++) {
        out.push({
          shape: 'drop',
          x: x + range(-32, 32) * s,
          y: y + range(-44, -20) * s,
          vy: range(60, 140) * s,
          gy: 900 * s,
          align: true,
          size: range(3.6, 5.6) * s,
          len: range(11, 15) * s,
          life: range(420, 520),
          delay: range(0, 120),
          fadeIn: 0.1,
          color: 'encre',
          color2: 'brume',
        })
      }
      break
    }
    // Pouvoir du héros : un anneau crème au pinceau s'ouvre autour du bouton, de brefs traits en partent.
    case 'power': {
      out.push({ shape: 'ring', x, y, size: 22 * s, sizeEnd: 46 * s, grow: 'out', width: 4 * s, life: 360, fadeOut: 0.45, color: 'creme', color2: 'encre', seed: 7 })
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU - Math.PI / 2 + range(-0.18, 0.18)
        const v = range(220, 320) * s
        out.push({
          shape: 'spark',
          x: x + Math.cos(a) * 24 * s,
          y: y + Math.sin(a) * 24 * s,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          drag: 6,
          align: true,
          size: 1,
          width: 2.4 * s,
          len: 12 * s,
          life: 260,
          delay: 30,
          color: 'creme',
        })
      }
      break
    }
    // Coup de chance : un anneau cyan et quelques éclats qui montent, légers (une carte de plus, rien de plus).
    case 'lucky': {
      out.push({ shape: 'ring', x, y, size: 14 * s, sizeEnd: 40 * s, grow: 'out', width: 3 * s, life: 380, fadeOut: 0.4, color: 'cyan', color2: 'encre', seed: 5 })
      for (let i = 0; i < 7; i++) {
        out.push({
          shape: 'diamond',
          x: x + range(-26, 26) * s,
          y: y + range(-8, 14) * s,
          vx: range(-40, 40) * s,
          vy: range(-260, -150) * s,
          drag: 2.5,
          rot: range(0, TAU),
          size: range(2.4, 3.6) * s,
          sizeEnd: 0.8 * s,
          life: range(380, 480),
          delay: range(0, 90),
          color: 'cyan',
          color2: 'encre',
        })
      }
      break
    }
    case 'energy': {
      out.push({ shape: 'diamond', x, y, size: 10 * s, sizeEnd: 16 * s, grow: 'back', life: 280, fadeOut: 0.4, color: 'accent', color2: 'encre' })
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU - Math.PI / 2
        const v = range(200, 320) * s
        out.push({ shape: 'diamond', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 4, size: range(5, 7) * s, sizeEnd: 2 * s, life: 380, delay: 30, color: 'rouge', color2: 'encre' })
      }
      break
    }
    default:
      ELEMENT_FX[kind](x, y, { ...o, power: (o.power ?? 1) * 0.8 }, out)
  }
  return out
}

/** Traînée d'un projectile : quelques particules posées au point (x, y), angle = direction du vol. */
export function trailSpecs(element: Element, x: number, y: number, angle: number, o: PresetOptions): ParticleSpec[] {
  const { s, range, pick } = setup(o)
  const back = angle + Math.PI
  const side = range(-0.5, 0.5)
  const vx = Math.cos(back + side) * 40 * s
  const vy = Math.sin(back + side) * 40 * s
  switch (element) {
    case 'physique':
      return [
        { shape: 'spark', x, y, vx: Math.cos(angle) * 60 * s, vy: Math.sin(angle) * 60 * s, align: true, size: 1, width: 2.2 * s, len: 16 * s, life: 140, color: 'blanc' },
        { shape: 'dot', x: x + range(-5, 5) * s, y: y + range(-5, 5) * s, size: range(1, 2) * s, life: 200, color: pick<FxColor>(['encre', 'creme']) },
      ]
    case 'feu':
      return [
        { shape: 'ember', x: x + range(-4, 4) * s, y: y + range(-4, 4) * s, vx, vy: vy - 70 * s, gy: -120 * s, rot: range(0, TAU), vrot: 6, size: range(2.4, 4.4) * s, sizeEnd: 0.5 * s, life: range(220, 320), color: pick<FxColor>(['feu', 'feu-2']), flicker: true },
        { shape: 'puff', x, y, vy: -30 * s, size: 5 * s, sizeEnd: 10 * s, grow: 'out', life: 260, alpha: 0.6, fadeOut: 0.3, color: 'encre', color2: 'gris-1' },
      ]
    case 'glace':
      return [
        { shape: 'shard', x, y, vx, vy, drag: 4, rot: back + side, size: 2.2 * s, len: 7 * s, life: 240, color: 'glace', color2: 'glace-2' },
        { shape: 'dot', x: x + range(-6, 6) * s, y: y + range(-6, 6) * s, size: range(1, 1.8) * s, life: 260, color: 'glace-2' },
      ]
    case 'poison':
      return [
        { shape: 'puff', x: x + range(-3, 3) * s, y: y + range(-3, 3) * s, vx, vy: vy - 20 * s, size: range(5, 8) * s, sizeEnd: 12 * s, grow: 'out', life: range(260, 340), alpha: 0.8, fadeOut: 0.35, color: 'poison', color2: 'poison-2' },
      ]
    case 'arcane':
      return [
        { shape: 'diamond', x: x + range(-4, 4) * s, y: y + range(-4, 4) * s, vx, vy, rot: angle, size: range(2, 3.4) * s, sizeEnd: 0.6 * s, life: range(220, 300), color: 'cyan', color2: 'encre' },
      ]
    case 'foudre':
      return []
  }
}
