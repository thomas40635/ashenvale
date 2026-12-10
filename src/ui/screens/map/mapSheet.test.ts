import { describe, expect, it } from 'vitest'
import '../../../game/data'
import { newRun } from '../../../game/run'
import { generateMap } from '../../../game/run/map'
import type { RunState } from '../../../game/types'
import { MAP_BOSS_RAYS, MAP_BOX, MAP_PIP, layoutNodes } from './mapLayout'
import type { Point } from './mapLayout'
import {
  COMPASS_R,
  MAP_TIMING,
  PATH_CLEARANCE,
  SHEET,
  SHEET_MARGIN,
  clearance,
  compassSpot,
  inkCircle,
  mapScenery,
  mapTiming,
  paperOutline,
  segmentDistance,
  sheetFolds,
  textSeed,
} from './mapSheet'
import type { Obstacle } from './mapSheet'

// Lecture du fichier de jetons (environnement node) ; import dynamique : les types node ne sont pas ceux de l'appli.
type Act = RunState['act']

const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { readFileSync: (path: URL, encoding: 'utf8') => string }
const tokens = fs.readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8')
const token = (name: string): string => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)
  return m ? m[1].trim() : ''
}

const nums = (d: string) => (d.match(/-?[\d.]+/g) ?? []).map(Number)

/** Nœuds et chemins d'une carte réelle, comme MapScreen les passe à la feuille. */
function sheetOf(hero: 'sentinelle' | 'ombre' | 'heretique', seed: number, act: Act) {
  const run = newRun(hero, seed)
  if (act !== 1) run.map = generateMap(run, act)
  const spots = layoutNodes(run.map)
  const obstacles: Obstacle[] = run.map.nodes.map((n) => ({ ...(spots.get(n.id) as Point), kind: n.kind }))
  const paths = run.map.nodes.flatMap((n) => n.next.map((to) => [spots.get(n.id), spots.get(to)] as [Point, Point]))
  return { run, obstacles, paths }
}

const CASES = [
  ['sentinelle', 42, 1],
  ['ombre', 9, 2],
  ['heretique', 3, 3],
  ['sentinelle', 7, 2],
] as const

describe('la feuille de la carte', () => {
  it('contient tous les nœuds, couronne du boss comprise, avec la marge du bord déchiré', () => {
    const top = MAP_BOX.top - MAP_BOSS_RAYS / 2
    const bottom = MAP_BOX.top + MAP_BOX.height + MAP_PIP.elite / 2
    expect(top).toBeGreaterThanOrEqual(SHEET.top + 8)
    expect(bottom).toBeLessThanOrEqual(SHEET.top + SHEET.height - 8)
    expect(MAP_BOX.left).toBeGreaterThan(SHEET.left + SHEET_MARGIN)
    expect(MAP_BOX.left + MAP_BOX.width).toBeLessThan(SHEET.left + SHEET.width - SHEET_MARGIN)
    // Centrée dans la zone sûre : elle bascule autour du centre de l'écran.
    expect(SHEET.left + SHEET.width / 2).toBe(800)
    expect(SHEET.top + SHEET.height / 2).toBe(450)
  })

  it('bord usé : un contour fermé, stable, jamais hors de la feuille ni plus usé que permis', () => {
    const d = paperOutline(SHEET, 5)
    expect(d).toBe(paperOutline(SHEET, 5))
    expect(d).not.toBe(paperOutline(SHEET, 6))
    expect(d.startsWith('M')).toBe(true)
    expect(d.endsWith('Z')).toBe(true)
    const n = nums(d)
    for (let i = 0; i + 1 < n.length; i += 2) {
      const [x, y] = [n[i], n[i + 1]]
      expect(x).toBeGreaterThanOrEqual(SHEET.left)
      expect(x).toBeLessThanOrEqual(SHEET.left + SHEET.width)
      expect(y).toBeGreaterThanOrEqual(SHEET.top)
      expect(y).toBeLessThanOrEqual(SHEET.top + SHEET.height)
      // Chaque point reste près d'un bord (l'usure ne mange pas la carte).
      const toEdge = Math.min(x - SHEET.left, SHEET.left + SHEET.width - x, y - SHEET.top, SHEET.top + SHEET.height - y)
      expect(toEdge).toBeLessThanOrEqual(10)
    }
  })

  it('pliée en six : deux plis verticaux au tiers, un horizontal au milieu', () => {
    const folds = sheetFolds()
    expect(folds.filter((f) => f.axis === 'x')).toHaveLength(2)
    expect(folds.filter((f) => f.axis === 'y').map((f) => f.at)).toEqual([SHEET.top + SHEET.height / 2])
  })

  it('rose des vents : dans un coin, loin des nœuds et des chemins', () => {
    for (const [hero, seed, act] of CASES) {
      const { obstacles, paths } = sheetOf(hero, seed, act)
      const c = compassSpot(obstacles, paths)
      expect(c, `${hero} ${seed}`).not.toBeNull()
      if (!c) continue
      for (const o of obstacles) expect(Math.hypot(o.x - c.x, o.y - c.y)).toBeGreaterThan(clearance(o.kind) + COMPASS_R)
      for (const [a, b] of paths) expect(segmentDistance(c, a, b)).toBeGreaterThan(PATH_CLEARANCE + COMPASS_R)
    }
    // Aucun coin libre : pas de rose des vents.
    const everywhere: Obstacle[] = [
      { x: SHEET.left + 80, y: SHEET.top + 80, kind: 'boss' },
      { x: SHEET.left + SHEET.width - 80, y: SHEET.top + 80, kind: 'boss' },
      { x: SHEET.left + 80, y: SHEET.top + SHEET.height - 80, kind: 'boss' },
      { x: SHEET.left + SHEET.width - 80, y: SHEET.top + SHEET.height - 80, kind: 'boss' },
    ]
    expect(compassSpot(everywhere, [])).toBeNull()
  })

  it('décor : semé loin des nœuds, des chemins, de la rose des vents et du bord ; même carte, même décor', () => {
    for (const [hero, seed, act] of CASES) {
      const { run, obstacles, paths } = sheetOf(hero, seed, act)
      const compass = compassSpot(obstacles, paths)
      const s = textSeed(run.map.nodes.map((n) => n.id).join('|') + act)
      const scenery = mapScenery(obstacles, paths, act, s, compass)
      expect(scenery).toEqual(mapScenery(obstacles, paths, act, s, compass))
      expect(scenery.length, `${hero} ${seed}`).toBeGreaterThan(12)
      for (const g of scenery) {
        const reach = 16 * g.size
        for (const o of obstacles) expect(Math.hypot(o.x - g.x, o.y - g.y)).toBeGreaterThanOrEqual(clearance(o.kind) + reach)
        for (const [a, b] of paths) expect(segmentDistance(g, a, b)).toBeGreaterThanOrEqual(PATH_CLEARANCE + reach)
        if (compass) expect(Math.hypot(g.x - compass.x, g.y - compass.y)).toBeGreaterThan(COMPASS_R + reach)
        expect(g.x).toBeGreaterThan(SHEET.left + SHEET_MARGIN)
        expect(g.x).toBeLessThan(SHEET.left + SHEET.width - SHEET_MARGIN)
      }
    }
  })

  it('le paysage suit l’acte : ni roseaux ni tombes dans les terres oubliées, pas d’arbres au royaume des damnés', () => {
    const kinds = (act: Act) => {
      const all = new Set<string>()
      for (const [hero, seed] of [['sentinelle', 42], ['ombre', 9], ['heretique', 3]] as const) {
        const { run, obstacles, paths } = sheetOf(hero, seed, act)
        for (const g of mapScenery(obstacles, paths, act, textSeed(run.map.nodes.map((n) => n.id).join('|')), null)) all.add(g.kind)
      }
      return all
    }
    const one = kinds(1)
    expect(one.has('roseaux') || one.has('tombe')).toBe(false)
    expect(one.has('arbres')).toBe(true)
    expect(kinds(2).has('roseaux')).toBe(true)
    expect(kinds(3).has('arbres')).toBe(false)
  })

  it('cercle de plume : autour du point, un peu ovale, qui repasse sur son départ', () => {
    const c = { x: 500, y: 300 }
    const d = inkCircle(c, 30, 4)
    expect(d).toBe(inkCircle(c, 30, 4))
    const n = nums(d)
    for (let i = 0; i + 1 < n.length; i += 2) {
      const r = Math.hypot(n[i] - c.x, n[i + 1] - c.y)
      expect(r).toBeGreaterThan(20)
      expect(r).toBeLessThan(38)
    }
  })
})

describe('mise en scène de la carte', () => {
  it('durées à la vitesse du réglage, nulles en animations réduites', () => {
    expect(mapTiming(MAP_TIMING, 1, false)).toEqual(MAP_TIMING)
    expect(mapTiming(MAP_TIMING, 2, false).raise).toBe(MAP_TIMING.raise / 2)
    expect(mapTiming(MAP_TIMING, 1, true)).toEqual({ raiseDelay: 0, raise: 0, mark: 0, lower: 0 })
  })

  it('les durées sont celles des jetons', () => {
    expect(token('--map-raise-delay')).toBe(`${MAP_TIMING.raiseDelay}ms`)
    expect(token('--map-raise')).toBe(`${MAP_TIMING.raise}ms`)
    expect(token('--map-mark')).toBe(`${MAP_TIMING.mark}ms`)
    expect(token('--map-lower')).toBe(`${MAP_TIMING.lower}ms`)
  })
})
