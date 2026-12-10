import { beforeAll, describe, expect, it } from 'vitest'
import { setContent } from '../content'
import { FIXTURE } from './__fixtures__/content'
import { buildSources, playerHealPct, xpPctAll } from './sources'
import { newRun } from './state'

beforeAll(() => setContent(FIXTURE))

describe('buildSources', () => {
  it('commence par le passif du héros', () => {
    const sources = buildSources(newRun('sentinelle', 1))
    expect(sources).toEqual([
      {
        id: 'hero:sentinelle',
        name: 'Rempart',
        origin: 'hero',
        modifiers: [],
        triggers: [{ on: 'combatStart', effects: [{ kind: 'block', amount: 4 }] }],
      },
    ])
    expect(sources[0].triggers).not.toBe(FIXTURE.heroes.sentinelle.passive.triggers)
  })

  it("crée une source par cumul d'amélioration passive, aucune pour les transformations et les stats", () => {
    const run = newRun('sentinelle', 1)
    run.upgrades = ['peau-dure', 'vigueur', 'peau-dure', 'frappe-embrasee', 'erudit', 'peau-dure']
    const ups = buildSources(run).filter((s) => s.origin === 'upgrade')
    expect(ups.map((s) => s.id)).toEqual(['upgrade:peau-dure:1', 'upgrade:peau-dure:2', 'upgrade:erudit:1', 'upgrade:peau-dure:3'])
    expect(ups[0]).toEqual({
      id: 'upgrade:peau-dure:1',
      name: 'Peau dure',
      origin: 'upgrade',
      modifiers: [],
      triggers: FIXTURE.upgrades['peau-dure'].triggers,
    })
  })

  it('crée une source par relique', () => {
    const run = newRun('ombre', 1)
    run.relics = ['amulette', 'bourse', 'orbe']
    const relics = buildSources(run).filter((s) => s.origin === 'relic')
    expect(relics.map((s) => s.id)).toEqual(['relic:amulette', 'relic:bourse', 'relic:orbe'])
    expect(relics[0].modifiers).toEqual([{ kind: 'healPct', pct: 50 }])
    expect(relics[1]).toMatchObject({ name: 'Bourse', modifiers: [], triggers: [] })
  })

  it('ignore les identifiants inconnus', () => {
    const run = newRun('ombre', 1)
    run.upgrades = ['inconnue']
    run.relics = ['fantome']
    expect(buildSources(run).map((s) => s.origin)).toEqual(['hero'])
  })
})

describe('sommes de modificateurs', () => {
  it("additionne l'XP 'all' du héros, des améliorations et des reliques", () => {
    const run = newRun('ombre', 1)
    expect(xpPctAll(run)).toBe(50)
    run.upgrades = ['erudit']
    run.relics = ['grimoire']
    expect(xpPctAll(run)).toBe(175)
    expect(xpPctAll(newRun('sentinelle', 1))).toBe(0)
  })

  it('additionne les bonus de soin du joueur', () => {
    const run = newRun('sentinelle', 1)
    expect(playerHealPct(run)).toBe(0)
    run.relics = ['amulette']
    expect(playerHealPct(run)).toBe(50)
  })
})

describe("sources de l'arbre", () => {
  it('une source tree:<id> par nœud en vigueur qui porte un passif, entre les anciennes améliorations et les reliques', () => {
    const run = newRun('sentinelle', 1)
    run.upgrades = ['erudit']
    run.relics = ['amulette']
    run.tree = ['t-boss', 't-peau', 't-or']
    expect(buildSources(run, 'boss').map((s) => s.id)).toEqual(['hero:sentinelle', 'upgrade:erudit:1', 'tree:t-boss', 'relic:amulette'])
    expect(buildSources(run, 'boss')[2]).toEqual({
      id: 'tree:t-boss',
      name: 'Boss',
      origin: 'tree',
      modifiers: [{ kind: 'damageBonus', amount: 1 }],
      triggers: [],
    })
  })

  it("combatKinds : présent dans les combats de cette sorte, absent des autres et des sommes hors combat", () => {
    const run = newRun('sentinelle', 1)
    run.tree = ['t-boss']
    expect(buildSources(run, 'boss').some((s) => s.id === 'tree:t-boss')).toBe(true)
    expect(buildSources(run, 'combat').some((s) => s.id === 'tree:t-boss')).toBe(false)
    expect(buildSources(run, 'elite').some((s) => s.id === 'tree:t-boss')).toBe(false)
    expect(buildSources(run).some((s) => s.id === 'tree:t-boss')).toBe(false)
  })

  it('version du héros de la run, nœuds inconnus ignorés', () => {
    const run = newRun('ombre', 1)
    run.tree = ['t-arme', 'inconnu']
    expect(buildSources(run, 'combat').map((s) => s.origin)).toEqual(['hero'])
  })
})
