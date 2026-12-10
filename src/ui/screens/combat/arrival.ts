// Arrivée dans un lieu de combat (pure, testée) : on marche vers les ennemis. Ils partent de loin (petits, resserrés vers
// le centre de leur rangée, plus haut vers l'horizon, pâles dans la brume) et viennent à leur place au rythme du décor
// qui entre (backdrop/motion.ts, enterCamera) : même courbe, mêmes pas. Plus proches que le fond, ils grandissent bien
// plus que lui (parallaxe), d'où l'impression d'avancer vers eux. La courbe est celle de la brume : on va le plus vite
// quand elle s'ouvre, on les voit donc encore approcher.
import { arriveEase } from '../../backdrop/motion'

export const ARRIVAL = {
  /** Échelle des ennemis au départ. */
  far: 0.5,
  /** Part de leur écart au centre de la rangée gardée au départ (0 : tous au centre, 1 : à leur place). */
  gather: 0.55,
  /** Remontée vers l'horizon au départ, px. */
  rise: -70,
  /** Opacité au départ (la brume les voile). */
  faint: 0.25,
  /** Rebond d'un pas (px) et nombre de pas : ceux du décor qui entre. */
  bob: 7,
  steps: 3,
  /** Images clés : assez pour suivre la courbe et les pas. */
  samples: 24,
} as const

/** Réglages du trajet (ARRIVAL, ou une variante). */
export type ArrivalSettings = { readonly [K in keyof typeof ARRIVAL]: number }

export interface ArrivalKeyframes {
  x: number[]
  y: number[]
  scale: number[]
  opacity: number[]
  /** Instants des images clés (0 à 1), à interpoler linéairement. */
  times: number[]
}

const round = (v: number) => Math.round(v * 1000) / 1000 || 0

/**
 * Trajet d'un ennemi dont le centre est à `dx` px du centre de la rangée : à la fin, il est à sa place (décalage nul,
 * pleine taille, opaque). Le chemin restant suit 1 − arriveEase, comme le travelling du décor ; un pas soulève la vue
 * (les ennemis montent un peu à chaque pas), d'autant moins qu'on ralentit.
 */
export function arrivalKeyframes(dx: number, a: ArrivalSettings = ARRIVAL): ArrivalKeyframes {
  const out: ArrivalKeyframes = { x: [], y: [], scale: [], opacity: [], times: [] }
  for (let i = 0; i <= a.samples; i++) {
    const p = i / a.samples
    const w = 1 - arriveEase(p)
    const step = Math.abs(Math.sin(p * a.steps * Math.PI))
    out.times.push(round(p))
    out.x.push(round(-dx * (1 - a.gather) * w))
    out.y.push(round(a.rise * w - a.bob * step * w))
    out.scale.push(round(1 - (1 - a.far) * w))
    out.opacity.push(round(1 - (1 - a.faint) * w ** 1.5))
  }
  return out
}
