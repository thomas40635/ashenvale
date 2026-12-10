// Bots du simulateur avec le vrai contenu : pouvoirs du bot simple (au début de son tour) et du bot tactique (dans sa
// recherche), emplacements imposés, rapports de combat (pouvoirs, coups de chance), politique d'achat dans l'arbre.
import { describe, expect, it } from 'vitest'
import { CONTENT } from '../data'
import { canUsePower, createCombat } from '../engine'
import { allocationCost, emptyProfile, treeNode } from '../run'
import type { CombatSetup, CombatState, HeroId, Profile } from '../types'
import { applyCombatMove, chooseCombatMove, playRun } from './bot'
import { campaignReport, powerStats, report, summarizeRun } from './stats'
import { chooseTacticalMove, resetTactics } from './tactics'
import { nextTreePurchase, presetProfile, spendTreePoints, treePriority } from './treePolicy'

const HEROES = Object.keys(CONTENT.heroes) as HeroId[]

/** Combat du héros avec un deck d'une seule carte et ses pouvoirs donnés (emplacement 1 d'abord). */
function fight(heroId: HeroId, card: string, enemies: string[], powers: string[], extra: Partial<CombatSetup> = {}): CombatState {
  return createCombat({
    seed: 7,
    heroId,
    hp: 60,
    maxHp: 60,
    maxEnergy: 3,
    deck: Array.from({ length: 10 }, (_, i) => ({ uid: `d${i + 1}`, defId: card, upgraded: false })),
    sources: [],
    enemies,
    kind: 'combat',
    powers: powers.map((id) => ({ id, upgraded: false })),
    ...extra,
  }).state
}

describe('bot simple : les pouvoirs au début de son tour', () => {
  it('utilise un pouvoir prêt, payable et qui a une prise avant toute carte, puis joue ses cartes', () => {
    const s = fight('ombre', 'dague', ['rat'], ['lame-fantome'])
    expect(chooseCombatMove(s)).toEqual({ type: 'power', slot: 0 })
    const used = applyCombatMove(s, { type: 'power', slot: 0 }).state
    expect(used.powers[0].wait).toBe(used.powers[0].cooldown)
    expect(used.player.statuses.fantome).toBe(2)
    expect(chooseCombatMove(used).type).toBe('play')
  })

  it('pas après une carte jouée ; pas sans prise (Sang bouillant sans Rage)', () => {
    const s = fight('ombre', 'dague', ['rat'], ['lame-fantome'])
    expect(chooseCombatMove({ ...s, cardsPlayedThisTurn: 1 }).type).toBe('play')
    const sentinelle = fight('sentinelle', 'epee', ['rat'], ['sang-bouillant'])
    expect(canUsePower(sentinelle, 0)).toEqual({ ok: false, reason: 'nothing' })
    expect(chooseCombatMove(sentinelle).type).toBe('play')
  })

  it('pouvoir qui vise : l’ennemi où il sert (Mise à mort sur l’ennemi marqué, pas sur le plus faible)', () => {
    const s = fight('traqueuse', 'repli', ['rat', 'cultiste'], ['mise-a-mort'])
    const marked = structuredClone(s)
    marked.enemies[1].statuses.marque = 3
    expect(chooseCombatMove(marked)).toEqual({ type: 'power', slot: 0, targetUid: marked.enemies[1].uid })
  })
})

describe('bot tactique : les pouvoirs dans la recherche', () => {
  it('achève avec Mise à mort quand aucune carte ne peut le faire', () => {
    resetTactics()
    let s = structuredClone(fight('traqueuse', 'repli', ['rat'], ['mise-a-mort']))
    s.enemies[0].hp = 3
    s.enemies[0].statuses.marque = 4
    const moves: string[] = []
    for (let i = 0; i < 10 && s.phase === 'player'; i++) {
      const move = chooseTacticalMove(s)
      moves.push(move.type)
      if (move.type === 'end') break
      s = applyCombatMove(s, move).state
    }
    expect(moves).toContain('power')
    expect(s.phase).toBe('won')
    resetTactics()
  })

  it('ne gâche pas un pouvoir sans prise : jamais proposé quand il est refusé', () => {
    resetTactics()
    const s = fight('sentinelle', 'epee', ['rat'], ['sang-bouillant'])
    expect(chooseTacticalMove(s).type).not.toBe('power')
    resetTactics()
  })
})

describe('runs : emplacements imposés et rapports de combat', () => {
  it('--powers 0 : aucun pouvoir ; 2 : les deux pouvoirs du héros à chaque combat, même sans Éveil', () => {
    const none = playRun('sentinelle', 3, { bot: 'simple', powers: 0 })
    expect(none.combats.every((c) => c.powers.length === 0 && Object.keys(c.powerUses).length === 0)).toBe(true)
    const both = playRun('ombre', 3, { bot: 'simple', powers: 2 })
    expect(both.combats.every((c) => c.powers.join() === CONTENT.heroes.ombre.powers.join())).toBe(true)
    expect(both.combats.some((c) => (c.powerUses.contagion ?? 0) + (c.powerUses['lame-fantome'] ?? 0) > 0)).toBe(true)
  })

  it('un pouvoir sert dès qu’il est prêt (bot simple), jamais deux tours de suite sans Résurgence', () => {
    const r = playRun('heretique', 5, { bot: 'simple', powers: 2 })
    const uses = r.combats.reduce((n, c) => n + (c.powerUses.echo ?? 0), 0)
    expect(uses).toBeGreaterThan(0)
    expect(r.combats.every((c) => c.powerBackToBack === 0)).toBe(true)
  })

  it('points de la run, profil au départ, nœuds en vigueur ; coups de chance comptés (Ombre, Chance 2)', () => {
    const r = playRun('ombre', 11, { bot: 'simple' })
    expect(r.points).toBe(r.run.treePoints)
    expect(r.points).toBeGreaterThan(0)
    expect(r.startEarned).toBe(0)
    expect(r.tree).toEqual(r.run.tree)
    expect(r.profile.earned).toBe(r.points)
    const lucky = r.combats.reduce((n, c) => n + c.luckyDraws, 0)
    expect(lucky).toBeGreaterThan(0)
    for (const c of r.combats) expect(c.luckyKnown).toBeLessThanOrEqual(c.luckyDraws)
    // Chance du combat lue (lieu compris) ; à Chance 0, aucun coup de chance (Sentinelle sans achat : Chance 0 hors lieux).
    const plain = [11, 12, 13].flatMap((seed) => playRun('sentinelle', seed, { bot: 'simple', spendPoints: false }).combats)
    expect(plain.some((c) => c.luck === 0)).toBe(true)
    for (const c of plain) if (c.luck === 0) expect(c.luckyDraws).toBe(0)
  })

  it('rapports texte : pouvoirs par combat, coups de chance, points ; campagne par rang de run', () => {
    const runs = [1, 2].map((seed) => summarizeRun(playRun('traqueuse', seed, { bot: 'simple' })))
    const stats = powerStats(runs)
    expect(stats.map((p) => p.powerId)).toContain('recuperation')
    const lines = report(runs).join('\n')
    expect(lines).toContain('Pouvoirs : utilisations par combat')
    expect(lines).toContain('coups de chance par combat')
    expect(lines).toContain('points par run')
    let profile: Profile = emptyProfile()
    const campaign = [0, 1].map((r) => {
      const run = playRun('traqueuse', 20 + r, { bot: 'simple', profile })
      profile = run.profile
      return summarizeRun(run, { index: r + 1, player: 0 })
    })
    expect(campaign[1].startEarned).toBe(campaign[0].points)
    expect(campaignReport(campaign).join('\n')).toContain('run  2')
  })
})

describe('politique d’achat dans l’arbre (treePolicy)', () => {
  it('une liste par héros : un nœud par rang, un seul côté par fourche, l’Arme du héros en premier', () => {
    for (const heroId of HEROES) {
      const list = treePriority(heroId)
      const ranks = list.map((id) => `${treeNode(id)!.branch}:${treeNode(id)!.tier}`)
      expect(new Set(ranks).size, heroId).toBe(ranks.length)
      expect(treeNode(list[0])!.branch, heroId).toBe('heros')
      // Toute la liste forme une allocation complète : un nœud à chaque rang de chaque branche.
      const all = new Set(CONTENT.tree!.map((n) => `${n.branch}:${n.tier}`))
      expect(new Set(ranks), heroId).toEqual(all)
    }
  })

  it('achète dès qu’il peut, dans l’ordre ; attend sans sauter quand le suivant est trop cher', () => {
    expect(nextTreePurchase(emptyProfile(), 'ombre')).toBeNull()
    const one = { ...emptyProfile(), points: 1, earned: 1 }
    expect(nextTreePurchase(one, 'ombre')).toBe(treePriority('ombre')[0])
    const list = treePriority('sentinelle')
    // Assez pour les premiers nœuds de la liste, un point de moins que le suivant.
    let budget = 0
    let i = 0
    while (allocationCost(list.slice(0, i + 1)) <= 6) i++
    budget = allocationCost(list.slice(0, i)) + treeNode(list[i])!.cost - 1
    const spent = spendTreePoints({ ...emptyProfile(), points: budget, earned: budget }, 'sentinelle')
    expect(spent.nodes).toEqual(list.slice(0, i))
    expect(spent.points).toBe(treeNode(list[i])!.cost - 1)
    expect(nextTreePurchase(spent, 'sentinelle')).toBeNull()
  })

  it('profils préparés : N points dépensés par la liste ; arbre complet sans point libre', () => {
    for (const heroId of HEROES) {
      const full = presetProfile(heroId, 'full')
      expect(full.nodes).toEqual(treePriority(heroId))
      expect(full.points).toBe(0)
      expect(full.earned).toBe(allocationCost(treePriority(heroId)))
      const twenty = presetProfile(heroId, 20)
      expect(twenty.earned).toBe(20)
      expect(twenty.points + allocationCost(twenty.nodes)).toBe(20)
    }
  })
})
