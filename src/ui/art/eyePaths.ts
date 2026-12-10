// Tracés de l'œil de la marque (logo Ashenvale), purs et testés : dessinés par BrandEye.tsx.
// Unité : la demi-largeur w de l'amande ; proportions relevées sur le logo (src/ui/assets/ashenvale-logo.webp).

const r2 = (n: number) => Math.round(n * 100) / 100

/** Rayons du logo : angle depuis la verticale (degrés), rayon intérieur et extérieur (en demi-largeurs d'amande). */
export const EYE_RAYS: readonly (readonly [number, number, number])[] = [
  [-62, 1.18, 1.58],
  [-36, 0.99, 1.42],
  [0, 0.88, 1.45],
  [36, 0.99, 1.42],
  [62, 1.18, 1.58],
]

/** Fuseau effilé aux deux bouts, de (x1, y1) à (x2, y2), de demi-épaisseur t au milieu. */
export function spindlePath(x1: number, y1: number, x2: number, y2: number, t: number): string {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const nx = (-(y2 - y1) / len) * t * 2
  const ny = ((x2 - x1) / len) * t * 2
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  return `M${r2(x1)} ${r2(y1)}Q${r2(mx + nx)} ${r2(my + ny)} ${r2(x2)} ${r2(y2)}Q${r2(mx - nx)} ${r2(my - ny)} ${r2(x1)} ${r2(y1)}Z`
}

/** Étincelle à quatre branches concaves, de demi-largeur rx et de demi-hauteur ry. */
export function sparklePath(x: number, y: number, rx: number, ry: number): string {
  const [l, r, t, b] = [r2(x - rx), r2(x + rx), r2(y - ry), r2(y + ry)]
  const [cx, cy] = [r2(x), r2(y)]
  return `M${cx} ${t}Q${cx} ${cy} ${r} ${cy}Q${cx} ${cy} ${cx} ${b}Q${cx} ${cy} ${l} ${cy}Q${cx} ${cy} ${cx} ${t}Z`
}

/** Amande à pointes centrée en (x, y), de demi-largeur w (demi-hauteur 0,43 w, comme le logo). */
export function almondPath(x: number, y: number, w: number): string {
  const h = w * 0.86
  return `M${r2(x - w)} ${r2(y)}Q${r2(x)} ${r2(y - h)} ${r2(x + w)} ${r2(y)}Q${r2(x)} ${r2(y + h)} ${r2(x - w)} ${r2(y)}Z`
}

/** Pupille en losange vertical, presque aussi haute que l'amande. */
export function pupilPath(x: number, y: number, w: number): string {
  const h = w * 0.4
  const p = w * 0.12
  return `M${r2(x)} ${r2(y - h)}L${r2(x + p)} ${r2(y)}L${r2(x)} ${r2(y + h)}L${r2(x - p)} ${r2(y)}Z`
}

/** Étincelles de part et d'autre de la pupille (à 0,62 w du centre). */
export function sidesPath(x: number, y: number, w: number): string {
  return `${sparklePath(x - w * 0.62, y, w * 0.05, w * 0.09)}${sparklePath(x + w * 0.62, y, w * 0.05, w * 0.09)}`
}

/** Reflet rouge au centre de la pupille. */
export function glintPath(x: number, y: number, w: number): string {
  return sparklePath(x, y, w * 0.045, w * 0.075)
}

/** Les cinq rayons en éventail au-dessus de l'amande (ils débordent de ±1,36 w en largeur, de 1,45 w en hauteur). */
export function raysPath(x: number, y: number, w: number): string {
  return EYE_RAYS.map(([deg, inner, outer]) => {
    const a = (deg * Math.PI) / 180
    const [sx, sy] = [Math.sin(a), -Math.cos(a)]
    return spindlePath(x + sx * inner * w, y + sy * inner * w, x + sx * outer * w, y + sy * outer * w, w * 0.035)
  }).join('')
}
