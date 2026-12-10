// Chiffres et pastilles flottants : contenu, empilement et mouvement (purs, sans DOM).
import type { Element, HitKind, StatusId } from '../../game/types'
import type { FxNumberTone } from './index'

export interface Floater {
  id: number
  kind: 'number' | 'status'
  x: number
  y: number
  /** Échelle de la scène. */
  k: number
  /** Inclinaison en degrés (rendu tamponné à la main). */
  rot: number
  text: string
  tone: FxNumberTone
  /** Petit repère à côté du chiffre (« ×2 » d'un coup double). */
  badge?: string
  /** Armure absorbée, en petit à côté des PV perdus. */
  blocked?: number
  status?: StatusId
  /** Chiffre principal plus grand (impact). */
  big?: boolean
}

export interface HitInfo {
  element: Element
  amount: number
  blocked: number
  crit: boolean
  dodged: boolean
  kind: HitKind
}

export type FloaterContent = Pick<Floater, 'text' | 'tone' | 'badge' | 'blocked' | 'big'>

/** Ce qu'affiche un impact : PV perdus (avec « ×2 » et l'armure absorbée en petit), armure seule, ou ESQUIVE. */
export function impactContent(hit: HitInfo): FloaterContent {
  if (hit.dodged) return { text: 'ESQUIVE', tone: 'dodge' }
  const amount = Math.max(0, Math.round(hit.amount))
  const blocked = Math.max(0, Math.round(hit.blocked))
  if (amount === 0 && blocked > 0) return { text: String(blocked), tone: 'block' }
  const big = hit.kind === 'attack'
  if (hit.crit) return { text: String(amount), tone: 'crit', badge: '×2', blocked: blocked || undefined, big }
  return { text: String(amount), tone: 'damage', blocked: blocked || undefined, big }
}

/** Intensité des particules d'un impact. */
export function impactPower(hit: HitInfo): number {
  if (hit.dodged) return 0
  const base = hit.kind === 'attack' ? 1 : 0.6
  const amount = Math.max(0, hit.amount)
  const weight = amount === 0 ? 0.55 : Math.min(1.25, 0.85 + amount / 40)
  return base * weight * (hit.crit ? 1.5 : 1)
}

/** « +2 », « −1 » (vrai signe moins). */
export function signed(delta: number): string {
  const n = Math.round(delta)
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`
}

/**
 * Évite que les chiffres d'un même point se superposent (coups multiples) : chaque nouveau chiffre
 * proche d'un récent est décalé vers le haut, en quinconce.
 */
export function createStacker(radius = 46, window = 420) {
  let recent: { x: number; y: number; t: number }[] = []
  return {
    place(x: number, y: number, now: number, k = 1): { x: number; y: number } {
      recent = recent.filter((r) => now - r.t < window)
      const near = recent.filter((r) => Math.abs(r.x - x) < radius * k && Math.abs(r.y - y) < radius * k * 2.4).length
      recent.push({ x, y, t: now })
      if (near === 0) return { x, y }
      const side = near % 2 === 1 ? 1 : -1
      return { x: x + side * 16 * k, y: y - near * 28 * k }
    },
    reset() {
      recent = []
    },
  }
}

export interface FloaterMotion {
  frames: Keyframe[]
  duration: number
  easing: string
}

/**
 * Mouvement d'un chiffre : il saute (gros, puis se pose), monte et s'efface. Réduit : fondu seul.
 * Durées et courbe : jetons --fx-t-number, --fx-t-number-reduced, --fx-t-status et --ease-out.
 */
export function floaterMotion(
  f: Pick<Floater, 'kind' | 'tone' | 'rot' | 'k'>,
  reduced: boolean,
  speed: number,
  durations: { number: number; numberReduced: number; status: number; ease: string },
): FloaterMotion {
  const sp = speed > 0 ? speed : 1
  if (reduced) {
    return {
      frames: [{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }],
      duration: durations.numberReduced / sp,
      easing: 'linear',
    }
  }
  const r = `rotate(${f.rot}deg)`
  const rise = (px: number) => `translateY(${Math.round(px * f.k * 10) / 10}px)`
  if (f.kind === 'status') {
    return {
      frames: [
        { opacity: 0, transform: `${rise(8)} scale(0.6)` },
        { opacity: 1, transform: `${rise(0)} scale(1.08)`, offset: 0.2 },
        { opacity: 1, transform: `${rise(-10)} scale(1)`, offset: 0.62 },
        { opacity: 0, transform: `${rise(-30)} scale(1)` },
      ],
      duration: durations.status / sp,
      easing: durations.ease,
    }
  }
  const pop = f.tone === 'crit' ? 1.45 : f.tone === 'damage' ? 1.3 : 1.15
  return {
    frames: [
      { opacity: 0, transform: `${rise(6)} scale(0.35) ${r}` },
      { opacity: 1, transform: `${rise(-6)} scale(${pop}) ${r}`, offset: 0.13 },
      { opacity: 1, transform: `${rise(-14)} scale(1) ${r}`, offset: 0.3 },
      { opacity: 1, transform: `${rise(-26)} scale(1) ${r}`, offset: 0.72 },
      { opacity: 0, transform: `${rise(-44)} scale(0.94) ${r}` },
    ],
    duration: durations.number / sp,
    easing: durations.ease,
  }
}
