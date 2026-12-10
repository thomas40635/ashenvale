// Dessins des nappes de brume : une tache douce, effilochée par un bruit fractal (la texture qui fait sentir qu'on
// avance ; une tache lisse ne bouge pas à l'œil). Tirés une fois en petits canevas, que Mist.tsx agrandit.
import type { Rgb } from '../backdrop/colors'
import { smoothstep } from './mistState'

/** Côté d'un dessin, en px : la nappe est floue, un agrandissement ne se voit pas. */
export const SPRITE_PX = 192

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function noise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy, seed)
  const b = hash(ix + 1, iy, seed)
  const c = hash(ix, iy + 1, seed)
  const d = hash(ix + 1, iy + 1, seed)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

function fbm(x: number, y: number, seed: number): number {
  let v = 0
  let amp = 0.5
  let f = 1
  for (let o = 0; o < 4; o++) {
    v += amp * noise(x * f, y * f, seed + o * 17)
    f *= 2.03
    amp *= 0.5
  }
  return v / 0.9375
}

/** Opacité d'un dessin (n × n, ligne par ligne, de 0 à 1) : nulle au bord du carré, effilochée, pleine au cœur. */
export function fogShapeAlpha(n: number, seed: number): Float32Array {
  const out = new Float32Array(n * n)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1
      const v = ((j + 0.5) / n) * 2 - 1
      const fall = 1 - smoothstep(0.15, 1, Math.hypot(u, v))
      const tex = fbm(u * 1.6 + 10, v * 1.6 + 10, seed)
      out[j * n + i] = fall * (0.3 * fall + 0.7 * smoothstep(0.32, 0.72, tex))
    }
  }
  return out
}

/** Le dessin en couleur, sur un canevas. */
export function fogSprite(color: Rgb, seed: number, n = SPRITE_PX): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = n
  canvas.height = n
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const alpha = fogShapeAlpha(n, seed)
  const img = ctx.createImageData(n, n)
  const [r, g, b] = color.map((c) => Math.round(c * 255))
  for (let k = 0; k < alpha.length; k++) {
    img.data[k * 4] = r
    img.data[k * 4 + 1] = g
    img.data[k * 4 + 2] = b
    img.data[k * 4 + 3] = Math.round(alpha[k] * 255)
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}
