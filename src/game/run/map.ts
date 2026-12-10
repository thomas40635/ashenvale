// Carte d'un acte (REGLES §7.2) et navigation.
import { RULES } from '../config'
import { getContent } from '../content'
import { pick, pickWeighted, rand, shuffle } from '../rng'
import type { HasRng } from '../rng'
import type { ActMap, MapNode, NodeKind, RunState } from '../types'

type Act = ActMap['act']
type FightKind = 'combat' | 'elite' | 'boss'

const KIND_WEIGHTS = Object.entries(RULES.mapKindWeights) as [NodeKind, number][]
/** Nœuds qui ne peuvent pas se suivre à l'identique sur un chemin. */
export const SPECIAL_KINDS: readonly NodeKind[] = ['elite', 'marchand', 'repos']
export const FIRST_SPECIAL_ROW = RULES.mapFirstSpecialRow
export const TREASURE_ROW = RULES.mapTreasureRow
export const MIN_FIGHTS_PER_PATH = RULES.minFightsPerPath
/** Décalage horizontal aléatoire maximal, en fraction de la largeur d'une colonne. */
const JITTER = 0.3

export function isFight(kind: NodeKind): kind is FightKind {
  return kind === 'combat' || kind === 'elite' || kind === 'boss'
}

/** Type imposé d'une rangée, ou null si la rangée est tirée au sort. */
export function forcedKind(row: number, rows: number): NodeKind | null {
  if (row === rows - 1) return 'boss'
  if (row === rows - 2) return 'repos'
  if (row === 0) return 'combat'
  if (row === TREASURE_ROW) return 'tresor'
  return null
}

const cellId = (act: Act, row: number, col: number) => `a${act}-r${row}-c${col}`
const bossId = (act: Act) => `a${act}-boss`

/** Arête d'une rangée vers la suivante : colonne de départ, colonne d'arrivée. */
type Edge = readonly [number, number]

const crosses = ([a, b]: Edge, [c, d]: Edge) => (a < c && b > d) || (a > c && b < d)

/**
 * Tracé brut (boss exclu) : edges[r] relie la rangée r à la rangée r + 1, pour r de 0 à rows − 3.
 * Les chemins partent de colonnes distinctes. À chaque rangée, dans un ordre tiré au sort, chacun monte de −1, 0 ou
 * +1 colonne sans croiser une arête déjà posée (tout droit ne croise jamais rien), en préférant une case libre :
 * deux chemins fusionnés peuvent donc se séparer. Puis des arêtes latérales vers une case voisine déjà occupée
 * ajoutent des embranchements, toujours sans croisement.
 */
function traceEdges(rng: HasRng, rows: number): Edge[][] {
  const width = RULES.mapWidth
  const columns = Array.from({ length: width }, (_, i) => i)
  const heads = shuffle(rng, columns).slice(0, Math.min(RULES.mapPaths, width))
  const edges: Edge[][] = []
  for (let row = 0; row < rows - 2; row++) {
    const here: Edge[] = []
    for (const i of shuffle(rng, heads.map((_, k) => k))) {
      const col = heads[i]
      const options = [col - 1, col, col + 1].filter((c) => c >= 0 && c < width && !here.some((e) => crosses(e, [col, c])))
      const free = options.filter((c) => !here.some(([, to]) => to === c))
      const next = pick(rng, free.length ? free : options)
      if (!here.some(([a, b]) => a === col && b === next)) here.push([col, next])
      heads[i] = next
    }
    edges.push(here)
  }
  for (let row = 0; row < edges.length; row++) {
    const here = edges[row]
    const from = [...new Set(here.map(([a]) => a))]
    const to = [...new Set(here.map(([, b]) => b))]
    for (const a of from) {
      for (const b of to) {
        const edge: Edge = [a, b]
        if (Math.abs(a - b) !== 1 || here.some(([c, d]) => c === a && d === b)) continue
        if (rand(rng) < RULES.mapSideEdgePct / 100 && !here.some((e) => crosses(e, edge))) here.push(edge)
      }
    }
  }
  return edges
}

/**
 * Défauts d'un tracé (0 = conforme) : rangée intermédiaire (1 à rows − 3) réduite à un nœud, tiers de la carte
 * sans nœud à plusieurs sorties, nœud de la rangée 1 depuis lequel plus aucun embranchement n'est possible.
 */
function traceFlaws(edges: readonly Edge[][]): number {
  let flaws = 0
  const sources = (here: readonly Edge[]) => new Set(here.map(([a]) => a)).size
  for (let row = 1; row < edges.length; row++) if (sources(edges[row]) < 2) flaws++
  for (let k = 0; k < 3; k++) {
    const third = edges.slice(Math.floor((k * edges.length) / 3), Math.floor(((k + 1) * edges.length) / 3))
    if (!third.some((here) => here.length > sources(here))) flaws++
  }
  const exits = (row: number, col: number) => edges[row].filter(([a]) => a === col).map(([, b]) => b)
  const branches = (row: number, col: number): boolean => {
    if (row >= edges.length) return false
    const next = exits(row, col)
    return next.length > 1 || next.some((c) => branches(row + 1, c))
  }
  for (const col of new Set(edges[0].map(([, b]) => b))) if (!branches(1, col)) flaws++
  return flaws
}

/** Tracé conforme (retiré au plus RULES.mapTraceAttempts fois), sinon le moins fautif. */
function tracePaths(rng: HasRng, rows: number): Edge[][] {
  let best: { edges: Edge[][]; flaws: number } | undefined
  for (let attempt = 0; attempt < RULES.mapTraceAttempts; attempt++) {
    const edges = traceEdges(rng, rows)
    const flaws = traceFlaws(edges)
    if (!best || flaws < best.flaws) best = { edges, flaws }
    if (flaws === 0) break
  }
  return best?.edges ?? []
}

function pickEncounter(rng: HasRng, act: Act, kind: FightKind, avoid: ReadonlySet<string>): string | undefined {
  const all = getContent().encounters
  let pool = all.filter((e) => e.act === act && e.kind === kind)
  if (!pool.length) pool = all.filter((e) => e.kind === kind)
  const fresh = pool.filter((e) => !avoid.has(e.id))
  const from = fresh.length ? fresh : pool
  return from.length ? pickWeighted(rng, from, (e) => e.weight ?? 1).id : undefined
}

/** Chemin de la rangée 0 au boss (boss exclu) qui compte le moins de combats et d'élites. */
function weakestPath(nodes: readonly MapNode[], parents: ReadonlyMap<string, MapNode[]>, rows: number): MapNode[] {
  const best = new Map<string, { fights: number; path: MapNode[] }>()
  let weakest: { fights: number; path: MapNode[] } | undefined
  for (const n of nodes) {
    if (n.kind === 'boss') continue
    let from = n.row === 0 ? { fights: 0, path: [] as MapNode[] } : undefined
    for (const p of parents.get(n.id) ?? []) {
      const b = best.get(p.id)
      if (b && (!from || b.fights < from.fights)) from = b
    }
    if (!from) continue
    const here = { fights: from.fights + (n.kind === 'combat' || n.kind === 'elite' ? 1 : 0), path: [...from.path, n] }
    best.set(n.id, here)
    if (n.row === rows - 2 && (!weakest || here.fights < weakest.fights)) weakest = here
  }
  return weakest && weakest.fights < MIN_FIGHTS_PER_PATH ? weakest.path : []
}

/**
 * Au moins MIN_FIGHTS_PER_PATH combats sur tout chemin : sur le chemin le plus pauvre, un nœud tiré au sort devient
 * un combat (un événement d'abord, puis un repos, puis un marchand s'il en reste un autre dans l'acte).
 */
function ensureFights(rng: HasRng, nodes: readonly MapNode[], parents: ReadonlyMap<string, MapNode[]>, rows: number): void {
  for (let guard = 0; guard < nodes.length; guard++) {
    const path = weakestPath(nodes, parents, rows)
    if (!path.length) return
    const free = path.filter((n) => !forcedKind(n.row, rows))
    const shops = nodes.filter((n) => n.kind === 'marchand').length
    const tiers = [
      free.filter((n) => n.kind === 'evenement'),
      free.filter((n) => n.kind === 'repos'),
      shops > 1 ? free.filter((n) => n.kind === 'marchand') : [],
    ]
    const pool = tiers.find((t) => t.length)
    if (!pool) return
    pick(rng, pool).kind = 'combat'
  }
}

export function generateMap(rng: HasRng, act: Act): ActMap {
  const rows = RULES.actFloors
  const width = RULES.mapWidth
  const edges = tracePaths(rng, rows)

  const cells = new Map<string, { row: number; col: number; next: Set<string> }>()
  const cell = (row: number, col: number) => {
    const id = cellId(act, row, col)
    let c = cells.get(id)
    if (!c) cells.set(id, (c = { row, col, next: new Set() }))
    return c
  }
  edges.forEach((here, row) => {
    for (const [a, b] of here) {
      cell(row, a).next.add(cellId(act, row + 1, b))
      cell(row + 1, b)
    }
  })
  for (const c of cells.values()) if (c.row === rows - 2) c.next.add(bossId(act))
  const colOf = (id: string) => cells.get(id)?.col ?? 0

  const nodes: MapNode[] = [...cells.entries()]
    .sort(([, a], [, b]) => a.row - b.row || a.col - b.col)
    .map(([id, c]): MapNode => ({
      id,
      row: c.row,
      x: (c.col + 0.5) / width + ((rand(rng) - 0.5) * JITTER) / width,
      kind: 'combat',
      next: [...c.next].sort((a, b) => colOf(a) - colOf(b)),
    }))
  nodes.push({ id: bossId(act), row: rows - 1, x: 0.5, kind: 'boss', next: [] })

  const byId = new Map(nodes.map((n) => [n.id, n]))
  const parents = new Map<string, MapNode[]>()
  for (const n of nodes) for (const id of n.next) parents.set(id, [...(parents.get(id) ?? []), n])

  // Types : les nœuds sont triés par rangée, les parents sont donc toujours tirés avant leurs enfants.
  for (const n of nodes) {
    const forced = forcedKind(n.row, rows)
    if (forced) {
      n.kind = forced
      continue
    }
    const banned = new Set<NodeKind>()
    if (n.row < FIRST_SPECIAL_ROW) SPECIAL_KINDS.forEach((k) => banned.add(k))
    for (const p of parents.get(n.id) ?? []) if (SPECIAL_KINDS.includes(p.kind)) banned.add(p.kind)
    for (const id of n.next) {
      const child = forcedKind(byId.get(id)?.row ?? -1, rows)
      if (child && SPECIAL_KINDS.includes(child)) banned.add(child)
    }
    n.kind = pickWeighted(
      rng,
      KIND_WEIGHTS.filter(([k]) => !banned.has(k)),
      ([, w]) => w,
    )[0]
  }

  // Au moins un marchand par acte : il n'y en a aucun, donc aucun voisin ne peut l'être.
  if (!nodes.some((n) => n.kind === 'marchand')) {
    const free = nodes.filter((n) => n.row >= FIRST_SPECIAL_ROW && !forcedKind(n.row, rows))
    const plain = free.filter((n) => n.kind === 'combat' || n.kind === 'evenement')
    const pool = plain.length ? plain : free
    if (pool.length) pick(rng, pool).kind = 'marchand'
  }
  ensureFights(rng, nodes, parents, rows)

  const content = getContent()
  const places = content.acts.find((a) => a.id === act)?.places ?? []
  const actEvents = Object.values(content.events)
    .filter((e) => e.acts.includes(act))
    .map((e) => e.id)
  const usedEvents = new Set<string>()
  for (const n of nodes) {
    if (isFight(n.kind)) {
      if (places.length) n.placeId = pick(rng, places)
      const avoid = new Set<string>()
      for (const p of parents.get(n.id) ?? []) if (p.encounterId) avoid.add(p.encounterId)
      const encounterId = pickEncounter(rng, act, n.kind, avoid)
      if (encounterId) n.encounterId = encounterId
    } else if (n.kind === 'evenement') {
      const fresh = actEvents.filter((id) => !usedEvents.has(id))
      const pool = fresh.length ? fresh : actEvents
      if (pool.length) {
        n.eventId = pick(rng, pool)
        usedEvents.add(n.eventId)
      }
    }
  }

  return { act, rows, nodes }
}

export function nodeById(map: ActMap, id: string | null): MapNode | undefined {
  return id === null ? undefined : map.nodes.find((n) => n.id === id)
}

export function currentNode(run: RunState): MapNode | undefined {
  return nodeById(run.map, run.nodeId)
}

/** Nœuds sélectionnables depuis la position courante. */
export function availableNodes(run: RunState): string[] {
  if (run.nodeId === null) return run.map.nodes.filter((n) => n.row === 0).map((n) => n.id)
  return [...(currentNode(run)?.next ?? [])]
}
