// Pouvoirs du héros (REGLES §2.8), avec le vrai contenu : délais, refus, interactions, chaque effet, textes,
// sauvegarde et reprise en plein combat.
import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { CONTENT } from '../data'
import type { CardDef, CombatEvent, CombatState, Content, HeroId, PassiveSource, Step, TextLine } from '../types'
import { withCombatDefaults } from '../run/save'
import { FIXTURE } from './__fixtures__/content'
import { edit, enemy, eventTypes, give, hitsOf, makeSetup, patch, setStatuses, source } from './__fixtures__/helpers'
import type { SetupOptions } from './__fixtures__/helpers'
import {
  canPlayCard,
  canUsePower,
  createCombat,
  describeCard,
  describePower,
  endPlayerTurn,
  endTurn,
  enemyActionOrder,
  livingEnemies,
  playCard,
  powerHasEffect,
  powerNeedsTarget,
  powerTargets,
  previewIntent,
  resolveCard,
  resolveEnemyTurn,
  resolvePower,
  startPlayerTurn,
  triggerCount,
  usePower,
} from './index'

/** Attaque de test : deux effets de dégâts et un bonus élémentaire (le Fantôme ne s'ajoute qu'aux premiers). */
const SALVE: CardDef = {
  id: 'test-salve',
  name: 'Salve',
  type: 'attaque',
  cost: 0,
  rarity: 'commune',
  element: 'foudre',
  target: 'enemy',
  effects: [
    { kind: 'damage', amount: 2, target: 'target' },
    { kind: 'damage', amount: 1, hits: 2, target: 'target' },
    { kind: 'elementProc' },
  ],
  art: 'eclair',
  upgrade: {},
}

/** Vrai contenu, plus un mannequin qui ne fait rien et l'Attaque de test. */
const TEST_CONTENT: Content = {
  ...CONTENT,
  cards: { ...CONTENT.cards, [SALVE.id]: SALVE },
  enemies: { ...CONTENT.enemies, mannequin: FIXTURE.enemies.mannequin },
}

beforeAll(() => setContent(TEST_CONTENT))

/** Passif du héros, comme la run le construit. */
function heroSource(heroId: HeroId): PassiveSource {
  const p = CONTENT.heroes[heroId].passive
  return source(`hero:${heroId}`, { name: p.name, origin: 'hero', modifiers: p.modifiers ?? [], triggers: p.triggers ?? [] })
}

/** Combat du héros avec ses deux pouvoirs, contre un mannequin (40 PV) par défaut. */
function fight(heroId: HeroId, opts: SetupOptions & { upgraded?: boolean } = {}): CombatState {
  const { upgraded = false, ...rest } = opts
  const powers = CONTENT.heroes[heroId].powers.map((id) => ({ id, upgraded }))
  return createCombat(makeSetup({ heroId, sources: [heroSource(heroId)], powers, ...rest })).state
}

/** Joue une carte donnée en main. */
function play(state: CombatState, defId: string, target?: string): Step {
  const [s, uid] = give(state, defId)
  return playCard(s, uid, target)
}

const plain = (lines: TextLine[]) => lines.map((l) => l.filter((p) => p.tone !== 'icon').map((p) => p.t).join(''))
const power = (id: string) => CONTENT.powers[id]

describe('pouvoirs : délais et emplacements', () => {
  it('prêts au début du combat ; délai de base ou amélioré ; emplacement 2 seulement s’il est donné', () => {
    expect(fight('sentinelle').powers).toEqual([
      { id: 'sang-bouillant', upgraded: false, cooldown: 4, wait: 0 },
      { id: 'charge', upgraded: false, cooldown: 3, wait: 0 },
    ])
    expect(fight('sentinelle', { upgraded: true }).powers.map((p) => p.cooldown)).toEqual([3, 2])
    const one = createCombat(makeSetup({ heroId: 'ombre', powers: [{ id: 'lame-fantome', upgraded: false }] })).state
    expect(one.powers).toHaveLength(1)
    expect(canUsePower(one, 1)).toEqual({ ok: false, reason: 'empty' })
    // Jamais plus de RULES.powerSlots emplacements.
    const many = ['echo', 'canalisation', 'charge'].map((id) => ({ id, upgraded: false }))
    expect(createCombat(makeSetup({ powers: many })).state.powers).toHaveLength(RULES.powerSlots)
  })

  it('cooldownDelta : ajouté au délai, jamais sous RULES.minPowerCooldown', () => {
    expect(fight('sentinelle', { cooldownDelta: -1 }).powers.map((p) => p.cooldown)).toEqual([3, 2])
    expect(fight('sentinelle', { upgraded: true, cooldownDelta: -1 }).powers.map((p) => p.cooldown)).toEqual([2, 2])
    expect(fight('sentinelle', { cooldownDelta: -5 }).powers.every((p) => p.cooldown === RULES.minPowerCooldown)).toBe(true)
    expect(fight('sentinelle', { cooldownDelta: 1 }).powers.map((p) => p.cooldown)).toEqual([5, 4])
  })

  it('usage : mana payé, délai posé, événements energy, power, puis les effets ; ce n’est pas une carte jouée', () => {
    const s = fight('ombre')
    const r = usePower(s, 0)
    expect(eventTypes(r.events)).toEqual(['energy', 'power', 'status'])
    expect(r.events[0]).toEqual({ t: 'energy', delta: -1, total: 2 })
    expect(r.events[1]).toEqual({ t: 'power', slot: 0, powerId: 'lame-fantome' })
    expect(r.state.energy).toBe(2)
    expect(r.state.powers[0].wait).toBe(3)
    expect(r.state.player.statuses.fantome).toBe(2)
    expect(r.state.cardsPlayedThisTurn).toBe(0)
    expect(r.state.stats.cardsPlayed).toBe(0)
    // Un pouvoir qui vise un ennemi nomme sa cible (l'unique ennemi vivant par défaut).
    const c = usePower(patch(fight('sentinelle'), 'player', { block: 5 }), 1)
    expect(c.events.find((e) => e.t === 'power')).toEqual({ t: 'power', slot: 1, powerId: 'charge', targetUid: 'e1' })
  })

  it('le délai baisse de 1 au début de chaque tour du joueur à partir du tour 2 : délai 3 au tour 1, prêt au tour 4', () => {
    let s = usePower(fight('ombre'), 0).state
    const waits: number[] = []
    let ready: CombatEvent[] = []
    for (let i = 0; i < 3; i++) {
      const step = endTurn(s)
      s = step.state
      waits.push(s.powers[0].wait)
      ready = step.events.filter((e) => e.t === 'powerReady')
    }
    expect(waits).toEqual([2, 1, 0])
    expect(s.turn).toBe(4)
    expect(ready).toEqual([{ t: 'powerReady', slot: 0 }])
    expect(canUsePower(s, 0)).toEqual({ ok: true })
    // Un pouvoir prêt ne descend pas sous 0 et ne se signale pas de nouveau.
    const idle = endTurn(fight('ombre'))
    expect(idle.state.powers.map((p) => p.wait)).toEqual([0, 0])
    expect(idle.events.some((e) => e.t === 'powerReady')).toBe(false)
  })

  it('refus : phase ennemie, emplacement vide, délai, mana, cible, sans prise ; état inchangé et aucun événement', () => {
    const s = fight('ombre')
    const used = usePower(s, 0).state
    expect(canUsePower(used, 0)).toEqual({ ok: false, reason: 'cooldown' })
    expect(canUsePower(endPlayerTurn(s).state, 0)).toEqual({ ok: false, reason: 'phase' })
    expect(canUsePower(s, 2)).toEqual({ ok: false, reason: 'empty' })
    expect(canUsePower(edit(s, (x) => (x.energy = 0)), 0)).toEqual({ ok: false, reason: 'energy' })
    // Contagion vise un ennemi : avec deux ennemis vivants, il faut le choisir.
    const two = setStatuses(fight('ombre', { enemies: ['mannequin', 'mannequin'] }), 'e1', { poison: 4 })
    expect(powerNeedsTarget(two, 1)).toBe(true)
    expect(powerNeedsTarget(two, 0)).toBe(false)
    expect(canUsePower(two, 1)).toEqual({ ok: false, reason: 'target' })
    expect(canUsePower(two, 1, 'e1')).toEqual({ ok: true })
    expect(canUsePower(two, 1, 'e2')).toEqual({ ok: false, reason: 'nothing' })
    expect(powerHasEffect(two, 1, 'e2')).toBe(false)
    expect(powerTargets(two, 1)).toEqual(['e1'])
    expect(powerTargets(two, 0)).toEqual([])
    // Sang bouillant sans Rage : rien à doubler.
    expect(canUsePower(fight('sentinelle'), 0)).toEqual({ ok: false, reason: 'nothing' })
    for (const [state, slot, target] of [
      [used, 0, undefined],
      [s, 2, undefined],
      [two, 1, undefined],
      [two, 1, 'e2'],
      [fight('sentinelle'), 0, undefined],
    ] as const) {
      const r = usePower(state, slot, target)
      expect(r.state).toBe(state)
      expect(r.events).toEqual([])
    }
  })

  it('un pouvoir n’est pas une carte : ni cardPlayed (Élan, Catalyse), ni Rage ajoutée ou retirée ; la Force compte', () => {
    const s = setStatuses(patch(fight('sentinelle'), 'player', { block: 7 }), 'player', { rage: 3, force: 2 })
    const r = usePower(s, 1)
    const [hit] = hitsOf(r.events, { source: 'player', kind: 'attack' })
    expect(hit.amount + hit.blocked).toBe(9)
    expect(r.state.player.statuses.rage).toBe(3)
    expect(triggerCount(r.state, 'hero:sentinelle', 0)).toBe(0)
    expect(r.events.some((e) => e.t === 'trigger')).toBe(false)
    // Écho n'est pas une carte élémentaire : la Catalyse ne part pas, son compteur par tour reste libre.
    const h = usePower(fight('heretique'), 0)
    expect(h.events.some((e) => e.t === 'trigger')).toBe(false)
    expect(h.state.counters).toEqual(fight('heretique').counters)
    // Pas de costDelta sur un pouvoir.
    const pricey = edit(fight('ombre'), (x) => x.sources.push(source('c', { modifiers: [{ kind: 'costDelta', amount: 2 }] })))
    expect(usePower(pricey, 0).state.energy).toBe(2)
  })
})

describe('pouvoirs : chaque effet', () => {
  it('Charge : armure à 0, puis un coup de l’armure perdue (Force et Marque comprises), Rage intacte ; sans armure, refus', () => {
    let s = patch(fight('sentinelle'), 'player', { block: 10 })
    s = setStatuses(setStatuses(s, 'player', { force: 1, rage: 4 }), 'e1', { marque: 2 })
    const r = usePower(s, 1)
    expect(r.state.player.block).toBe(0)
    expect(r.events).toContainEqual({ t: 'block', target: 'player', amount: -10, blockAfter: 0 })
    expect(enemy(r.state).hp).toBe(40 - 13)
    expect(r.state.player.statuses.rage).toBe(4)
    expect(canUsePower(fight('sentinelle'), 1)).toEqual({ ok: false, reason: 'nothing' })
  })

  it('Sang bouillant : Rage × 2, plafond 99, sans statusBonus ; au plafond, refus', () => {
    const s = setStatuses(fight('sentinelle'), 'player', { rage: 4 })
    expect(usePower(s, 0).state.player.statuses.rage).toBe(8)
    expect(usePower(setStatuses(s, 'player', { rage: 60 }), 0).state.player.statuses.rage).toBe(RULES.maxStatusStacks)
    const bonus = edit(s, (x) => x.sources.push(source('b', { modifiers: [{ kind: 'statusBonus', status: 'rage', amount: 2 }] })))
    expect(usePower(bonus, 0).state.player.statuses.rage).toBe(8)
    expect(canUsePower(setStatuses(s, 'player', { rage: RULES.maxStatusStacks }), 0)).toEqual({ ok: false, reason: 'nothing' })
  })

  it('Lame fantôme : +2 coups à chaque effet damage de la prochaine Attaque (pas à son bonus), puis retiré', () => {
    const s = usePower(fight('ombre'), 0).state
    // Une Compétence ou une Défense ne le consomme pas ; il reste d'un tour à l'autre.
    expect(play(s, 'rage').state.player.statuses.fantome).toBe(2)
    const after = play(s, 'voile').state
    expect(after.player.statuses.fantome).toBe(2)
    expect(endTurn(after).state.player.statuses.fantome).toBe(2)
    const r = play(after, 'dague', 'e1')
    expect(hitsOf(r.events, { source: 'player', kind: 'attack' })).toHaveLength(4)
    expect(r.state.player.statuses.fantome).toBeUndefined()
    // Deux effets de dégâts : 1 + 2 et 2 + 2 coups ; le bonus élémentaire (foudre, 4 dégâts) reste un seul coup.
    const salve = play(setStatuses(fight('ombre'), 'player', { fantome: 2 }), 'test-salve', 'e1')
    const hits = hitsOf(salve.events, { source: 'player', kind: 'attack' }).map((h) => h.amount)
    expect(hits).toEqual([2, 2, 2, 1, 1, 1, 1, 4])
  })

  it('Lame fantôme : plafond 3 ; au plafond, refus', () => {
    expect(usePower(setStatuses(fight('ombre'), 'player', { fantome: 2 }), 0).state.player.statuses.fantome).toBe(RULES.maxFantome)
    expect(canUsePower(setStatuses(fight('ombre'), 'player', { fantome: 3 }), 0)).toEqual({ ok: false, reason: 'nothing' })
  })

  it('Contagion : moitié arrondie à l’inférieur sur chaque autre ennemi vivant, sans statusBonus, plafonds normaux', () => {
    let s = fight('ombre', { enemies: ['mannequin', 'mannequin', 'mannequin'] })
    s = setStatuses(setStatuses(s, 'e1', { poison: 7, saignement: 3 }), 'e3', { poison: 98 })
    s = edit(s, (x) => x.sources.push(source('toxines', { modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 2 }] })))
    const r = usePower(s, 1, 'e1')
    expect(enemy(r.state, 'e1').statuses).toEqual({ poison: 7, saignement: 3 })
    expect(enemy(r.state, 'e2').statuses).toEqual({ poison: 3, saignement: 1 })
    expect(enemy(r.state, 'e3').statuses).toEqual({ poison: RULES.maxStatusStacks, saignement: 1 })
    // Seul ennemi vivant, ou moitié nulle : refus.
    expect(canUsePower(setStatuses(fight('ombre'), 'e1', { poison: 6 }), 1)).toEqual({ ok: false, reason: 'nothing' })
    const thin = setStatuses(fight('ombre', { enemies: ['mannequin', 'mannequin'] }), 'e1', { poison: 1, saignement: 1 })
    expect(canUsePower(thin, 1, 'e1')).toEqual({ ok: false, reason: 'nothing' })
  })

  it('Récupération : la dernière Attaque défaussée revient en main ; jamais une carte éphémère ; main pleine, refus', () => {
    const s = fight('traqueuse')
    const [a, tir] = give(s, 'tir')
    const afterTir = playCard(a, tir, 'e1').state
    const [b, repli] = give(afterTir, 'repli')
    // Attaque rapide (Éphémère) : jouée, elle va aux éphémères, jamais en défausse.
    const ready = play(playCard(b, repli).state, 'attaque-rapide', 'e1').state
    expect(ready.exhaustPile.map((c) => c.defId)).toEqual(['attaque-rapide'])
    const r = usePower(ready, 0)
    expect(r.events).toContainEqual({ t: 'recall', uid: tir })
    expect(r.state.hand.map((c) => c.uid)).toEqual([tir])
    expect(r.state.discardPile.map((c) => c.uid)).toEqual([repli])
    // Sans Attaque en défausse, ou main pleine : refus.
    expect(canUsePower(play(s, 'repli').state, 0)).toEqual({ ok: false, reason: 'nothing' })
    const full = edit(ready, (x) => {
      x.hand = Array.from({ length: RULES.maxHandSize }, (_, i) => ({ uid: `h${i}`, defId: 'repli', upgraded: false }))
    })
    expect(canUsePower(full, 0)).toEqual({ ok: false, reason: 'nothing' })
  })

  it('Mise à mort : Marque lue puis retirée, perte directe (ni armure, ni Esquive), mort de la cible gérée', () => {
    const s = setStatuses(patch(fight('traqueuse'), 'e1', { block: 10 }), 'e1', { marque: 4, esquive: 1 })
    const r = usePower(s, 1)
    expect(enemy(r.state)).toMatchObject({ hp: 36, block: 10, statuses: { esquive: 1 } })
    expect(hitsOf(r.events, { target: 'e1' })).toEqual([expect.objectContaining({ kind: 'direct', amount: 4, blocked: 0 })])
    const k = usePower(patch(setStatuses(fight('traqueuse'), 'e1', { marque: 5 }), 'e1', { hp: 3 }), 1)
    expect(k.state.phase).toBe('won')
    expect(k.events.slice(-2)).toEqual([{ t: 'death', uid: 'e1' }, { t: 'won' }])
    expect(canUsePower(fight('traqueuse'), 1)).toEqual({ ok: false, reason: 'nothing' })
  })

  it('Écho : la Catalyse de Flammèche pose Brûlure 6, 7 avec Pyromane ; Gel 3 au plus ; Écho retiré', () => {
    const s = usePower(fight('heretique'), 0).state
    expect(s.player.statuses.echo).toBe(1)
    // Une carte non élémentaire ne le consomme pas.
    const plainShot = play(s, 'projectile', 'e1').state
    expect(plainShot.player.statuses.echo).toBe(1)
    const fire = play(plainShot, 'flammeche', 'e1')
    expect(enemy(fire.state).statuses.brulure).toBe(6)
    expect(fire.state.player.statuses.echo).toBeUndefined()
    const pyro = edit(s, (x) => x.sources.push(source('pyromane', { origin: 'upgrade', modifiers: [{ kind: 'statusBonus', status: 'brulure', amount: 1 }] })))
    expect(enemy(play(pyro, 'flammeche', 'e1').state).statuses.brulure).toBe(7)
    // Givre : Gel 1, puis la Catalyse doublée (2 × 2) : plafond 3.
    expect(enemy(play(s, 'givre', 'e1').state).statuses.gel).toBe(RULES.maxGelStacks)
    // Un seul bonus doublé : Résonance après la Catalyse donne la valeur normale.
    const reso = edit(s, (x) => x.sources.push(source('power:reso', { origin: 'power', triggers: CONTENT.cards.resonance.power?.triggers ?? [] })))
    expect(enemy(play(reso, 'flammeche', 'e1').state).statuses.brulure).toBe(9)
  })

  it('Écho : refusé quand il attend déjà ; il reste d’un tour à l’autre tant qu’aucun bonus n’a lieu', () => {
    expect(canUsePower(setStatuses(fight('heretique'), 'player', { echo: 1 }), 0)).toEqual({ ok: false, reason: 'nothing' })
    const s = usePower(fight('heretique'), 0).state
    expect(endTurn(s).state.player.statuses.echo).toBe(1)
  })

  it('Canalisation : en fin de tour, min(cumuls, mana restant) passe au tour suivant, puis la Réserve est retirée', () => {
    const s = usePower(fight('heretique'), 1).state
    expect(s.player.statuses.reserve).toBe(2)
    const end = endPlayerTurn(s)
    expect(end.state.player.statuses.reserve).toBeUndefined()
    expect(end.events).toContainEqual({ t: 'status', target: 'player', status: 'reserve', delta: -2, total: 0 })
    const next = endTurn(s).state
    expect(next.energy).toBe(RULES.baseEnergy + 2)
    expect(next.counters['turn:reserve']).toBe(2)
    // 1 mana restant : 1 seul gardé ; le tour d'après, mana normal.
    expect(endTurn(edit(s, (x) => (x.energy = 1))).state.energy).toBe(RULES.baseEnergy + 1)
    const later = endTurn(next).state
    expect(later.energy).toBe(RULES.baseEnergy)
    expect(later.counters['turn:reserve']).toBeUndefined()
    // Amélioré : jusqu'à 3 ; Entrave : le mana gardé s'ajoute au mana réduit.
    expect(endTurn(usePower(fight('heretique', { upgraded: true }), 1).state).state.energy).toBe(RULES.baseEnergy + 3)
    expect(endTurn(setStatuses(s, 'player', { entrave: 1 })).state.energy).toBe(RULES.baseEnergy - 1 + 2)
  })

  it('Canalisation : plafond 3 ; au plafond, refus', () => {
    expect(usePower(setStatuses(fight('heretique', { upgraded: true }), 'player', { reserve: 2 }), 1).state.player.statuses.reserve).toBe(3)
    expect(canUsePower(setStatuses(fight('heretique'), 'player', { reserve: 3 }), 1)).toEqual({ ok: false, reason: 'nothing' })
  })

  it('resetPowers (Résurgence) : tous les pouvoirs prêts, événement powerReady', () => {
    const resurgence = source('tree:pouvoirs-6', {
      origin: 'upgrade',
      triggers: [{ on: 'enemyDied', filter: { notSummon: true }, limit: 1, effects: [{ kind: 'resetPowers' }] }],
    })
    let s = fight('sentinelle', { enemies: ['mannequin', 'mannequin'], sources: [heroSource('sentinelle'), resurgence] })
    s = usePower(patch(s, 'player', { block: 5 }), 1, 'e1').state
    expect(s.powers[1].wait).toBe(3)
    const r = play(patch(s, 'e2', { hp: 1 }), 'epee', 'e2')
    expect(r.state.powers.map((p) => p.wait)).toEqual([0, 0])
    expect(r.events).toContainEqual({ t: 'powerReady', slot: 1 })
    expect(r.events.filter((e) => e.t === 'powerReady')).toHaveLength(1)
  })
})

describe('pouvoirs : texte généré', () => {
  it('chaînes exactes de chaque pouvoir, de base et amélioré (2 lignes au plus)', () => {
    const texts = Object.fromEntries(Object.values(CONTENT.powers).map((p) => [p.id, plain(describePower(p, false))]))
    expect(texts).toEqual({
      'sang-bouillant': ['Double ta Rage'],
      charge: ['Perds ton armure, inflige autant de dégâts'],
      'lame-fantome': ['Prochaine Attaque : +2 coups'],
      contagion: ['Moitié du Poison et du Saignement de la cible sur les autres ennemis'],
      recuperation: ['Reprends en main ta dernière Attaque défaussée'],
      'mise-a-mort': ['Retire la Marque de la cible : elle perd autant de PV'],
      echo: ['Double ton prochain bonus élémentaire'],
      canalisation: ['Garde jusqu’à 2 mana inutilisé pour le prochain tour'],
    })
    expect(plain(describePower(power('canalisation'), true))).toEqual(['Garde jusqu’à 3 mana inutilisé pour le prochain tour'])
    for (const p of Object.values(CONTENT.powers)) {
      for (const upgraded of [false, true]) expect(describePower(p, upgraded).length, p.id).toBeLessThanOrEqual(2)
    }
  })

  it('mots-clés des tournures : Rage, armure, Fantôme, Réserve, Écho, Marque, Poison et Saignement au survol', () => {
    const kws = (id: string) => describePower(power(id), false).flatMap((l) => l.filter((p) => p.tone === 'kw').map((p) => p.kw))
    expect(kws('sang-bouillant')).toEqual(['rage'])
    expect(kws('charge')).toEqual(['armure'])
    expect(kws('lame-fantome')).toEqual(['fantome'])
    expect(kws('canalisation')).toEqual(['reserve'])
    expect(kws('echo')).toEqual(['echo'])
    expect(kws('mise-a-mort')).toEqual(['marque'])
    expect(kws('contagion')).toEqual(['poison', 'saignement'])
  })

  it('en combat : ce que le pouvoir fera maintenant, en ton up ou down', () => {
    const charge = describePower(power('charge'), false, { state: setStatuses(patch(fight('sentinelle'), 'player', { block: 7 }), 'player', { force: 2 }) })
    expect(plain(charge)).toEqual(['Perds ton armure, inflige 9 dégâts'])
    expect(charge[0]).toContainEqual({ t: '9', tone: 'up' })
    const rage = describePower(power('sang-bouillant'), false, { state: setStatuses(fight('sentinelle'), 'player', { rage: 4 }) })
    expect(plain(rage)).toEqual(['Double ta Rage (4 → 8)'])
    expect(rage[0]).toContainEqual({ t: '8', tone: 'up' })
    const tir = play(fight('traqueuse'), 'tir', 'e1').state
    expect(plain(describePower(power('recuperation'), false, { state: tir }))).toEqual(['Reprends Tir en main'])
    const marked = setStatuses(fight('traqueuse'), 'e1', { marque: 4 })
    expect(plain(describePower(power('mise-a-mort'), false, { state: marked }))).toEqual(['Retire la Marque de la cible : elle perd 4 PV'])
    const two = setStatuses(fight('ombre', { enemies: ['mannequin', 'mannequin'] }), 'e2', { poison: 7, saignement: 3 })
    expect(plain(describePower(power('contagion'), false, { state: two, targetUid: 'e2' }))).toEqual(['Poison 3 et Saignement 1 sur les autres ennemis'])
    // Sans cible choisie parmi plusieurs ennemis : le texte de base.
    expect(plain(describePower(power('contagion'), false, { state: two }))).toEqual(plain(describePower(power('contagion'), false)))
    // Sans armure, ni Rage, ni Marque : le texte de base.
    for (const [id, hero] of [['charge', 'sentinelle'], ['sang-bouillant', 'sentinelle'], ['mise-a-mort', 'traqueuse']] as const) {
      expect(plain(describePower(power(id), false, { state: fight(hero) })), id).toEqual(plain(describePower(power(id), false)))
    }
  })

  it('les Attaques en main comptent les coups du Fantôme en attente (Dague : 3×4, le 4 en ton up)', () => {
    const s = setStatuses(fight('ombre'), 'player', { fantome: 2 })
    const dague = describeCard(resolveCard({ uid: 'x', defId: 'dague', upgraded: false }), { state: s, targetUid: 'e1' })
    expect(plain(dague)).toEqual(['3×4 dégâts'])
    expect(dague[0]).toContainEqual({ t: '4', tone: 'up' })
    const tir = describeCard(resolveCard({ uid: 'y', defId: 'tir', upgraded: false }), { state: s, targetUid: 'e1' })
    expect(plain(tir)).toEqual(['6×3 dégâts, Perce 3'])
    // Une Défense n'en profite pas.
    expect(plain(describeCard(resolveCard({ uid: 'z', defId: 'voile', upgraded: false }), { state: s }))).toEqual(['5 armure'])
  })

  it('resolvePower : coût, délai et effets, amélioration comprise', () => {
    expect(resolvePower('canalisation', true)).toMatchObject({ cost: 0, cooldown: 3, effects: [{ kind: 'status', status: 'reserve', stacks: 3, target: 'self' }], upgraded: true })
    expect(resolvePower('lame-fantome', false)).toMatchObject({ cost: 1, cooldown: 3, target: 'none', hero: 'ombre', glyph: 'power-lame-fantome' })
    expect(resolvePower('lame-fantome', true).cooldown).toBe(2)
  })
})

/** Prochaine action d'un joueur simple : un pouvoir utilisable, sinon une carte jouable, sinon la fin du tour. */
function nextAction(s: CombatState): (state: CombatState) => Step {
  const target = livingEnemies(s)[0]?.uid
  for (let slot = 0; slot < s.powers.length; slot++) {
    const uid = powerTargets(s, slot)[0] ?? target
    if (canUsePower(s, slot, uid).ok) return (x) => usePower(x, slot, uid)
  }
  const card = s.hand.find((c) => canPlayCard(s, c.uid, target).ok)
  if (card) return (x) => playCard(x, card.uid, target)
  return (x) => endTurn(x)
}

describe('pouvoirs : déterminisme et sauvegarde en plein combat', () => {
  it('combat sauvegardé avant les pouvoirs : acte de la run, Chance de base du héros, emplacement 1 non amélioré et prêt', () => {
    const old = { act: 2, combat: { player: { heroId: 'ombre' }, sources: [] } }
    expect(withCombatDefaults(old)).toEqual({
      act: 2,
      combat: { player: { heroId: 'ombre' }, sources: [], act: 2, luck: 2, powers: [{ id: 'lame-fantome', upgraded: false, cooldown: 3, wait: 0 }] },
    })
    const current = { act: 2, combat: { player: { heroId: 'ombre' }, act: 3, luck: 5, powers: [] } }
    expect(withCombatDefaults(current)).toBe(current)
  })

  it('sauvegardé et relu après chaque action, un combat avec pouvoirs et Chance se joue à l’identique', () => {
    for (const heroId of Object.keys(CONTENT.heroes) as HeroId[]) {
      const hero = CONTENT.heroes[heroId]
      const deck = hero.startingDeck.map((defId, i) => ({ uid: `d${i + 1}`, defId, upgraded: i % 3 === 0 }))
      const setup = makeSetup({
        seed: 11,
        heroId,
        deck,
        sources: [heroSource(heroId)],
        enemies: ['squelette', 'rat'],
        placeId: 'cimetiere',
        act: 3,
        luck: 8,
        powers: hero.powers.map((id) => ({ id, upgraded: false })),
      })
      let live = createCombat(setup).state
      let saved: CombatState = JSON.parse(JSON.stringify(live))
      const liveEvents: CombatEvent[] = []
      const savedEvents: CombatEvent[] = []
      let uses = 0
      for (let i = 0; i < 200 && (live.phase === 'player' || live.phase === 'enemy'); i++) {
        const act = nextAction(live)
        const a = act(live)
        const b = nextAction(saved)(saved)
        liveEvents.push(...a.events)
        savedEvents.push(...b.events)
        uses += a.events.filter((e) => e.t === 'power').length
        expect(JSON.parse(JSON.stringify(a.state)), `${heroId}, action ${i}`).toStrictEqual(a.state)
        live = a.state
        saved = JSON.parse(JSON.stringify(b.state))
      }
      expect(saved, heroId).toStrictEqual(JSON.parse(JSON.stringify(live)))
      expect(savedEvents, heroId).toEqual(liveEvents)
      expect(['won', 'lost'], heroId).toContain(live.phase)
      expect(uses, `${heroId} : pouvoirs utilisés`).toBeGreaterThan(0)
    }
  })
})

describe('pouvoirs : intentions ennemies', () => {
  /** Tour du joueur : chaque pouvoir utilisable, puis chaque carte jouable, sans finir le tour. */
  function playerTurn(s: CombatState): CombatState {
    for (let i = 0; i < 40 && s.phase === 'player'; i++) {
      const act = nextAction(s)
      const step = act(s)
      if (step.events.some((e) => e.t === 'enemyTurn' || e.t === 'turnStart')) return s
      s = step.state
    }
    return s
  }

  it('les dégâts annoncés égalent les coups reçus quand le héros use de ses pouvoirs (Volcan, acte 3 : Force pour tous)', () => {
    let checked = 0
    for (const heroId of Object.keys(CONTENT.heroes) as HeroId[]) {
      const hero = CONTENT.heroes[heroId]
      for (const seed of [3, 4, 5]) {
        let s = createCombat(
          makeSetup({
            seed,
            heroId,
            deck: hero.startingDeck.map((defId, i) => ({ uid: `d${i + 1}`, defId, upgraded: false })),
            sources: [heroSource(heroId)],
            enemies: ['squelette', 'gobelin', 'rat'],
            placeId: 'volcan',
            act: 3,
            luck: 5,
            powers: hero.powers.map((id) => ({ id, upgraded: true })),
          }),
        ).state
        for (let turn = 0; turn < 15 && s.phase === 'player'; turn++) {
          s = endPlayerTurn(playerTurn(s)).state
          for (const uid of s.phase === 'enemy' ? enemyActionOrder(s) : []) {
            if (s.phase !== 'enemy') break
            const preview = previewIntent(s, uid)
            const step = resolveEnemyTurn(s, uid)
            for (const h of hitsOf(step.events, { source: uid, target: 'player', kind: 'attack', dodged: false })) {
              expect(h.amount + h.blocked, `${heroId} ${seed} ${uid} ${preview?.moveId}`).toBe(preview?.damage)
              checked++
            }
            s = step.state
          }
          if (s.phase === 'enemy') s = startPlayerTurn(s).state
        }
      }
    }
    expect(checked).toBeGreaterThan(30)
  })
})
