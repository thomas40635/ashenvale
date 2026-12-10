// Durées lues dans les jetons (tokens.css) pour les animations pilotées en JavaScript.
import { isReducedMotion } from '../../components/util'

/** « 240ms » → 240, « 0.3s » → 300 ; null si la valeur n'est pas une durée. */
export function parseDuration(raw: string): number | null {
  const m = /^(-?\d*\.?\d+)(ms|s)$/.exec(raw.trim())
  if (!m) return null
  const n = Number.parseFloat(m[1])
  return m[2] === 's' ? n * 1000 : n
}

/** Durée d'un jeton --t-*, en ms. */
export function tokenMs(name: '--t-fast' | '--t-med' | '--t-slow', fallback: number): number {
  if (typeof document === 'undefined') return fallback
  return parseDuration(getComputedStyle(document.documentElement).getPropertyValue(name)) ?? fallback
}

/** Durée d'un jeton --t-*, en secondes (pour motion), nulle en animations réduites. */
export function tokenS(name: '--t-fast' | '--t-med' | '--t-slow', fallbackMs: number): number {
  return isReducedMotion() ? 0 : tokenMs(name, fallbackMs) / 1000
}

export { isReducedMotion }
