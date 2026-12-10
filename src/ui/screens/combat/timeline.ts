// Rythme de la mise en scène (pur, testé) : à quel moment chaque événement d'une étape est joué.
// Les durées de base viennent des jetons --combat-* de tokens.css (lus au montage, valeurs par défaut identiques).
import type { CombatEvent } from '../../../game/types'

export interface Pace {
  /** Décalage de base entre deux événements. */
  beat: number
  /** Vol d'une carte jouée jusqu'à sa cible. */
  flight: number
  /** État « touché » d'un portrait. */
  hit: number
  /** Mort d'un ennemi : assombri, fendu, effacé. */
  death: number
  /** Changement de phase d'un ennemi. */
  phase: number
  /** Pause entre les actions de deux ennemis. */
  enemyGap: number
  /** Tampon VICTOIRE / DÉFAITE. */
  stamp: number
  /** Déplacement d'une carte dans la main. */
  move: number
  /** Fondus brefs. */
  fast: number
}

export const DEFAULT_PACE: Pace = {
  beat: 120,
  flight: 300,
  hit: 400,
  death: 460,
  phase: 480,
  enemyGap: 240,
  stamp: 800,
  move: 240,
  fast: 120,
}

export const PACE_TOKENS: Record<keyof Pace, string> = {
  beat: '--combat-beat',
  flight: '--combat-flight',
  hit: '--combat-hit',
  death: '--combat-death',
  phase: '--combat-phase',
  enemyGap: '--combat-enemy-gap',
  stamp: '--combat-stamp',
  move: '--t-med',
  fast: '--t-fast',
}

/** Durée CSS (« 120ms », « 0.3s ») en millisecondes, ou null si illisible. */
export function parseDuration(raw: string): number | null {
  const m = /^\s*(-?[\d.]+)\s*(ms|s)\s*$/.exec(raw)
  if (!m) return null
  const v = Number(m[1]) * (m[2] === 's' ? 1000 : 1)
  return Number.isFinite(v) && v >= 0 ? v : null
}

/** Rythme lu dans les jetons (read = lecture d'une propriété personnalisée), repli sur les valeurs par défaut. */
export function readPace(read: (name: string) => string): Pace {
  const out = { ...DEFAULT_PACE }
  for (const key of Object.keys(PACE_TOKENS) as (keyof Pace)[]) {
    const v = parseDuration(read(PACE_TOKENS[key]))
    if (v !== null) out[key] = v
  }
  return out
}

export interface Tempo {
  speed: number
  reduced: boolean
}

/** Facteur appliqué à toutes les durées : vitesse du joueur, animations réduites plus brèves. */
export function tempoFactor({ speed, reduced }: Tempo): number {
  return (reduced ? 0.6 : 1) / Math.max(0.25, speed)
}

/** Une étape ne dure jamais plus que ceci (à vitesse 1) : au-delà, les décalages sont resserrés. */
export const MAX_STEP_MS = 3200

/** Décalage après un événement, avant le suivant (ms à vitesse 1). */
export function gapAfter(ev: CombatEvent, next: CombatEvent | undefined, pace: Pace): number {
  const b = pace.beat
  switch (ev.t) {
    case 'play':
      return pace.flight
    // Pouvoir : la traînée file de son bouton vers ce qu'il touche avant ses effets (un peu plus court qu'une carte).
    case 'power':
      return pace.flight * 0.8
    case 'energy':
      return next?.t === 'play' || next?.t === 'power' ? 0 : b * 0.5
    case 'hit':
      if (ev.dodged) return b
      return next?.t === 'hit' && next.target === ev.target ? b : b * 1.2
    case 'block':
    case 'heal':
    case 'exhaust':
    case 'cardCreated':
    case 'enemyTurn':
    case 'trigger':
    case 'turnStart':
    case 'powerReady':
    case 'gamble':
      return b
    case 'recall':
      return b * 1.3
    case 'status':
      return ev.delta > 0 ? b * 0.75 : 0
    case 'draw':
      return b * 0.6
    case 'discard':
      return b * 0.4
    case 'shuffle':
      return b * 2.5
    case 'move':
      return ev.icons.includes('attaque') ? b * 1.8 : b * 1.5
    case 'summon':
      return b * 2.5
    case 'death':
      return pace.death
    case 'phaseChange':
      return pace.phase
    case 'intent':
      return b * 0.6
    case 'xp':
      return b * 0.8
    default:
      return 0
  }
}

export interface TimedEvent {
  /** Instant (ms depuis le début de l'étape) où l'événement est mis en scène. */
  at: number
  index: number
  event: CombatEvent
}

export interface StepPlan {
  items: TimedEvent[]
  /** Durée totale de l'étape, petite tenue finale comprise. */
  total: number
}

/** Enchaîne les événements d'une étape avec de petits décalages ; durées divisées par la vitesse. */
export function planStep(events: readonly CombatEvent[], pace: Pace, tempo: Tempo): StepPlan {
  const gaps = events.map((ev, i) => gapAfter(ev, events[i + 1], pace))
  const hold = events.length > 0 ? pace.beat : 0
  const raw = gaps.reduce((a, g) => a + g, 0)
  const squeeze = raw > MAX_STEP_MS ? MAX_STEP_MS / raw : 1
  const k = tempoFactor(tempo)
  const items: TimedEvent[] = []
  let t = 0
  events.forEach((event, index) => {
    items.push({ at: Math.round(t), index, event })
    t += gaps[index] * squeeze * k
  })
  return { items, total: Math.round(t + hold * k) }
}

/** Durée d'une animation à l'échelle du tempo (ms), jamais sous un plancher lisible. */
export function scaled(ms: number, tempo: Tempo, floor = 0): number {
  return Math.max(floor, Math.round(ms * tempoFactor(tempo)))
}

/** Courbes de Motion, identiques aux jetons --ease-out et --ease-back. */
export const EASE_OUT = [0.2, 0.8, 0.2, 1] as const
export const EASE_BACK = [0.3, 1.4, 0.5, 1] as const
