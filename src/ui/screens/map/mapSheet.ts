// La carte d'acte dessinée sur une feuille de parchemin, que le héros lève devant ses yeux : la feuille (bord déchiré,
// plis), le décor griffonné à l'encre entre les chemins (monts, arbres, herbes, roseaux, tombes) et la rose des vents.
// Règles pures, testées ; tout est en coordonnées de la zone sûre (1600 × 900), comme les nœuds (mapLayout.ts).
import type { ActDef, NodeKind } from '../../../game/types'
import { MAP_BOSS_RAYS, MAP_PIP } from './mapLayout'
import type { MapBox, Point } from './mapLayout'

/** La feuille : elle déborde des nœuds (MAP_BOX) d'une marge qui laisse la place au décor et à la rose des vents. */
export const SHEET: MapBox = { left: 372, top: 8, width: 856, height: 884 }

/** Marge intérieure du bord déchiré : ni décor ni rose des vents plus près du bord. */
export const SHEET_MARGIN = 34

/** Rayon de la rose des vents, en px. */
export const COMPASS_R = 44

const r1 = (n: number) => Math.round(n * 10) / 10

/** Graine stable tirée d'un texte (FNV-1a). */
export function textSeed(text: string): number {
  let h = 0x811c9dc5
  for (const ch of text) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Suite de tirages dans [0, 1) (mulberry32) : même graine, même suite. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Contour de la feuille : un rectangle dont chaque bord ondule et s'effrange un peu (au plus `wear` px vers
 * l'intérieur), coins légèrement mangés. Le filtre de la feuille ajoute la fibre ; le tracé donne l'usure.
 */
export function paperOutline(sheet: MapBox = SHEET, seed = 1, wear = 7): string {
  const rand = seeded(seed)
  const { left: x0, top: y0, width: w, height: h } = sheet
  const x1 = x0 + w
  const y1 = y0 + h
  const corner = 10
  const pts: Point[] = []
  // Un bord : de a vers b, n points, poussés vers l'intérieur (normale `inward`).
  const side = (a: Point, b: Point, inward: Point) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    const n = Math.max(4, Math.round(len / 38))
    let drift = 0
    for (let i = 0; i < n; i++) {
      const t = i / n
      // Une ondulation lente (le bord n'est pas droit) et un accroc de temps en temps.
      drift = drift * 0.6 + (rand() - 0.5) * wear * 0.5
      const tear = rand() < 0.14 ? rand() * wear : 0
      const push = Math.max(0, Math.min(wear, wear * 0.35 + drift + tear))
      pts.push({ x: a.x + (b.x - a.x) * t + inward.x * push, y: a.y + (b.y - a.y) * t + inward.y * push })
    }
  }
  side({ x: x0 + corner, y: y0 }, { x: x1 - corner, y: y0 }, { x: 0, y: 1 })
  pts.push({ x: x1 - corner * 0.3, y: y0 + corner * 0.4 })
  side({ x: x1, y: y0 + corner }, { x: x1, y: y1 - corner }, { x: -1, y: 0 })
  pts.push({ x: x1 - corner * 0.5, y: y1 - corner * 0.2 })
  side({ x: x1 - corner, y: y1 }, { x: x0 + corner, y: y1 }, { x: 0, y: -1 })
  pts.push({ x: x0 + corner * 0.4, y: y1 - corner * 0.5 })
  side({ x: x0, y: y1 - corner }, { x: x0, y: y0 + corner }, { x: 1, y: 0 })
  pts.push({ x: x0 + corner * 0.3, y: y0 + corner * 0.3 })
  return `M${pts.map((p) => `${r1(p.x)} ${r1(p.y)}`).join(' L')} Z`
}

export interface Fold {
  axis: 'x' | 'y'
  /** Position du pli (x d'un pli vertical, y d'un pli horizontal). */
  at: number
}

/** Plis de la carte repliée en six : deux plis verticaux au tiers, un pli horizontal au milieu. */
export function sheetFolds(sheet: MapBox = SHEET): Fold[] {
  return [
    { axis: 'x', at: r1(sheet.left + sheet.width / 3) },
    { axis: 'x', at: r1(sheet.left + (sheet.width * 2) / 3) },
    { axis: 'y', at: r1(sheet.top + sheet.height / 2) },
  ]
}

/** Ce qu'il faut laisser libre sur la feuille : un nœud (son centre et sa sorte). */
export interface Obstacle extends Point {
  kind: NodeKind
}

/** Rayon autour d'un nœud où rien ne se dessine (le boss : sa couronne de rayons). */
export function clearance(kind: NodeKind): number {
  if (kind === 'boss') return MAP_BOSS_RAYS / 2 + 16
  return (kind === 'elite' ? MAP_PIP.elite : MAP_PIP.normal) / 2 + 26
}

/** Distance d'un point au segment [a, b]. */
export function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Écart minimal entre un dessin du décor et l'axe d'un chemin (les chemins ondulent de TRAIL_SWAY au plus). */
export const PATH_CLEARANCE = 30

/**
 * Rose des vents : dans un coin bas de la feuille (droite d'abord), le premier qui ne touche ni un nœud ni un chemin.
 * null si aucun coin n'est libre.
 */
export function compassSpot(obstacles: readonly Obstacle[], paths: readonly (readonly [Point, Point])[], sheet: MapBox = SHEET): Point | null {
  const inset = SHEET_MARGIN + COMPASS_R
  const corners: Point[] = [
    { x: sheet.left + sheet.width - inset, y: sheet.top + sheet.height - inset },
    { x: sheet.left + inset, y: sheet.top + sheet.height - inset },
    { x: sheet.left + sheet.width - inset, y: sheet.top + inset },
    { x: sheet.left + inset, y: sheet.top + inset },
  ]
  return (
    corners.find(
      (c) =>
        obstacles.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > clearance(o.kind) + COMPASS_R) &&
        paths.every(([a, b]) => segmentDistance(c, a, b) > PATH_CLEARANCE + COMPASS_R),
    ) ?? null
  )
}

export type SceneryKind = 'mont' | 'arbres' | 'herbe' | 'roseaux' | 'tombe' | 'rocher'

export interface Scenery extends Point {
  kind: SceneryKind
  /** Échelle du dessin (1 : environ 30 px de large). */
  size: number
  /** Dessin retourné de gauche à droite. */
  flip: boolean
}

/** Paysage de chaque acte : poids de chaque dessin (les terres oubliées boisées, les maudites marécageuses...). */
export const ACT_SCENERY: Record<number, Partial<Record<SceneryKind, number>>> = {
  1: { arbres: 3, mont: 2, herbe: 2, rocher: 1 },
  2: { arbres: 2, roseaux: 2, tombe: 1, herbe: 1, mont: 1 },
  3: { mont: 3, rocher: 2, tombe: 1, herbe: 0.5 },
}

function pick(weights: Partial<Record<SceneryKind, number>>, r: number): SceneryKind {
  const entries = Object.entries(weights) as [SceneryKind, number][]
  const total = entries.reduce((s, [, w]) => s + w, 0)
  let acc = 0
  for (const [kind, w] of entries) {
    acc += w / total
    if (r < acc) return kind
  }
  return entries[entries.length - 1][0]
}

/** Pas de la grille de tirage du décor, en px ; un point sur deux environ est gardé. */
const SCENERY_CELL = 64
const SCENERY_KEEP = 0.5

/**
 * Décor de la feuille : des dessins semés sur une grille brouillée, gardés seulement loin des nœuds, des chemins, de
 * la rose des vents et du bord ; le paysage suit l'acte. Même carte, même décor (la graine vient de la carte).
 */
export function mapScenery(
  obstacles: readonly Obstacle[],
  paths: readonly (readonly [Point, Point])[],
  act: ActDef['id'],
  seed: number,
  compass: Point | null,
  sheet: MapBox = SHEET,
): Scenery[] {
  const rand = seeded(seed)
  const weights = ACT_SCENERY[act] ?? ACT_SCENERY[1]
  const out: Scenery[] = []
  const pad = SHEET_MARGIN + 10
  for (let y = sheet.top + pad; y <= sheet.top + sheet.height - pad; y += SCENERY_CELL) {
    for (let x = sheet.left + pad; x <= sheet.left + sheet.width - pad; x += SCENERY_CELL) {
      const p = { x: x + (rand() - 0.5) * SCENERY_CELL * 0.8, y: y + (rand() - 0.5) * SCENERY_CELL * 0.8 }
      const keep = rand() < SCENERY_KEEP
      const kind = pick(weights, rand())
      const size = 0.75 + rand() * 0.5
      const flip = rand() < 0.5
      if (!keep) continue
      const reach = 16 * size
      if (p.x < sheet.left + pad || p.x > sheet.left + sheet.width - pad) continue
      if (p.y < sheet.top + pad || p.y > sheet.top + sheet.height - pad) continue
      if (compass && Math.hypot(p.x - compass.x, p.y - compass.y) < COMPASS_R + reach + 10) continue
      if (obstacles.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < clearance(o.kind) + reach)) continue
      if (paths.some(([a, b]) => segmentDistance(p, a, b) < PATH_CLEARANCE + reach)) continue
      if (out.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 40)) continue
      out.push({ x: r1(p.x), y: r1(p.y), kind, size: Math.round(size * 100) / 100, flip })
    }
  }
  return out
}

/**
 * Tracé d'un cercle d'encre à main levée autour d'un point : une boucle un peu ovale qui ne se referme pas tout à fait
 * et repasse sur son départ, comme un coup de plume.
 */
export function inkCircle(c: Point, r: number, seed = 1): string {
  const rand = seeded(seed)
  const steps = 14
  const turn = Math.PI * 2 * 1.12
  const start = -Math.PI * (0.6 + rand() * 0.3)
  const squash = 0.86 + rand() * 0.1
  const pts: Point[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = start + turn * t
    // Le rayon grandit un peu au fil du tracé : la fin passe à côté du début.
    const rr = r * (0.94 + 0.12 * t + (rand() - 0.5) * 0.05)
    pts.push({ x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr * squash })
  }
  // Lissage de Catmull-Rom.
  const at = (i: number) => pts[Math.max(0, Math.min(steps, i))]
  let d = `M${r1(pts[0].x)} ${r1(pts[0].y)}`
  for (let i = 0; i < steps; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    d += ` C${r1(p1.x + (p2.x - p0.x) / 6)} ${r1(p1.y + (p2.y - p0.y) / 6)} ${r1(p2.x - (p3.x - p1.x) / 6)} ${r1(p2.y - (p3.y - p1.y) / 6)} ${r1(p2.x)} ${r1(p2.y)}`
  }
  return d
}

/**
 * Durées de la mise en scène (ms, à vitesse ×1 ; tokens.css : --map-raise-delay, --map-raise, --map-mark, --map-lower).
 * Le héros s'arrête sur la route et lève la carte ; au choix, il marque sa destination, baisse la carte et avance.
 */
export interface MapTiming {
  raiseDelay: number
  raise: number
  mark: number
  lower: number
}

export const MAP_TIMING: MapTiming = { raiseDelay: 320, raise: 950, mark: 620, lower: 680 }

/** Durées à la vitesse du réglage (×1, ×1,5, ×2) ; nulles en animations réduites. */
export function mapTiming(base: MapTiming, speed: number, reduced: boolean): MapTiming {
  if (reduced) return { raiseDelay: 0, raise: 0, mark: 0, lower: 0 }
  const k = speed > 0 ? 1 / speed : 1
  return { raiseDelay: base.raiseDelay * k, raise: base.raise * k, mark: base.mark * k, lower: base.lower * k }
}
