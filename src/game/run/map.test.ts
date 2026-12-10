import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { seedState } from '../rng'
import type { ActMap, MapNode } from '../types'
import { FIXTURE } from './__fixtures__/content'
import { availableNodes, currentNode, generateMap, MIN_FIGHTS_PER_PATH, nodeById, SPECIAL_KINDS } from './map'
import { newRun } from './state'

beforeAll(() => setContent(FIXTURE))

const SEEDS = Array.from({ length: 220 }, (_, i) => i * 7919 + 3)
const ACTS = [1, 2, 3] as const
const ROWS = RULES.actFloors

interface Sample {
  seed: number
  act: 1 | 2 | 3
  map: ActMap
}
let cache: Sample[] | null = null
function samples(): Sample[] {
  cache ??= SEEDS.flatMap((seed) => ACTS.map((act) => ({ seed, act, map: generateMap({ rngState: seedState(seed) }, act) })))
  return cache
}

const col = (n: MapNode) => Math.floor(n.x * RULES.mapWidth)
const byId = (map: ActMap) => new Map(map.nodes.map((n) => [n.id, n]))
const edges = (map: ActMap) => map.nodes.flatMap((n) => n.next.map((id) => [n, byId(map).get(id)!] as const))

/** Vérifie une propriété sur toutes les cartes et signale la première graine fautive. */
function forAll(check: (s: Sample) => void) {
  for (const s of samples()) {
    try {
      check(s)
    } catch (err) {
      throw new Error(`graine ${s.seed}, acte ${s.act} : ${(err as Error).message}`, { cause: err })
    }
  }
}

describe('generateMap', () => {
  it('a RULES.actFloors rangées, toutes occupées, et part de RULES.mapPaths colonnes distinctes', () => {
    forAll(({ map }) => {
      expect(map.rows).toBe(ROWS)
      for (let r = 0; r < ROWS; r++) expect(map.nodes.some((n) => n.row === r)).toBe(true)
      expect(map.nodes.every((n) => n.row >= 0 && n.row < ROWS)).toBe(true)
      const first = map.nodes.filter((n) => n.row === 0)
      expect(first).toHaveLength(RULES.mapPaths)
      expect(new Set(first.map(col)).size).toBe(RULES.mapPaths)
      expect(new Set(map.nodes.map((n) => n.id)).size).toBe(map.nodes.length)
    })
  })

  it("a un boss unique sur la dernière rangée, relié à toute l'avant-dernière rangée", () => {
    forAll(({ map }) => {
      const bosses = map.nodes.filter((n) => n.kind === 'boss')
      expect(bosses).toHaveLength(1)
      const boss = bosses[0]
      expect(boss.row).toBe(ROWS - 1)
      expect(map.nodes.filter((n) => n.row === ROWS - 1)).toEqual([boss])
      expect(boss.next).toEqual([])
      for (const n of map.nodes) {
        if (n.row === ROWS - 2) expect(n.next).toEqual([boss.id])
        else expect(n.next).not.toContain(boss.id)
      }
    })
  })

  it("relie chaque nœud à la rangée suivante en montant d'une colonne au plus", () => {
    forAll(({ map }) => {
      for (const n of map.nodes) if (n.row < ROWS - 1) expect(n.next.length).toBeGreaterThan(0)
      for (const [from, to] of edges(map)) {
        expect(to).toBeDefined()
        expect(to.row).toBe(from.row + 1)
        if (to.kind !== 'boss') expect(Math.abs(col(to) - col(from))).toBeLessThanOrEqual(1)
      }
    })
  })

  it('impose les types des rangées 0, 3, avant-dernière et dernière', () => {
    forAll(({ map }) => {
      for (const n of map.nodes) {
        if (n.row === 0) expect(n.kind).toBe('combat')
        if (n.row === 3) expect(n.kind).toBe('tresor')
        if (n.row === ROWS - 2) expect(n.kind).toBe('repos')
        if (n.row === ROWS - 1) expect(n.kind).toBe('boss')
        if (n.kind === 'tresor') expect(n.row).toBe(3)
      }
    })
  })

  it("n'a ni élite, ni marchand, ni repos avant la rangée 2", () => {
    forAll(({ map }) => {
      for (const n of map.nodes.filter((n) => n.row < 2)) expect(['combat', 'evenement']).toContain(n.kind)
    })
  })

  it("n'enchaîne jamais deux nœuds spéciaux identiques", () => {
    forAll(({ map }) => {
      for (const [from, to] of edges(map)) {
        if (SPECIAL_KINDS.includes(from.kind)) expect(to.kind).not.toBe(from.kind)
      }
    })
  })

  it(`compte au moins ${MIN_FIGHTS_PER_PATH} combats (combat ou élite) sur tout chemin vers le boss (300 graines)`, () => {
    expect(MIN_FIGHTS_PER_PATH).toBe(3)
    let routes = 0
    for (let seed = 0; seed < 300; seed++) {
      for (const act of ACTS) {
        const map = generateMap({ rngState: seedState(seed * 104729 + 11) }, act)
        const nodes = byId(map)
        const walk = (n: MapNode, fights: number): void => {
          const total = fights + (n.kind === 'combat' || n.kind === 'elite' ? 1 : 0)
          if (n.kind === 'boss') {
            routes++
            expect(total, `graine ${seed}, acte ${act}`).toBeGreaterThanOrEqual(MIN_FIGHTS_PER_PATH)
            return
          }
          for (const id of n.next) walk(nodes.get(id)!, total)
        }
        for (const n of map.nodes.filter((x) => x.row === 0)) walk(n, 0)
        expect(map.nodes.some((n) => n.kind === 'marchand')).toBe(true)
      }
    }
    expect(routes).toBeGreaterThan(900 * RULES.mapPaths)
  })

  it('garde de vrais embranchements (2 000 graines par acte)', () => {
    // Constat 2 : l'ancien tracé réduisait une rangée intermédiaire à un seul nœud dans environ la moitié des cartes.
    const N = 2000
    for (const act of ACTS) {
      let singleRow = 0
      let deadStart = 0
      let flatThird = 0
      for (let seed = 1; seed <= N; seed++) {
        const map = generateMap({ rngState: seedState(seed * 31 + act) }, act)
        const ids = byId(map)
        const row = (r: number) => map.nodes.filter((n) => n.row === r)
        // Rangées 1 à celle qui précède le repos.
        if (Array.from({ length: ROWS - 3 }, (_, i) => row(i + 1).length).some((k) => k < 2)) singleRow++
        const noChoice = (n: MapNode): boolean => n.row >= ROWS - 2 || (n.next.length === 1 && noChoice(ids.get(n.next[0])!))
        if (row(1).some(noChoice)) deadStart++
        const branchIn = (a: number, b: number) => map.nodes.some((n) => n.row >= a && n.row <= b && n.next.length > 1)
        if (!branchIn(0, 1) || !branchIn(2, 3) || !branchIn(4, ROWS - 3)) flatThird++
        const routes = new Map<string, number>()
        const count = (n: MapNode): number => {
          if (n.kind === 'boss') return 1
          if (!routes.has(n.id)) routes.set(n.id, n.next.reduce((s, id) => s + count(ids.get(id)!), 0))
          return routes.get(n.id)!
        }
        const total = row(0).reduce((s, n) => s + count(n), 0)
        expect(total, `graine ${seed}, acte ${act}`).toBeGreaterThanOrEqual(2)
      }
      expect(singleRow / N, `acte ${act} : rangée à un nœud`).toBeLessThanOrEqual(0.05)
      expect(deadStart / N, `acte ${act} : départ sans choix`).toBeLessThanOrEqual(0.05)
      expect(flatThird / N, `acte ${act} : tiers sans embranchement`).toBeLessThanOrEqual(0.05)
    }
  })

  it('ne réduit plus la graine du constat 2 à une file unique', () => {
    const run = newRun('sentinelle', 357722389)
    for (let r = 1; r <= ROWS - 3; r++) expect(run.map.nodes.filter((n) => n.row === r).length).toBeGreaterThanOrEqual(2)
    expect(run.map.nodes.filter((n) => n.row > 0 && n.row < ROWS - 2 && n.next.length > 1).length).toBeGreaterThanOrEqual(2)
  })

  it('contient au moins un marchand', () => {
    forAll(({ map }) => expect(map.nodes.some((n) => n.kind === 'marchand')).toBe(true))
  })

  it('rend chaque nœud atteignable depuis la rangée 0 et menant au boss', () => {
    forAll(({ map }) => {
      const ids = byId(map)
      const reached = new Set(map.nodes.filter((n) => n.row === 0).map((n) => n.id))
      const queue = [...reached]
      while (queue.length) {
        for (const id of ids.get(queue.shift()!)!.next) {
          if (!reached.has(id)) {
            reached.add(id)
            queue.push(id)
          }
        }
      }
      expect(reached.size).toBe(map.nodes.length)
      const boss = map.nodes.find((n) => n.kind === 'boss')!
      const leadsToBoss = (n: MapNode): boolean => n === boss || n.next.some((id) => leadsToBoss(ids.get(id)!))
      for (const n of map.nodes) expect(leadsToBoss(n)).toBe(true)
    })
  })

  it("n'a aucune arête qui en croise une autre", () => {
    forAll(({ map }) => {
      const all = edges(map)
      for (const [a, b] of all) {
        for (const [c, d] of all) {
          if (a.row !== c.row) continue
          const crosses = (col(a) < col(c) && col(b) > col(d)) || (col(a) > col(c) && col(b) < col(d))
          expect(crosses, `${a.id}→${b.id} croise ${c.id}→${d.id}`).toBe(false)
        }
      }
    })
  })

  it('place chaque nœud dans sa colonne, avec un léger décalage', () => {
    forAll(({ map }) => {
      for (const n of map.nodes) {
        expect(n.x).toBeGreaterThan(0)
        expect(n.x).toBeLessThan(1)
      }
      const rowNodes = map.nodes.filter((n) => n.row === 1).sort((p, q) => p.x - q.x)
      for (let i = 1; i < rowNodes.length; i++) expect(col(rowNodes[i])).toBeGreaterThan(col(rowNodes[i - 1]))
    })
    const offsets = samples().flatMap(({ map }) =>
      map.nodes.filter((n) => n.kind !== 'boss').map((n) => n.x - (col(n) + 0.5) / RULES.mapWidth),
    )
    expect(new Set(offsets.map((o) => o.toFixed(3))).size).toBeGreaterThan(10)
  })

  it("donne aux combats un lieu et une rencontre de l'acte et du bon type", () => {
    forAll(({ act, map }) => {
      const places = FIXTURE.acts.find((a) => a.id === act)!.places
      for (const n of map.nodes) {
        if (n.kind === 'combat' || n.kind === 'elite' || n.kind === 'boss') {
          expect(places).toContain(n.placeId)
          const enc = FIXTURE.encounters.find((e) => e.id === n.encounterId)
          expect(enc?.act).toBe(act)
          expect(enc?.kind).toBe(n.kind)
          expect(n.eventId).toBeUndefined()
        } else {
          expect(n.placeId).toBeUndefined()
          expect(n.encounterId).toBeUndefined()
        }
      }
    })
  })

  it('évite la rencontre du nœud parent', () => {
    // La fixture a 4 rencontres de combat par acte et un nœud a au plus 3 parents : c'est toujours possible.
    forAll(({ map }) => {
      for (const [from, to] of edges(map)) {
        if (from.encounterId && to.encounterId) expect(to.encounterId).not.toBe(from.encounterId)
      }
    })
  })

  it("donne aux événements un événement de l'acte, sans répétition tant que possible", () => {
    forAll(({ act, map }) => {
      const actEvents = Object.values(FIXTURE.events).filter((e) => e.acts.includes(act)).map((e) => e.id)
      const eventNodes = map.nodes.filter((n) => n.kind === 'evenement')
      for (const n of eventNodes) expect(actEvents).toContain(n.eventId)
      for (const n of map.nodes) if (n.kind !== 'evenement') expect(n.eventId).toBeUndefined()
      const distinct = new Set(eventNodes.map((n) => n.eventId)).size
      expect(distinct).toBe(Math.min(eventNodes.length, actEvents.length))
    })
  })

  it('utilise tous les types de nœuds sur l’ensemble des graines', () => {
    const kinds = new Set(samples().flatMap(({ map }) => map.nodes.map((n) => n.kind)))
    expect([...kinds].sort()).toEqual(['boss', 'combat', 'elite', 'evenement', 'marchand', 'repos', 'tresor'])
  })

  it('est déterministe pour une graine et fait avancer le rng', () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const a = { rngState: seedState(seed) }
      const b = { rngState: seedState(seed) }
      expect(generateMap(a, 2)).toEqual(generateMap(b, 2))
      expect(a.rngState).toBe(b.rngState)
      expect(a.rngState).not.toBe(seedState(seed))
    }
    const distinct = new Set(SEEDS.slice(0, 30).map((s) => JSON.stringify(generateMap({ rngState: seedState(s) }, 1))))
    expect(distinct.size).toBeGreaterThan(25)
  })

  it("préfixe les identifiants par l'acte", () => {
    forAll(({ act, map }) => {
      for (const n of map.nodes) expect(n.id.startsWith(`a${act}-`)).toBe(true)
    })
  })
})

describe('availableNodes', () => {
  it("propose la rangée 0 avant le premier choix, puis les successeurs du nœud courant", () => {
    const run = newRun('sentinelle', 9)
    const first = run.map.nodes.filter((n) => n.row === 0).map((n) => n.id)
    expect(availableNodes(run)).toEqual(first)
    expect(currentNode(run)).toBeUndefined()
    run.nodeId = first[0]
    expect(currentNode(run)?.id).toBe(first[0])
    expect(availableNodes(run)).toEqual(nodeById(run.map, first[0])!.next)
    const boss = run.map.nodes.find((n) => n.kind === 'boss')!
    run.nodeId = boss.id
    expect(availableNodes(run)).toEqual([])
  })

  it('renvoie une copie', () => {
    const run = newRun('sentinelle', 9)
    run.nodeId = run.map.nodes[0].id
    availableNodes(run).push('intrus')
    expect(run.map.nodes[0].next).not.toContain('intrus')
  })
})
