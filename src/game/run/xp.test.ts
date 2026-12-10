import { beforeAll, describe, expect, it } from 'vitest'
import { RULES, xpToNext } from '../config'
import { setContent } from '../content'
import { FIXTURE } from './__fixtures__/content'
import { newRun } from './state'
import { gainXp, levelUpInfo, xpProgress } from './xp'

beforeAll(() => setContent(FIXTURE))

describe('gainXp et xpProgress', () => {
  it('monte de plusieurs niveaux en une fois et garde le reste', () => {
    const run = newRun('sentinelle', 1)
    gainXp(run, xpToNext(1) + xpToNext(2) + 4)
    expect(run.level).toBe(3)
    expect(run.xp).toBe(4)
    expect(run.pendingLevelUps).toBe(2)
    expect(xpProgress(run)).toEqual({ level: 3, xp: 4, toNext: xpToNext(3) })
  })

  it("monte d'un niveau pile au seuil", () => {
    const run = newRun('sentinelle', 1)
    gainXp(run, xpToNext(1))
    expect([run.level, run.xp, run.pendingLevelUps]).toEqual([2, 0, 1])
  })

  it('ne descend jamais sous 0 XP', () => {
    const run = newRun('sentinelle', 1)
    gainXp(run, -5)
    expect(run.xp).toBe(0)
    expect(run.treePoints).toBe(0)
  })
})

describe("points d'arbre", () => {
  it('chaque niveau gagné donne RULES.treePointsPerLevel points dans la run, au moment du niveau', () => {
    const run = newRun('sentinelle', 1)
    gainXp(run, xpToNext(1) - 1)
    expect(run.treePoints).toBe(0)
    gainXp(run, 1)
    expect(run.treePoints).toBe(RULES.treePointsPerLevel)
    gainXp(run, xpToNext(2) + xpToNext(3))
    expect(run.treePoints).toBe(3 * RULES.treePointsPerLevel)
    expect(run.level).toBe(4)
  })

  it("écran de montée : niveau atteint, niveaux gagnés et points qu'ils donnent", () => {
    expect(levelUpInfo({ level: 3, pendingLevelUps: 1 })).toEqual({ level: 3, levels: 1, points: RULES.treePointsPerLevel })
    expect(levelUpInfo({ level: 6, pendingLevelUps: 2 })).toEqual({ level: 6, levels: 2, points: 2 * RULES.treePointsPerLevel })
    expect(levelUpInfo({ level: 2, pendingLevelUps: 0 }).points).toBe(0)
  })
})
