// Invariants de l'arbre et du profil, par tirages au hasard (test de propriété, graines fixes) : 500 suites de 1 à 40
// opérations tirées parmi achat, échange, oubli, achat refusé, versement de points, setTree puis combat, soin, perte
// de PV hors combat, gain ou perte de PV max, boss vaincu. Après chaque opération, les invariants du document de
// conception (§4.7) ; à la fin de chaque suite, la neutralité : appliquer une allocation B puis revenir à A (chacune
// prise au début d'un combat) redonne exactement ce qu'appliquer A directement donne.
import { beforeAll, describe, expect, it } from 'vitest'
import { setContent } from '../content'
import { CONTENT } from '../data'
import { combatLuck } from '../engine'
import { pick, randInt, rand, seedState } from '../rng'
import type { HasRng } from '../rng'
import type { CombatKind, HeroId, Profile, RunState } from '../types'
import { finishCombat, startCombat } from './combat'
import { runLuck } from './luck'
import { changeHp, changeMaxHp } from './outcomes'
import { canBuyNode, creditRun, editTree, emptyProfile } from './profile'
import { runReducer } from './reducer'
import { commonPool, heroPool } from './rewards'
import { isRunState } from './save'
import { buildSources } from './sources'
import { newRun, syncRun } from './state'
import {
  allocationCost,
  effectiveDeck,
  effectivePrice,
  equippedPowers,
  forkPartner,
  isValidAllocation,
  restForgeBonus,
  rewardCardCount,
  treeNode,
  treeNodes,
  unlockedNodes,
} from './tree'

beforeAll(() => setContent(CONTENT))

const HEROES: HeroId[] = ['sentinelle', 'ombre', 'traqueuse', 'heretique']
const ENCOUNTER: Record<CombatKind, string> = { combat: 'a1-rats', elite: 'a1-chevalier', boss: 'a1-necromancien' }
const SEQUENCES = 500

interface World {
  profile: Profile
  run: RunState
  /** Points versés en tout (un point versé ne se perd jamais). */
  credited: number
}

/** Le profil modifié hors combat est envoyé à la run (effet au prochain combat), comme le fait le magasin. */
function sync(w: World): void {
  w.run = runReducer(w.run, { type: 'setTree', nodes: w.profile.nodes })
}

/**
 * Un combat : l'allocation qui attend entre en vigueur, PV de fin tirés depuis les PV donnés au combat (au moins 1 ;
 * `(start) => start` : fini sans perte ni soin), retour à la carte.
 */
function fight(run: RunState, kind: CombatKind, end: (start: number) => number): RunState {
  const next = structuredClone(run)
  next.screen = 'map'
  if (!startCombat(next, ENCOUNTER[kind])) throw new Error('rencontre inconnue')
  const combat = next.combat!
  next.combat = { ...combat, phase: 'won', player: { ...combat.player, hp: end(next.hp) } }
  finishCombat(next)
  next.screen = 'map'
  next.reward = null
  next.pendingLevelUps = 0
  syncRun(next)
  return next
}

/** Allocation valide au hasard : achats au hasard parmi les nœuds achetables, avec un nombre de points tiré. */
function randomAllocation(rng: HasRng): string[] {
  let profile: Profile = { ...emptyProfile(), points: randInt(rng, 0, 93), earned: 0 }
  profile = { ...profile, earned: profile.points }
  for (let i = 0; i < 40; i++) {
    const ok = treeNodes().filter((n) => canBuyNode(profile, n.id) === 'ok')
    if (!ok.length) break
    profile = editTree(profile, null, { type: 'buy', nodeId: pick(rng, ok).id }).profile
  }
  return profile.nodes
}

/** Tout ce que la run tire de l'arbre, lu au début d'un combat (après l'entrée en vigueur de l'allocation). */
function atCombatStart(run: RunState, nodes: string[]) {
  const start = structuredClone(run)
  start.screen = 'map'
  const set = runReducer(start, { type: 'setTree', nodes })
  if (!startCombat(set, ENCOUNTER.combat)) throw new Error('rencontre inconnue')
  const combat = set.combat!
  const unlocked = unlockedNodes(set)
  return {
    tree: set.tree,
    hp: set.hp,
    maxHp: set.maxHp,
    hpLost: set.hpLost,
    baseMaxHp: set.baseMaxHp,
    luck: runLuck(set),
    combatLuck: combatLuck(combat),
    combatHp: [combat.player.hp, combat.player.maxHp],
    sources: combat.sources,
    outOfCombat: buildSources(set),
    powers: combat.powers,
    equipped: equippedPowers(set),
    combatDeck: [...combat.hand, ...combat.drawPile, ...combat.discardPile, ...combat.exhaustPile].sort((a, b) => a.uid.localeCompare(b.uid)),
    deck: effectiveDeck(set),
    pools: [heroPool(set.heroId, unlocked).map((c) => c.id), commonPool(unlocked).map((c) => c.id)],
    price: effectivePrice(set, 100),
    rewardCards: rewardCardCount(set, 'elite'),
    forge: restForgeBonus(set),
  }
}

function checkInvariants(w: World, where: string): void {
  const { profile, run } = w
  // 1. Points : jamais négatifs, points + coût = gagnés, et rien de versé n'est perdu.
  expect(profile.points, where).toBeGreaterThanOrEqual(0)
  expect(profile.points + allocationCost(profile.nodes), where).toBe(profile.earned)
  expect(profile.earned, where).toBe(w.credited)
  // 2. Allocations valides (rang inférieur présent, un nœud par fourche).
  expect(isValidAllocation(profile.nodes), where).toBe(true)
  expect(isValidAllocation(run.tree), where).toBe(true)
  if (run.nextTree !== null) expect(isValidAllocation(run.nextTree), where).toBe(true)
  // PV : PV perdus ≥ 0, 1 ≤ PV ≤ PV max hors défaite, PV max dérivés.
  expect(run.hpLost, where).toBeGreaterThanOrEqual(0)
  expect(run.hp, where).toBeGreaterThanOrEqual(1)
  expect(run.hp, where).toBeLessThanOrEqual(run.maxHp)
  expect(run.baseMaxHp, where).toBeGreaterThanOrEqual(1)
  // 4. Rien de ce que l'arbre donne n'est écrit dans le deck (aucune forge ni transformation dans ces suites).
  expect(run.deck.every((c) => !c.mod && !c.upgraded), where).toBe(true)
}

/** Une opération tirée au hasard ; renvoie son nom. */
function step(w: World, rng: HasRng): string {
  const ops = ['buy', 'buy', 'swap', 'reset', 'refused', 'credit', 'combat', 'heal', 'loss', 'maxHp', 'boss'] as const
  const op = pick(rng, ops)
  switch (op) {
    case 'buy': {
      const ok = treeNodes().filter((n) => canBuyNode(w.profile, n.id) === 'ok')
      if (ok.length) w.profile = editTree(w.profile, w.run, { type: 'buy', nodeId: pick(rng, ok).id }).profile
      sync(w)
      break
    }
    case 'swap': {
      const owned = w.profile.nodes.map((id) => treeNode(id)!).filter((n) => forkPartner(n))
      if (owned.length) {
        const partner = forkPartner(pick(rng, owned))!
        const before = w.profile.points
        const r = editTree(w.profile, w.run, { type: 'buy', nodeId: partner.id })
        expect(r.refused).toBeUndefined()
        // L'échange est gratuit.
        expect(r.profile.points).toBe(before)
        w.profile = r.profile
      }
      sync(w)
      break
    }
    case 'reset':
      w.profile = editTree(w.profile, w.run, { type: 'reset' }).profile
      expect(w.profile.points).toBe(w.profile.earned)
      sync(w)
      break
    case 'refused': {
      const refused = treeNodes().filter((n) => ['locked', 'points', 'owned'].includes(canBuyNode(w.profile, n.id)))
      if (refused.length) {
        const r = editTree(w.profile, w.run, { type: 'buy', nodeId: pick(rng, refused).id })
        expect(r.refused).toBeDefined()
        expect(r.profile).toBe(w.profile)
      }
      // En combat, tout est refusé.
      expect(editTree(w.profile, { screen: 'combat' }, { type: 'reset' }).refused).toBe('combat')
      break
    }
    case 'credit': {
      w.run = { ...w.run, treePoints: w.run.treePoints + randInt(rng, 1, 3) }
      const before = w.profile
      w.profile = creditRun(w.profile, w.run)
      w.credited += w.profile.earned - before.earned
      // Idempotent : le même état ne verse rien de plus.
      expect(creditRun(w.profile, w.run)).toBe(w.profile)
      break
    }
    case 'combat': {
      sync(w)
      const kind = pick(rng, ['combat', 'elite', 'boss'] as const)
      w.run = fight(w.run, kind, (start) => randInt(rng, 1, start))
      // Une montée de niveau pendant ce combat verse ses points.
      const before = w.profile.earned
      w.profile = creditRun(w.profile, w.run)
      w.credited += w.profile.earned - before
      expect(w.run.nextTree).toBeNull()
      break
    }
    case 'heal':
      changeHp(w.run, randInt(rng, 1, 30))
      break
    case 'loss':
      changeHp(w.run, -randInt(rng, 1, 60))
      break
    case 'maxHp':
      changeMaxHp(w.run, rand(rng) < 0.5 ? randInt(rng, 1, 10) : -randInt(rng, 1, 20))
      break
    case 'boss':
      w.run.stats.bossesWon += 1
      syncRun(w.run)
      break
  }
  return op
}

describe('invariants de l’arbre et du profil (tirages au hasard)', () => {
  it(`${SEQUENCES} suites de 1 à 40 opérations : points, allocations, PV, neutralité des allocations`, () => {
    const seen = new Set<string>()
    let total = 0
    let fights = 0
    for (let seq = 0; seq < SEQUENCES; seq++) {
      const rng: HasRng = { rngState: seedState(7000 + seq) }
      const heroId = HEROES[seq % HEROES.length]
      const w: World = { profile: emptyProfile(), run: newRun(heroId, 100 + seq, { id: `p-${seq}` }), credited: 0 }
      const count = randInt(rng, 1, 40)
      for (let i = 0; i < count; i++) {
        const op = step(w, rng)
        seen.add(op)
        total += 1
        if (op === 'combat') fights += 1
        checkInvariants(w, `suite ${seq}, opération ${i} (${op})`)
      }
      // 3. Neutralité : B puis A, chacune au début d'un combat (fini sans perte de PV), égale A directement.
      const a = w.profile.nodes
      const b = rand(rng) < 0.4 ? [] : randomAllocation(rng)
      const direct = atCombatStart(w.run, a)
      const detour = fight(runReducer({ ...structuredClone(w.run), screen: 'map' }, { type: 'setTree', nodes: b }), 'combat', (start) => start)
      expect(atCombatStart(detour, a), `suite ${seq} : allocation B puis A`).toEqual(direct)
      // En particulier, un oubli suivi de la même allocation redonne exactement les mêmes PV.
      const forgot = fight(runReducer({ ...structuredClone(w.run), screen: 'map' }, { type: 'setTree', nodes: [] }), 'combat', (start) => start)
      const again = atCombatStart(forgot, a)
      expect([again.hp, again.maxHp, again.hpLost], `suite ${seq} : oubli puis la même allocation`).toEqual([direct.hp, direct.maxHp, direct.hpLost])
      // Une perte hors combat (événement) entre les deux, même plafonnée (« elle ne tue pas ») : neutre aussi.
      const loss = randInt(rng, 1, 120)
      const viaA = fight(runReducer({ ...structuredClone(w.run), screen: 'map' }, { type: 'setTree', nodes: a }), 'combat', (start) => start)
      changeHp(viaA, -loss)
      const viaB = fight(runReducer({ ...structuredClone(w.run), screen: 'map' }, { type: 'setTree', nodes: b }), 'combat', (start) => start)
      changeHp(viaB, -loss)
      expect(atCombatStart(viaB, a), `suite ${seq} : allocation B, perte de ${loss} PV, puis A`).toEqual(atCombatStart(viaA, a))
      // Sauvegarde : relue telle quelle, PV recalculés à l'identique.
      const saved = JSON.parse(JSON.stringify(w.run))
      expect(isRunState(saved), `suite ${seq} : sauvegarde`).toBe(true)
      syncRun(saved)
      expect(saved).toStrictEqual(w.run)
    }
    // Le tirage a bien visité chaque opération, assez souvent.
    expect([...seen].sort()).toEqual(['boss', 'buy', 'combat', 'credit', 'heal', 'loss', 'maxHp', 'refused', 'reset', 'swap'])
    expect(total).toBeGreaterThan(SEQUENCES * 15)
    expect(fights).toBeGreaterThan(SEQUENCES)
  }, 120_000)

  it('aucune suite d’achats et d’oublis hors combat ne fait gagner de PV, d’or, de cartes ni de points', () => {
    for (let seq = 0; seq < 100; seq++) {
      const rng: HasRng = { rngState: seedState(9100 + seq) }
      const heroId = HEROES[seq % HEROES.length]
      const run = newRun(heroId, 500 + seq)
      run.hpLost = randInt(rng, 0, 60)
      syncRun(run)
      const start = fight(run, 'combat', (s) => s)
      let w: World = { profile: { ...emptyProfile(), points: 40, earned: 40 }, run: start, credited: 40 }
      const ref = atCombatStart(start, [])
      for (let i = 0; i < 30; i++) {
        const op = pick(rng, ['buy', 'buy', 'swap', 'reset'] as const)
        if (op === 'reset') w.profile = editTree(w.profile, w.run, { type: 'reset' }).profile
        else if (op === 'swap') {
          const owned = w.profile.nodes.map((id) => treeNode(id)!).filter((n) => forkPartner(n))
          if (owned.length) w.profile = editTree(w.profile, w.run, { type: 'buy', nodeId: forkPartner(pick(rng, owned))!.id }).profile
        } else {
          const ok = treeNodes().filter((n) => canBuyNode(w.profile, n.id) === 'ok')
          if (ok.length) w.profile = editTree(w.profile, w.run, { type: 'buy', nodeId: pick(rng, ok).id }).profile
        }
        sync(w)
      }
      // Hors combat, rien n'a bougé dans la run : ni PV, ni or, ni deck, ni points.
      expect([w.run.hp, w.run.maxHp, w.run.gold, w.run.deck, w.run.treePoints]).toEqual([start.hp, start.maxHp, start.gold, start.deck, start.treePoints])
      expect(w.profile.earned).toBe(40)
      // Puis tout oublier : exactement l'état de départ au combat suivant.
      w = { ...w, profile: editTree(w.profile, w.run, { type: 'reset' }).profile }
      sync(w)
      expect(atCombatStart(w.run, [])).toEqual(ref)
    }
  }, 60_000)
})
