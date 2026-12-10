// Les scénarios de reducer.test.ts qui dépendent du moteur, rejoués avec le VRAI moteur (contenu de test de la run).
import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { endTurn, livingEnemies, playCard } from '../engine'
import { applyCombatMove, chooseCombatMove, playRun } from '../sim/bot'
import type { CombatState, RunState } from '../types'
import { FIXTURE } from './__fixtures__/content'
import { accept, craft, enterFight } from './__fixtures__/runs'
import { resolvedDeck } from './index'
import { buildSources } from './sources'

beforeAll(() => setContent(FIXTURE))

/** Joue le combat en cours avec le vrai moteur jusqu'à sa fin (bot, ou fins de tour seules), en poussant chaque état dans la run. */
function fightOut(run: RunState, passive = false): RunState {
  let combat: CombatState = run.combat!
  for (let i = 0; i < 500 && (combat.phase === 'player' || combat.phase === 'enemy'); i++) {
    combat = passive ? endTurn(combat).state : applyCombatMove(combat, chooseCombatMove(combat)).state
    run = accept(run, { type: 'combatUpdate', combat })
  }
  expect(['won', 'lost']).toContain(combat.phase)
  return run
}

describe('run et vrai moteur', () => {
  it('selectNode crée un vrai combat avec le deck, les PV et les passifs de la run', () => {
    const run = craft('combat', { encounterId: 'e1-combat-3', placeId: 'ruines' })
    run.relics = ['amulette']
    run.upgrades = ['peau-dure']
    const next = accept(run, { type: 'selectNode', nodeId: 'a' })
    const combat = next.combat!
    expect(next.screen).toBe('combat')
    expect(combat.phase).toBe('player')
    expect(combat.turn).toBe(1)
    expect(combat.kind).toBe('combat')
    expect(combat.placeId).toBe('ruines')
    expect(combat.player).toMatchObject({ hp: 80, maxHp: 80, heroId: 'sentinelle' })
    expect(combat.energy).toBe(RULES.baseEnergy)
    expect(combat.enemies.map((e) => e.defId)).toEqual(['rat', 'rat'])
    expect(combat.enemies.every((e) => e.intent)).toBe(true)
    expect(combat.hand).toHaveLength(RULES.handSize)
    const uids = [...combat.hand, ...combat.drawPile].map((c) => c.uid).sort()
    expect(uids).toEqual(run.deck.map((c) => c.uid).sort())
    expect(combat.sources.map((s) => s.id)).toEqual([...buildSources(run).map((s) => s.id), 'place:ruines:0'])
    expect(combat).toMatchObject({ act: run.act, luck: 0, powers: [] })
  })

  it("victoire : PV de fin de combat, statistiques et XP du vrai combat, écran 'reward'", () => {
    const run = fightOut(enterFight('combat'))
    const combat = run.combat!
    expect(combat.phase).toBe('won')
    const done = accept(run, { type: 'combatFinish' })
    expect(done.screen).toBe('reward')
    expect(done.hp).toBe(Math.max(1, combat.player.hp))
    expect(done.reward!.xp).toBe(combat.xpEarned + RULES.xpPerVictory.combat)
    expect(done.stats).toMatchObject({
      combatsWon: 1,
      damageDealt: combat.stats.damageDealt,
      damageTaken: combat.stats.damageTaken,
      cardsPlayed: combat.stats.cardsPlayed,
    })
    expect(combat.stats.damageDealt).toBeGreaterThan(0)
  })

  it("défaite : écran 'defeat' quand le héros tombe à 0 PV", () => {
    const run = fightOut(enterFight('elite'), true)
    expect(run.combat!.phase).toBe('lost')
    const done = accept(run, { type: 'combatFinish' })
    expect(done.screen).toBe('defeat')
    expect(done.hp).toBe(0)
  })

  it('un combat de boss gagné termine l’acte', () => {
    const run = fightOut(enterFight('boss'))
    expect(run.combat!.phase).toBe('won')
    const reward = accept(run, { type: 'combatFinish' })
    expect(reward.stats.bossesWon).toBe(1)
    let next = accept(reward, { type: 'pickCardReward', cardId: null })
    while (next.screen === 'levelup') next = accept(next, { type: 'closeLevelUp' })
    expect(next.screen).toBe('actComplete')
  })

  it('une carte jouée et une fin de tour ne modifient pas la run', () => {
    const run = enterFight('combat')
    const snapshot = structuredClone(run)
    const combat = run.combat!
    const card = combat.hand[0]
    playCard(combat, card.uid, livingEnemies(combat)[0]?.uid)
    endTurn(combat)
    expect(run).toStrictEqual(snapshot)
  })

  it('resolvedDeck applique la forge et la transformation avec le vrai resolveCard', () => {
    const run = craft('combat')
    run.deck[0] = { ...run.deck[0], mod: 'embrasee' }
    run.deck[4] = { ...run.deck[4], upgraded: true }
    const deck = resolvedDeck(run)
    expect(deck[0]).toMatchObject({ defId: 'frappe', element: 'feu', modId: 'embrasee', modName: 'embrasée' })
    expect(deck[0].effects[0]).toMatchObject({ kind: 'damage', amount: 8 })
    expect(deck[4]).toMatchObject({ defId: 'parade', upgraded: true })
    expect(deck[4].effects[0]).toMatchObject({ kind: 'block', amount: 8 })
  })

  it('partie complète : le bot finit toujours la run, sans blocage', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const report = playRun(seed % 2 ? 'sentinelle' : 'ombre', seed)
      expect(['victory', 'defeat']).toContain(report.result)
      expect(report.combats.every((c) => !c.timeout)).toBe(true)
    }
  })
})
