// PV de la run (REGLES §7.14) : hpLost et baseMaxHp sont la vérité, hp et maxHp en sont dérivés (syncRun).
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { createCombat } from '../engine'
import { FIXTURE } from './__fixtures__/content'
import { accept, endCombat, enterFight, setHp } from './__fixtures__/runs'
import { actHealAmount, changeMaxHp, healRun, loseRunHp, newRun, syncRun } from './state'

vi.mock('../engine', async (importOriginal) => {
  const fake = await import('./__fixtures__/engine')
  const actual = await importOriginal<typeof import('../engine')>()
  return { ...actual, createCombat: vi.fn(fake.fakeCreateCombat), resolveCard: vi.fn(fake.fakeResolveCard) }
})

beforeAll(() => setContent(FIXTURE))

describe('modèle des PV perdus', () => {
  it('PV max = PV max de base + arbre ; PV = PV max − PV perdus, entre 1 et PV max (0 sur la défaite)', () => {
    const run = newRun('sentinelle', 1, { tree: ['t-peau'] })
    expect([run.hp, run.maxHp, run.baseMaxHp, run.hpLost]).toEqual([85, 85, 80, 0])
    run.hpLost = 30
    syncRun(run)
    expect([run.hp, run.maxHp]).toEqual([55, 85])
    run.hpLost = 500
    syncRun(run)
    expect(run.hp).toBe(1)
    run.screen = 'defeat'
    syncRun(run)
    expect(run.hp).toBe(0)
  })

  it('un nœud de PV max relève aussi les PV actuels, un oubli les retire ; l’excédent de PV perdus reste', () => {
    const run = setHp(newRun('sentinelle', 1), 79)
    run.tree = ['t-peau']
    syncRun(run)
    expect([run.hp, run.maxHp]).toEqual([84, 85])
    run.tree = []
    syncRun(run)
    expect([run.hp, run.maxHp]).toEqual([79, 80])
    // PV max réduits sous les PV perdus : PV affichés à 1, PV perdus intacts, rendus tels quels avec le nœud.
    run.hpLost = 82
    syncRun(run)
    expect(run.hp).toBe(1)
    run.tree = ['t-peau']
    syncRun(run)
    expect([run.hp, run.hpLost]).toEqual([3, 82])
  })

  it('soin hors combat : retiré des PV perdus, jamais au-delà ; perte hors combat : jamais mortelle', () => {
    const run = setHp(newRun('sentinelle', 1), 50)
    expect(healRun(run, 12)).toBe(12)
    expect([run.hp, run.hpLost]).toEqual([62, 18])
    expect(healRun(run, 100)).toBe(18)
    expect([run.hp, run.hpLost]).toEqual([80, 0])
    loseRunHp(run, 30)
    expect([run.hp, run.hpLost]).toEqual([50, 30])
    loseRunHp(run, 500)
    expect([run.hp, run.hpLost]).toEqual([1, 79])
    // Déjà au-delà (oubli) : une perte n'ajoute rien, ne retire rien.
    run.hpLost = 90
    loseRunHp(run, 5)
    expect(run.hpLost).toBe(90)
  })

  it('perte hors combat plafonnée sur les PV max sans l’arbre : la même, nœud de PV max en vigueur ou non', () => {
    // Avec le nœud (+5) : la perte laisse 1 PV plus ceux de l'arbre ; sans lui, 1 PV ; les PV perdus sont les mêmes.
    const kept = newRun('sentinelle', 1, { tree: ['t-peau'] })
    kept.hpLost = 70
    loseRunHp(kept, 15)
    expect([kept.hp, kept.maxHp, kept.hpLost]).toEqual([6, 85, 79])
    const forgot = newRun('sentinelle', 1)
    forgot.hpLost = 70
    loseRunHp(forgot, 15)
    expect([forgot.hp, forgot.hpLost]).toEqual([1, 79])
    // Racheter le nœud après la perte redonne exactement l'état du chemin où il était gardé.
    forgot.tree = ['t-peau']
    syncRun(forgot)
    expect([forgot.hp, forgot.maxHp, forgot.hpLost]).toEqual([kept.hp, kept.maxHp, kept.hpLost])
  })

  it('PV max de base : un gain relève les PV, une perte ne touche pas des PV qui tiennent (plancher 1)', () => {
    const run = setHp(newRun('sentinelle', 1), 50)
    changeMaxHp(run, 5)
    expect([run.hp, run.maxHp, run.baseMaxHp, run.hpLost]).toEqual([55, 85, 85, 30])
    changeMaxHp(run, -10)
    expect([run.hp, run.maxHp, run.hpLost]).toEqual([55, 75, 20])
    const full = newRun('sentinelle', 1)
    changeMaxHp(full, -10)
    expect([full.hp, full.maxHp, full.hpLost]).toEqual([70, 70, 0])
    changeMaxHp(full, -500)
    expect([full.baseMaxHp, full.maxHp, full.hp]).toEqual([1, 1, 1])
  })

  it('fin de combat : PV perdus += PV au départ − PV à la fin ; les PV du combat viennent des PV dérivés', () => {
    const fight = enterFight('combat')
    expect(vi.mocked(createCombat).mock.calls.at(-1)![0]).toMatchObject({ hp: 80, maxHp: 80 })
    const won = endCombat(fight, { hp: 61 })
    expect([won.hp, won.hpLost]).toEqual([61, 19])
    const lost = endCombat(enterFight('combat'), { phase: 'lost', hp: 0 })
    expect([lost.hp, lost.hpLost, lost.screen]).toEqual([0, 80, 'defeat'])
    // Un combat qui soigne au-delà des PV du départ rend des PV perdus (plancher 0).
    const hurt = setHp(enterFight('combat'), 40)
    hurt.combat!.player.hp = 40
    expect(endCombat(hurt, { hp: 70 }).hpLost).toBe(10)
  })

  it('changement d’acte : RULES.actHealMissingPct % des PV perdus', () => {
    expect(actHealAmount({ hp: 20, maxHp: 80 })).toBe(Math.floor((60 * RULES.actHealMissingPct) / 100))
    // PV perdus au-delà des PV max (oubli d'un nœud de PV max) : le soin se calcule sur hpLost, pas sur hp.
    expect(actHealAmount({ hp: 1, maxHp: 80, hpLost: 100 })).toBe(Math.floor((100 * RULES.actHealMissingPct) / 100))
    const boss = enterFight('boss')
    boss.level = 5
    const done = accept(endCombat(boss, { hp: 40 }), { type: 'pickCardReward', cardId: null })
    const next = accept(done, { type: 'nextAct' })
    expect(next.hpLost).toBe(40 - Math.floor((40 * RULES.actHealMissingPct) / 100))
    expect(next.hp).toBe(80 - next.hpLost)
  })
})
