// Lecture des jetons CSS à l'exécution (couleurs et durées des effets). Sans document : valeurs vides
// pour les couleurs (rien n'est dessiné) et durées par défaut.
import { FX_COLORS } from './particles'
import type { FxColor } from './particles'

export interface FxTimings {
  number: number
  numberReduced: number
  status: number
  projectile: number
  shakeLight: number
  shakeHeavy: number
  flash: number
  flashLevel: number
}

/** Utilisées seulement si les jetons --fx-t-* sont absents (tests, rendu serveur). */
export const DEFAULT_TIMINGS: FxTimings = {
  number: 560,
  numberReduced: 480,
  status: 640,
  projectile: 250,
  shakeLight: 200,
  shakeHeavy: 340,
  flash: 200,
  flashLevel: 420,
}

const TIMING_TOKENS: Record<keyof FxTimings, string> = {
  number: '--fx-t-number',
  numberReduced: '--fx-t-number-reduced',
  status: '--fx-t-status',
  projectile: '--fx-t-projectile',
  shakeLight: '--fx-t-shake-light',
  shakeHeavy: '--fx-t-shake-heavy',
  flash: '--fx-t-flash',
  flashLevel: '--fx-t-flash-level',
}

/** « 240ms », « 0.3s » ou « 240 » → millisecondes ; null si illisible. */
export function parseDuration(raw: string): number | null {
  const v = raw.trim()
  const m = /^(-?\d*\.?\d+)\s*(ms|s)?$/i.exec(v)
  if (!m) return null
  const n = Number(m[1])
  if (!Number.isFinite(n) || n < 0) return null
  return m[2]?.toLowerCase() === 's' ? n * 1000 : n
}

export interface FxTokens {
  colors: Record<FxColor, string>
  timings: FxTimings
  /** Courbe de sortie (--ease-out). */
  ease: string
}

function rootStyle(): CSSStyleDeclaration | null {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return null
  try {
    return getComputedStyle(document.documentElement)
  } catch {
    return null
  }
}

export function readFxTokens(): FxTokens {
  const style = rootStyle()
  const colors = {} as Record<FxColor, string>
  for (const name of FX_COLORS) colors[name] = style ? style.getPropertyValue(`--c-${name}`).trim() : ''
  const timings = { ...DEFAULT_TIMINGS }
  if (style) {
    for (const key of Object.keys(TIMING_TOKENS) as (keyof FxTimings)[]) {
      const ms = parseDuration(style.getPropertyValue(TIMING_TOKENS[key]))
      if (ms != null) timings[key] = ms
    }
  }
  const ease = style?.getPropertyValue('--ease-out').trim() || 'ease-out'
  return { colors, timings, ease }
}
