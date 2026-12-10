// Chance en combat (REGLES §2.9) : aucun tirage à Chance 0 (valeurs d'avant la Chance), coup de chance du début de
// tour (la meilleure des 3 premières cartes de la pioche, en plus), rang de qualité, pioche choisie, paris.
import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { CONTENT } from '../data'
import { rand, seedState } from '../rng'
import type { CardDef, CardInstance, CombatState, Content, HeroId } from '../types'
import { FIXTURE } from './__fixtures__/content'
import { edit, give, makeSetup, source } from './__fixtures__/helpers'
import type { SetupOptions } from './__fixtures__/helpers'
import { drawBestCard } from './draw'
import {
  canPlayCard,
  cardQuality,
  combatLuck,
  compareQuality,
  createCombat,
  describeCard,
  endTurn,
  livingEnemies,
  luckGamble,
  luckyRoll,
  playCard,
  resolveCard,
} from './index'
import { EXTRA_DRAW_KEY } from './util'
import type { Ctx } from './util'

/** Carte injouable de rareté haute : elle reste la moins bonne. */
const CURSE: CardDef = {
  id: 'test-maudite',
  name: 'Maudite',
  type: 'competence',
  cost: 0,
  rarity: 'legendaire',
  target: 'none',
  unplayable: true,
  effects: [],
  art: 'crane',
  upgrade: {},
}

const TEST_CONTENT: Content = {
  ...CONTENT,
  cards: { ...CONTENT.cards, [CURSE.id]: CURSE },
  enemies: { ...CONTENT.enemies, mannequin: FIXTURE.enemies.mannequin },
}

beforeAll(() => setContent(TEST_CONTENT))

const inst = (defId: string, upgraded = false, uid = defId): CardInstance => ({ uid, defId, upgraded })
const deckOf = (ids: string[]) => ids.map((defId, i) => inst(defId, false, `d${i + 1}`))
const fight = (opts: SetupOptions = {}): CombatState => createCombat(makeSetup(opts)).state
const ctxOf = (state: CombatState): Ctx => ({ state: structuredClone(state), events: [], depth: 0 })

describe('Chance 0 : aucun tirage, le jeu d’avant la Chance à l’identique', () => {
  /** Valeurs mesurées sur le moteur d'avant la Chance (même scénario, mêmes graines). */
  const GOLDEN: Record<string, { rng: number[]; hand: string; hp: number; enemies: string }> = {
    'sentinelle:1': { rng: [694987561, 694987561, -789306], hand: 'd7,d4,d5,d8,d6', hp: 53, enemies: 'e1:15:garde-osseuse,e2:10:furie' },
    'ombre:1': { rng: [694987561, 1262882034, 1262882034], hand: 'd4,d10,d6,d1,d3', hp: 50, enemies: 'e1:15:garde-osseuse,e2:16:furie' },
    'traqueuse:7': { rng: [694987567, 694987567, -789300], hand: 'd3,d10,d4,d9,d6', hp: 50, enemies: 'e1:6:garde-osseuse,e2:16:morsure' },
    'heretique:1': { rng: [694987561, 694987561, -789306], hand: 'd7,d4,d5,d8,d6', hp: 50, enemies: 'e1:11:garde-osseuse,e2:16:furie' },
  }

  /** Joue toutes les cartes jouables sur le premier ennemi vivant. */
  function playAll(s: CombatState): CombatState {
    for (let i = 0; i < 10; i++) {
      const target = livingEnemies(s)[0]?.uid
      const card = s.hand.find((c) => canPlayCard(s, c.uid, target).ok)
      if (!card) break
      s = playCard(s, card.uid, target).state
    }
    return s
  }

  it('createCombat puis deux tours complets : générateur, mains, PV identiques (Chance 0 ou absente)', () => {
    for (const [key, expected] of Object.entries(GOLDEN)) {
      const [heroId, seed] = key.split(':') as [HeroId, string]
      const p = CONTENT.heroes[heroId].passive
      for (const luck of [undefined, 0]) {
        const sources = [source(`hero:${heroId}`, { origin: 'hero', modifiers: p.modifiers ?? [], triggers: p.triggers ?? [] })]
        const deck = deckOf(CONTENT.heroes[heroId].startingDeck)
        let s = fight({ seed: Number(seed), heroId, hp: 60, deck, sources, enemies: ['squelette', 'rat'], ...(luck === undefined ? {} : { luck }) })
        const rng = [s.rngState]
        s = endTurn(playAll(s)).state
        rng.push(s.rngState)
        s = endTurn(playAll(s)).state
        rng.push(s.rngState)
        const enemies = s.enemies.map((e) => `${e.uid}:${e.hp}:${e.intent}`).join(',')
        expect({ rng, hand: s.hand.map((c) => c.uid).join(','), hp: s.player.hp, enemies }, key).toEqual(expected)
      }
    }
  })

  it('luckyRoll : aucun tirage à Chance 0 ou négative ; Chance plafonnée à maxLuck', () => {
    const holder = { rngState: seedState(3) }
    expect(luckyRoll(holder, 0)).toBe(false)
    expect(luckyRoll(holder, -4)).toBe(false)
    expect(holder.rngState).toBe(seedState(3))
    // Chance 10 : 40 %. Le tirage suit rand × 100 < Chance × luckRollPct.
    for (let seed = 0; seed < 20; seed++) {
      const roll = rand({ rngState: seedState(seed) }) * 100
      expect(luckyRoll({ rngState: seedState(seed) }, 25), String(seed)).toBe(roll < RULES.maxLuck * RULES.luckRollPct)
    }
  })
})

describe('Chance effective du combat', () => {
  it('combatLuck : base du combat + modificateurs luck des sources, bornée à [0, maxLuck]', () => {
    expect(combatLuck(fight())).toBe(0)
    expect(combatLuck(fight({ luck: 2 }))).toBe(2)
    const lucky = (amount: number) => source(`l${amount}`, { modifiers: [{ kind: 'luck', amount }] })
    expect(combatLuck(fight({ luck: 2, sources: [lucky(3)] }))).toBe(5)
    expect(combatLuck(fight({ luck: 6, sources: [lucky(3), lucky(4)] }))).toBe(RULES.maxLuck)
    expect(combatLuck(fight({ luck: 1, sources: [lucky(-4)] }))).toBe(0)
    // Lieu : Ruines (acte 1) Chance +3, Citadelle (acte 3) Chance +4 par son 2e effet.
    expect(combatLuck(fight({ luck: 1, placeId: 'ruines' }))).toBe(4)
    expect(combatLuck(fight({ placeId: 'citadelle', act: 3 }))).toBe(4)
    expect(combatLuck(fight({ placeId: 'citadelle', act: 1 }))).toBe(0)
  })

  it('luckGamble : +2 points par point de Chance, 90 % au plus ; un pari déjà à 90 % ou plus ne bouge pas', () => {
    expect(luckGamble(50, 0)).toBe(50)
    expect(luckGamble(50, 3)).toBe(56)
    expect(luckGamble(60, 10)).toBe(80)
    expect(luckGamble(85, 10)).toBe(RULES.luckGambleCap)
    expect(luckGamble(95, 10)).toBe(95)
    expect(luckGamble(50, 25)).toBe(70)
  })
})

describe('rang de qualité', () => {
  it('injouable < départ < commune < rare < légendaire', () => {
    const order = ['test-maudite', 'epee', 'tourbillon', 'meditation', 'maitrise'].map((id) => inst(id))
    for (let i = 1; i < order.length; i++) {
      expect(compareQuality(order[i], order[i - 1]), `${order[i].defId} > ${order[i - 1].defId}`).toBeGreaterThan(0)
      expect(compareQuality(order[i - 1], order[i])).toBeLessThan(0)
    }
  })

  it('à rareté égale : le coût effectif le plus bas (forge et transformation comprises), puis la forgée ; sinon égalité', () => {
    // Hache (commune, 2) contre Tourbillon (commune, 1).
    expect(compareQuality(inst('tourbillon'), inst('hache'))).toBeGreaterThan(0)
    // Méditation forgée coûte 0 : meilleure que la Méditation de base.
    expect(compareQuality(inst('meditation', true), inst('meditation'))).toBeGreaterThan(0)
    // Même coût, même rareté : la forgée l'emporte (Épée forgée et Épée).
    expect(compareQuality(inst('epee', true), inst('epee'))).toBeGreaterThan(0)
    expect(compareQuality(inst('epee', false, 'a'), inst('epee', false, 'b'))).toBe(0)
    expect(cardQuality(inst('test-maudite'))[0]).toBe(0)
  })
})

describe('pioche choisie : la meilleure des N premières cartes', () => {
  const pile = (s: CombatState, ids: string[], discard: string[] = []) =>
    edit(s, (x) => {
      x.hand = []
      x.drawPile = ids.map((id, i) => inst(id, false, `p${i}`))
      x.discardPile = discard.map((id, i) => inst(id, false, `r${i}`))
    })

  it('la meilleure va en main, les autres gardent leur ordre ; à égalité, la plus proche du dessus', () => {
    const ctx = ctxOf(pile(fight(), ['epee', 'hache', 'meditation', 'maitrise']))
    expect(drawBestCard(ctx, 3, true)).toBe(true)
    expect(ctx.state.hand.map((c) => c.uid)).toEqual(['p2'])
    expect(ctx.state.drawPile.map((c) => c.uid)).toEqual(['p0', 'p1', 'p3'])
    expect(ctx.events).toEqual([{ t: 'draw', uid: 'p2' }])
    const tie = ctxOf(pile(fight(), ['hache', 'hache', 'hache']))
    drawBestCard(tie, 3, true)
    expect(tie.state.hand.map((c) => c.uid)).toEqual(['p0'])
  })

  it('pioche plus courte : comparée telle quelle ; pioche vide : la défausse est remélangée d’abord', () => {
    const short = ctxOf(pile(fight(), ['epee', 'meditation']))
    drawBestCard(short, 5, true)
    expect(short.state.hand.map((c) => c.uid)).toEqual(['p1'])
    const empty = ctxOf(pile(fight(), [], ['epee', 'maitrise', 'hache']))
    drawBestCard(empty, 3, true)
    expect(empty.events[0]).toEqual({ t: 'shuffle', count: 3 })
    expect(empty.state.hand.map((c) => c.defId)).toEqual(['maitrise'])
    expect(empty.state.discardPile).toEqual([])
    const none = ctxOf(pile(fight(), []))
    expect(drawBestCard(none, 3, true)).toBe(false)
    expect(none.events).toEqual([])
  })

  it('main pleine : rien ; pioche due à un effet : comptée et plafonnée par tour', () => {
    const full = ctxOf(
      edit(pile(fight(), ['meditation']), (x) => {
        x.hand = Array.from({ length: RULES.maxHandSize }, (_, i) => inst('epee', false, `h${i}`))
      }),
    )
    expect(drawBestCard(full, 3, true)).toBe(false)
    const counted = ctxOf(pile(fight(), ['epee', 'hache']))
    drawBestCard(counted, 3, true)
    expect(counted.state.counters[EXTRA_DRAW_KEY]).toBe(1)
    const capped = ctxOf(edit(pile(fight(), ['epee']), (x) => (x.counters[EXTRA_DRAW_KEY] = RULES.maxExtraDrawPerTurn)))
    expect(drawBestCard(capped, 3, true)).toBe(false)
  })

  it('Bonne pioche : la meilleure des 3 prochaines (forgée : des 5), Éphémère', () => {
    const base = pile(fight(), ['epee', 'hache', 'tourbillon', 'maitrise', 'meditation'])
    const [s, uid] = give(base, 'bonne-pioche')
    const r = playCard(s, uid)
    expect(r.state.hand.map((c) => c.defId)).toEqual(['tourbillon'])
    expect(r.state.exhaustPile.map((c) => c.uid)).toEqual([uid])
    const [f, fuid] = give(base, 'bonne-pioche', { upgraded: true })
    expect(playCard(f, fuid).state.hand.map((c) => c.defId)).toEqual(['maitrise'])
  })
})

describe('coup de chance du début de tour', () => {
  const DECK = ['epee', 'bouclier', 'epee', 'bouclier', 'epee', 'hache', 'meditation', 'maitrise', 'tourbillon', 'epee', 'bouclier', 'rage']

  /** Premier tour avec et sans Chance, même graine : la pioche avant le coup de chance est la même. */
  const turnOne = (seed: number, luck: number) =>
    createCombat(makeSetup({ seed, deck: deckOf(DECK), enemies: ['mannequin'], luck }))

  it('une carte de plus, la meilleure des 3 premières de la pioche ; les deux autres gardent leur ordre ; draw lucky', () => {
    const seed = Array.from({ length: 60 }, (_, i) => i).find((x) => turnOne(x, 10).state.hand.length === RULES.handSize + 1)
    expect(seed, 'aucune graine ne donne de coup de chance').toBeDefined()
    const plain = turnOne(seed!, 0).state
    const lucky = turnOne(seed!, 10)
    const top = plain.drawPile.slice(0, RULES.luckyDrawAmong)
    const best = top.reduce((b, c) => (compareQuality(c, b) > 0 ? c : b))
    expect(lucky.state.hand.map((c) => c.uid)).toEqual([...plain.hand.map((c) => c.uid), best.uid])
    expect(lucky.state.drawPile.map((c) => c.uid)).toEqual(plain.drawPile.filter((c) => c.uid !== best.uid).map((c) => c.uid))
    const draws = lucky.events.filter((e) => e.t === 'draw')
    expect(draws.at(-1)).toEqual({ t: 'draw', uid: best.uid, lucky: true })
    expect(draws.filter((e) => e.t === 'draw' && e.lucky)).toHaveLength(1)
    // Juste après la pioche de la main, avant les déclencheurs turnStart ; hors plafond de pioche supplémentaire.
    expect(lucky.state.counters[EXTRA_DRAW_KEY]).toBeUndefined()
  })

  it('environ Chance × 4 % des tours, à chaque tour du joueur ; jamais à Chance 0', () => {
    let lucky = 0
    let turns = 0
    for (let seed = 0; seed < 150; seed++) {
      let s = turnOne(seed, 10).state
      for (let t = 0; t < 4; t++) {
        turns++
        if (s.hand.length > RULES.handSize) lucky++
        s = endTurn(s).state
      }
      let z = turnOne(seed, 0).state
      for (let t = 0; t < 4; t++) {
        expect(z.hand.length).toBeLessThanOrEqual(RULES.handSize)
        z = endTurn(z).state
      }
    }
    expect(lucky / turns).toBeGreaterThan(0.3)
    expect(lucky / turns).toBeLessThan(0.5)
  })

  it('jamais au-delà de la main pleine, et sans tirage quand aucune carte ne peut venir', () => {
    // Début du combat : 5 Lances en main, puis la main de 5 : main pleine, aucun tirage.
    const fill = source('arsenal', { triggers: [{ on: 'combatStart', effects: [{ kind: 'addCard', cardId: 'lance', to: 'hand', count: 5 }] }] })
    for (let seed = 0; seed < 20; seed++) {
      const full = createCombat(makeSetup({ seed, deck: deckOf(DECK), sources: [fill], luck: 10 })).state
      const zero = createCombat(makeSetup({ seed, deck: deckOf(DECK), sources: [fill], luck: 0 })).state
      expect(full.hand).toHaveLength(RULES.maxHandSize)
      expect(full.rngState).toBe(zero.rngState)
    }
    // Deck de 5 cartes : pioche et défausse vides après la main, aucun tirage.
    const small = deckOf(['epee', 'epee', 'bouclier', 'bouclier', 'rage'])
    const a = createCombat(makeSetup({ seed: 4, deck: small, luck: 10 })).state
    const b = createCombat(makeSetup({ seed: 4, deck: small, luck: 0 })).state
    expect(a.hand).toHaveLength(5)
    expect(a.rngState).toBe(b.rngState)
  })
})

describe('Coup de dés : pari relevé par la Chance', () => {
  /** Issue du prochain tirage du combat (sans le faire avancer). */
  const nextRoll = (s: CombatState) => rand({ rngState: s.rngState }) * 100

  it('50 % à Chance 0, 56 % à Chance 3 ; issue tirée avec le générateur du combat ; événement gamble', () => {
    let won = 0
    for (let seed = 0; seed < 40; seed++) {
      for (const luck of [0, 3]) {
        const base = edit(fight({ luck, deck: deckOf(['epee', 'epee', 'epee', 'epee', 'epee', 'hache']) }), (x) => (x.rngState = seedState(seed)))
        const [s, uid] = give(base, 'coup-de-des')
        const pct = luck === 0 ? 50 : 56
        const success = nextRoll(s) < pct
        const r = playCard(s, uid)
        expect(r.events).toContainEqual({ t: 'gamble', pct, won: success })
        if (success) {
          won++
          expect(r.state.energy).toBe(s.energy + 1)
          expect(r.state.hand).toHaveLength(s.hand.length - 1)
        } else {
          expect(r.state.energy).toBe(s.energy)
          expect(r.state.hand).toHaveLength(s.hand.length)
        }
      }
    }
    expect(won).toBeGreaterThan(10)
    expect(won).toBeLessThan(70)
  })

  it('texte : le pourcentage effectif en combat, en ton up ; forgée : « +1 mana et Pioche 1, sinon Pioche 2 »', () => {
    const card = resolveCard(inst('coup-de-des'))
    const text = (lines: ReturnType<typeof describeCard>) => lines.map((l) => l.filter((p) => p.tone !== 'icon').map((p) => p.t).join(''))
    expect(text(describeCard(card))).toEqual(['50 % : +1 mana, sinon Pioche 1', 'Éphémère'])
    expect(text(describeCard(resolveCard(inst('coup-de-des', true))))).toEqual(['50 % : +1 mana et Pioche 1, sinon Pioche 2', 'Éphémère'])
    const lucky = describeCard(card, { state: fight({ luck: 3 }) })
    expect(text(lucky)[0]).toBe('56 % : +1 mana, sinon Pioche 1')
    expect(lucky[0]).toContainEqual({ t: '56', tone: 'up' })
    expect(lucky[0][0]).toEqual({ t: '', tone: 'icon', icon: 'chance' })
  })
})
