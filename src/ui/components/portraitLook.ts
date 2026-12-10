// Règles pures des portraits (testées) : césure du nom géant et taille de police.
import type { CssVars } from './util'

const VOWELS = new Set('AEIOUYÀÂÄÉÈÊËÎÏÔÖÙÛÜŸ')
const KEEP_TOGETHER = new Set(['CH', 'PH', 'TH', 'GN', 'BL', 'BR', 'CL', 'CR', 'DR', 'FL', 'FR', 'GL', 'GR', 'PL', 'PR', 'TR', 'VR'])
const SHY = String.fromCharCode(0xad)

const isVowel = (c: string | undefined) => c !== undefined && VOWELS.has(c)

/** Position de césure d'un mot long (avant l'indice renvoyé), ou -1. Syllabe à la française, au plus près du milieu. */
export function hyphenPoint(word: string, minPart = 3): number {
  const w = word.toUpperCase()
  const mid = Math.round(w.length / 2)
  const order: number[] = [mid]
  for (let d = 1; d < w.length; d++) order.push(mid - d, mid + d)
  for (const p of order) {
    if (p < minPart || p > w.length - minPart) continue
    const a = w[p - 1]
    const b = w[p]
    const c = w[p + 1]
    if (isVowel(a) && !isVowel(b) && isVowel(c)) return p
    if (!isVowel(a) && !isVowel(b) && !KEEP_TOGETHER.has(a + b)) return p
  }
  return -1
}

/** Nom prêt pour l'affichage géant : césure conditionnelle (U+00AD) dans les mots de 9 lettres ou plus. */
export function splitName(name: string): { text: string; segments: string[] } {
  const segments: string[] = []
  const words = name.split(/\s+/).filter(Boolean)
  const out = words.map((word) => {
    if (word.length < 9) {
      segments.push(word)
      return word
    }
    const p = hyphenPoint(word)
    if (p < 0) {
      segments.push(word)
      return word
    }
    segments.push(`${word.slice(0, p)}-`, word.slice(p))
    return word.slice(0, p) + SHY + word.slice(p)
  })
  return { text: out.join(' '), segments }
}

// Chasse des capitales de Rubik 900 (em), mesurée dans le navigateur ; interlettrage du nom (−0,015 em) compris.
const NARROW = new Set('IÎÏ')
const MEDIUM = new Set('EÉÈÊËFLT')
const WIDE = new Set('MWŒ')
const TRACKING = -0.015

function glyphWidth(c: string): number {
  if (c === ' ') return 0.19
  if (c === '-') return 0.47
  if (c === "'" || c === '’') return 0.28
  if (NARROW.has(c)) return 0.37
  if (MEDIUM.has(c)) return 0.67
  if (WIDE.has(c)) return c === 'Œ' ? 1 : 0.86
  return 0.75
}

/** Largeur d'une ligne du nom, en em. */
export function lineWidth(line: string): number {
  return [...line.toUpperCase()].reduce((w, c) => w + glyphWidth(c) + TRACKING, 0)
}

/** Lignes du nom quand il est coupé avant le segment `breaks[i]` : la césure garde son tiret en fin de ligne. */
function joinLines(segments: string[], breaks: number[]): string[] {
  const lines: string[] = []
  let line = ''
  segments.forEach((seg, i) => {
    if (breaks.includes(i)) {
      lines.push(line)
      line = ''
    }
    const glued = line.endsWith('-') && !breaks.includes(i)
    line = glued ? line.slice(0, -1) + seg : line ? `${line} ${seg}` : seg
  })
  lines.push(line)
  return lines
}

/** Part de la largeur du portrait où le nom s'écrit (.name : 9 % à gauche, 7 % à droite), marge de sûreté comprise. */
const NAME_ROOM = 0.82
/** Plafonds : un nom d'une ligne peut être plus grand qu'un nom de deux lignes (qui descend vers l'illustration). */
const MAX_ONE_LINE = 0.24
const MAX_TWO_LINES = 0.2

/**
 * Lignes du nom à la taille `factor` (fraction de la largeur du portrait), coupé comme le fait le navigateur :
 * autant de segments que possible sur chaque ligne.
 */
export function nameLines(segments: string[], factor: number): string[] {
  const breaks: number[] = []
  let start = 0
  for (let i = 1; i < segments.length; i++) {
    const trial = joinLines(segments.slice(start, i + 1), [])[0]
    if (lineWidth(trial) * factor > NAME_ROOM) {
      breaks.push(i)
      start = i
    }
  }
  return joinLines(segments, breaks)
}

/**
 * Taille du nom en fraction de la largeur du portrait : la plus grande qui le fait tenir sur deux lignes au plus
 * (DA §6), plafonnée. Les noms courts restent sur une ligne.
 */
export function nameFactor(segments: string[]): number {
  if (segments.length === 0) return MAX_ONE_LINE
  const fit = (lines: string[]) => NAME_ROOM / Math.max(...lines.map(lineWidth))
  let best = Math.min(MAX_ONE_LINE, fit(joinLines(segments, [])))
  for (let k = 1; k < segments.length; k++) best = Math.max(best, Math.min(MAX_TWO_LINES, fit(joinLines(segments, [k]))))
  return Math.floor(best * 1000) / 1000
}

export type PortraitSize = 'sm' | 'md' | 'lg' | number

/** Largeur de référence en px, égale au jeton --portrait-w. */
export const PORTRAIT_BASE_WIDTH = 200

export function portraitSizeVars(size: PortraitSize = 'md'): CssVars {
  if (typeof size === 'number') return { '--pw': `${size}px`, '--k': Math.round((size / PORTRAIT_BASE_WIDTH) * 1000) / 1000 }
  if (size === 'sm') return { '--pw': 'var(--portrait-w-sm)', '--k': 'var(--portrait-k-sm)' }
  if (size === 'lg') return { '--pw': 'var(--portrait-w-lg)', '--k': 'var(--portrait-k-lg)' }
  return { '--pw': 'var(--portrait-w)', '--k': 1 }
}
