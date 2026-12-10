import type { CSSProperties } from 'react'

/** Style React acceptant des propriétés personnalisées (--x). */
export type CssVars = CSSProperties & Record<`--${string}`, string | number | undefined>

export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ')
}

/**
 * Animations réduites : préférence système, ou réglage du jeu posé sur la racine
 * (<html data-motion="reduced">, voir setMotionPreference).
 */
export function isReducedMotion(): boolean {
  if (typeof document === 'undefined') return false
  if (document.documentElement.dataset.motion === 'reduced') return true
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** À appeler par l'application quand le réglage « animations » change. */
export function setMotionPreference(animations: 'full' | 'reduced'): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.motion = animations
}

/** Texte brut d'un texte de carte (noms accessibles). */
export function plainText(lines: { t: string }[][]): string {
  return lines.map((line) => line.map((p) => p.t).join('').trim()).filter(Boolean).join('. ')
}

const NBSP = String.fromCharCode(0xa0)

/**
 * Espaces insécables là où une coupure de ligne gênerait la lecture : entre un nombre et ce qui le suit
 * (« 3 armure », « 50 % »), et entre un petit mot et le nombre qui le suit (« à 2+ »). La longueur ne change pas.
 */
export function keepUnits(s: string): string {
  return s
    .replace(/(\d\+?) (?=[\p{L}%])/gu, `$1${NBSP}`)
    .replace(/(^|[\s(])(à|de|en) (?=[+\-−]?\d)/gu, `$1$2${NBSP}`)
}

/** keepUnits sur une ligne découpée en morceaux (texte de carte) : la jonction entre deux morceaux compte aussi. */
export function keepUnitsLine<T extends { t: string }>(parts: readonly T[]): T[] {
  const joined = keepUnits(parts.map((p) => p.t).join(''))
  let at = 0
  return parts.map((p) => {
    const t = joined.slice(at, at + p.t.length)
    at += p.t.length
    return t === p.t ? p : { ...p, t }
  })
}
