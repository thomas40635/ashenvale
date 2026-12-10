import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { RULES, xpToNext } from '../config'
import { setContent } from '../content'
import { createCombat, resolveCard } from '../engine'
import type { RunAction, RunState } from '../types'
import { FIXTURE } from './__fixtures__/content'
import { accept, craft, endCombat, enterFight, setHp } from './__fixtures__/runs'
import { availableNodes, eventChoiceAvailable, resolvedDeck, restHealAmount, selectableCards } from './index'
import { runReducer } from './reducer'
import { buildSources } from './sources'
import { newRun } from './state'

vi.mock('../engine', async (importOriginal) => {
  const fake = await import('./__fixtures__/engine')
  // Le reste du moteur (Chance : luckyRoll, luckGamble, combatLuck) est le vrai.
  const actual = await importOriginal<typeof import('../engine')>()
  return { ...actual, createCombat: vi.fn(fake.fakeCreateCombat), resolveCard: vi.fn(fake.fakeResolveCard) }
})

beforeAll(() => setContent(FIXTURE))
beforeEach(() => {
  vi.mocked(createCombat).mockClear()
})

const lastSetup = () => vi.mocked(createCombat).mock.calls.at(-1)![0]
const relicRarity = (id: string | undefined) => (id ? FIXTURE.relics[id].rarity : undefined)

/** Run sur un événement donné (nœud 'a'). */
const atEvent = (eventId: string, heroId: 'sentinelle' | 'ombre' = 'sentinelle', seed = 42) =>
  accept(craft('evenement', { eventId }, heroId, seed), { type: 'selectNode', nodeId: 'a' })

/** Run sur l'écran de montée de niveau (après un combat). */
function atLevelUp(xpEarned: number, heroId: 'sentinelle' | 'ombre' = 'sentinelle') {
  return accept(endCombat(enterFight('combat', heroId), { xpEarned }), { type: 'pickCardReward', cardId: null })
}

describe('newRun', () => {
  it('démarre selon REGLES §7.1', () => {
    const run = newRun('sentinelle', 123)
    expect(run).toMatchObject({
      version: 2,
      id: 'run-123',
      seed: 123,
      heroId: 'sentinelle',
      hp: 80,
      maxHp: 80,
      hpLost: 0,
      baseMaxHp: 80,
      luck: 0,
      tree: [],
      nextTree: null,
      treePoints: 0,
      maxEnergy: RULES.baseEnergy,
      gold: 50,
      level: 1,
      xp: 0,
      act: 1,
      screen: 'map',
      nodeId: null,
      visited: [],
      upgrades: [],
      relics: [],
      pendingLevelUps: 0,
      removals: 0,
      nextUid: 10,
    })
    expect(run.deck.map((c) => c.uid)).toEqual(['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9'])
    expect(run.deck.map((c) => c.defId)).toEqual(FIXTURE.heroes.sentinelle.startingDeck)
    expect(run.deck.every((c) => !c.upgraded && c.mod === undefined)).toBe(true)
    expect(run.map.act).toBe(1)
    expect(run.map.rows).toBe(RULES.actFloors)
    expect(newRun('sentinelle', 123)).toStrictEqual(run)
    expect(newRun('sentinelle', 124).map).not.toEqual(run.map)
  })

  it('refuse un héros inconnu', () => {
    expect(() => newRun('heretique', 1)).toThrow()
  })
})

describe('selectNode', () => {
  it("refuse un nœud hors d'atteinte ou hors de l'écran carte", () => {
    const run = craft('combat', { encounterId: 'e1-combat-1' })
    expect(runReducer(run, { type: 'selectNode', nodeId: 'b' })).toBe(run)
    expect(runReducer(run, { type: 'selectNode', nodeId: 'inconnu' })).toBe(run)
    run.screen = 'rest'
    expect(runReducer(run, { type: 'selectNode', nodeId: 'a' })).toBe(run)
  })

  it('lance un combat avec les passifs de la run et une graine tirée du rng', () => {
    const run = craft('combat', { encounterId: 'e1-combat-3', placeId: 'ruines' })
    run.relics = ['amulette']
    run.upgrades = ['peau-dure']
    const next = accept(run, { type: 'selectNode', nodeId: 'a' })
    expect(createCombat).toHaveBeenCalledTimes(1)
    const setup = lastSetup()
    expect(setup).toEqual({
      seed: expect.any(Number),
      heroId: 'sentinelle',
      hp: 80,
      maxHp: 80,
      maxEnergy: RULES.baseEnergy,
      deck: run.deck,
      sources: buildSources(run),
      enemies: ['rat', 'rat'],
      placeId: 'ruines',
      kind: 'combat',
      // Chance de base et pouvoirs du héros (aucun dans le contenu de test), délais inchangés, acte de la run.
      luck: 0,
      powers: [],
      cooldownDelta: 0,
      act: 1,
    })
    expect(Number.isInteger(setup.seed)).toBe(true)
    expect(next.screen).toBe('combat')
    expect(next.combat?.kind).toBe('combat')
    expect(next.nodeId).toBe('a')
    expect(next.visited).toEqual(['a'])
    expect(next.stats.floorsClimbed).toBe(1)
    expect(next.rngState).not.toBe(run.rngState)

    // Même état de rng → même graine ; rng différent → graine différente.
    accept(run, { type: 'selectNode', nodeId: 'a' })
    expect(lastSetup().seed).toBe(setup.seed)
    accept({ ...run, rngState: run.rngState + 1 }, { type: 'selectNode', nodeId: 'a' })
    expect(lastSetup().seed).not.toBe(setup.seed)
  })

  it("passe le type de rencontre pour l'élite et le boss", () => {
    expect(enterFight('elite').combat?.kind).toBe('elite')
    expect(lastSetup().enemies).toEqual(['chevalier'])
    const boss = enterFight('boss')
    expect(boss.combat?.kind).toBe('boss')
    expect(lastSetup()).toMatchObject({ enemies: ['hydre'], placeId: 'ruines', kind: 'boss' })
  })

  it("refuse un combat dont la rencontre n'existe pas", () => {
    const run = craft('combat', { encounterId: 'inconnue' })
    expect(runReducer(run, { type: 'selectNode', nodeId: 'a' })).toBe(run)
  })

  it("ouvre l'événement du nœud", () => {
    const next = atEvent('fontaine')
    expect(next.screen).toBe('event')
    expect(next.event).toEqual({ eventId: 'fontaine', chosen: null })
  })

  it('ouvre le repos', () => {
    expect(accept(craft('repos'), { type: 'selectNode', nodeId: 'a' }).screen).toBe('rest')
  })

  it('génère la boutique du marchand', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const run = craft('marchand', {}, 'sentinelle', seed)
      run.relics = ['amulette']
      const next = accept(run, { type: 'selectNode', nodeId: 'a' })
      expect(next.screen).toBe('shop')
      const shop = next.shop!
      expect(shop.cards).toHaveLength(RULES.shopCards)
      const defs = shop.cards.map((c) => FIXTURE.cards[c.cardId])
      expect(new Set(defs.map((d) => d.id)).size).toBe(RULES.shopCards)
      expect(defs.slice(0, 3).every((d) => d.hero === 'sentinelle')).toBe(true)
      expect(defs.slice(3).every((d) => d.hero === undefined)).toBe(true)
      for (const [i, item] of shop.cards.entries()) {
        const base = RULES.prices[defs[i].rarity as 'commune' | 'rare' | 'legendaire']
        expect(item.price).toBeGreaterThanOrEqual(Math.round(base * 0.9))
        expect(item.price).toBeLessThanOrEqual(Math.round(base * 1.1))
        expect(item.sold).toBe(false)
      }
      expect(['commune', 'rare']).toContain(relicRarity(shop.relic?.relicId))
      expect(shop.relic?.relicId).not.toBe('amulette')
      expect(shop.relic!.price).toBeGreaterThanOrEqual(Math.round(RULES.prices.relic * 0.9))
      expect(shop.relic!.price).toBeLessThanOrEqual(Math.round(RULES.prices.relic * 1.1))
      expect(shop.removePrice).toBe(RULES.prices.remove)
      expect(shop.removeUsed).toBe(false)
    }
  })

  it('ouvre un trésor avec une relique commune ou rare non possédée', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const run = craft('tresor', {}, 'sentinelle', seed)
      run.relics = ['bourse']
      const next = accept(run, { type: 'selectNode', nodeId: 'a' })
      expect(next.screen).toBe('treasure')
      expect(next.treasure?.taken).toBe(false)
      expect(['commune', 'rare']).toContain(relicRarity(next.treasure?.relicId))
      expect(next.treasure?.relicId).not.toBe('bourse')
    }
  })
})

describe('combatUpdate et combatFinish', () => {
  it("remplace l'état du combat seulement pendant un combat", () => {
    const run = enterFight('combat')
    const combat = { ...run.combat!, turn: 4 }
    const next = accept(run, { type: 'combatUpdate', combat })
    expect(next.combat).toEqual(combat)
    expect(next.combat).not.toBe(combat)
    const map = newRun('sentinelle', 1)
    expect(runReducer(map, { type: 'combatUpdate', combat })).toBe(map)
  })

  it('refuse de finir un combat en cours ou hors combat', () => {
    const run = enterFight('combat')
    expect(runReducer(run, { type: 'combatFinish' })).toBe(run)
    const map = newRun('sentinelle', 1)
    expect(runReducer(map, { type: 'combatFinish' })).toBe(map)
  })

  it("défaite : écran 'defeat' et statistiques cumulées", () => {
    const run = endCombat(enterFight('combat'), {
      phase: 'lost',
      hp: 0,
      stats: { damageDealt: 30, damageTaken: 80, cardsPlayed: 12 },
    })
    expect(run.screen).toBe('defeat')
    expect(run.hp).toBe(0)
    expect(run.combat).toBeNull()
    expect(run.reward).toBeNull()
    expect(run.stats).toMatchObject({ damageDealt: 30, damageTaken: 80, cardsPlayed: 12, combatsWon: 0 })
  })

  it("victoire : PV conservés, XP, or, trois cartes, écran 'reward'", () => {
    const before = enterFight('combat')
    // XP totale sous le premier seuil (xpToNext(1)) : pas de montée de niveau ici.
    const run = endCombat(before, { hp: 51, xpEarned: 1, stats: { damageDealt: 20, damageTaken: 29, cardsPlayed: 7 } })
    expect(run.screen).toBe('reward')
    expect(run.hp).toBe(51)
    expect(run.combat).toBeNull()
    const reward = run.reward!
    expect(reward.xp).toBe(1 + RULES.xpPerVictory.combat)
    expect(reward.xp).toBeLessThan(xpToNext(1))
    expect(run.xp).toBe(reward.xp)
    expect(reward.gold).toBeGreaterThanOrEqual(RULES.goldPerVictory.combat[0])
    expect(reward.gold).toBeLessThanOrEqual(RULES.goldPerVictory.combat[1])
    expect(run.gold).toBe(50 + reward.gold)
    expect(reward.relicId).toBeUndefined()
    expect(run.relics).toEqual([])
    expect(reward.cardChoices).toHaveLength(3)
    expect(reward.cardPicked).toBe(false)
    expect(run.stats).toMatchObject({ combatsWon: 1, elitesWon: 0, bossesWon: 0, damageDealt: 20, damageTaken: 29, cardsPlayed: 7 })
  })

  it("élite : une relique commune ou rare non possédée, ajoutée tout de suite avec ses effets", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = endCombat(enterFight('elite', 'sentinelle', seed))
      expect(run.reward!.xp).toBe(RULES.xpPerVictory.elite)
      expect(run.reward!.gold).toBeGreaterThanOrEqual(RULES.goldPerVictory.elite[0])
      expect(run.reward!.gold).toBeLessThanOrEqual(RULES.goldPerVictory.elite[1])
      expect(['commune', 'rare']).toContain(relicRarity(run.reward!.relicId))
      expect(run.relics).toEqual([run.reward!.relicId])
      expect(run.stats.elitesWon).toBe(1)
    }
    const fight = enterFight('elite')
    fight.relics = ['amulette', 'grimoire', 'talisman', 'sablier']
    const run = endCombat(fight)
    expect(run.reward!.relicId).toBe('bourse')
    expect(run.gold).toBe(50 + run.reward!.gold + 25)
    const owned = enterFight('elite')
    owned.relics = ['amulette', 'grimoire', 'talisman', 'sablier', 'bourse']
    expect(endCombat(owned).reward!.relicId).toBeUndefined()
  })

  it('boss : une relique de rang boss et des cartes rares ou légendaires', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = endCombat(enterFight('boss', 'ombre', seed))
      expect(relicRarity(run.reward!.relicId)).toBe('boss')
      expect(run.stats.bossesWon).toBe(1)
      for (const id of run.reward!.cardChoices) expect(FIXTURE.cards[id].rarity).not.toBe('commune')
    }
    const run = enterFight('boss')
    run.relics = ['orbe']
    const done = endCombat(run)
    expect(done.reward!.relicId).toBe('couronne')
    expect(done.maxEnergy).toBe(RULES.baseEnergy + 1)
  })

  it("monte de plusieurs niveaux d'un coup", () => {
    const run = endCombat(enterFight('combat'), { xpEarned: 30 })
    const total = 30 + RULES.xpPerVictory.combat
    expect(run.level).toBe(3)
    expect(run.xp).toBe(total - xpToNext(1) - xpToNext(2))
    expect(run.pendingLevelUps).toBe(2)
  })

  it("applique xpPct 'all' à l'XP de victoire seulement", () => {
    // Ombre : XP +50 %. L'XP des cartes est déjà modifiée par le moteur.
    const run = endCombat(enterFight('combat', 'ombre'), { xpEarned: 3 })
    expect(run.reward!.xp).toBe(3 + Math.floor(RULES.xpPerVictory.combat * 1.5))
    expect(run.reward!.xp).not.toBe(Math.floor((3 + RULES.xpPerVictory.combat) * 1.5))
  })

  it('garde au moins 1 PV et au plus les PV max après une victoire', () => {
    expect(endCombat(enterFight('combat'), { hp: 500 }).hp).toBe(80)
  })
})

describe('après les récompenses', () => {
  it('ajoute la carte choisie au deck puis revient à la carte', () => {
    const reward = endCombat(enterFight('combat'))
    const cardId = reward.reward!.cardChoices[1]
    const run = accept(reward, { type: 'pickCardReward', cardId })
    expect(run.deck).toHaveLength(10)
    expect(run.deck.at(-1)).toEqual({ uid: 'd10', defId: cardId, upgraded: false })
    expect(run.nextUid).toBe(11)
    expect(run.screen).toBe('map')
    expect(run.reward).toBeNull()
    expect(availableNodes(run)).toEqual(['b'])
  })

  it('permet de passer, refuse une carte non proposée', () => {
    const reward = endCombat(enterFight('combat'))
    expect(runReducer(reward, { type: 'pickCardReward', cardId: 'frappe' })).toBe(reward)
    const run = accept(reward, { type: 'pickCardReward', cardId: null })
    expect(run.deck).toHaveLength(9)
    expect(run.screen).toBe('map')
    expect(runReducer(run, { type: 'pickCardReward', cardId: null })).toBe(run)
  })

  it('montre les niveaux gagnés sur la récompense : le choix ramène droit à la carte, sans écran de niveau', () => {
    const reward = endCombat(enterFight('combat'), { xpEarned: 30 })
    expect(reward.pendingLevelUps).toBe(2)
    // Les points d'arbre sont comptés au moment du niveau.
    expect(reward.treePoints).toBe(2 * RULES.treePointsPerLevel)
    const done = accept(reward, { type: 'pickCardReward', cardId: null })
    expect(done.screen).toBe('map')
    expect(done.pendingLevelUps).toBe(0)
    expect(done.treePoints).toBe(reward.treePoints)
    expect(done.upgrades).toEqual([])
    expect(done.deck).toEqual(reward.deck)
    expect(runReducer(done, { type: 'closeLevelUp' })).toBe(done)
  })

  it("ferme l'écran de niveau d'une run sauvegardée dessus, et revient à la carte", () => {
    const saved = { ...atLevelUp(30), screen: 'levelup' as const, pendingLevelUps: 2 }
    expect(runReducer(saved, { type: 'pickCardReward', cardId: null })).toBe(saved)
    const done = accept(saved, { type: 'closeLevelUp' })
    expect(done.screen).toBe('map')
    expect(done.pendingLevelUps).toBe(0)
    expect(done.treePoints).toBe(saved.treePoints)
  })

  it("les passifs d'une ancienne amélioration (run migrée) agissent jusque dans le combat suivant", () => {
    const done = atLevelUp(10)
    done.upgrades = ['peau-dure', 'vigueur', 'peau-dure']
    accept(done, { type: 'selectNode', nodeId: 'b' })
    const ids = lastSetup().sources.map((s) => s.id)
    expect(ids).toEqual(['hero:sentinelle', 'upgrade:peau-dure:1', 'upgrade:peau-dure:2'])
  })

  it("après le boss : 'actComplete' aux actes 1 et 2, 'victory' à l'acte 3", () => {
    // 15 XP de boss depuis le niveau 1 : une montée de niveau, montrée sur la récompense ; elle ne retarde plus la suite.
    const boss = endCombat(enterFight('boss'))
    expect(boss.pendingLevelUps).toBe(1)
    expect(accept(boss, { type: 'pickCardReward', cardId: null }).screen).toBe('actComplete')

    const act2 = enterFight('boss')
    act2.act = 2
    act2.level = 5
    expect(accept(endCombat(act2), { type: 'pickCardReward', cardId: null }).screen).toBe('actComplete')

    const act3 = enterFight('boss')
    act3.act = 3
    act3.level = 5
    const won = accept(endCombat(act3), { type: 'pickCardReward', cardId: null })
    expect(won.screen).toBe('victory')
    expect(runReducer(won, { type: 'nextAct' })).toBe(won)
  })
})

describe('nextAct', () => {
  it('passe à l’acte suivant, génère la carte et soigne 75 % des PV manquants', () => {
    const boss = enterFight('boss')
    boss.level = 5
    const done = accept(endCombat(boss, { hp: 40 }), { type: 'pickCardReward', cardId: null })
    expect(done.screen).toBe('actComplete')
    const run = accept(done, { type: 'nextAct' })
    expect(run.act).toBe(2)
    expect(run.map.act).toBe(2)
    expect(run.map.nodes.every((n) => n.id.startsWith('a2-'))).toBe(true)
    expect(run.nodeId).toBeNull()
    expect(run.visited).toEqual([])
    expect(run.hp).toBe(40 + Math.floor((40 * RULES.actHealMissingPct) / 100))
    expect(run.screen).toBe('map')
    expect(availableNodes(run)).toEqual(run.map.nodes.filter((n) => n.row === 0).map((n) => n.id))
  })

  it("est refusé hors de l'écran 'actComplete'", () => {
    const run = newRun('sentinelle', 1)
    expect(runReducer(run, { type: 'nextAct' })).toBe(run)
  })
})

describe('marchand', () => {
  const atShop = (gold = 500) => {
    const run = accept(craft('marchand'), { type: 'selectNode', nodeId: 'a' })
    run.gold = gold
    return run
  }

  it('vend une carte une seule fois et refuse sans or suffisant', () => {
    const run = atShop()
    const item = run.shop!.cards[0]
    const next = accept(run, { type: 'shopBuyCard', index: 0 })
    expect(next.gold).toBe(500 - item.price)
    expect(next.deck.at(-1)).toMatchObject({ uid: 'd10', defId: item.cardId })
    expect(next.shop!.cards[0].sold).toBe(true)
    expect(runReducer(next, { type: 'shopBuyCard', index: 0 })).toBe(next)
    expect(runReducer(next, { type: 'shopBuyCard', index: 99 })).toBe(next)
    const poor = atShop(item.price - 1)
    expect(runReducer(poor, { type: 'shopBuyCard', index: 0 })).toBe(poor)
  })

  it('vend la relique une seule fois et refuse sans or suffisant', () => {
    const run = atShop()
    const relic = run.shop!.relic!
    const next = accept(run, { type: 'shopBuyRelic' })
    expect(next.relics).toEqual([relic.relicId])
    expect(next.gold).toBe(500 - relic.price + (relic.relicId === 'bourse' ? 25 : 0))
    expect(runReducer(next, { type: 'shopBuyRelic' })).toBe(next)
    const poor = atShop(relic.price - 1)
    expect(runReducer(poor, { type: 'shopBuyRelic' })).toBe(poor)
  })

  it('retire une carte (annulable), une fois par marchand, à prix croissant', () => {
    const run = atShop(200)
    const select = accept(run, { type: 'shopRemoveCard' })
    expect(select.screen).toBe('cardSelect')
    expect(select.cardSelect).toEqual({ purpose: 'remove', returnTo: 'shop', cancelTo: 'shop', price: 75, cancellable: true })
    expect(selectableCards(select)).toHaveLength(9)

    const cancelled = accept(select, { type: 'cancelCardSelect' })
    expect(cancelled.screen).toBe('shop')
    expect(cancelled.gold).toBe(200)
    expect(cancelled.shop!.removeUsed).toBe(false)

    expect(runReducer(select, { type: 'selectCard', uid: 'inconnue' })).toBe(select)
    const removed = accept(select, { type: 'selectCard', uid: 'd3' })
    expect(removed.screen).toBe('shop')
    expect(removed.deck.map((c) => c.uid)).not.toContain('d3')
    expect(removed.deck).toHaveLength(8)
    expect(removed.gold).toBe(125)
    expect(removed.removals).toBe(1)
    expect(removed.shop!.removeUsed).toBe(true)
    expect(runReducer(removed, { type: 'shopRemoveCard' })).toBe(removed)

    const left = accept(removed, { type: 'leaveShop' })
    expect(left.screen).toBe('map')
    expect(left.shop).toBeNull()
    left.map.nodes[1].kind = 'marchand'
    const nextShop = accept(left, { type: 'selectNode', nodeId: 'b' })
    expect(nextShop.shop!.removePrice).toBe(RULES.prices.remove + RULES.prices.removeStep)
  })

  it('refuse le retrait sans or suffisant', () => {
    const run = atShop(RULES.prices.remove - 1)
    expect(runReducer(run, { type: 'shopRemoveCard' })).toBe(run)
  })

  it("refuse les actions de boutique hors de l'écran", () => {
    const run = newRun('sentinelle', 1)
    for (const action of [{ type: 'shopBuyCard', index: 0 }, { type: 'shopBuyRelic' }, { type: 'shopRemoveCard' }, { type: 'leaveShop' }] as RunAction[]) {
      expect(runReducer(run, action)).toBe(run)
    }
  })
})

describe('repos', () => {
  const atRest = (hp: number) => setHp(accept(craft('repos'), { type: 'selectNode', nodeId: 'a' }), hp)

  it('soigne 30 % des PV max, bonus de soin compris, plafonné', () => {
    const run = atRest(40)
    expect(restHealAmount(run)).toBe(24)
    const healed = accept(run, { type: 'rest', choice: 'heal' })
    expect(healed.hp).toBe(64)
    expect(healed.screen).toBe('map')

    const blessed = atRest(40)
    blessed.relics = ['amulette']
    expect(accept(blessed, { type: 'rest', choice: 'heal' }).hp).toBe(40 + Math.floor(24 * 1.5))
    expect(accept(atRest(75), { type: 'rest', choice: 'heal' }).hp).toBe(80)
  })

  it('forge une carte, avec annulation vers le repos', () => {
    const run = atRest(40)
    const select = accept(run, { type: 'rest', choice: 'forge' })
    expect(select.screen).toBe('cardSelect')
    expect(select.cardSelect).toEqual({ purpose: 'upgrade', returnTo: 'map', cancelTo: 'rest', cancellable: true })
    expect(accept(select, { type: 'cancelCardSelect' }).screen).toBe('rest')
    const forged = accept(select, { type: 'selectCard', uid: 'd9' })
    expect(forged.deck.find((c) => c.uid === 'd9')?.upgraded).toBe(true)
    expect(forged.deck.filter((c) => c.upgraded)).toHaveLength(1)
    expect(forged.screen).toBe('map')
    expect(forged.cardSelect).toBeNull()
  })

  it('refuse de forger une carte déjà forgée, ou sans carte forgeable', () => {
    const run = atRest(40)
    run.deck[0].upgraded = true
    const select = accept(run, { type: 'rest', choice: 'forge' })
    expect(selectableCards(select)).not.toContain('d1')
    expect(runReducer(select, { type: 'selectCard', uid: 'd1' })).toBe(select)
    for (const c of run.deck) c.upgraded = true
    expect(runReducer(run, { type: 'rest', choice: 'forge' })).toBe(run)
  })
})

describe('événements', () => {
  it('applique les issues, affiche le résultat puis continue vers la carte', () => {
    const run = setHp(atEvent('fontaine'), 50)
    const chosen = accept(run, { type: 'eventChoice', index: 0 })
    expect(chosen.hp).toBe(62)
    expect(chosen.screen).toBe('event')
    expect(chosen.event).toEqual({ eventId: 'fontaine', chosen: 0, result: 'Vous vous sentez mieux.' })
    expect(runReducer(chosen, { type: 'eventChoice', index: 1 })).toBe(chosen)
    const done = accept(chosen, { type: 'eventContinue' })
    expect(done.screen).toBe('map')
    expect(done.event).toBeNull()
  })

  it('refuse de continuer avant un choix, ou un choix inexistant', () => {
    const run = atEvent('fontaine')
    expect(runReducer(run, { type: 'eventContinue' })).toBe(run)
    expect(runReducer(run, { type: 'eventChoice', index: 7 })).toBe(run)
  })

  it('applique PV max, plafonne les soins et les gains de PV', () => {
    const run = atEvent('fontaine')
    const next = accept(run, { type: 'eventChoice', index: 1 })
    expect([next.hp, next.maxHp]).toEqual([85, 85])
    expect(accept(atEvent('fontaine'), { type: 'eventChoice', index: 0 }).hp).toBe(80)
  })

  it('ne tue jamais (plancher 1 PV) et ne descend pas sous 0 or', () => {
    const sacrifice = accept(atEvent('autel'), { type: 'eventChoice', index: 0 })
    expect(sacrifice.hp).toBe(1)
    expect(relicRarity(sacrifice.relics[0])).toBe('rare')
    // La relique gagnée est notée sur l'événement, pour être montrée à côté du choix.
    expect(sacrifice.event?.relics).toEqual([sacrifice.relics[0]])
    const flee = accept(atEvent('embuscade'), { type: 'eventChoice', index: 1 })
    expect(flee.hp).toBe(75)
    expect(flee.gold).toBe(0)
  })

  it('vérifie les conditions de PV et d’or', () => {
    const weak = setHp(atEvent('autel'), 9)
    expect(eventChoiceAvailable(weak, 0)).toBe(false)
    expect(runReducer(weak, { type: 'eventChoice', index: 0 })).toBe(weak)
    const poor = atEvent('coffre')
    poor.gold = 29
    expect(runReducer(poor, { type: 'eventChoice', index: 0 })).toBe(poor)
    poor.gold = 30
    const paid = accept(poor, { type: 'eventChoice', index: 0 })
    expect(paid.gold).toBe(0)
    const added = FIXTURE.cards[paid.deck.at(-1)!.defId]
    expect([added.hero, added.rarity]).toEqual(['sentinelle', 'rare'])
  })

  it('ajoute une carte précise', () => {
    const run = accept(atEvent('coffre'), { type: 'eventChoice', index: 1 })
    expect(run.deck.at(-1)).toEqual({ uid: 'd10', defId: 'eclat', upgraded: false })
    // La carte gagnée est notée sur l'événement, pour être montrée à côté du choix.
    expect(run.event?.cards).toEqual(['d10'])
  })

  it('note la carte forgée au hasard, pas celle forgée au choix', () => {
    const random = accept(atEvent('forgeron'), { type: 'eventChoice', index: 1 })
    const forged = random.deck.filter((c) => c.upgraded).map((c) => c.uid)
    expect(forged).toHaveLength(1)
    expect(random.event?.cards).toEqual(forged)
    expect(random.screen).toBe('event')
    // Forge au choix : la carte se voit sur l'écran de sélection ; rien à montrer sur l'événement.
    const picked = accept(atEvent('forgeron'), { type: 'eventChoice', index: 0 })
    expect(picked.screen).toBe('cardSelect')
    expect(picked.event?.cards).toBeUndefined()
    expect(picked.cardSelect?.returnTo).toBe('map')
  })

  it("donne de l'XP (xpPct 'all' compris), montre la montée de niveau sur l'événement, puis revient à la carte", () => {
    const run = accept(atEvent('fontaine'), { type: 'eventChoice', index: 2 })
    expect([run.level, run.xp, run.pendingLevelUps]).toEqual([2, 12 - xpToNext(1), 1])
    const done = accept(run, { type: 'eventContinue' })
    expect([done.screen, done.pendingLevelUps]).toEqual(['map', 0])
    const ombre = accept(atEvent('fontaine', 'ombre'), { type: 'eventChoice', index: 2 })
    expect(ombre.xp).toBe(18 - xpToNext(1))
  })

  it("modifie l'énergie max (plafonnée) et les PV max", () => {
    const run = accept(atEvent('puits'), { type: 'eventChoice', index: 1 })
    expect(run.maxEnergy).toBe(RULES.baseEnergy + 1)
    expect([run.hp, run.maxHp]).toEqual([75, 75])
    const capped = atEvent('puits')
    capped.maxEnergy = RULES.maxEnergyCap
    expect(accept(capped, { type: 'eventChoice', index: 1 }).maxEnergy).toBe(RULES.maxEnergyCap)
  })

  it('donne des reliques précises ou par rang, jamais en double', () => {
    expect(accept(atEvent('miroir'), { type: 'eventChoice', index: 1 }).relics).toEqual(['talisman'])
    const boss = accept(atEvent('miroir'), { type: 'eventChoice', index: 0 })
    expect(relicRarity(boss.relics[0])).toBe('boss')
    const owned = atEvent('miroir')
    owned.relics = ['talisman']
    expect(accept(owned, { type: 'eventChoice', index: 1 }).relics).toEqual(['talisman'])
  })

  it("tire 'chance' avec le rng de la run (déterministe)", () => {
    const outcomes = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const run = atEvent('autel', 'sentinelle', seed)
      const a = accept(run, { type: 'eventChoice', index: 1 })
      const b = accept(run, { type: 'eventChoice', index: 1 })
      expect(a).toStrictEqual(b)
      expect(a.rngState).not.toBe(run.rngState)
      if (a.gold === run.gold + 40) outcomes.add('succès')
      else {
        expect(a.hp).toBe(run.hp - 6)
        outcomes.add('échec')
      }
    }
    expect([...outcomes].sort()).toEqual(['succès', 'échec'].sort())
  })

  it('un pari garde son issue et sa réplique (réussite : result, échec : failResult)', () => {
    const seen = new Set<boolean>()
    for (let seed = 1; seed <= 40; seed++) {
      const run = atEvent('autel', 'sentinelle', seed)
      const a = accept(run, { type: 'eventChoice', index: 1 })
      expect(a.event?.won).toBe(a.gold === run.gold + 40)
      expect(a.event?.result).toBe(a.event?.won ? 'Exaucé.' : 'Rien ne vient.')
      seen.add(a.event?.won === true)
    }
    expect(seen.size).toBe(2)
    // Sans pari : pas d'issue gardée.
    expect(accept(atEvent('fontaine'), { type: 'eventChoice', index: 0 }).event?.won).toBeUndefined()
  })

  it('« Partir » avant tout choix : quitte aussitôt, sans autre issue', () => {
    const run = atEvent('autel')
    const gone = accept(run, { type: 'eventContinue' })
    expect(gone.screen).toBe('map')
    expect(gone.event).toBeNull()
    expect([gone.hp, gone.gold, gone.relics, gone.rngState]).toEqual([run.hp, run.gold, run.relics, run.rngState])
    // Sans choix « Partir », il faut choisir (fontaine) : voir « refuse de continuer avant un choix ».
  })

  it('promet le combat après les autres issues, et le lance en quittant l’événement (carte retournée vue)', () => {
    const chosen = accept(atEvent('embuscade'), { type: 'eventChoice', index: 0 })
    expect(chosen.screen).toBe('event')
    expect(chosen.gold).toBe(70)
    expect(chosen.event?.fight).toBe('e1-elite-1')
    expect(runReducer(chosen, { type: 'eventChoice', index: 1 })).toBe(chosen)
    const run = accept(chosen, { type: 'eventContinue' })
    expect(run.screen).toBe('combat')
    expect(lastSetup()).toMatchObject({ enemies: ['chevalier'], kind: 'elite' })
    const reward = endCombat(run)
    expect(reward.screen).toBe('reward')
    expect(reward.stats.elitesWon).toBe(1)
    // Même avec une montée de niveau (XP d'élite), le choix ramène droit à la carte.
    const done = accept(reward, { type: 'pickCardReward', cardId: null })
    expect(done.screen).toBe('map')
    expect(done.event).toBeNull()
  })

  it('forge au choix via cardSelect, sans annulation, puis droit à la carte (rien de plus à voir sur l’événement)', () => {
    const select = accept(atEvent('forgeron'), { type: 'eventChoice', index: 0 })
    expect(select.screen).toBe('cardSelect')
    expect(select.cardSelect).toEqual({ purpose: 'upgrade', returnTo: 'map', cancelTo: 'event', cancellable: false })
    expect(runReducer(select, { type: 'cancelCardSelect' })).toBe(select)
    const forged = accept(select, { type: 'selectCard', uid: 'd2' })
    expect(forged.deck[1].upgraded).toBe(true)
    expect(forged.screen).toBe('map')
    expect(forged.event).toBeNull()
  })

  it("porte la réplique du choix sur la sélection, et revient à l'événement quand il reste un tampon ou une relique à voir", () => {
    const forgeron = FIXTURE.events.forgeron
    const saved = forgeron.choices[0]
    try {
      forgeron.choices[0] = { ...saved, result: 'L’acier chante.' }
      expect(accept(atEvent('forgeron'), { type: 'eventChoice', index: 0 }).cardSelect?.note).toBe('L’acier chante.')
      forgeron.choices[0] = { ...saved, outcomes: [{ kind: 'relic', relicId: 'talisman' }, { kind: 'upgradeCard' }], result: 'Un cadeau.' }
      const select = accept(atEvent('forgeron'), { type: 'eventChoice', index: 0 })
      expect(select.cardSelect).toEqual({ purpose: 'upgrade', returnTo: 'event', cancelTo: 'event', cancellable: false })
      const back = accept(select, { type: 'selectCard', uid: 'd2' })
      expect([back.screen, back.event?.relics, back.event?.result]).toEqual(['event', ['talisman'], 'Un cadeau.'])
      expect(accept(back, { type: 'eventContinue' }).screen).toBe('map')
    } finally {
      forgeron.choices[0] = saved
    }
  })

  it('forge une carte aléatoire', () => {
    const run = accept(atEvent('forgeron'), { type: 'eventChoice', index: 1 })
    expect(run.screen).toBe('event')
    expect(run.deck.filter((c) => c.upgraded)).toHaveLength(1)
  })

  it('retire une carte via cardSelect, gratuitement, puis droit à la carte', () => {
    const select = accept(atEvent('forgeron'), { type: 'eventChoice', index: 2 })
    expect(select.cardSelect).toMatchObject({ purpose: 'remove', returnTo: 'map', cancellable: false })
    const removed = accept(select, { type: 'selectCard', uid: 'd5' })
    expect(removed.deck.map((c) => c.uid)).not.toContain('d5')
    expect(removed.gold).toBe(50)
    expect(removed.removals).toBe(0)
    expect(removed.screen).toBe('map')
  })

  it("ignore la forge au choix quand aucune carte n'est forgeable", () => {
    const run = atEvent('forgeron')
    for (const c of run.deck) c.upgraded = true
    const next = accept(run, { type: 'eventChoice', index: 0 })
    expect(next.screen).toBe('event')
    expect(next.cardSelect).toBeNull()
  })

  it("permet de quitter un événement dont aucun choix n'est possible", () => {
    const poor = atEvent('coffre')
    poor.gold = 0
    // « Prendre » reste possible : pas de sortie sans choix.
    expect(runReducer(poor, { type: 'eventContinue' })).toBe(poor)
    const locked = atEvent('porte')
    expect(eventChoiceAvailable(locked, 0)).toBe(false)
    expect(runReducer(locked, { type: 'eventChoice', index: 0 })).toBe(locked)
    expect(accept(locked, { type: 'eventContinue' }).screen).toBe('map')
  })
})

describe('trésor', () => {
  it('ouvre le coffre : la relique est gagnée et montrée, puis « Continuer » ramène à la carte', () => {
    const run = accept(craft('tresor'), { type: 'selectNode', nodeId: 'a' })
    const relicId = run.treasure!.relicId
    const taken = accept(run, { type: 'takeTreasure' })
    expect(taken.relics).toEqual([relicId])
    expect(taken.screen).toBe('treasure')
    expect(taken.treasure).toEqual({ relicId, taken: true })
    expect(runReducer(taken, { type: 'takeTreasure' })).toBe(taken)
    const done = accept(taken, { type: 'leaveTreasure' })
    expect([done.screen, done.treasure, done.relics]).toEqual(['map', null, [relicId]])
    expect(runReducer(done, { type: 'leaveTreasure' })).toBe(done)
  })

  it('peut être laissé, et reste vide si tout est possédé', () => {
    const run = accept(craft('tresor'), { type: 'selectNode', nodeId: 'a' })
    expect(accept(run, { type: 'leaveTreasure' }).relics).toEqual([])
    const rich = craft('tresor')
    rich.relics = ['amulette', 'bourse', 'grimoire', 'talisman', 'sablier']
    const empty = accept(rich, { type: 'selectNode', nodeId: 'a' })
    expect(empty.treasure).toBeNull()
    expect(runReducer(empty, { type: 'takeTreasure' })).toBe(empty)
    expect(accept(empty, { type: 'leaveTreasure' }).screen).toBe('map')
  })
})

describe('pureté et sérialisation', () => {
  it("ne modifie jamais l'état reçu", () => {
    let run = craft('marchand')
    run.gold = 400
    const steps: RunAction[] = [
      { type: 'selectNode', nodeId: 'a' },
      { type: 'shopBuyCard', index: 1 },
      { type: 'shopBuyRelic' },
      { type: 'shopRemoveCard' },
      { type: 'selectCard', uid: 'd1' },
      { type: 'leaveShop' },
      { type: 'selectNode', nodeId: 'b' },
    ]
    for (const action of steps) {
      const snapshot = structuredClone(run)
      const next = accept(run, action)
      expect(run).toStrictEqual(snapshot)
      run = next
    }
    const combat = run.combat!
    const snapshot = structuredClone(run)
    endCombat(run, { xpEarned: 40 })
    expect(run).toStrictEqual(snapshot)
    expect(run.combat).toBe(combat)
  })

  it('renvoie la même référence pour une action invalide', () => {
    const run = newRun('sentinelle', 5)
    const invalid = [
      { type: 'combatFinish' },
      { type: 'pickCardReward', cardId: null },
      { type: 'closeLevelUp' },
      { type: 'setTree', nodes: ['inconnu'] },
      { type: 'setTree', nodes: [] },
      { type: 'eventChoice', index: 0 },
      { type: 'eventContinue' },
      { type: 'rest', choice: 'heal' },
      { type: 'selectCard', uid: 'd1' },
      { type: 'cancelCardSelect' },
      { type: 'takeTreasure' },
      { type: 'leaveTreasure' },
      { type: 'nextAct' },
      { type: 'inconnue' },
    ] as unknown as RunAction[]
    for (const action of invalid) expect(runReducer(run, action)).toBe(run)
    expect(runReducer(run, null as unknown as RunAction)).toBe(run)
    const rest = accept(craft('repos'), { type: 'selectNode', nodeId: 'a' })
    expect(runReducer(rest, { type: 'rest', choice: 'dormir' as 'heal' })).toBe(rest)
  })

  it('sérialise RunState en JSON sans perte, à chaque écran', () => {
    const states: RunState[] = [
      newRun('ombre', 8),
      enterFight('elite'),
      endCombat(enterFight('elite'), { xpEarned: 12 }),
      atLevelUp(12),
      accept(craft('marchand'), { type: 'selectNode', nodeId: 'a' }),
      accept(atEvent('autel'), { type: 'eventChoice', index: 0 }),
      accept(atEvent('forgeron'), { type: 'eventChoice', index: 0 }),
      accept(craft('tresor'), { type: 'selectNode', nodeId: 'a' }),
    ]
    for (const run of states) expect(JSON.parse(JSON.stringify(run))).toStrictEqual(run)
  })
})

describe('aides pour l’interface', () => {
  it('résout le deck avec resolveCard du moteur', () => {
    vi.mocked(resolveCard).mockClear()
    const run = newRun('sentinelle', 1)
    const deck = resolvedDeck(run)
    expect(resolveCard).toHaveBeenCalledTimes(run.deck.length)
    expect(deck.map((c) => c.uid)).toEqual(run.deck.map((c) => c.uid))
  })
})

describe('partie complète avec le faux moteur', () => {
  /** Joue une run en prenant toujours la première option, en gagnant chaque combat. */
  function autoplay(seed: number, heroId: 'sentinelle' | 'ombre'): RunState {
    let run = newRun(heroId, seed)
    for (let step = 0; step < 1000; step++) {
      const s = run.screen
      if (s === 'victory' || s === 'defeat') return run
      let action: RunAction
      if (s === 'map') action = { type: 'selectNode', nodeId: availableNodes(run)[0] }
      else if (s === 'combat') {
        run = accept(run, { type: 'combatUpdate', combat: { ...run.combat!, phase: 'won', xpEarned: 2 } })
        action = { type: 'combatFinish' }
      } else if (s === 'reward') action = { type: 'pickCardReward', cardId: run.reward!.cardChoices[0] ?? null }
      else if (s === 'levelup') action = { type: 'closeLevelUp' }
      else if (s === 'shop') action = run.gold >= run.shop!.cards[0].price && !run.shop!.cards[0].sold ? { type: 'shopBuyCard', index: 0 } : { type: 'leaveShop' }
      else if (s === 'event') {
        const choices = FIXTURE.events[run.event!.eventId].choices
        const index = choices.findIndex((_, i) => eventChoiceAvailable(run, i))
        action = run.event!.chosen === null && index >= 0 ? { type: 'eventChoice', index } : { type: 'eventContinue' }
      } else if (s === 'cardSelect') action = { type: 'selectCard', uid: selectableCards(run)[0] }
      else if (s === 'rest') action = { type: 'rest', choice: step % 2 && run.deck.some((c) => !c.upgraded) ? 'forge' : 'heal' }
      else if (s === 'treasure') action = run.treasure && !run.treasure.taken ? { type: 'takeTreasure' } : { type: 'leaveTreasure' }
      else action = { type: 'nextAct' }
      run = accept(run, action)
      expect(JSON.parse(JSON.stringify(run))).toStrictEqual(run)
    }
    throw new Error('la run ne se termine pas')
  }

  it('atteint la victoire sans jamais bloquer', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const run = autoplay(seed, seed % 2 ? 'sentinelle' : 'ombre')
      expect(run.screen).toBe('victory')
      expect(run.act).toBe(3)
      expect(run.stats.bossesWon).toBe(3)
      expect(run.stats.floorsClimbed).toBe(3 * RULES.actFloors)
      expect(run.level).toBeGreaterThan(1)
      expect(run.maxEnergy).toBeLessThanOrEqual(RULES.maxEnergyCap)
      expect(new Set(run.deck.map((c) => c.uid)).size).toBe(run.deck.length)
    }
  })
})
