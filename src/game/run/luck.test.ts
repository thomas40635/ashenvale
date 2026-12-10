// Chance hors combat (REGLES §7.13), avec le vrai contenu : Chance de la run, cartes proposées, reliques, marchand,
// paris des événements. À Chance 0, aucun tirage : le jeu sans Chance est reproduit à l'identique.
import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { CONTENT } from '../data'
import { seedState } from '../rng'
import type { RunState } from '../types'
import { accept, node } from './__fixtures__/runs'
import { eventChoiceFace, eventChoiceGamble, eventChoiceLabel } from './events'
import { luckWeights, relicWeight, runLuck } from './luck'
import { CARD_RARITY_WEIGHTS, rollCardChoices, rollRelic } from './rewards'
import { generateShop } from './shop'
import { newRun, syncRun } from './state'

beforeAll(() => setContent(CONTENT))

/** Run sur l'événement donné (nœud 'a'). */
function atEvent(eventId: string, run: RunState = newRun('sentinelle', 42)): RunState {
  run.map = { act: 1, rows: 2, nodes: [node('a', 0, 'evenement', ['boss'], { eventId }), node('boss', 1, 'boss', [], { encounterId: 'a1-necromancien' })] }
  return accept(run, { type: 'selectNode', nodeId: 'a' })
}

describe('Chance de la run', () => {
  it('base du héros + Chance gagnée en route + arbre en vigueur + reliques, bornée à 10', () => {
    expect(runLuck(newRun('sentinelle', 1))).toBe(0)
    expect(runLuck(newRun('ombre', 1))).toBe(2)
    const run = newRun('traqueuse', 1)
    run.luck = 2
    run.relics = ['de-pipe', 'as-de-trefle']
    expect(runLuck(run)).toBe(1 + 2 + 1 + 2)
    run.tree = ['chance-trefle']
    expect(runLuck(run)).toBe(7)
    run.luck = 10
    expect(runLuck(run)).toBe(RULES.maxLuck)
  })

  it('issue « luck » (Fontaine claire) : Chance permanente de la run, bornée', () => {
    const run = atEvent('fontaine')
    run.gold = 100
    const wished = accept(run, { type: 'eventChoice', index: 0 })
    expect(wished.luck).toBe(1)
    expect(wished.gold).toBe(75)
    expect(runLuck(wished)).toBe(1)
    const full = atEvent('fontaine')
    full.luck = RULES.maxLuck
    full.gold = 100
    expect(accept(full, { type: 'eventChoice', index: 0 }).luck).toBe(RULES.maxLuck)
  })
})

describe('cartes proposées', () => {
  it('poids relevés : rare × (1 + 5 × Chance / 100), légendaire × (1 + 12 × Chance / 100), commune inchangée', () => {
    expect(luckWeights(CARD_RARITY_WEIGHTS.combat, 0)).toBe(CARD_RARITY_WEIGHTS.combat)
    expect(luckWeights(CARD_RARITY_WEIGHTS.combat, 10)).toEqual({ commune: 65, rare: 45, legendaire: 11 })
    expect(luckWeights(CARD_RARITY_WEIGHTS.boss, 5).commune).toBe(0)
  })

  it('à Chance 0, aucun tirage : mêmes cartes et même état du générateur qu’avant la Chance', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const a = { rngState: seedState(seed) }
      const b = { rngState: seedState(seed) }
      const zero = rollCardChoices(a, 'ombre', 'combat', { luck: 0 })
      const none = rollCardChoices(b, 'ombre', 'combat')
      expect(zero).toEqual(none)
      expect(zero.lucky).toBe(false)
      expect(zero.cards).toHaveLength(3)
      expect(a.rngState).toBe(b.rngState)
    }
  })

  it('coup de chance : une 4e carte (lucky), environ Chance × 4 % des fois, jamais une 5e', () => {
    let lucky = 0
    const N = 2000
    for (let seed = 1; seed <= N; seed++) {
      const r = rollCardChoices({ rngState: seedState(seed) }, 'heretique', 'combat', { luck: 10 })
      expect(r.cards.length).toBe(r.lucky ? 4 : 3)
      expect(new Set(r.cards).size).toBe(r.cards.length)
      if (r.lucky) lucky++
    }
    expect(lucky / N).toBeGreaterThan(0.35)
    expect(lucky / N).toBeLessThan(0.45)
  })

  it('Chance du butin : celle du combat (lieu compris) ; la 4e carte est notée dans la récompense', () => {
    let seen = false
    for (let seed = 1; seed <= 60 && !seen; seed++) {
      const run = newRun('ombre', seed)
      run.luck = 8
      run.map = { act: 1, rows: 2, nodes: [node('a', 0, 'combat', ['boss'], { encounterId: 'a1-rats' }), node('boss', 1, 'boss', [], { encounterId: 'a1-necromancien' })] }
      const fight = accept(run, { type: 'selectNode', nodeId: 'a' })
      const combat = { ...fight.combat!, phase: 'won' as const }
      const done = accept(accept(fight, { type: 'combatUpdate', combat }), { type: 'combatFinish' })
      expect(done.reward!.cardChoices.length).toBe(done.reward!.lucky ? 4 : 3)
      if (done.reward!.lucky) seen = true
    }
    expect(seen).toBe(true)
  })
})

describe('reliques', () => {
  it('une rare pèse 1 + 5 × Chance / 100 ; à Chance 0, le tirage uniforme d’avant', () => {
    expect(relicWeight('commune', 10)).toBe(1)
    expect(relicWeight('rare', 10)).toBe(1.5)
    expect(relicWeight('boss', 10)).toBe(1)
    for (let seed = 1; seed <= 100; seed++) {
      const a = { rngState: seedState(seed) }
      const b = { rngState: seedState(seed) }
      expect(rollRelic(a, [], ['commune', 'rare'], 0)).toBe(rollRelic(b, [], ['commune', 'rare']))
      expect(a.rngState).toBe(b.rngState)
    }
    const share = (luck: number) => {
      let rare = 0
      for (let seed = 1; seed <= 3000; seed++) {
        const id = rollRelic({ rngState: seedState(seed) }, [], ['commune', 'rare'], luck)!
        if (CONTENT.relics[id].rarity === 'rare') rare++
      }
      return rare / 3000
    }
    expect(share(10)).toBeGreaterThan(share(0) + 0.04)
  })
})

describe('marchand', () => {
  it('bonne affaire : à Chance 0 jamais ; sinon une carte au hasard à moitié prix, notée lucky', () => {
    for (let seed = 1; seed <= 50; seed++) expect(generateShop(newRun('sentinelle', seed)).cards.some((c) => c.lucky)).toBe(false)
    let bargains = 0
    for (let seed = 1; seed <= 400; seed++) {
      const run = newRun('sentinelle', seed)
      run.luck = 10
      const shop = generateShop(run)
      const lucky = shop.cards.filter((c) => c.lucky)
      expect(lucky.length).toBeLessThanOrEqual(1)
      if (lucky.length) {
        bargains++
        const rarity = CONTENT.cards[lucky[0].cardId].rarity
        const base = rarity === 'base' ? RULES.prices.commune : RULES.prices[rarity]
        expect(lucky[0].price).toBeLessThanOrEqual(Math.round(base * 1.1 * 0.5) + 1)
      }
    }
    expect(bargains / 400).toBeGreaterThan(0.33)
    expect(bargains / 400).toBeLessThan(0.47)
  })
})

describe('paris des événements', () => {
  it('cartes de choix : pourcentage effectif sur les lignes du pari, relevé de 2 points par point de Chance, plafond 90', () => {
    const run = newRun('sentinelle', 1)
    expect(eventChoiceFace(run, 'puits', 0)).toEqual([
      { kind: 'gain', text: '+70 or', pct: 50 },
      { kind: 'risque', text: '−8 PV', pct: 50 },
    ])
    expect(eventChoiceGamble(run, 'puits', 0)).toEqual({ base: 50, pct: 50 })
    expect(eventChoiceGamble(run, 'puits', 1)).toBeNull()
    run.luck = 3
    expect(eventChoiceFace(run, 'puits', 0).map((r) => r.pct)).toEqual([56, 44])
    expect(eventChoiceFace(run, 'coffre-scelle', 0).map((r) => r.pct)).toEqual([66, 34])
    run.luck = 10
    expect(eventChoiceGamble(run, 'coffre-scelle', 0)).toEqual({ base: 60, pct: 80 })
    // Aucun titre de carte ne garde un pourcentage en dur : il s'écrit sur les lignes, Chance comprise.
    for (const e of Object.values(CONTENT.events)) {
      e.choices.forEach((c, i) => {
        expect(eventChoiceLabel(run, e.id, i), e.id).not.toMatch(/%|\{pct\}/)
        if (c.outcomes.some((o) => o.kind === 'chance')) expect(eventChoiceFace(run, e.id, i).every((r) => r.kind === 'prix' || r.pct !== undefined), e.id).toBe(true)
      })
    }
  })

  it('issue « chance » : réussite avec le pourcentage relevé, tirage avec le générateur de la run', () => {
    const wins = (luck: number) => {
      let n = 0
      for (let seed = 1; seed <= 600; seed++) {
        const run = newRun('sentinelle', seed)
        run.luck = luck
        run.rngState = seedState(seed * 13)
        const at = atEvent('puits', run)
        const after = accept(at, { type: 'eventChoice', index: 0 })
        if (after.gold > at.gold) n++
      }
      return n / 600
    }
    const base = wins(0)
    expect(base).toBeGreaterThan(0.42)
    expect(base).toBeLessThan(0.58)
    expect(wins(10)).toBeGreaterThan(0.62)
  })

  it('un trésor tire ses reliques avec la Chance de la run (rares relevées)', () => {
    const share = (luck: number) => {
      let rare = 0
      for (let seed = 1; seed <= 600; seed++) {
        const run = newRun('ombre', seed)
        run.luck = luck
        syncRun(run)
        run.map = { act: 1, rows: 2, nodes: [node('a', 0, 'tresor', ['boss']), node('boss', 1, 'boss', [], { encounterId: 'a1-necromancien' })] }
        const at = accept(run, { type: 'selectNode', nodeId: 'a' })
        if (at.treasure && CONTENT.relics[at.treasure.relicId].rarity === 'rare') rare++
      }
      return rare / 600
    }
    expect(share(10)).toBeGreaterThan(share(0))
  })
})
