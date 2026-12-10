// Placement pur de la carte d'acte dans la scène : nœuds de bas (rangée 0) en haut (boss), arêtes en chemins d'encre
// sinueux (ils ondulent autour de l'axe des deux nœuds, sans le quitter de plus de TRAIL_SWAY).
import type { ActMap, MapNode, NodeKind, RunState } from '../../../game/types'

export interface MapBox {
  left: number
  top: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

export interface NodeSpot extends Point {
  id: string
  row: number
}

export type NodeState = 'current' | 'visited' | 'available' | 'ahead' | 'missed'
export type EdgeState = 'taken' | 'open' | 'idle'

export interface EdgeLine {
  from: string
  to: string
  d: string
  state: EdgeState
}

/** Zone de la carte dans la scène 1600×900 (centrée, entre le titre d'acte et le HUD). */
export const MAP_BOX: MapBox = { left: 470, top: 112, width: 660, height: 716 }

/** Diamètre des pastilles, en px (tokens.css : --map-pip, --map-pip-elite, --map-pip-boss : le disque du boss). */
export const MAP_PIP = { normal: 46, elite: 54, boss: 88 } as const

/**
 * Médaillon du boss, étape finale de l'acte : son disque (MAP_PIP.boss), cerclé d'un anneau rouge (diamètre extérieur
 * --map-boss-ring), puis d'une couronne de rayons d'encre (--map-boss-rays) qui ne compte pas pour les traits.
 */
export const MAP_BOSS_RING = 104
export const MAP_BOSS_RAYS = 128

/** Écart constant entre le bout d'un trait et le bord du nœud qu'il relie (tokens.css : --map-edge-gap). */
export const EDGE_GAP = 8

const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * Position d'un nœud : x normalisé sur la largeur ; rangée 0 en bas, rangées à pas réguliers ; le boss (dernière
 * rangée) en haut, éloigné de la rangée d'en dessous de ce que son anneau dépasse d'une pastille : l'écart entre le
 * médaillon et les pastilles reste celui de deux rangées voisines.
 */
export function nodeSpot(node: MapNode, rows: number, box: MapBox = MAP_BOX): NodeSpot {
  const x = Math.min(1, Math.max(0, node.x))
  const overhang = MAP_BOSS_RING / 2 - MAP_PIP.normal / 2
  const step = rows > 1 ? (box.height - overhang) / (rows - 1) : 0
  const rise = rows > 1 && node.row >= rows - 1 ? box.height : node.row * step
  return {
    id: node.id,
    row: node.row,
    x: Math.round((box.left + x * box.width) * 10) / 10,
    y: Math.round((box.top + box.height - rise) * 10) / 10,
  }
}

export function layoutNodes(map: ActMap, box: MapBox = MAP_BOX): Map<string, NodeSpot> {
  return new Map(map.nodes.map((n) => [n.id, nodeSpot(n, map.rows, box)]))
}

/**
 * Distance du centre d'un nœud à son bord : le rayon de la pastille, ou celui de l'anneau rouge du boss. Tous les
 * nœuds sont ronds : la direction (ux, uy) ne change rien, elle reste dans la signature pour les appels.
 */
export function nodeReach(kind: NodeKind, _ux = 0, _uy = 0): number {
  if (kind === 'boss') return MAP_BOSS_RING / 2
  return (kind === 'elite' ? MAP_PIP.elite : MAP_PIP.normal) / 2
}

/**
 * Bouts du trait de a vers b : sur l'axe qui joint les deux centres, à EDGE_GAP du bord de chaque nœud.
 * null si les deux nœuds sont trop proches pour qu'il reste un trait.
 */
export function edgeEnds(a: Point, kindA: NodeKind, b: Point, kindB: NodeKind, gap = EDGE_GAP): [Point, Point] | null {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len === 0) return null
  const ux = dx / len
  const uy = dy / len
  const trimA = nodeReach(kindA, ux, uy) + gap
  const trimB = nodeReach(kindB, ux, uy) + gap
  if (trimA + trimB >= len) return null
  return [
    { x: a.x + ux * trimA, y: a.y + uy * trimA },
    { x: b.x - ux * trimB, y: b.y - uy * trimB },
  ]
}

/** Graine stable d'une arête, tirée des identifiants de ses deux nœuds (FNV-1a) : même arête, même chemin. */
export function edgeSeed(from: string, to: string): number {
  let h = 0x811c9dc5
  for (const ch of `${from}>${to}`) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** i-ième tirage de la graine, dans [0, 1) (mélange de mulberry32). */
function draw(seed: number, i: number): number {
  let t = (seed + Math.imul(i + 1, 0x6d2b79f5)) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Écart maximal d'un chemin à l'axe des deux nœuds, en px : de quoi serpenter sans brouiller qui relie qui. */
export const TRAIL_SWAY = 9

/** Part de la longueur dont un chemin court peut s'écarter de l'axe (un trait de 30 px ondule de 4 px au plus). */
const SWAY_PER_PX = 0.13

/**
 * Chemin sinueux entre deux bouts (vide sans bouts) : il part et arrive exactement aux bouts, dans l'axe des deux
 * nœuds (l'écart au bord des nœuds ne change pas, et chaque chemin quitte son nœud en pointant vers l'autre), puis
 * ondule de part et d'autre de cet axe, d'un lacet sur un trait court, de deux ou trois sur un long, sans jamais s'en
 * écarter de plus de TRAIL_SWAY ni revenir en arrière. Le tirage (sens, ampleur, lacets) vient de la graine.
 */
export function trailPath(ends: readonly [Point, Point] | null, seed: number): string {
  if (!ends) return ''
  const [s, e] = ends
  const len = Math.hypot(e.x - s.x, e.y - s.y)
  if (len === 0) return ''
  const ux = (e.x - s.x) / len
  const uy = (e.y - s.y) / len
  // Normale à l'axe : l'ondulation s'y mesure.
  const nx = -uy
  const ny = ux
  const lobes = len < 70 ? 1 : len < 140 ? 1 + Math.floor(draw(seed, 0) * 2) : 2 + Math.floor(draw(seed, 0) * 2)
  const sway = Math.min(TRAIL_SWAY, len * SWAY_PER_PX) * (0.6 + 0.4 * draw(seed, 1)) * (draw(seed, 2) < 0.5 ? -1 : 1)
  // Une harmonique de plus rend les lacets inégaux ; l'enveloppe sin(πt) couche le chemin dans l'axe à ses deux bouts.
  const wobble = (draw(seed, 3) - 0.5) * 0.7
  const steps = Math.max(6, lobes * 4)
  const raw: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    raw.push(Math.sin(Math.PI * t) * (Math.sin(lobes * Math.PI * t) + wobble * Math.sin((lobes + 1) * Math.PI * t)))
  }
  const peak = Math.max(...raw.map(Math.abs)) || 1
  const pts = raw.map((o, i) => {
    const along = (i / steps) * len
    const off = (o / peak) * sway
    return { x: s.x + ux * along + nx * off, y: s.y + uy * along + ny * off }
  })
  // Lissage de Catmull-Rom en courbes de Bézier ; aux bouts, un point fantôme prolonge la ligne.
  const at = (i: number): Point => {
    if (i < 0) return { x: 2 * pts[0].x - pts[1].x, y: 2 * pts[0].y - pts[1].y }
    if (i > steps) return { x: 2 * pts[steps].x - pts[steps - 1].x, y: 2 * pts[steps].y - pts[steps - 1].y }
    return pts[i]
  }
  let d = `M${r2(s.x)} ${r2(s.y)}`
  for (let i = 0; i < steps; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
    const end = i === steps - 1 ? e : p2
    d += ` C${r2(c1.x)} ${r2(c1.y)} ${r2(c2.x)} ${r2(c2.y)} ${r2(end.x)} ${r2(end.y)}`
  }
  return d
}

/** État d'un nœud pour l'affichage. */
export function nodeState(run: RunState, node: MapNode, available: ReadonlySet<string>): NodeState {
  if (node.id === run.nodeId) return 'current'
  if (run.visited.includes(node.id)) return 'visited'
  if (available.has(node.id)) return 'available'
  const current = run.map.nodes.find((n) => n.id === run.nodeId)
  if (current && node.row <= current.row) return 'missed'
  return 'ahead'
}

/** Arête parcourue (deux nœuds visités à la suite), ouverte (vers un nœud disponible) ou en attente. */
export function edgeState(run: RunState, from: string, to: string, available: ReadonlySet<string>): EdgeState {
  const i = run.visited.indexOf(from)
  if (i >= 0 && run.visited[i + 1] === to) return 'taken'
  if (from === run.nodeId && available.has(to)) return 'open'
  return 'idle'
}

export function mapEdges(run: RunState, spots: ReadonlyMap<string, NodeSpot>, available: ReadonlySet<string>): EdgeLine[] {
  const kinds = new Map(run.map.nodes.map((n) => [n.id, n.kind]))
  const out: EdgeLine[] = []
  for (const node of run.map.nodes) {
    const a = spots.get(node.id)
    if (!a) continue
    for (const to of node.next) {
      const b = spots.get(to)
      const kind = kinds.get(to)
      if (!b || !kind) continue
      out.push({
        from: node.id,
        to,
        d: trailPath(edgeEnds(a, node.kind, b, kind), edgeSeed(node.id, to)),
        state: edgeState(run, node.id, to, available),
      })
    }
  }
  return out
}
