// Orage sur le menu (accueil, choix du héros) : de loin en loin, un éclair illumine le décor (BackdropImpulse 'bolt'),
// la brume s'éclaire un instant, puis le tonnerre roule au loin. Discret : éclairs faibles et espacés, lueur pâle,
// grondement bas. Rien en animations réduites (pas d'éclat lumineux), ni quand l'onglet est caché.
import { useEffect } from 'react'
import type { RefObject } from 'react'
import { playSfx } from '../../audio/sfx'
import type { PlaceBackdropHandle } from '../../backdrop/PlaceBackdrop'

export const THUNDER = {
  /** Premier éclair après l'arrivée, puis entre deux éclairs, en ms (bornes). */
  first: [4000, 9000],
  every: [16000, 32000],
  /** Force de l'éclair dans le décor (1 : l'orage de la citadelle). */
  power: [0.35, 0.55],
  /** Opacité de crête de la lueur sur la brume, par unité de force. */
  glow: 0.18,
  /** Durée de la lueur, ms. */
  glowMs: 900,
  /** Délai entre l'éclair et le tonnerre (la distance de l'orage), ms. */
  rumble: [700, 1800],
} as const

const within = (rand: () => number, [lo, hi]: readonly [number, number]) => lo + rand() * (hi - lo)

/** Délai avant le prochain éclair. */
export function nextThunderDelay(rand: () => number, first: boolean): number {
  return within(rand, first ? THUNDER.first : THUNDER.every)
}

/** Un éclair : sa force, où il éclaire la brume (part de la largeur), et quand le tonnerre suit. */
export function thunderStrike(rand: () => number): { power: number; x: number; rumbleMs: number } {
  return { power: within(rand, THUNDER.power), x: within(rand, [0.2, 0.8]), rumbleMs: within(rand, THUNDER.rumble) }
}

/** Lueur sur la brume : un éclat, une retombée, une seconde lueur plus faible (celle du décor), puis plus rien. */
export function glowKeyframes(power: number): Keyframe[] {
  const peak = Math.min(1, power * THUNDER.glow)
  return [
    { opacity: 0 },
    { opacity: peak, offset: 0.06 },
    { opacity: peak * 0.2, offset: 0.18 },
    { opacity: peak * 0.75, offset: 0.26 },
    { opacity: 0, offset: 1 },
  ]
}

/** Premier éclair donné par l'écran (le titre : quand son logo se pose) : délai depuis l'arrivée (ms) et force. */
export interface ThunderOpening {
  delay: number
  power: number
}

/**
 * Lance l'orage tant que `active` ; `glow` : la couche qui éclaire la brume (sa variable --thunder-x la place).
 * `opening` : le premier éclair, à ce moment et de cette force ; les suivants au hasard.
 */
export function useThunder(
  backdrop: RefObject<PlaceBackdropHandle | null>,
  glow: RefObject<HTMLElement | null>,
  active: boolean,
  opening?: ThunderOpening,
): void {
  const openDelay = opening?.delay
  const openPower = opening?.power
  useEffect(() => {
    if (!active) return
    let timer = 0
    let rumble = 0
    let first = openPower !== undefined
    const strike = () => {
      if (!document.hidden) {
        const s = thunderStrike(Math.random)
        if (first && openPower !== undefined) s.power = openPower
        first = false
        backdrop.current?.impulse({ kind: 'bolt', power: s.power }, null)
        const el = glow.current
        if (el && typeof el.animate === 'function') {
          el.style.setProperty('--thunder-x', `${Math.round(s.x * 100)}%`)
          el.animate(glowKeyframes(s.power), { duration: THUNDER.glowMs, easing: 'ease-out' })
        }
        rumble = window.setTimeout(() => playSfx('thunder'), s.rumbleMs)
      }
      timer = window.setTimeout(strike, nextThunderDelay(Math.random, false))
    }
    timer = window.setTimeout(strike, openDelay ?? nextThunderDelay(Math.random, true))
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(rumble)
    }
  }, [active, backdrop, glow, openDelay, openPower])
}
