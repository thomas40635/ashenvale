// Couleurs du fond de lieu, lues dans les jetons CSS (tokens.css) au moment du rendu : un jeton peut être un
// hexadécimal, une autre variable ou un color-mix. Le navigateur le résout, un canevas 2D le ramène en RVB.
import type { Element } from '../../game/types'

/** Rouge, vert, bleu de 0 à 1. */
export type Rgb = readonly [number, number, number]

export interface ColorReader {
  read(token: string): Rgb | null
  dispose(): void
}

/** « rgb(12, 34, 56) », « rgba(…) » ou « #0c2238 » → RVB de 0 à 1 ; null si illisible. */
export function parseRgb(raw: string): Rgb | null {
  const v = raw.trim()
  const hex = /^#([0-9a-f]{6})$/i.exec(v)
  if (hex) {
    const n = Number.parseInt(hex[1], 16)
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(v)
  if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255]
  return null
}

/** Lecteur de jetons : un élément sonde (dans `host`, pour hériter des jetons) et un pixel de canevas. */
export function colorReader(host: HTMLElement): ColorReader {
  const probe = document.createElement('span')
  probe.style.display = 'none'
  host.appendChild(probe)
  const pixel = document.createElement('canvas')
  pixel.width = 1
  pixel.height = 1
  const ctx = pixel.getContext('2d', { willReadFrequently: true })
  return {
    read(token) {
      probe.style.color = ''
      probe.style.color = `var(${token})`
      const computed = getComputedStyle(probe).color
      const direct = parseRgb(computed)
      if (direct) return direct
      if (!ctx) return null
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = '#000'
      ctx.fillStyle = computed
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
      return [r / 255, g / 255, b / 255]
    },
    dispose() {
      probe.remove()
    },
  }
}

/** Teinte que chaque élément pose sur le lieu quand un coup le porte ; le physique n'en pose aucune. */
export const ELEMENT_TOKENS: Partial<Record<Element, string>> = {
  feu: '--c-feu',
  glace: '--c-glace',
  foudre: '--c-foudre',
  poison: '--c-poison',
  arcane: '--c-arcane',
}
