// Validation du contenu : intégrité référentielle, règles anti-abus (REGLES §6), volumes et longueurs de textes.
import { describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { getContent } from '../content'
import { describePassive, describePower, resolveCard } from '../engine'
import { PLACE_EFFECTS_MAX, PLACE_TEXT_MAX, describePlace } from '../engine/placeText'
import { eventChoiceFace, isLeaveChoice } from '../run/events'
import { newRun } from '../run/state'
import { nodeText, nodeVersion } from '../run/tree'
import { STATUS_IDS } from '../types'
import type { CardDef, CardMod, Effect, EnemyDef, RunOutcome, TreeNodeDef, TreeNodeVersion, Trigger } from '../types'
import { CONTENT } from '../data'

const C = CONTENT
const cards = Object.values(C.cards)
const heroes = Object.values(C.heroes)
const powers = Object.values(C.powers)
const enemies = Object.values(C.enemies)
const upgrades = Object.values(C.upgrades)
const relics = Object.values(C.relics)
const places = Object.values(C.places)
const events = Object.values(C.events)
const mods = Object.values(C.cardMods)
const tree = C.tree ?? []

// ---------------------------------------------------------------------------
// Parcours des effets et des issues
// ---------------------------------------------------------------------------

interface Located<T> {
  where: string
  item: T
}

const triggerEffects = (triggers: Trigger[] | undefined, where: string): Located<Effect>[] =>
  (triggers ?? []).flatMap((t) => t.effects.map((item) => ({ where, item })))

function allEffects(): Located<Effect>[] {
  const out: Located<Effect>[] = []
  const push = (where: string, effects: Effect[] | undefined) =>
    (effects ?? []).forEach((item) => out.push({ where, item }))
  for (const c of cards) {
    push(`carte ${c.id}`, c.effects)
    push(`carte ${c.id}+`, c.upgrade.effects)
    out.push(...triggerEffects(c.power?.triggers, `pouvoir ${c.id}`))
    out.push(...triggerEffects(c.upgrade.power?.triggers, `pouvoir ${c.id}+`))
  }
  for (const m of mods) push(`transformation ${m.id}`, m.addEffects)
  for (const h of heroes) out.push(...triggerEffects(h.passive.triggers, `héros ${h.id}`))
  for (const e of enemies) {
    for (const m of e.moves) push(`ennemi ${e.id}/${m.id}`, m.effects)
    for (const p of e.phases ?? []) {
      push(`ennemi ${e.id}/phase`, p.onEnter)
      for (const m of p.moves) push(`ennemi ${e.id}/${m.id}`, m.effects)
    }
  }
  for (const p of places) for (const fx of p.effects) out.push(...triggerEffects(fx.triggers, `lieu ${p.id}`))
  for (const r of relics) out.push(...triggerEffects(r.triggers, `relique ${r.id}`))
  for (const u of upgrades) out.push(...triggerEffects(u.triggers, `amélioration ${u.id}`))
  return out
}

function flattenOutcomes(outcomes: RunOutcome[] | undefined, where: string): Located<RunOutcome>[] {
  return (outcomes ?? []).flatMap((item) =>
    item.kind === 'chance'
      ? [{ where, item }, ...flattenOutcomes(item.success, where), ...flattenOutcomes(item.failure, where)]
      : [{ where, item }],
  )
}

function allOutcomes(): Located<RunOutcome>[] {
  return [
    ...relics.flatMap((r) => flattenOutcomes(r.onPickup, `relique ${r.id}`)),
    ...events.flatMap((e) => e.choices.flatMap((ch) => flattenOutcomes(ch.outcomes, `événement ${e.id}`))),
  ]
}

// ---------------------------------------------------------------------------
// Variantes jouables d'une carte : base, forgée, et chaque transformation possible
// ---------------------------------------------------------------------------

interface Variant {
  label: string
  cost: number
  element?: CardDef['element']
  effects: Effect[]
  ephemeral: boolean
  /** Vol de vie sur un effet de dégâts (carte ou transformation). */
  lifesteal: boolean
}

const hasLifesteal = (effects: Effect[]) => effects.some((e) => e.kind === 'damage' && !!e.lifesteal)

function applyMod(v: Variant, mod: CardMod): Variant {
  return {
    label: `${v.label} ${mod.id}`,
    cost: v.cost + (mod.costDelta ?? 0),
    element: mod.element ?? v.element,
    effects: [...v.effects, ...(mod.addEffects ?? [])],
    ephemeral: mod.ephemeral ?? v.ephemeral,
    lifesteal: v.lifesteal || !!mod.damage?.lifesteal,
  }
}

function variants(card: CardDef): Variant[] {
  const base: Variant = {
    label: card.id,
    cost: card.cost,
    element: card.element,
    effects: card.effects,
    ephemeral: !!card.ephemeral,
    lifesteal: hasLifesteal(card.effects),
  }
  const up: Variant = {
    label: `${card.id}+`,
    cost: card.upgrade.cost ?? card.cost,
    element: card.element,
    effects: card.upgrade.effects ?? card.effects,
    ephemeral: card.upgrade.ephemeral ?? !!card.ephemeral,
    lifesteal: hasLifesteal(card.upgrade.effects ?? card.effects),
  }
  const applicable = mods.filter((m) => m.appliesTo.includes(card.id))
  return [base, up, ...applicable.flatMap((m) => [applyMod(base, m), applyMod(up, m)])]
}

/** Effets d'une liste, issues des paris comprises. */
const flat = (effects: readonly Effect[]): Effect[] =>
  effects.flatMap((e) => (e.kind === 'gamble' ? [e, ...flat(e.success), ...flat(e.failure)] : [e]))

const enemyHpMid = (id: string) => {
  const [lo, hi] = C.enemies[id].hp
  return (lo + hi) / 2
}

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length

// ---------------------------------------------------------------------------

describe('contenu : registre et identifiants', () => {
  it('le contenu est enregistré', () => {
    expect(getContent()).toBe(CONTENT)
  })

  it('chaque clé de registre égale l’identifiant de sa définition', () => {
    const records = { cards: C.cards, cardMods: C.cardMods, heroes: C.heroes, enemies: C.enemies }
    for (const [name, rec] of Object.entries(records)) {
      for (const [key, def] of Object.entries(rec)) expect(def.id, `${name}.${key}`).toBe(key)
    }
    for (const rec of [C.places, C.relics, C.upgrades, C.events]) {
      for (const [key, def] of Object.entries(rec)) expect(def.id).toBe(key)
    }
  })

  it('pas de doublon d’identifiant dans les listes', () => {
    const ids = C.encounters.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    const actIds = C.acts.map((a) => a.id)
    expect(actIds).toEqual([1, 2, 3])
    for (const e of enemies) {
      const moveIds = e.moves.map((m) => m.id)
      expect(new Set(moveIds).size, e.id).toBe(moveIds.length)
      for (const p of e.phases ?? []) {
        const phaseIds = p.moves.map((m) => m.id)
        expect(new Set(phaseIds).size, `${e.id} phase`).toBe(phaseIds.length)
      }
    }
  })

  it('identifiants de cartes en minuscules sans accent', () => {
    for (const c of cards) expect(c.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })
})

describe('contenu : héros et decks', () => {
  it('quatre héros, deck de départ valide et majoritairement jouable à 3 énergies', () => {
    expect(Object.keys(C.heroes).sort()).toEqual(['heretique', 'ombre', 'sentinelle', 'traqueuse'])
    for (const h of heroes) {
      expect(h.art).toBe(`hero-${h.id}`)
      expect(h.passive.text.length).toBeGreaterThan(0)
      expect(h.passive.modifiers?.length || h.passive.triggers?.length, h.id).toBeTruthy()
      expect(h.startingDeck.length).toBeGreaterThanOrEqual(8)
      for (const id of h.startingDeck) {
        const c = C.cards[id]
        expect(c, `${h.id} : ${id}`).toBeDefined()
        expect(c.rarity).toBe('base')
        expect(c.hero).toBe(h.id)
      }
      const cheap = h.startingDeck.filter((id) => C.cards[id].cost <= 1).length
      expect(cheap, h.id).toBeGreaterThan(h.startingDeck.length / 2)
    }
  })

  it('passif à compteur (everyN) : le texte affiché est celui du générateur', () => {
    for (const h of heroes) {
      const triggers = h.passive.triggers ?? []
      if (!triggers.some((t) => t.filter?.everyN)) continue
      const generated = describePassive(h.passive.modifiers, triggers).map((l) => l.map((p) => p.t).join(''))
      expect(h.passive.text, h.id).toBe(generated.join(' ; '))
    }
  })

  it('chaque carte de base appartient au deck de son héros', () => {
    for (const c of cards.filter((c) => c.rarity === 'base')) {
      expect(c.hero, c.id).toBeDefined()
      expect(C.heroes[c.hero!].startingDeck, c.id).toContain(c.id)
    }
  })

  it('au moins 10 cartes hors base par héros, de chaque rareté', () => {
    for (const h of heroes) {
      const pool = cards.filter((c) => c.hero === h.id && c.rarity !== 'base')
      expect(pool.length, h.id).toBeGreaterThanOrEqual(10)
      for (const r of ['commune', 'rare', 'legendaire'] as const) {
        expect(pool.some((c) => c.rarity === r), `${h.id} ${r}`).toBe(true)
      }
    }
  })

  it('pool commun d’au moins 8 cartes, sans carte de base', () => {
    const shared = cards.filter((c) => !c.hero)
    expect(shared.length).toBeGreaterThanOrEqual(8)
    for (const c of shared) expect(c.rarity, c.id).not.toBe('base')
  })
})

describe('contenu : cartes', () => {
  it('noms courts (16 caractères max), sans capitales forcées, sans texte libre', () => {
    for (const c of cards) {
      expect(c.name.length, c.id).toBeLessThanOrEqual(16)
      expect(c.name, c.id).not.toBe(c.name.toUpperCase())
      expect(c.text, c.id).toBeUndefined()
    }
  })

  it('les Pouvoirs, et eux seuls, installent un passif', () => {
    for (const c of cards) {
      if (c.type === 'pouvoir') {
        const p = c.power
        expect(p?.modifiers?.length || p?.triggers?.length, c.id).toBeTruthy()
        expect(c.ephemeral, c.id).toBeUndefined()
      } else {
        expect(c.power, c.id).toBeUndefined()
        expect(c.upgrade.power, c.id).toBeUndefined()
        expect(c.effects.length, c.id).toBeGreaterThan(0)
      }
    }
  })

  it('chaque carte a une forge qui change quelque chose', () => {
    for (const c of cards) {
      const u = c.upgrade
      const changed =
        (u.cost !== undefined && u.cost !== c.cost) ||
        (u.effects !== undefined && JSON.stringify(u.effects) !== JSON.stringify(c.effects)) ||
        (u.power !== undefined && JSON.stringify(u.power) !== JSON.stringify(c.power)) ||
        (u.ephemeral !== undefined && u.ephemeral !== c.ephemeral)
      expect(changed, c.id).toBe(true)
    }
  })

  it('cible déclarée cohérente avec les effets', () => {
    for (const c of cards) {
      for (const effects of [c.effects, c.upgrade.effects ?? c.effects]) {
        const usesTarget = effects.some((e) => 'target' in e && e.target === 'target')
        expect(usesTarget, c.id).toBe(c.target === 'enemy')
        // Réservés aux ennemis et aux lieux.
        expect(effects.some((e) => e.kind === 'summon'), c.id).toBe(false)
      }
    }
  })

  it('règles anti-abus §6 (base, forge et transformations)', () => {
    for (const c of cards) {
      if (c.type === 'pouvoir') continue // toujours retirés une fois joués
      for (const v of variants(c)) {
        // Les issues d'un pari comptent comme les effets de la carte (Coup de dés pioche et donne du mana).
        const has = (kind: Effect['kind']) => flat(v.effects).some((e) => e.kind === kind)
        const drawsArcane = v.effects.some(
          (e) => e.kind === 'elementProc' && (e.element ?? v.element) === 'arcane',
        )
        expect(v.cost, v.label).toBeGreaterThanOrEqual(0)
        if (has('heal')) expect(v.ephemeral, `${v.label} soigne`).toBe(true)
        // Le vol de vie soigne aussi : sans Éphémère, seul le plafond par combat l'empêche d'être infini.
        if (v.lifesteal && !v.ephemeral) expect(RULES.maxLifestealPerCombat, `${v.label} : vol de vie`).toBeLessThan(Infinity)
        if (has('xp')) expect(v.ephemeral, `${v.label} donne de l'XP`).toBe(true)
        if (v.cost === 0 && (has('draw') || has('drawBest') || has('energy') || has('xp') || has('heal') || drawsArcane)) {
          expect(v.ephemeral, `${v.label} coût 0`).toBe(true)
        }
      }
    }
  })

  it('cartes chères rares : au plus deux cartes de coût 3 par pool', () => {
    const pools = [...heroes.map((h) => h.id as string), undefined]
    for (const hero of pools) {
      const expensive = cards.filter((c) => c.hero === hero && c.cost >= 3)
      expect(expensive.length, String(hero)).toBeLessThanOrEqual(2)
      for (const c of expensive) expect(['rare', 'legendaire'], c.id).toContain(c.rarity)
    }
  })
})

describe('contenu : transformations et anciennes améliorations', () => {
  it('chaque transformation vise des cartes de départ d’un seul héros et est portée par un nœud Héros de ce héros', () => {
    for (const m of mods) {
      expect(m.appliesTo.length, m.id).toBeGreaterThan(0)
      const owners = new Set(m.appliesTo.map((id) => C.cards[id]?.hero))
      expect(owners.size, m.id).toBe(1)
      const hero = [...owners][0]
      for (const id of m.appliesTo) {
        const c = C.cards[id]
        expect(c, `${m.id} → ${id}`).toBeDefined()
        expect(c.rarity).toBe('base')
        if (m.damage) expect(c.effects.some((e) => e.kind === 'damage'), `${m.id} → ${id}`).toBe(true)
        if (m.blockDelta) expect(c.effects.some((e) => e.kind === 'block'), `${m.id} → ${id}`).toBe(true)
        // Les dégâts transformés restent positifs.
        for (const effects of [c.effects, c.upgrade.effects ?? c.effects]) {
          for (const e of effects) {
            if (e.kind !== 'damage') continue
            expect(e.amount + (m.damage?.amountDelta ?? 0), m.id).toBeGreaterThan(0)
            expect((e.hits ?? 1) + (m.damage?.hitsDelta ?? 0), m.id).toBeGreaterThan(0)
          }
        }
      }
      // Une seule version de nœud Héros donne la transformation, celle du héros de ses cartes.
      const carriers = tree.flatMap((n) => Object.entries(n.heroes ?? {}).filter(([, v]) => v.cardMod === m.id))
      expect(carriers.map(([h]) => h), m.id).toEqual([hero])
    }
  })

  it('anciennes améliorations (runs v1) : toutes encore connues, bien formées, jamais proposées', () => {
    // Identifiants lus par les sauvegardes v1 migrées : les 36 restent jusqu'à une vague suivante.
    expect(upgrades).toHaveLength(36)
    for (const u of upgrades) {
      expect(u.text.length, u.id).toBeLessThanOrEqual(60)
      if (u.kind === 'cardMod') {
        expect(u.cardMod, u.id).toBeDefined()
        expect(u.hero, u.id).toBeDefined()
      } else {
        expect(u.cardMod, u.id).toBeUndefined()
      }
      if (u.kind === 'passive') expect(u.modifiers?.length || u.triggers?.length, u.id).toBeTruthy()
    }
    // « Chance insolente » s'affiche « Coups redoublés » : ce n'est pas de la Chance (identifiant inchangé).
    expect(C.upgrades['chance-insolente']).toMatchObject({ name: 'Coups redoublés', text: '10 % de coup double' })
  })
})

describe('contenu : ennemis et rencontres', () => {
  const checkMoves = (e: EnemyDef, moves: EnemyDef['moves'], pattern: EnemyDef['pattern']) => {
    expect(moves.length, e.id).toBeGreaterThan(0)
    for (const m of moves) {
      expect(m.effects.length, `${e.id}/${m.id}`).toBeGreaterThan(0)
      expect(m.name.length, `${e.id}/${m.id}`).toBeGreaterThan(0)
    }
    if (pattern.type === 'cycle' && pattern.order) {
      for (const id of pattern.order) expect(moves.map((m) => m.id), `${e.id} : ${id}`).toContain(id)
    }
  }

  it('chaque ennemi a au moins un coup, des motifs et des PV valides', () => {
    for (const e of enemies) {
      checkMoves(e, e.moves, e.pattern)
      for (const p of e.phases ?? []) {
        checkMoves(e, p.moves, p.pattern)
        expect(p.belowHpPct).toBeGreaterThan(0)
        expect(p.belowHpPct).toBeLessThan(100)
      }
      if (e.firstMove) expect(e.moves.map((m) => m.id)).toContain(e.firstMove)
      expect(e.hp[0], e.id).toBeGreaterThan(0)
      expect(e.hp[0], e.id).toBeLessThanOrEqual(e.hp[1])
      expect(e.name.length, e.id).toBeLessThanOrEqual(20)
    }
  })

  it('invocations : ennemis existants de rang invocation, invocateurs chefs', () => {
    for (const { where, item } of allEffects()) {
      if (item.kind !== 'summon') continue
      const def = C.enemies[item.enemyId]
      expect(def, `${where} : ${item.enemyId}`).toBeDefined()
      expect(def.tier, where).toBe('invocation')
      expect(item.count, where).toBeGreaterThan(0)
    }
    for (const e of enemies) {
      const effects = [...e.moves, ...(e.phases ?? []).flatMap((p) => p.moves)].flatMap((m) => m.effects)
      const onEnter = (e.phases ?? []).flatMap((p) => p.onEnter ?? [])
      if ([...effects, ...onEnter].some((x) => x.kind === 'summon')) expect(e.leader, e.id).toBe(true)
    }
  })

  it('rencontres : ennemis existants et rangs cohérents', () => {
    for (const enc of C.encounters) {
      expect(enc.enemies.length, enc.id).toBeGreaterThan(0)
      expect(enc.enemies.length, enc.id).toBeLessThanOrEqual(5)
      const tiers = enc.enemies.map((id) => {
        expect(C.enemies[id], `${enc.id} : ${id}`).toBeDefined()
        return C.enemies[id].tier
      })
      if (enc.kind === 'combat') expect(tiers.every((t) => t === 'commun'), enc.id).toBe(true)
      if (enc.kind === 'elite') {
        expect(tiers.some((t) => t === 'elite'), enc.id).toBe(true)
        expect(tiers.includes('boss'), enc.id).toBe(false)
      }
      if (enc.kind === 'boss') {
        expect(tiers.filter((t) => t === 'boss').length, enc.id).toBe(1)
        expect(tiers.every((t) => t === 'boss' || t === 'invocation'), enc.id).toBe(true)
      }
    }
  })

  it('chaque acte a au moins 5 combats, 2 élites et exactement 1 boss', () => {
    for (const act of [1, 2, 3] as const) {
      const of = (kind: string) => C.encounters.filter((e) => e.act === act && e.kind === kind).length
      expect(of('combat'), `acte ${act}`).toBeGreaterThanOrEqual(5)
      expect(of('elite'), `acte ${act}`).toBeGreaterThanOrEqual(2)
      expect(of('boss'), `acte ${act}`).toBe(1)
    }
  })

  it('progression nette des PV d’un acte à l’autre, et combat < élite < boss', () => {
    const hpOf = (act: number, kind: string) =>
      mean(
        C.encounters
          .filter((e) => e.act === act && e.kind === kind)
          .map((e) => e.enemies.reduce((s, id) => s + enemyHpMid(id), 0)),
      )
    for (const kind of ['combat', 'elite', 'boss']) {
      expect(hpOf(1, kind), kind).toBeLessThan(hpOf(2, kind))
      expect(hpOf(2, kind), kind).toBeLessThan(hpOf(3, kind))
    }
    for (const act of [1, 2, 3]) {
      expect(hpOf(act, 'combat')).toBeLessThan(hpOf(act, 'elite'))
      expect(hpOf(act, 'elite')).toBeLessThan(hpOf(act, 'boss'))
    }
    // Acte 1 : un combat normal dure 3 à 4 tours à ≈ 15 dégâts par tour.
    expect(hpOf(1, 'combat')).toBeGreaterThanOrEqual(35)
    expect(hpOf(1, 'combat')).toBeLessThanOrEqual(65)
  })
})

describe('contenu : lieux, actes, reliques, événements', () => {
  it('lieux : actes cohérents', () => {
    for (const p of places) {
      expect(p.acts.length, p.id).toBeGreaterThan(0)
      for (const a of p.acts) expect(C.acts.find((x) => x.id === a)?.places, `${p.id} acte ${a}`).toContain(p.id)
    }
    for (const act of C.acts) {
      expect(act.places.length, `acte ${act.id}`).toBeGreaterThan(0)
      expect(act.subtitle.length).toBeGreaterThan(0)
      for (const id of act.places) {
        expect(C.places[id], `acte ${act.id} : ${id}`).toBeDefined()
        expect(C.places[id].acts).toContain(act.id)
      }
    }
  })

  it('reliques : textes courts, au moins 3 de boss dont une +1 énergie max', () => {
    for (const r of relics) {
      expect(r.text.length, r.id).toBeLessThanOrEqual(60)
      expect(r.modifiers?.length || r.triggers?.length || r.onPickup?.length, r.id).toBeTruthy()
    }
    const boss = relics.filter((r) => r.rarity === 'boss')
    expect(boss.length).toBeGreaterThanOrEqual(3)
    expect(boss.some((r) => r.onPickup?.some((o) => o.kind === 'maxEnergy' && o.amount === 1))).toBe(true)
    expect(relics.filter((r) => r.rarity !== 'boss').length).toBeGreaterThanOrEqual(8)
  })

  it('événements : textes courts, au moins 5 par acte', () => {
    for (const e of events) {
      expect(e.text.length, e.id).toBeLessThanOrEqual(140)
      expect(e.acts.length, e.id).toBeGreaterThan(0)
      expect(e.speaker, e.id).toBeDefined()
    }
    for (const act of [1, 2, 3] as const) {
      expect(events.filter((e) => e.acts.includes(act)).length, `acte ${act}`).toBeGreaterThanOrEqual(5)
    }
  })

  it('événements : un seul dilemme, une carte illustrée puis « Partir », sans condition, en dernier', () => {
    const run = newRun('sentinelle', 1)
    for (const e of events) {
      const leave = e.choices.at(-1)
      expect(leave && isLeaveChoice(leave), e.id).toBe(true)
      expect(leave?.label, e.id).toBe('Partir')
      expect(leave?.requires, e.id).toBeUndefined()
      const cardsOf = e.choices.slice(0, -1)
      expect(cardsOf.length, e.id).toBe(1)
      cardsOf.forEach((ch, i) => {
        const where = `${e.id} : ${ch.label}`
        expect(isLeaveChoice(ch), where).toBe(false)
        expect(ch.art, where).toBeDefined()
        // Titre de carte : un verbe court, sans parenthèse (le gain et le risque s'écrivent sur la carte).
        expect(ch.label.length, where).toBeLessThanOrEqual(20)
        expect(ch.label, where).not.toMatch(/[()]/)
        expect(ch.result, where).toBeTruthy()
        const face = eventChoiceFace(run, e.id, i)
        expect(face.some((r) => r.kind === 'gain'), `${where} : un gain`).toBe(true)
        for (const r of face) expect(r.text.length, where).toBeLessThanOrEqual(28)
        const gamble = ch.outcomes.some((o) => o.kind === 'chance')
        const fight = ch.outcomes.some((o) => o.kind === 'fight')
        expect(face.some((r) => r.kind === 'risque'), `${where} : un risque`).toBe(gamble || fight)
        // Un pari a deux répliques : réussite et échec.
        expect(Boolean(ch.failResult), where).toBe(gamble)
      })
    }
  })

  it('issues : cartes, reliques et rencontres citées existent', () => {
    for (const { where, item } of allOutcomes()) {
      if (item.kind === 'addCard' && item.cardId) {
        const c = C.cards[item.cardId]
        expect(c, `${where} : ${item.cardId}`).toBeDefined()
        expect(c.hero, `${where} : carte commune attendue`).toBeUndefined()
      }
      if (item.kind === 'addCard') expect(item.cardId || item.rarity, where).toBeTruthy()
      if (item.kind === 'relic' && item.relicId) expect(C.relics[item.relicId], where).toBeDefined()
      if (item.kind === 'chance') {
        expect(item.pct, where).toBeGreaterThan(0)
        expect(item.pct, where).toBeLessThan(100)
      }
      if (item.kind === 'fight') {
        const enc = C.encounters.find((x) => x.id === item.encounterId)
        expect(enc, `${where} : ${item.encounterId}`).toBeDefined()
        const ev = events.find((x) => `événement ${x.id}` === where)
        if (ev && enc) for (const a of ev.acts) expect(a, `${where} : acte de la rencontre`).toBe(enc.act)
      }
    }
  })

  it('effets : cartes créées en combat existantes', () => {
    for (const { where, item } of allEffects()) {
      if (item.kind === 'addCard') expect(C.cards[item.cardId], `${where} : ${item.cardId}`).toBeDefined()
    }
  })
})

describe('contenu : pouvoirs', () => {
  it('chaque héros a deux pouvoirs à lui ; coût 0 à 2, délai 2 à 5, texte généré de 2 lignes au plus', () => {
    const owned = heroes.flatMap((h) => h.powers)
    expect(new Set(owned).size).toBe(owned.length)
    expect(owned.sort()).toEqual(Object.keys(C.powers).sort())
    for (const h of heroes) {
      expect(h.powers, h.id).toHaveLength(RULES.powerSlots)
      for (const id of h.powers) {
        const p = C.powers[id]
        expect(p, `${h.id} : ${id}`).toBeDefined()
        expect(p.id).toBe(id)
        expect(p.hero, id).toBe(h.id)
        expect(p.glyph, id).toBe(`power-${id}`)
        for (const v of [{ ...p, ...p.upgrade }, p]) {
          expect(v.cost, id).toBeGreaterThanOrEqual(0)
          expect(v.cost, id).toBeLessThanOrEqual(2)
          expect(v.cooldown, id).toBeGreaterThanOrEqual(RULES.minPowerCooldown)
          expect(v.cooldown, id).toBeLessThanOrEqual(5)
        }
        // Toute amélioration change quelque chose.
        const up = p.upgrade
        const changed =
          (up.cost !== undefined && up.cost !== p.cost) ||
          (up.cooldown !== undefined && up.cooldown !== p.cooldown) ||
          (up.effects !== undefined && JSON.stringify(up.effects) !== JSON.stringify(p.effects))
        expect(changed, id).toBe(true)
        for (const upgraded of [false, true]) {
          const lines = describePower(p, upgraded)
          expect(lines.length, id).toBeGreaterThan(0)
          expect(lines.length, id).toBeLessThanOrEqual(2)
        }
        // Un pouvoir qui vise un ennemi en a besoin ; les autres n'en ont pas.
        const usesTarget = [...p.effects, ...(up.effects ?? [])].some(
          (e) => ('target' in e && e.target === 'target') || ['blockToDamage', 'spreadStatus', 'detonate'].includes(e.kind),
        )
        expect(usesTarget, id).toBe(p.target === 'enemy')
        // Jamais d'invocation ni de carte créée : un pouvoir n'est pas une carte.
        expect([...p.effects, ...(up.effects ?? [])].some((e) => e.kind === 'summon' || e.kind === 'addCard'), id).toBe(false)
      }
    }
  })

  it('Chance de base des héros : 0 à 2', () => {
    for (const h of heroes) {
      expect(h.luck ?? 0, h.id).toBeGreaterThanOrEqual(0)
      expect(h.luck ?? 0, h.id).toBeLessThanOrEqual(2)
    }
    expect(heroes.map((h) => [h.id, h.luck ?? 0])).toEqual([
      ['sentinelle', 0],
      ['ombre', 2],
      ['traqueuse', 1],
      ['heretique', 1],
    ])
  })

  /**
   * Toutes les listes d'effets du jeu hors pouvoirs : cartes (base, forgée, chaque transformation), effets des passifs
   * (Auras, héros, améliorations, reliques, lieux), coups ennemis. Parcours générique du contenu : un registre ajouté
   * plus tard (les nœuds de l'arbre et leurs déclencheurs) y entre sans changer ce test.
   */
  function effectLists(): { where: string; effects: Effect[] }[] {
    const out: { where: string; effects: Effect[] }[] = []
    const walk = (value: unknown, where: string) => {
      if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${where}[${i}]`))
      else if (value && typeof value === 'object') {
        for (const [key, v] of Object.entries(value)) {
          // Une liste d'effets (PlaceDef.effects porte des effets de lieu, parcourus plus bas).
          const list = Array.isArray(v) && v.every((x) => typeof (x as { kind?: unknown })?.kind === 'string')
          if ((key === 'effects' || key === 'addEffects' || key === 'onEnter') && list) out.push({ where: `${where}.${key}`, effects: v as Effect[] })
          walk(v, `${where}.${key}`)
        }
      }
    }
    for (const [name, registry] of Object.entries(C)) if (name !== 'powers') walk(registry, name)
    // Cartes effectives : forge et transformations appliquées (dégâts, coups, effets ajoutés).
    for (const c of cards) {
      const mods = Object.values(C.cardMods).filter((m) => m.appliesTo.includes(c.id))
      for (const upgraded of [false, true]) {
        for (const mod of [undefined, ...mods.map((m) => m.id)]) {
          out.push({ where: `carte ${c.id}${upgraded ? '+' : ''} ${mod ?? ''}`, effects: resolveCard({ uid: 'u', defId: c.id, upgraded, mod }).effects })
        }
      }
    }
    return out
  }

  /** Les nombres remplacés par 0 : la même mécanique, quels que soient ses chiffres. */
  const shape = (effects: Effect[]) => JSON.stringify(effects, (_k, v) => (typeof v === 'number' ? 0 : v))

  it('unicité : aucun pouvoir n’a la liste d’effets d’une carte, d’une transformation, d’une relique ou d’une amélioration', () => {
    const lists = effectLists()
    expect(lists.length).toBeGreaterThan(200)
    // Le parcours voit bien les cartes, les transformations, les reliques, les améliorations et les lieux.
    for (const name of ['cards', 'cardMods', 'relics', 'upgrades', 'places', 'heroes']) {
      expect(lists.some((l) => l.where.startsWith(name)), name).toBe(true)
    }
    for (const p of powers) {
      for (const effects of [p.effects, p.upgrade.effects ?? p.effects]) {
        for (const l of lists) {
          expect(JSON.stringify(l.effects), `${p.id} = ${l.where}`).not.toBe(JSON.stringify(effects))
          expect(shape(l.effects), `${p.id} ≈ ${l.where} (nombres ignorés)`).not.toBe(shape(effects))
        }
      }
    }
  })

  it('les effets propres aux pouvoirs ne viennent jamais d’une carte (seul resetPowers est prévu pour l’arbre)', () => {
    const own = new Set(['blockToDamage', 'multiplyStatus', 'spreadStatus', 'recall', 'detonate'])
    for (const l of effectLists()) for (const e of flat(l.effects)) expect(own.has(e.kind), `${l.where} : ${e.kind}`).toBe(false)
    const poweredStatuses = new Set(['fantome', 'reserve', 'echo'])
    for (const l of effectLists()) {
      for (const e of flat(l.effects)) if (e.kind === 'status') expect(poweredStatuses.has(e.status), `${l.where} : ${e.status}`).toBe(false)
    }
  })
})

describe('contenu : lieux par acte', () => {
  it('1 à 3 effets, au moins autant que le plus grand acte du lieu, un modificateur ou un déclencheur par effet', () => {
    for (const p of places) {
      expect(p.effects.length, p.id).toBeGreaterThanOrEqual(1)
      expect(p.effects.length, p.id).toBeLessThanOrEqual(PLACE_EFFECTS_MAX)
      expect(p.effects.length, p.id).toBeGreaterThanOrEqual(Math.max(...p.acts))
      for (const [i, fx] of p.effects.entries()) {
        const items = (fx.modifiers?.length ?? 0) + (fx.triggers?.length ?? 0)
        expect(items, `${p.id} effet ${i + 1}`).toBe(1)
        expect(['favorable', 'mixte', 'hostile'], `${p.id} effet ${i + 1}`).toContain(fx.tone)
      }
    }
  })

  it(`lignes du panneau : ${PLACE_TEXT_MAX} caractères au plus, une par effet`, () => {
    for (const p of places) {
      const lines = describePlace(p)
      expect(lines.map((l) => l.index), p.id).toEqual(p.effects.map((_, i) => i))
      for (const l of lines) expect(l.text.length, `${p.id} : ${l.text}`).toBeLessThanOrEqual(PLACE_TEXT_MAX)
    }
  })

  it('le premier acte est favorable : son premier effet ne l’est jamais moins que mixte', () => {
    for (const p of places.filter((x) => x.acts.includes(1))) expect(p.effects[0].tone, p.id).not.toBe('hostile')
  })
})

describe('contenu : cartes débloquées par l’arbre', () => {
  it('six cartes communes à tous, chacune avec son nœud', () => {
    const unlockable = Object.fromEntries(cards.filter((c) => c.unlock).map((c) => [c.id, c.unlock]))
    expect(unlockable).toEqual({
      echauffement: 'force-armurerie',
      'coup-de-belier': 'force-armurerie',
      'garde-de-fer': 'armure-fonderie',
      cuirasse: 'armure-fonderie',
      'bonne-pioche': 'chance-tripot',
      'coup-de-des': 'chance-tripot',
    })
    for (const c of cards.filter((x) => x.unlock)) {
      expect(c.hero, c.id).toBeUndefined()
      expect(c.rarity, c.id).not.toBe('base')
    }
  })

  it('chaque unlock désigne un nœud de l’arbre, et chaque nœud « Débloque » a ses cartes, nommées dans son texte', () => {
    const ids = new Set(tree.map((n) => n.id))
    for (const c of cards.filter((x) => x.unlock)) expect(ids.has(c.unlock!), `${c.id} → ${c.unlock}`).toBe(true)
    for (const n of tree.filter((x) => x.text.startsWith('Débloque') && !x.powerSlot)) {
      const unlocked = cards.filter((c) => c.unlock === n.id)
      expect(unlocked.length, n.id).toBeGreaterThan(0)
      for (const c of unlocked) expect(n.text, n.id).toContain(c.name)
    }
  })
})

describe('contenu : arbre de compétences', () => {
  const BRANCHES = ['force', 'armure', 'chance', 'pouvoirs', 'heros'] as const
  /** Noms d'icône de l'interface utilisés par les nœuds, hors icônes d'effet (`effect-<glyphe>`). */
  const UI_GLYPHS = new Set(['coeur', 'or', 'deck', 'intent-soin', 'node-boss', 'node-elite', 'node-repos', 'node-tresor', 'node-marchand', 'pouvoir-1', 'pouvoir-2'])
  const EFFECT_GLYPHS = new Set<string>([
    ...STATUS_IDS,
    'degats', 'brise-armure', 'armure', 'soin', 'perte-pv', 'pioche', 'mana', 'xp', 'carte', 'invocation', 'elementaire',
    'feu', 'glace', 'foudre', 'arcane', 'coup-double', 'chance',
  ])
  const versions = (n: TreeNodeDef): [string, TreeNodeVersion][] => (n.heroes ? Object.entries(n.heroes) : [['', n]])

  it('40 nœuds aux identifiants uniques, cinq branches, rangs consécutifs depuis 1, un ou deux nœuds par rang', () => {
    expect(tree).toHaveLength(40)
    expect(new Set(tree.map((n) => n.id)).size).toBe(40)
    for (const n of tree) expect(n.id).toMatch(/^[a-z]+(-[a-z]+)*$/)
    expect([...new Set(tree.map((n) => n.branch))]).toEqual([...BRANCHES])
    for (const b of BRANCHES) {
      const tiers = tree.filter((n) => n.branch === b).map((n) => n.tier)
      const distinct = [...new Set(tiers)]
      expect(distinct, b).toEqual(distinct.map((_, i) => i + 1))
      for (const t of distinct) expect(tiers.filter((x) => x === t).length, `${b} rang ${t}`).toBeLessThanOrEqual(2)
    }
  })

  it('coûts entiers, 1 au rang 1, croissants avec le rang (table de docs/EQUILIBRAGE.md) ; arbre complet à 153 points', () => {
    // Coût de chaque rang, du rang 1 au dernier : réglé sur les campagnes du simulateur.
    const COSTS: Record<string, number[]> = {
      force: [1, 2, 3, 4, 5, 11],
      armure: [1, 2, 6, 7, 8, 11],
      chance: [1, 3, 6, 7, 9, 11],
      pouvoirs: [1, 3, 6, 7, 9],
      heros: [1, 8, 9, 11],
    }
    for (const n of tree) {
      expect(Number.isInteger(n.cost) && n.cost >= 1 && n.cost <= 12, n.id).toBe(true)
      expect(n.cost, n.id).toBe(COSTS[n.branch][n.tier - 1])
    }
    for (const costs of Object.values(COSTS)) for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeGreaterThan(costs[i - 1])
    const fullCost = [...new Set(tree.map((n) => `${n.branch}:${n.tier}`))]
      .map((key) => Math.min(...tree.filter((n) => `${n.branch}:${n.tier}` === key).map((n) => n.cost)))
      .reduce((a, b) => a + b, 0)
    expect(fullCost).toBe(153)
    // Les deux côtés d'une fourche coûtent autant : l'échange est gratuit.
    for (const n of tree) for (const m of tree.filter((x) => x.branch === n.branch && x.tier === n.tier)) expect(m.cost).toBe(n.cost)
  })

  it('textes de 40 caractères au plus pour chaque héros (versions et noms de pouvoirs compris), sans tiret long', () => {
    for (const n of tree) {
      for (const h of heroes) {
        const text = nodeText(n, h.id)
        expect(text.length, `${n.id} (${h.id}) : ${text}`).toBeLessThanOrEqual(40)
        expect(text, n.id).not.toMatch(/[\u2013\u2014{}]/)
        expect(nodeVersion(n, h.id).name.length, n.id).toBeGreaterThan(0)
      }
    }
  })

  it('branche Héros : quatre versions par nœud, et elle seule en a', () => {
    for (const n of tree) {
      if (n.branch === 'heros') expect(Object.keys(n.heroes ?? {}).sort(), n.id).toEqual(heroes.map((h) => h.id).sort())
      else expect(n.heroes, n.id).toBeUndefined()
    }
  })

  it('transformations et forges : existent et visent le deck de départ du héros de la version', () => {
    for (const n of tree) {
      for (const [heroId, v] of versions(n)) {
        const deck = heroId ? C.heroes[heroId as keyof typeof C.heroes].startingDeck : []
        if (v.cardMod) {
          const mod = C.cardMods[v.cardMod]
          expect(mod, `${n.id} ${heroId}`).toBeDefined()
          for (const id of mod.appliesTo) expect(deck, `${n.id} ${heroId} → ${id}`).toContain(id)
        }
        for (const id of v.forgeCards ?? []) {
          expect(deck, `${n.id} ${heroId} → ${id}`).toContain(id)
          // Les cartes « signature » : celles qui ne sont pas en quatre exemplaires.
          expect(deck.filter((x) => x === id).length, `${n.id} ${heroId} → ${id}`).toBe(1)
        }
      }
    }
  })

  it('glyphes : une icône d’effet connue, une icône de l’interface, ou le glyphe du pouvoir du héros', () => {
    for (const n of tree) {
      for (const [heroId, v] of versions(n)) {
        const ok = UI_GLYPHS.has(v.glyph) || (v.glyph.startsWith('effect-') && EFFECT_GLYPHS.has(v.glyph.slice(7)))
        expect(ok, `${n.id} ${heroId} : ${v.glyph}`).toBe(true)
      }
    }
  })

  it('combatKinds : sortes connues, seulement sur ce qui agit en combat', () => {
    for (const n of tree) {
      for (const [heroId, v] of versions(n)) {
        if (!v.combatKinds) continue
        for (const k of v.combatKinds) expect(['combat', 'elite', 'boss'], `${n.id} ${heroId}`).toContain(k)
        expect(v.modifiers?.length || v.triggers?.length || v.cooldownDelta, `${n.id} ${heroId}`).toBeTruthy()
      }
    }
  })

  it('aucun nœud n’a les déclencheurs et modificateurs d’une relique (hors Chance, statistique à plusieurs sources)', () => {
    const passive = (p: { modifiers?: unknown[]; triggers?: unknown[] }) => JSON.stringify([p.modifiers ?? [], p.triggers ?? []])
    const luckOnly = (v: TreeNodeVersion) => !v.triggers?.length && !!v.modifiers?.length && v.modifiers.every((m) => m.kind === 'luck')
    for (const n of tree) {
      for (const [heroId, v] of versions(n)) {
        if ((!v.modifiers?.length && !v.triggers?.length) || luckOnly(v)) continue
        for (const r of relics) expect(passive(v), `${n.id} ${heroId} = relique ${r.id}`).not.toBe(passive(r))
      }
    }
  })

  it('aucune carte créée en combat (addCard) n’est concernée par une transformation : la copie y échapperait', () => {
    const transformable = new Set(mods.flatMap((m) => m.appliesTo))
    for (const { where, item } of allEffects()) {
      if (item.kind === 'addCard') expect(transformable.has(item.cardId), `${where} : ${item.cardId}`).toBe(false)
    }
  })
})
