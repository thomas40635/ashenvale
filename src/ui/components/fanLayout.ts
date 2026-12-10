// Disposition d'une main en éventail (pure, testée). Unités : px et degrés.

export interface FanOptions {
  /** Largeur d'une carte. */
  cardWidth: number
  /** Largeur maximale de la main. */
  maxWidth: number
  /** Inclinaison maximale des cartes extrêmes. */
  maxAngle?: number
  /** Creux de l'arc, en fraction de la largeur d'une carte. */
  arc?: number
  /** Recouvrement minimal : pas maximal entre deux cartes, en fraction de la largeur. */
  maxStep?: number
}

export interface FanSlot {
  /** Décalage horizontal depuis le centre de la main. */
  x: number
  /** Descente (positive vers le bas) des cartes éloignées du centre. */
  y: number
  rot: number
}

export interface FanLayout {
  slots: FanSlot[]
  /** Largeur totale occupée. */
  width: number
}

export function fanLayout(count: number, { cardWidth, maxWidth, maxAngle = 12, arc = 0.1, maxStep = 0.74 }: FanOptions): FanLayout {
  const n = Math.max(0, Math.floor(count))
  if (n === 0) return { slots: [], width: 0 }
  const step = n > 1 ? Math.max(0, Math.min(cardWidth * maxStep, (maxWidth - cardWidth) / (n - 1))) : 0
  const half = (n - 1) / 2
  const spread = Math.min(maxAngle, 3 * half)
  const dip = cardWidth * arc * Math.min(1, half / 3)
  const r = (v: number) => Math.round(v * 100) / 100 || 0
  const slots = Array.from({ length: n }, (_, i): FanSlot => {
    const t = half === 0 ? 0 : (i - half) / half
    return { x: r((i - half) * step), y: r(dip * t * t), rot: r(spread * t) }
  })
  return { slots, width: r(step * (n - 1) + cardWidth) }
}
