// Arbre de compétences dans la run, avec le vrai contenu et le vrai moteur : chaque nœud produit l'effet écrit
// (une run, une allocation d'un seul nœud, la valeur lue), tout est lu en direct, et une modification de l'allocation
// n'agit qu'à partir du combat suivant.
import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { CONTENT } from '../data'
import { combatLuck, resolveCard } from '../engine'
import type { CombatKind, HeroId, MapNode, NodeKind, RunState } from '../types'
import { accept, node } from './__fixtures__/runs'
import { runLuck } from './luck'
import { runReducer } from './reducer'
import { restHealAmount } from './rest'
import { commonPool, rollCardChoices } from './rewards'
import { selectableCards } from './select'
import { generateShop } from './shop'
import { buildSources, playerHealPct, xpPctAll } from './sources'
import { newRun, syncRun } from './state'
import {
  activeCardMods,
  activeForges,
  allocationCost,
  effectiveDeck,
  effectivePrice,
  equippedPowers,
  isValidAllocation,
  nodeText,
  rewardCardCount,
  restForgeBonus,
  runCard,
  shopDiscountPct,
  shopExtraCards,
  treeCooldownDelta,
  treeGoldPct,
  treeMaxHp,
  treeNode,
  treeNodes,
  treeSources,
  unlockedNodes,
} from './tree'

beforeAll(() => setContent(CONTENT))

const ENCOUNTER: Record<CombatKind, string> = { combat: 'a1-rats', elite: 'a1-chevalier', boss: 'a1-necromancien' }

/** Run du héros avec cette allocation en vigueur (un nœud seul : pas de validation, la valeur seule est lue). */
function withTree(tree: string[], heroId: HeroId = 'sentinelle', seed = 42): RunState {
  const run = newRun(heroId, seed)
  run.tree = tree
  syncRun(run)
  return run
}

/** Carte de trois nœuds : 'a' (la sorte demandée) → 'b' (combat) → boss, sans lieu (aucun effet de lieu). */
function on(run: RunState, kind: NodeKind, extra: Partial<MapNode> = {}): RunState {
  const fightKind = kind === 'combat' || kind === 'elite' || kind === 'boss' ? kind : null
  run.map = {
    act: 1,
    rows: 3,
    nodes: [
      node('a', 0, kind, ['b'], fightKind ? { encounterId: ENCOUNTER[fightKind], ...extra } : extra),
      node('b', 1, 'combat', ['boss'], { encounterId: ENCOUNTER.combat }),
      node('boss', 2, 'boss', [], { encounterId: ENCOUNTER.boss }),
    ],
  }
  return run
}

/** Entre dans le nœud 'a' (combat de la sorte voulue, ou autre écran). */
const enter = (run: RunState, kind: NodeKind, extra: Partial<MapNode> = {}) => accept(on(run, kind, extra), { type: 'selectNode', nodeId: 'a' })

/** Termine le combat en cours (victoire, PV donnés) et passe la récompense. */
function win(run: RunState, hp = run.combat!.player.hp): RunState {
  const combat = { ...run.combat!, phase: 'won' as const, player: { ...run.combat!.player, hp } }
  return accept(accept(run, { type: 'combatUpdate', combat }), { type: 'combatFinish' })
}

const sourceIds = (run: RunState, kind?: CombatKind) => buildSources(run, kind).map((s) => s.id)

/** Nœud des données (les chiffres sont réglés par l'équilibrage : les tests les lisent ici plutôt qu'en dur). */
const def = (id: string) => treeNode(id)!

/** Cumuls posés par le premier effet `status` du premier déclencheur d'un nœud (Premier sang : sa Rage). */
function triggerStacks(id: string): number {
  const effect = def(id).triggers![0].effects[0]
  if (effect.kind !== 'status') throw new Error(`${id} : pas un effet status`)
  return effect.stacks
}

/** Armure donnée par le premier effet du premier déclencheur d'un nœud (Forteresse, Vigilance). */
function triggerBlock(id: string): number {
  const effect = def(id).triggers![0].effects[0]
  if (effect.kind !== 'block') throw new Error(`${id} : pas un effet block`)
  return effect.amount
}

describe('allocation', () => {
  it('valide : identifiants connus, sans doublon, rang inférieur présent, un nœud par fourche', () => {
    expect(isValidAllocation([])).toBe(true)
    expect(isValidAllocation(['force-affutage'])).toBe(true)
    expect(isValidAllocation(['force-affutage', 'force-armurerie', 'force-rage', 'force-predateur'])).toBe(true)
    // Rang manquant, deux côtés d'une fourche, doublon, inconnu, pas une liste.
    expect(isValidAllocation(['force-armurerie'])).toBe(false)
    expect(isValidAllocation(['force-affutage', 'force-armurerie', 'force-rage', 'force-predateur', 'force-berserker'])).toBe(false)
    expect(isValidAllocation(['heros-arme-a', 'heros-arme-b'])).toBe(false)
    expect(isValidAllocation(['force-affutage', 'force-affutage'])).toBe(false)
    expect(isValidAllocation(['inconnu'])).toBe(false)
    expect(isValidAllocation('force-affutage')).toBe(false)
    expect(isValidAllocation([3])).toBe(false)
    // Le nœud du dessus demande « un nœud du rang inférieur », quel qu'il soit.
    expect(isValidAllocation(['force-affutage', 'force-armurerie', 'force-rage', 'force-berserker', 'force-coups'])).toBe(true)
    expect(allocationCost(['force-affutage', 'force-armurerie', 'heros-arme-b', 'inconnu'])).toBe(1 + 2 + 1)
  })

  it("l'ordre de l'allocation ne change rien : sources et deck identiques", () => {
    const a = withTree(['force-affutage', 'armure-peau', 'heros-arme-a'])
    const b = withTree(['heros-arme-a', 'armure-peau', 'force-affutage'])
    expect(buildSources(b, 'combat')).toEqual(buildSources(a, 'combat'))
    expect(effectiveDeck(b)).toEqual(effectiveDeck(a))
    expect(b.maxHp).toBe(a.maxHp)
  })
})

describe('branche Force', () => {
  it('Affûtage, Prédateur, Berserker, Coups redoublés, Rancune, Rage de vaincre, Premier sang : une source tree:<id>', () => {
    // La forme du passif de chaque nœud (les chiffres viennent des données, réglées par l'équilibrage).
    const shapes: [string, unknown][] = [
      ['force-affutage', { modifiers: [{ kind: 'damageBonus' }] }],
      ['force-predateur', { modifiers: [{ kind: 'damageBonus', vsTargetHpBelowPct: 50 }] }],
      ['force-berserker', { modifiers: [{ kind: 'damageBonus', whenSelfHpBelowPct: 50 }] }],
      ['force-coups', { modifiers: [{ kind: 'critChance' }] }],
      ['force-rancune', { triggers: [{ on: 'playerHit', effects: [{ kind: 'damage', target: 'randomEnemy' }] }] }],
      ['force-vaincre', { triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [{ kind: 'status', status: 'rage', target: 'self' }] }] }],
      ['force-rage', { triggers: [{ on: 'combatStart', effects: [{ kind: 'status', status: 'rage', target: 'self' }] }] }],
    ]
    for (const [id, shape] of shapes) {
      const sources = treeSources(withTree([id]), 'combat')
      expect(sources, id).toHaveLength(1)
      expect(sources[0], id).toMatchObject({ id: `tree:${id}`, origin: 'tree', name: def(id).name, ...(shape as object) })
      expect(sources[0].modifiers, id).toEqual(def(id).modifiers ?? [])
      expect(sources[0].triggers, id).toEqual(def(id).triggers ?? [])
    }
  })

  it('Premier sang : sa Rage dès le début du combat (vrai moteur)', () => {
    const fight = enter(withTree(['force-rage']), 'combat')
    expect(triggerStacks('force-rage')).toBeGreaterThan(0)
    expect(fight.combat!.player.statuses.rage).toBe(triggerStacks('force-rage'))
    expect(enter(withTree([]), 'combat').combat!.player.statuses.rage).toBeUndefined()
  })

  it('Tueur de géants : dans les sources des combats de boss seulement, jamais dans les sommes hors combat', () => {
    const run = withTree(['force-geants'])
    expect(sourceIds(run, 'boss')).toContain('tree:force-geants')
    expect(sourceIds(run, 'combat')).not.toContain('tree:force-geants')
    expect(sourceIds(run, 'elite')).not.toContain('tree:force-geants')
    expect(sourceIds(run)).not.toContain('tree:force-geants')
    run.nodeId = 'b'
    const boss = accept(on(run, 'repos'), { type: 'selectNode', nodeId: 'boss' })
    expect(boss.combat!.sources.map((s) => s.id)).toContain('tree:force-geants')
    expect(enter(withTree(['force-geants']), 'combat').combat!.sources.map((s) => s.id)).not.toContain('tree:force-geants')
  })

  it('Armurerie : Échauffement et Coup de bélier entrent dans les pools', () => {
    const ids = (tree: string[]) => commonPool(unlockedNodes(withTree(tree))).map((c) => c.id)
    expect(ids([])).not.toContain('echauffement')
    expect(ids([])).not.toContain('coup-de-belier')
    expect(ids(['force-armurerie'])).toEqual(expect.arrayContaining(['echauffement', 'coup-de-belier']))
    expect(ids(['force-armurerie'])).not.toContain('cuirasse')
  })
})

describe('branche Armure', () => {
  it('Peau dure et Constitution : PV max et PV actuels relevés, rien d’écrit dans la run', () => {
    const peau = def('armure-peau').maxHp!
    const constitution = def('armure-constitution').maxHp!
    expect(peau).toBeGreaterThan(0)
    expect(constitution).toBeGreaterThan(0)
    const run = withTree(['armure-peau'])
    expect([run.hp, run.maxHp, run.baseMaxHp, run.hpLost]).toEqual([80 + peau, 80 + peau, 80, 0])
    expect(treeMaxHp(withTree(['armure-constitution']))).toBe(constitution)
    expect(withTree(['armure-peau', 'armure-constitution']).maxHp).toBe(80 + peau + constitution)
    expect(enter(withTree(['armure-peau']), 'combat').combat!.player).toMatchObject({ hp: 80 + peau, maxHp: 80 + peau })
  })

  it('Robustesse : +1 PV max par boss vaincu de la run, lu en direct (boss déjà vaincus compris)', () => {
    const run = withTree(['armure-robustesse'])
    expect(run.maxHp).toBe(80)
    run.stats.bossesWon = 2
    syncRun(run)
    expect([run.hp, run.maxHp]).toEqual([82, 82])
    // Un boss vaincu en combat compte aussitôt.
    run.nodeId = 'b'
    const boss = accept(on(run, 'repos'), { type: 'selectNode', nodeId: 'boss' })
    const done = win(boss, 50)
    expect(done.stats.bossesWon).toBe(3)
    expect(done.maxHp).toBe(83)
    expect(done.hp).toBe(50 + 1)
  })

  it('Fonderie : Garde de fer et Cuirasse entrent dans les pools', () => {
    const ids = commonPool(unlockedNodes(withTree(['armure-fonderie']))).map((c) => c.id)
    expect(ids).toEqual(expect.arrayContaining(['garde-de-fer', 'cuirasse']))
  })

  it('Forgeron : le repos qui forge forge la carte choisie, puis une de plus au hasard', () => {
    expect(restForgeBonus(withTree(['armure-forgeron']))).toBe(1)
    const rest = enter(withTree(['armure-forgeron']), 'repos')
    const select = accept(rest, { type: 'rest', choice: 'forge' })
    expect(select.cardSelect?.forgeBonus).toBe(1)
    const forged = accept(select, { type: 'selectCard', uid: 'd1' })
    expect(forged.deck.find((c) => c.uid === 'd1')!.upgraded).toBe(true)
    expect(forged.deck.filter((c) => c.upgraded)).toHaveLength(2)
    // Sans Forgeron : une seule carte.
    const plain = accept(accept(enter(withTree([]), 'repos'), { type: 'rest', choice: 'forge' }), { type: 'selectCard', uid: 'd1' })
    expect(plain.deck.filter((c) => c.upgraded)).toHaveLength(1)
    // Plus rien à forger après la carte choisie : rien de plus.
    const last = enter(withTree(['armure-forgeron']), 'repos')
    for (const c of last.deck) c.upgraded = c.uid !== 'd1'
    const one = accept(accept(last, { type: 'rest', choice: 'forge' }), { type: 'selectCard', uid: 'd1' })
    expect(one.deck.every((c) => c.upgraded)).toBe(true)
  })

  it('Forteresse : son armure au premier tour ; Vigilance : la sienne au premier tour des boss seulement', () => {
    expect(triggerBlock('armure-forteresse')).toBeGreaterThan(0)
    expect(enter(withTree(['armure-forteresse']), 'combat').combat!.player.block).toBe(triggerBlock('armure-forteresse'))
    expect(enter(withTree(['armure-vigilance']), 'combat').combat!.player.block).toBe(0)
    const run = withTree(['armure-vigilance'])
    run.nodeId = 'b'
    expect(accept(on(run, 'repos'), { type: 'selectNode', nodeId: 'boss' }).combat!.player.block).toBe(triggerBlock('armure-vigilance'))
  })

  it('Alchimiste : soins reçus +50 %, au repos compris ; Vampire : soigne 3 par ennemi vaincu', () => {
    const run = withTree(['armure-alchimiste'])
    expect(playerHealPct(run)).toBe(50)
    run.hpLost = 60
    syncRun(run)
    const healed = accept(enter(run, 'repos'), { type: 'rest', choice: 'heal' })
    expect(healed.hp).toBe(20 + Math.floor(Math.floor(80 * 0.3) * 1.5))
    expect(treeSources(withTree(['armure-vampire']), 'combat')[0].triggers).toEqual([
      { on: 'enemyDied', filter: { notSummon: true }, effects: [{ kind: 'heal', amount: 3 }] },
    ])
  })
})

describe('branche Chance', () => {
  it('Trèfle +1, Fer à cheval +2, Fortune +2 : Chance hors combat et en combat, bornée à 10', () => {
    expect(runLuck(withTree([], 'sentinelle'))).toBe(0)
    expect(runLuck(withTree(['chance-trefle']))).toBe(1)
    expect(runLuck(withTree(['chance-trefle', 'chance-fer', 'chance-fortune'], 'ombre'))).toBe(2 + 5)
    const fight = enter(withTree(['chance-trefle', 'chance-fer'], 'ombre'), 'combat')
    expect(fight.combat!.luck).toBe(2)
    expect(combatLuck(fight.combat!)).toBe(5)
    const lucky = withTree(['chance-trefle', 'chance-fer', 'chance-fortune'], 'ombre')
    lucky.luck = 9
    expect(runLuck(lucky)).toBe(RULES.maxLuck)
  })

  it('Érudit : XP +25 % sur l’XP de victoire', () => {
    const run = withTree(['chance-erudit'])
    expect(xpPctAll(run)).toBe(25)
    const done = win(enter(run, 'elite'))
    expect(done.reward!.xp).toBe(Math.floor(RULES.xpPerVictory.elite * 1.25))
  })

  it('Bourse : or des victoires +25 %, arrondi bas', () => {
    expect(treeGoldPct(withTree(['chance-bourse']))).toBe(25)
    const plain = win(enter(withTree([]), 'combat'))
    const rich = win(enter(withTree(['chance-bourse']), 'combat'))
    // Même graine, même tirage d'or : seul le bonus change.
    expect(rich.reward!.gold).toBe(Math.floor(plain.reward!.gold * 1.25))
  })

  it('Tripot : Bonne pioche et Coup de dés entrent dans les pools', () => {
    const ids = commonPool(unlockedNodes(withTree(['chance-tripot']))).map((c) => c.id)
    expect(ids).toEqual(expect.arrayContaining(['bonne-pioche', 'coup-de-des']))
  })

  it('Colporteur : une carte de plus au marchand, tirée du pool commun', () => {
    expect(shopExtraCards(withTree(['chance-colporteur']))).toBe(1)
    const shop = generateShop(withTree(['chance-colporteur']))
    expect(shop.cards).toHaveLength(RULES.shopCards + 1)
    expect(CONTENT.cards[shop.cards.at(-1)!.cardId].hero).toBeUndefined()
    expect(generateShop(withTree([])).cards).toHaveLength(RULES.shopCards)
  })

  it('Flair : 4 cartes après une élite ou un boss, 3 après un combat, jamais 5 (aucun coup de chance)', () => {
    const run = withTree(['chance-flair'])
    expect(rewardCardCount(run, 'elite')).toBe(4)
    expect(rewardCardCount(run, 'boss')).toBe(4)
    expect(rewardCardCount(run, 'combat')).toBe(3)
    expect(rewardCardCount(withTree([]), 'elite')).toBe(3)
    for (let seed = 1; seed <= 60; seed++) {
      const { cards, lucky } = rollCardChoices({ rngState: seed }, 'ombre', 'elite', { count: 4, luck: 10 })
      expect(cards).toHaveLength(4)
      expect(lucky).toBe(false)
    }
    const done = win(enter(withTree(['chance-flair']), 'elite'))
    expect(done.reward!.cardChoices).toHaveLength(4)
  })

  it('Tacticien : Pioche 2 au tour 1 des élites et des boss seulement', () => {
    expect(enter(withTree(['chance-tacticien']), 'elite').combat!.hand).toHaveLength(RULES.handSize + 2)
    expect(enter(withTree(['chance-tacticien']), 'combat').combat!.hand).toHaveLength(RULES.handSize)
  })

  it('Marchandage : prix −20 % (arrondi au plus proche) payés au marchand, cartes, relique et retrait', () => {
    const run = withTree(['chance-marchandage'])
    expect(shopDiscountPct(run)).toBe(20)
    expect(effectivePrice(run, 52)).toBe(42)
    expect(effectivePrice(withTree([]), 52)).toBe(52)
    const shop = enter(withTree(['chance-marchandage']), 'marchand')
    shop.gold = 1000
    const price = shop.shop!.cards[0].price
    const bought = accept(shop, { type: 'shopBuyCard', index: 0 })
    expect(bought.gold).toBe(1000 - Math.round(price * 0.8))
    const relic = shop.shop!.relic!
    const pickup = CONTENT.relics[relic.relicId].onPickup?.find((o) => o.kind === 'gold')
    const gain = pickup?.kind === 'gold' ? pickup.amount : 0
    expect(accept(shop, { type: 'shopBuyRelic' }).gold).toBe(1000 - Math.round(relic.price * 0.8) + gain)
    const select = accept(shop, { type: 'shopRemoveCard' })
    expect(select.cardSelect!.price).toBe(Math.round(RULES.prices.remove * 0.8))
  })
})

describe('branche Pouvoirs', () => {
  it('Éveil : l’emplacement 2 ; Discipline et Transcendance : leurs pouvoirs améliorés', () => {
    expect(equippedPowers(withTree([]))).toEqual([{ id: 'sang-bouillant', upgraded: false }])
    expect(equippedPowers(withTree(['pouvoirs-eveil']))).toEqual([
      { id: 'sang-bouillant', upgraded: false },
      { id: 'charge', upgraded: false },
    ])
    expect(equippedPowers(withTree(['pouvoirs-eveil', 'pouvoirs-discipline', 'pouvoirs-transcendance'], 'heretique'))).toEqual([
      { id: 'echo', upgraded: true },
      { id: 'canalisation', upgraded: true },
    ])
    // En combat (vrai moteur) : délais améliorés.
    const fight = enter(withTree(['pouvoirs-eveil', 'pouvoirs-discipline'], 'traqueuse'), 'combat')
    expect(fight.combat!.powers).toEqual([
      { id: 'recuperation', upgraded: true, cooldown: 2, wait: 0 },
      { id: 'mise-a-mort', upgraded: false, cooldown: 4, wait: 0 },
    ])
  })

  it('Vivacité : délais −1 dans les combats de boss seulement, jamais sous RULES.minPowerCooldown', () => {
    const run = withTree(['pouvoirs-eveil', 'pouvoirs-discipline', 'pouvoirs-transcendance', 'pouvoirs-vivacite'])
    expect(treeCooldownDelta(run, 'boss')).toBe(-1)
    expect(treeCooldownDelta(run, 'combat')).toBe(0)
    run.nodeId = 'b'
    const boss = accept(on(run, 'repos'), { type: 'selectNode', nodeId: 'boss' })
    // Sang bouillant amélioré : délai 3 → 2 ; Charge améliorée : délai 2, plancher 2.
    expect(boss.combat!.powers.map((p) => p.cooldown)).toEqual([2, RULES.minPowerCooldown])
    expect(enter(withTree(['pouvoirs-vivacite']), 'combat').combat!.powers.map((p) => p.cooldown)).toEqual([4])
  })

  it('Ferveur : +1 mana au tour 1 des boss ; Résurgence : pouvoirs prêts au premier ennemi vaincu d’un combat de boss', () => {
    const run = withTree(['pouvoirs-ferveur'])
    run.nodeId = 'b'
    expect(accept(on(run, 'repos'), { type: 'selectNode', nodeId: 'boss' }).combat!.energy).toBe(RULES.baseEnergy + 1)
    expect(enter(withTree(['pouvoirs-ferveur']), 'combat').combat!.energy).toBe(RULES.baseEnergy)
    // Résurgence ne vaut que dans les combats de boss (réglage de l'équilibrage) : absente des autres combats.
    expect(treeSources(withTree(['pouvoirs-resurgence']), 'combat')).toEqual([])
    expect(treeSources(withTree(['pouvoirs-resurgence']), 'elite')).toEqual([])
    expect(treeSources(withTree(['pouvoirs-resurgence']), 'boss')[0].triggers).toEqual([
      { on: 'enemyDied', filter: { notSummon: true }, limit: 1, effects: [{ kind: 'resetPowers' }] },
    ])
  })

  it('textes : {pouvoir N} devient le nom du pouvoir du héros joué', () => {
    const eveil = treeNodes().find((n) => n.id === 'pouvoirs-eveil')!
    const discipline = treeNodes().find((n) => n.id === 'pouvoirs-discipline')!
    expect(nodeText(eveil, 'sentinelle')).toBe('Débloque Charge')
    expect(nodeText(discipline, 'sentinelle')).toBe('Améliore Sang bouillant')
    expect(nodeText(eveil, 'heretique')).toBe('Débloque Canalisation')
  })
})

describe('branche Héros', () => {
  it('Arme : la transformation du héros sur toutes ses copies, dans le deck du combat comme dans runCard', () => {
    const cases: [HeroId, string, string, string][] = [
      ['sentinelle', 'heros-arme-a', 'epee', 'embrasee'],
      ['sentinelle', 'heros-arme-b', 'epee', 'vampirique'],
      ['ombre', 'heros-arme-a', 'dague', 'de-givre'],
      ['ombre', 'heros-arme-b', 'dague', 'venimeuse'],
      ['traqueuse', 'heros-arme-a', 'tir', 'incendiaire'],
      ['traqueuse', 'heros-arme-b', 'tir', 'barbele'],
      ['heretique', 'heros-arme-a', 'projectile', 'instable'],
      ['heretique', 'heros-arme-b', 'egide', 'gelee'],
    ]
    for (const [heroId, nodeId, defId, modId] of cases) {
      const run = withTree([nodeId], heroId)
      expect(activeCardMods(run), `${heroId} ${nodeId}`).toEqual({ [defId]: modId })
      const copies = effectiveDeck(run).filter((c) => c.defId === defId)
      expect(copies.length, heroId).toBe(4)
      expect(copies.every((c) => c.mod === modId), heroId).toBe(true)
      expect(effectiveDeck(run).filter((c) => c.defId !== defId).some((c) => c.mod), heroId).toBe(false)
      const fight = enter(withTree([nodeId], heroId), 'combat')
      const inCombat = [...fight.combat!.hand, ...fight.combat!.drawPile].filter((c) => c.defId === defId)
      expect(inCombat.every((c) => c.mod === modId), `${heroId} combat`).toBe(true)
      expect(resolveCard(inCombat[0]).modId).toBe(modId)
      // Rien n'est écrit dans le deck de la run.
      expect(fight.deck.some((c) => c.mod), heroId).toBe(false)
    }
  })

  it('Talent, Garde, Maîtrise : la version du héros joué', () => {
    const passive = (nodeId: string, heroId: HeroId) => treeSources(withTree([nodeId], heroId), 'combat').map((s) => s.name)
    expect(passive('heros-talent', 'sentinelle')).toEqual(['Riposte'])
    expect(passive('heros-talent', 'ombre')).toEqual(['Hémorragie'])
    expect(passive('heros-talent', 'traqueuse')).toEqual(['Pisteuse'])
    expect(passive('heros-talent', 'heretique')).toEqual(['Conducteur'])
    expect(passive('heros-maitrise', 'sentinelle')).toEqual(['Colosse'])
    expect(passive('heros-maitrise', 'ombre')).toEqual(['Toxines'])
    expect(passive('heros-maitrise', 'traqueuse')).toEqual(['Traque'])
    expect(passive('heros-maitrise', 'heretique')).toEqual(['Pyromane'])
    expect(passive('heros-garde', 'ombre')).toEqual(['Insaisissable'])
    expect(passive('heros-garde', 'traqueuse')).toEqual(['Ronces'])
    expect(passive('heros-garde', 'heretique')).toEqual(['Hiver éternel'])
    // Bouclier épineux : une transformation, pas un passif.
    expect(passive('heros-garde', 'sentinelle')).toEqual([])
    expect(activeCardMods(withTree(['heros-garde'], 'sentinelle'))).toEqual({ bouclier: 'epineux' })
    // Pisteuse au premier tour (vrai moteur) : Marque 3 à tous les ennemis.
    const fight = enter(withTree(['heros-talent'], 'traqueuse'), 'combat')
    expect(fight.combat!.enemies.every((e) => (e.statuses.marque ?? 0) >= 3)).toBe(true)
  })

  it('Savoir-faire : ses cartes signature comptent comme forgées, et la forge ne les propose pas', () => {
    const heroes: HeroId[] = ['sentinelle', 'ombre', 'traqueuse', 'heretique']
    for (const heroId of heroes) {
      // Cartes de la version du héros (données) : au moins une, toutes dans son deck de départ.
      const ids = def('heros-savoir').heroes![heroId].forgeCards ?? []
      expect(ids.length, heroId).toBeGreaterThan(0)
      for (const id of ids) expect(CONTENT.heroes[heroId].startingDeck, `${heroId} ${id}`).toContain(id)
      const run = withTree(['heros-savoir'], heroId)
      expect([...activeForges(run)].sort(), heroId).toEqual([...ids].sort())
      for (const c of effectiveDeck(run)) expect(c.upgraded, `${heroId} ${c.defId}`).toBe(ids.includes(c.defId))
      expect(run.deck.some((c) => c.upgraded), heroId).toBe(false)
      const select = accept(enter(withTree(['heros-savoir'], heroId), 'repos'), { type: 'rest', choice: 'forge' })
      const offered = selectableCards(select).map((uid) => select.deck.find((c) => c.uid === uid)!.defId)
      for (const id of ids) expect(offered, `${heroId} ${id}`).not.toContain(id)
      const fight = enter(withTree(['heros-savoir'], heroId), 'combat')
      const forged = [...fight.combat!.hand, ...fight.combat!.drawPile].filter((c) => ids.includes(c.defId))
      expect(forged.every((c) => c.upgraded), heroId).toBe(true)
    }
  })
})

describe('application en direct', () => {
  it('une transformation touche aussi une copie ajoutée après l’achat ; un oubli la retire ; l’ancienne passe avant', () => {
    const run = withTree(['heros-arme-a'])
    run.deck.push({ uid: 'd99', defId: 'epee', upgraded: false })
    expect(runCard(run, run.deck.at(-1)!).mod).toBe('embrasee')
    run.tree = []
    expect(runCard(run, run.deck.at(-1)!).mod).toBeUndefined()
    // Run migrée : la transformation inscrite dans l'instance passe avant celle de l'arbre.
    run.tree = ['heros-arme-a']
    run.deck[0] = { ...run.deck[0], mod: 'vampirique' }
    expect(runCard(run, run.deck[0]).mod).toBe('vampirique')
    expect(runCard(run, run.deck[1]).mod).toBe('embrasee')
    // runCard ne modifie jamais l'instance du deck.
    expect(run.deck[1].mod).toBeUndefined()
  })

  it('une carte débloquée déjà prise reste dans le deck après un oubli ; seuls les pools changent', () => {
    const run = enter(withTree(['force-affutage', 'force-armurerie']), 'combat')
    const reward = win(run)
    reward.reward!.cardChoices = ['echauffement']
    const taken = accept(reward, { type: 'pickCardReward', cardId: 'echauffement' })
    const forgot = runReducer(taken, { type: 'setTree', nodes: [] })
    expect(forgot.nextTree).toEqual([])
    const next = accept({ ...forgot, screen: 'map' }, { type: 'selectNode', nodeId: 'b' })
    expect(next.tree).toEqual([])
    expect(next.deck.map((c) => c.defId)).toContain('echauffement')
    expect([...next.combat!.hand, ...next.combat!.drawPile].map((c) => c.defId)).toContain('echauffement')
    expect(commonPool(unlockedNodes(next)).map((c) => c.id)).not.toContain('echauffement')
  })
})

describe('à partir du prochain combat', () => {
  it('setTree sur la carte ne change ni PV max, ni sources, ni prix, ni soin du repos avant le combat suivant', () => {
    const run = withTree([])
    run.hpLost = 40
    syncRun(run)
    const before = structuredClone(run)
    const next = accept(run, { type: 'setTree', nodes: ['armure-peau', 'chance-trefle', 'heros-arme-a'] })
    expect(next.nextTree).toEqual(['armure-peau', 'chance-trefle', 'heros-arme-a'])
    expect(next.tree).toEqual([])
    expect([next.hp, next.maxHp]).toEqual([before.hp, before.maxHp])
    expect(buildSources(next, 'combat')).toEqual(buildSources(before, 'combat'))
    expect(runLuck(next)).toBe(runLuck(before))
    expect(effectiveDeck(next)).toEqual(effectiveDeck(before))
    expect(effectivePrice(accept(next, { type: 'setTree', nodes: ['chance-trefle', 'chance-erudit', 'chance-tripot', 'chance-fer', 'chance-flair', 'chance-marchandage'] }), 100)).toBe(100)
    const rest = enter(structuredClone(next), 'repos')
    expect(restHealAmount(rest)).toBe(restHealAmount(enter(structuredClone(before), 'repos')))
    // Le combat suivant prend l'allocation qui attendait.
    const fight = enter(next, 'combat')
    expect(fight.tree).toEqual(['armure-peau', 'chance-trefle', 'heros-arme-a'])
    expect(fight.nextTree).toBeNull()
    expect([fight.hp, fight.maxHp]).toEqual([46, 86])
    expect(fight.combat!.player).toMatchObject({ hp: 46, maxHp: 86 })
    expect(fight.combat!.sources.map((s) => s.id)).toContain('tree:chance-trefle')
  })

  it('setTree est refusé en combat, pour une allocation invalide, ou quand rien ne change ; null s’il revient à l’allocation en vigueur', () => {
    const fight = enter(withTree(['armure-peau']), 'combat')
    expect(runReducer(fight, { type: 'setTree', nodes: [] })).toBe(fight)
    const map = withTree(['armure-peau'])
    expect(runReducer(map, { type: 'setTree', nodes: ['force-armurerie'] })).toBe(map)
    expect(runReducer(map, { type: 'setTree', nodes: ['armure-peau'] })).toBe(map)
    const pending = accept(map, { type: 'setTree', nodes: ['force-affutage'] })
    expect(runReducer(pending, { type: 'setTree', nodes: ['force-affutage'] })).toBe(pending)
    const back = accept(pending, { type: 'setTree', nodes: ['armure-peau'] })
    expect(back.nextTree).toBeNull()
    // Une fois la run finie, l'écran de fin ne bloque pas l'arbre.
    const over = { ...map, screen: 'defeat' as const }
    expect(accept(over, { type: 'setTree', nodes: [] }).nextTree).toEqual([])
  })

  it('le prix du marchand se lit avec l’allocation du dernier combat', () => {
    const shop = enter(withTree([]), 'marchand')
    shop.gold = 1000
    const pending = accept(shop, { type: 'setTree', nodes: ['chance-trefle', 'chance-erudit', 'chance-tripot', 'chance-fer', 'chance-flair', 'chance-marchandage'] })
    const bought = accept(pending, { type: 'shopBuyCard', index: 0 })
    expect(bought.gold).toBe(1000 - shop.shop!.cards[0].price)
  })
})

describe('cartes proposées : cartes débloquées', () => {
  it('absentes des récompenses et du marchand sans leur nœud, présentes avec', () => {
    const unlockable = new Set(Object.values(CONTENT.cards).filter((c) => c.unlock).map((c) => c.id))
    const seen = { without: new Set<string>(), with: new Set<string>() }
    for (let seed = 1; seed <= 300; seed++) {
      const without = rollCardChoices({ rngState: seed }, 'sentinelle', 'combat', { unlocked: new Set() }).cards
      const all = rollCardChoices({ rngState: seed }, 'sentinelle', 'combat', {
        unlocked: new Set(['force-armurerie', 'armure-fonderie', 'chance-tripot']),
      }).cards
      for (const id of without) if (unlockable.has(id)) seen.without.add(id)
      for (const id of all) if (unlockable.has(id)) seen.with.add(id)
    }
    expect([...seen.without]).toEqual([])
    expect(seen.with.size).toBeGreaterThan(3)
    for (let seed = 1; seed <= 40; seed++) {
      const shop = generateShop(withTree([], 'heretique', seed))
      expect(shop.cards.some((c) => unlockable.has(c.cardId))).toBe(false)
    }
  })
})
