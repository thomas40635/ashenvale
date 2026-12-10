import { describe, expect, it } from 'vitest'
import '../../../game/data'
import { availableNodes, newRun, runReducer } from '../../../game/run'
import type { NodeKind } from '../../../game/types'
import {
  EDGE_GAP,
  MAP_BOSS_RAYS,
  MAP_BOSS_RING,
  MAP_BOX,
  MAP_PIP,
  TRAIL_SWAY,
  edgeEnds,
  edgeSeed,
  layoutNodes,
  mapEdges,
  nodeReach,
  nodeSpot,
  nodeState,
  trailPath,
} from './mapLayout'
import type { Point } from './mapLayout'

// Lecture du fichier de jetons (environnement node) ; import dynamique : les types node ne sont pas ceux de l'appli.
const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { readFileSync: (path: URL, encoding: 'utf8') => string }
const tokens = fs.readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8')
const token = (name: string): string => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)
  return m ? m[1].trim() : ''
}

/** Forme d'un chemin : « M x y » puis des courbes « C x y x y x y ». */
const TRAIL = /^M-?[\d.]+ -?[\d.]+( C-?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+)+$/

/** Points d'un chemin, dans l'ordre : le départ, puis pour chaque courbe ses deux points de contrôle et son arrivée. */
function points(d: string): Point[] {
  if (!TRAIL.test(d)) throw new Error(`tracé inattendu : ${d}`)
  const n = (d.match(/-?[\d.]+/g) ?? []).map(Number)
  const out: Point[] = []
  for (let i = 0; i + 1 < n.length; i += 2) out.push({ x: n[i], y: n[i + 1] })
  return out
}

/** Bouts d'un chemin : son départ et son arrivée. */
function ends(d: string): [Point, Point] {
  const p = points(d)
  return [p[0], p[p.length - 1]]
}

/** Distance du point p à la droite qui passe par a et b. */
function offAxis(p: Point, [a, b]: [Point, Point]): number {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len
}

describe('placement de la carte', () => {
  const run = newRun('sentinelle', 42)
  const spots = layoutNodes(run.map)

  it('rangée 0 en bas, boss en haut, tout dans la zone', () => {
    const boss = run.map.nodes.find((n) => n.kind === 'boss')
    if (!boss) throw new Error('pas de boss')
    expect(spots.get(boss.id)?.y).toBe(MAP_BOX.top)
    for (const n of run.map.nodes) {
      const s = spots.get(n.id)
      if (!s) throw new Error(`nœud non placé ${n.id}`)
      expect(s.x).toBeGreaterThanOrEqual(MAP_BOX.left)
      expect(s.x).toBeLessThanOrEqual(MAP_BOX.left + MAP_BOX.width)
      expect(s.y).toBeGreaterThanOrEqual(MAP_BOX.top)
      expect(s.y).toBeLessThanOrEqual(MAP_BOX.top + MAP_BOX.height)
      if (n.row === 0) expect(s.y).toBe(MAP_BOX.top + MAP_BOX.height)
    }
  })

  it('plus la rangée est haute, plus le nœud est haut', () => {
    const a = nodeSpot({ id: 'a', row: 1, x: 0.5, kind: 'combat', next: [] }, 8)
    const b = nodeSpot({ id: 'b', row: 2, x: 0.5, kind: 'combat', next: [] }, 8)
    expect(b.y).toBeLessThan(a.y)
    expect(nodeSpot({ id: 'c', row: 0, x: 1.4, kind: 'combat', next: [] }, 8).x).toBe(MAP_BOX.left + MAP_BOX.width)
  })

  it('rangées à pas réguliers ; sous le boss, le même écart entre le bas de son anneau et les pastilles', () => {
    const rows = 8
    const y = (row: number, kind: NodeKind = 'combat') => nodeSpot({ id: 'n', row, x: 0.5, kind, next: [] }, rows).y
    const step = y(0) - y(1)
    for (let row = 1; row < rows - 1; row++) expect(y(row - 1) - y(row)).toBeCloseTo(step, 0)
    const pipGap = step - MAP_PIP.normal
    const bossGap = y(rows - 2) - MAP_PIP.normal / 2 - (y(rows - 1, 'boss') + MAP_BOSS_RING / 2)
    expect(bossGap).toBeCloseTo(pipGap, 0)
    // Il reste un vrai trait entre le boss et chaque pastille d'en dessous, élite comprise.
    expect(bossGap - 2 * EDGE_GAP).toBeGreaterThan(20)
    expect(step - MAP_PIP.normal / 2 - MAP_PIP.elite / 2 - 2 * EDGE_GAP).toBeGreaterThan(20)
  })

  it('une arête par lien next, chacune un chemin de courbes', () => {
    const edges = mapEdges(run, spots, new Set(availableNodes(run)))
    const links = run.map.nodes.reduce((sum, n) => sum + n.next.length, 0)
    expect(edges).toHaveLength(links)
    for (const e of edges) expect(e.d, `${e.from}>${e.to}`).toMatch(TRAIL)
  })
})

describe('traits entre les nœuds', () => {
  it('bouts sur l’axe des deux centres, au même écart du bord de chaque nœud (anneau du boss compris)', () => {
    for (const [hero, seed] of [['sentinelle', 42], ['ombre', 9], ['heretique', 3]] as const) {
      const run = newRun(hero, seed)
      const spots = layoutNodes(run.map)
      const kinds = new Map(run.map.nodes.map((n) => [n.id, n.kind]))
      for (const e of mapEdges(run, spots, new Set())) {
        const a = spots.get(e.from)
        const b = spots.get(e.to)
        const kindA = kinds.get(e.from)
        const kindB = kinds.get(e.to)
        if (!a || !b || !kindA || !kindB) throw new Error('arête sans nœud')
        const line = ends(e.d)
        const [s, t] = line
        const label = `${hero} ${e.from}>${e.to}`
        expect(offAxis(a, line), label).toBeLessThan(0.05)
        expect(offAxis(b, line), label).toBeLessThan(0.05)
        const len = Math.hypot(b.x - a.x, b.y - a.y)
        const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len]
        expect(Math.hypot(s.x - a.x, s.y - a.y) - nodeReach(kindA, ux, uy), label).toBeCloseTo(EDGE_GAP, 1)
        expect(Math.hypot(t.x - b.x, t.y - b.y) - nodeReach(kindB, ux, uy), label).toBeCloseTo(EDGE_GAP, 1)
        // Le trait va bien de a vers b (il ne s'inverse jamais).
        expect((t.x - s.x) * ux + (t.y - s.y) * uy, label).toBeGreaterThan(0)
      }
    }
  })

  it('bord d’un nœud : rayon de la pastille, ou de l’anneau du boss, quelle que soit la direction', () => {
    expect(nodeReach('combat', 0, -1)).toBe(MAP_PIP.normal / 2)
    expect(nodeReach('elite', 0.6, -0.8)).toBe(MAP_PIP.elite / 2)
    expect(nodeReach('boss', 0, 1)).toBe(MAP_BOSS_RING / 2)
    expect(nodeReach('boss', Math.SQRT1_2, Math.SQRT1_2)).toBe(MAP_BOSS_RING / 2)
    // Le médaillon du boss est plus grand que toute pastille, et son anneau entoure son disque.
    expect(MAP_BOSS_RING).toBeGreaterThan(MAP_PIP.boss)
    expect(MAP_PIP.boss).toBeGreaterThan(MAP_PIP.elite)
  })

  it('nœuds trop proches : pas de trait plutôt qu’un trait inversé', () => {
    const a = { x: 0, y: 0 }
    expect(edgeEnds(a, 'combat', { x: 0, y: 40 }, 'combat')).toBeNull()
    expect(edgeEnds(a, 'combat', a, 'combat')).toBeNull()
    expect(trailPath(null, 1)).toBe('')
    const [s, t] = ends(trailPath(edgeEnds(a, 'combat', { x: 0, y: 100 }, 'combat'), 1))
    expect(s).toEqual({ x: 0, y: 23 + EDGE_GAP })
    expect(t).toEqual({ x: 0, y: 100 - 23 - EDGE_GAP })
  })

  it('graine d’une arête : stable, et propre à chaque arête', () => {
    expect(edgeSeed('a1-r0-c0', 'a1-r1-c1')).toBe(edgeSeed('a1-r0-c0', 'a1-r1-c1'))
    expect(edgeSeed('a1-r0-c0', 'a1-r1-c1')).not.toBe(edgeSeed('a1-r1-c1', 'a1-r0-c0'))
    const line: [Point, Point] = [{ x: 0, y: 200 }, { x: 0, y: 0 }]
    expect(trailPath(line, 1)).not.toBe(trailPath(line, 2))
  })

  it('chemins sinueux : ils ondulent sans quitter l’axe de plus de TRAIL_SWAY, ni revenir en arrière', () => {
    let bent = 0
    for (const [hero, seed] of [['sentinelle', 42], ['ombre', 9], ['heretique', 3]] as const) {
      const run = newRun(hero, seed)
      // Même arête, même chemin, quel que soit l'état de la carte (le tracé ne bouge pas quand on avance).
      const open = new Map(mapEdges(run, layoutNodes(run.map), new Set(availableNodes(run))).map((e) => [`${e.from}>${e.to}`, e.d]))
      for (const e of mapEdges(run, layoutNodes(run.map), new Set())) {
        const p = points(e.d)
        const line = ends(e.d)
        const [s, t] = line
        const len = Math.hypot(t.x - s.x, t.y - s.y)
        const [ux, uy] = [(t.x - s.x) / len, (t.y - s.y) / len]
        const label = `${hero} ${e.from}>${e.to}`
        // Arrivées des courbes (un point sur trois après le départ) : à l'écart permis, et toujours plus loin sur l'axe.
        const anchors = p.filter((_, i) => i % 3 === 0)
        let last = -1
        for (const q of anchors) {
          expect(offAxis(q, line), label).toBeLessThanOrEqual(TRAIL_SWAY + 0.01)
          const along = (q.x - s.x) * ux + (q.y - s.y) * uy
          expect(along, label).toBeGreaterThan(last)
          last = along
        }
        // Points de contrôle : la courbe reste près de l'axe (le lissage ne déborde presque pas).
        for (const q of p) expect(offAxis(q, line), label).toBeLessThanOrEqual(TRAIL_SWAY * 1.25)
        if (Math.max(...anchors.map((q) => offAxis(q, line))) > 1.5) bent += 1
        expect(open.get(`${e.from}>${e.to}`), label).toBe(e.d)
      }
    }
    // Les chemins serpentent vraiment : la plupart s'écartent de l'axe à l'œil.
    expect(bent).toBeGreaterThan(30)
  })

  it('les tailles sont celles des jetons', () => {
    expect(token('--map-pip')).toBe(`${MAP_PIP.normal}px`)
    expect(token('--map-pip-elite')).toBe(`${MAP_PIP.elite}px`)
    expect(token('--map-pip-boss')).toBe(`${MAP_PIP.boss}px`)
    expect(token('--map-boss-ring')).toBe(`${MAP_BOSS_RING}px`)
    expect(token('--map-boss-rays')).toBe(`${MAP_BOSS_RAYS}px`)
    expect(token('--map-edge-gap')).toBe(`${EDGE_GAP}px`)
  })
})

describe('états des nœuds et des arêtes', () => {
  it('avant le premier pas : la rangée 0 est disponible, le reste à venir', () => {
    const run = newRun('ombre', 9)
    const open = new Set(availableNodes(run))
    for (const n of run.map.nodes) expect(nodeState(run, n, open)).toBe(n.row === 0 ? 'available' : 'ahead')
    expect(mapEdges(run, layoutNodes(run.map), open).every((e) => e.state === 'idle')).toBe(true)
  })

  it('après un pas : courant, manqués, arêtes ouvertes depuis le courant', () => {
    const start = newRun('ombre', 9)
    const first = availableNodes(start)[0]
    // Le nœud de rangée 0 est un combat : on simule la suite comme si le combat était gagné.
    const run = { ...runReducer(start, { type: 'selectNode', nodeId: first }), screen: 'map' as const, combat: null }
    const open = new Set(availableNodes(run))
    const current = run.map.nodes.find((n) => n.id === first)
    if (!current) throw new Error('nœud absent')
    expect(nodeState(run, current, open)).toBe('current')
    for (const n of run.map.nodes.filter((m) => m.row === 0 && m.id !== first)) expect(nodeState(run, n, open)).toBe('missed')
    const edges = mapEdges(run, layoutNodes(run.map), open)
    expect(edges.filter((e) => e.state === 'open').map((e) => e.to).sort()).toEqual([...open].sort())
  })

  it('arête parcourue entre deux nœuds visités à la suite', () => {
    const run = newRun('ombre', 9)
    const a = run.map.nodes.find((n) => n.row === 0)
    if (!a) throw new Error('nœud absent')
    const b = a.next[0]
    const walked = { ...run, nodeId: b, visited: [a.id, b] }
    const edges = mapEdges(walked, layoutNodes(run.map), new Set(availableNodes(walked)))
    expect(edges.find((e) => e.from === a.id && e.to === b)?.state).toBe('taken')
  })
})
