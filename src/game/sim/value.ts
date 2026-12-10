// Valeurs heuristiques du bot tactique hors combat : cartes, reliques, issues d'événements.
// Unité commune : « PV équivalents » (1 dégât infligé ≈ 1 armure ≈ 1 PV, 1 énergie ≈ ENERGY_VALUE).
import { ELEMENT_PROC, RULES } from '../config'
import { getContent } from '../content'
import { resolveCard } from '../engine'
import { eventGamblePct } from '../run/luck'
import { ELEMENTAL } from '../types'
import type {
  CardInstance,
  Effect,
  HeroId,
  Modifier,
  RelicDef,
  ResolvedCard,
  RunOutcome,
  RunState,
  StatusId,
  Trigger,
} from '../types'

export const ENERGY_VALUE = 6
/** Repères d'un combat moyen : tours, cartes jouées, coups portés. */
const TURNS_PER_COMBAT = 4.5
const PLAYS_PER_COMBAT = 13
const HITS_PER_COMBAT = 14

/** Valeur d'une altération posée sur un ennemi (par cumul). */
const ENEMY_STATUS: Partial<Record<StatusId, number>> = {
  poison: 1.8,
  saignement: 1.7,
  brulure: 1,
  gel: 1.5,
  marque: 1.2,
}
/** Valeur d'une altération posée sur soi (par cumul). */
const SELF_STATUS: Partial<Record<StatusId, number>> = {
  force: 6,
  rage: 1.3,
  esquive: 5,
  epines: 1.2,
}

export interface DeckProfile {
  heroId: HeroId
  size: number
  /** Part de cartes Attaque. */
  attackShare: number
  /** Part des cartes qui protègent (armure, Esquive). */
  defenseShare: number
  /** Nombre de cartes qui posent chaque altération. */
  appliers: Partial<Record<StatusId, number>>
  /** Part des cartes élémentaires (feu, glace, foudre, poison). */
  elementalShare: number
  /** Cartes de coût 2 ou plus. */
  expensive: number
  avgScore: number
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

function statusValue(status: StatusId, stacks: number, onSelf: boolean, hero: HeroId): number {
  const table = onSelf ? SELF_STATUS : ENEMY_STATUS
  // La Marque ne sert qu'aux coups portés ce round-ci (environ un et demi). Le bonus de la Traqueuse ne se cumule
  // pas (son passif marque déjà) : une source de Marque de plus ne vaut que ses cumuls.
  if (!onSelf && status === 'marque') return stacks * (hero === 'traqueuse' ? 1.7 : 1.5)
  return (table[status] ?? 0.8) * stacks
}

/** Valeur d'un effet pour une carte ou un déclencheur du joueur. */
export function effectValue(fx: Effect, hero: HeroId, element?: string): number {
  switch (fx.kind) {
    case 'damage': {
      const hits = fx.hits ?? 1
      const spread = fx.target === 'allEnemies' ? 1.6 : fx.target === 'randomEnemy' ? 0.95 : 1
      let v = fx.amount * hits * spread
      v += (fx.pierce ?? 0) * 0.3 * hits + (fx.bonusVsBlock ?? 0) * 0.35 + (fx.lifesteal ?? 0) * 0.8
      if (fx.onHit) v += statusValue(fx.onHit.status, fx.onHit.stacks, false, hero) * hits * spread
      return v
    }
    case 'block':
      return fx.amount * 0.85
    case 'heal':
      return fx.amount * 0.6
    case 'draw':
      return fx.amount * 4.5
    case 'energy':
      return fx.amount * ENERGY_VALUE
    case 'xp':
      return fx.amount * 0.9
    case 'status': {
      const onSelf = fx.target === 'self' || fx.target === 'allAllies'
      const spread = fx.target === 'allEnemies' ? (fx.status === 'marque' ? 1.15 : 1.6) : 1
      return statusValue(fx.status, fx.stacks, onSelf, hero) * spread
    }
    case 'loseHp':
      return fx.target === 'self' ? -fx.amount * 0.8 : fx.amount
    case 'elementProc': {
      const el = (fx.element ?? element) as keyof typeof ELEMENT_PROC | undefined
      const proc = el ? ELEMENT_PROC[el] : undefined
      if (!proc) return 2
      return (proc.status ? statusValue(proc.status, proc.stacks ?? 0, false, hero) : 0) + (proc.damage ?? 0) + (proc.draw ?? 0) * 4.5
    }
    case 'summon':
      return 0
    case 'addCard': {
      const def = getContent().cards[fx.cardId]
      if (!def) return 0
      const created = resolveCard({ uid: 'v', defId: def.id, upgraded: false })
      return Math.max(0, playValue(created, hero) - created.cost * ENERGY_VALUE * 0.7) * (fx.count ?? 1)
    }
    // Effets des pouvoirs et des cartes de Chance : valeurs provisoires, à étalonner sur les mesures (simulateur).
    case 'drawBest':
      return fx.among > 1 ? 4.5 * 1.15 : 4.5
    case 'gamble':
      return (fx.pct / 100) * sum(fx.success.map((e) => effectValue(e, hero, element))) + (1 - fx.pct / 100) * sum(fx.failure.map((e) => effectValue(e, hero, element)))
    case 'multiplyStatus':
      return statusValue(fx.status, 3 * (fx.factor - 1), true, hero)
    case 'blockToDamage':
      return 3
    case 'spreadStatus':
    case 'recall':
    case 'detonate':
    case 'resetPowers':
      return 3.5
  }
}

/** Valeur d'une utilisation d'un passif (pouvoir) sur un combat moyen. */
function passiveCombatValue(p: { modifiers?: Modifier[]; triggers?: Trigger[] }, hero: HeroId, profile?: DeckProfile): number {
  let v = 0
  for (const t of p.triggers ?? []) v += triggerValue(t, hero, profile)
  for (const m of p.modifiers ?? []) v += modifierValue(m, profile)
  return v
}

/** Valeur d'une carte jouée une fois (sans son coût). */
export function playValue(card: ResolvedCard, hero: HeroId, profile?: DeckProfile): number {
  if (card.unplayable) return -4
  if (card.type === 'pouvoir' && card.power) {
    // Un pouvoir n'est joué qu'une fois par combat, rarement dès le premier tour.
    return passiveCombatValue(card.power, hero, profile) * 0.8
  }
  let v = sum(card.effects.map((fx) => effectValue(fx, hero, card.element)))
  // Synergies des passifs de héros.
  const hits = sum(card.effects.map((fx) => (fx.kind === 'damage' ? (fx.hits ?? 1) : 0)))
  if (hero === 'sentinelle' && card.type === 'attaque') v += 1.5
  if (hero === 'ombre' && card.type === 'attaque') v += 1 + (hits > 1 ? 1.5 : 0)
  if (hero === 'heretique' && ELEMENTAL.includes(card.element)) v += 3
  return v
}

/** Valeur nette par carte jouée, rapportée à l'énergie (les cartes à 0 comptent pour une demi-énergie). */
export function cardScore(card: ResolvedCard, hero: HeroId, profile?: DeckProfile): number {
  let v = playValue(card, hero, profile)
  if (profile) {
    const protects = card.effects.some((fx) => fx.kind === 'block' || (fx.kind === 'status' && fx.status === 'esquive'))
    if (protects && profile.defenseShare < 0.3) v *= 1.25
    if (card.type === 'attaque' && profile.attackShare < 0.35) v *= 1.2
  }
  // Une carte Éphémère ou un pouvoir ne sert qu'une fois par combat, une autre carte revient environ deux fois.
  if (card.ephemeral || card.type === 'pouvoir') v *= 0.6
  return v / Math.max(card.cost, 0.5)
}

export function deckProfile(run: Pick<RunState, 'heroId' | 'deck'>): DeckProfile {
  const cards = run.deck.map((c) => resolveCard(c))
  const n = Math.max(1, cards.length)
  const appliers: DeckProfile['appliers'] = {}
  for (const c of cards) {
    const seen = new Set<StatusId>()
    for (const fx of c.effects) {
      if (fx.kind === 'status') seen.add(fx.status)
      if (fx.kind === 'damage' && fx.onHit) seen.add(fx.onHit.status)
    }
    for (const s of seen) appliers[s] = (appliers[s] ?? 0) + 1
  }
  const profile: DeckProfile = {
    heroId: run.heroId,
    size: cards.length,
    attackShare: cards.filter((c) => c.type === 'attaque').length / n,
    defenseShare:
      cards.filter((c) => c.effects.some((fx) => fx.kind === 'block' || (fx.kind === 'status' && fx.status === 'esquive'))).length / n,
    appliers,
    elementalShare: cards.filter((c) => ELEMENTAL.includes(c.element)).length / n,
    expensive: cards.filter((c) => c.cost >= 2).length,
    avgScore: 0,
  }
  profile.avgScore = sum(cards.map((c) => cardScore(c, run.heroId))) / n
  return profile
}

/** Valeur d'une carte du contenu pour ce deck : écart de score avec la moyenne du deck. */
export function cardGain(cardId: string, run: Pick<RunState, 'heroId' | 'deck'>, profile = deckProfile(run)): number {
  const card = resolveCard({ uid: 'v', defId: cardId, upgraded: false })
  let score = cardScore(card, run.heroId, profile)
  // Un deuxième exemplaire d'un pouvoir ou d'une carte de préparation apporte moins que le premier.
  const copies = run.deck.filter((c) => c.defId === cardId).length
  if (copies > 0 && (card.type === 'pouvoir' || card.type === 'competence')) score *= 0.6 ** copies
  // Un deck long dilue chaque ajout.
  const dilution = Math.max(0, profile.size - 14) * 0.08
  return score - profile.avgScore * (1.02 + dilution)
}

/** Gain de la forge d'une carte du deck (valeur forgée − valeur de base). */
export function forgeGain(inst: CardInstance, heroId: HeroId): number {
  if (inst.upgraded) return -Infinity
  const base = resolveCard(inst)
  const up = resolveCard({ ...inst, upgraded: true })
  const delta = playValue(up, heroId) - playValue(base, heroId) + (base.cost - up.cost) * ENERGY_VALUE
  // Les cartes à 0 et les pouvoirs ne se jouent pas plus souvent ; les autres comptent selon leur coût.
  return delta
}

// ---------------------------------------------------------------------------
// Passifs : améliorations et reliques, valeur sur un combat moyen
// ---------------------------------------------------------------------------

function triggerFrequency(t: Trigger, profile?: DeckProfile): number {
  let n: number
  switch (t.on) {
    case 'combatStart':
      n = 1
      break
    case 'turnStart':
    case 'turnEnd':
    case 'roundEnd':
      n = TURNS_PER_COMBAT
      break
    case 'cardPlayed': {
      const share = t.filter?.cardType === 'attaque' ? (profile?.attackShare ?? 0.45) : t.filter?.elemental ? (profile?.elementalShare ?? 0.3) : 1
      n = PLAYS_PER_COMBAT * share
      if (t.filter?.firstPerTurn) n = Math.min(n, TURNS_PER_COMBAT)
      break
    }
    case 'enemyDied':
      n = t.filter?.notSummon ? 1.6 : 2.2
      break
    case 'playerHit':
      n = TURNS_PER_COMBAT * 1.3
      break
  }
  if (t.filter?.everyN) n /= t.filter.everyN
  if (t.limit !== undefined) n = Math.min(n, t.limit)
  return n
}

function triggerValue(t: Trigger, hero: HeroId, profile?: DeckProfile): number {
  const per = sum(t.effects.map((fx) => effectValue(fx, hero)))
  return per * triggerFrequency(t, profile)
}

function modifierValue(m: Modifier, profile?: DeckProfile): number {
  switch (m.kind) {
    case 'damageBonus': {
      if (m.side === 'enemies') return -m.amount * HITS_PER_COMBAT * 0.6
      let share = 1
      if (m.element) share = profile ? Math.max(0.05, profile.elementalShare / 2) : 0.2
      if (m.vsStatus) share *= m.vsStatus === 'marque' ? 0.35 : (profile?.appliers[m.vsStatus] ?? 0) > 0 ? 0.45 : 0.1
      if (m.whenSelfHpBelowPct !== undefined) share *= 0.25
      if (m.vsTargetHpBelowPct !== undefined) share *= 0.45
      return m.amount * HITS_PER_COMBAT * share
    }
    case 'healPct':
      return m.side === 'enemies' ? 0 : (m.pct / 100) * 3
    case 'xpPct':
      return (m.pct / 100) * (m.source === 'all' ? 6 : 1.5)
    case 'critChance':
      return (Math.min(m.pct, RULES.maxCritPct) / 100) * 55
    case 'costDelta': {
      const share = profile ? profile.expensive / Math.max(1, profile.size) : 0.15
      return -m.amount * PLAYS_PER_COMBAT * share * ENERGY_VALUE * (m.firstTurnOnly ? 0.2 : 1)
    }
    case 'statusBonus': {
      const appliers = profile?.appliers[m.status] ?? 0
      const share = appliers / Math.max(1, profile?.size ?? 12)
      return m.amount * PLAYS_PER_COMBAT * share * (ENEMY_STATUS[m.status] ?? SELF_STATUS[m.status] ?? 1)
    }
    // Chance : une carte de temps en temps et un meilleur butin. Mesure (docs/EQUILIBRAGE.md) : Chance 10 contre 0 vaut
    // environ +4 points de victoire à la première run, autant que quelques PV max : un point pèse peu dans un combat.
    case 'luck':
      return m.amount * 0.8
  }
}

function outcomeListValue(outcomes: readonly RunOutcome[], run: RunState, profile: DeckProfile): number {
  return sum(outcomes.map((o) => outcomeValue(o, run, profile)))
}

/** Valeur d'une issue de run (événement, relique, amélioration), pour ce run. */
export function outcomeValue(o: RunOutcome, run: RunState, profile = deckProfile(run)): number {
  const missing = run.maxHp - run.hp
  const hpWeight = 1 + (1 - run.hp / run.maxHp)
  switch (o.kind) {
    case 'hp':
      return o.amount > 0 ? Math.min(o.amount, missing) * hpWeight : Math.max(o.amount, 1 - run.hp) * hpWeight * 1.1
    case 'maxHp':
      return o.amount * 0.9
    case 'gold':
      return o.amount * 0.08
    case 'xp':
      return o.amount * 1
    case 'maxEnergy':
      return run.maxEnergy < RULES.maxEnergyCap ? o.amount * 40 : 0
    case 'addCard':
      if (o.cardId) return cardGain(o.cardId, run, profile) * 2.5
      return o.rarity === 'legendaire' ? 8 : o.rarity === 'rare' ? 5 : 2
    case 'removeCard':
      return 6
    case 'upgradeCard':
      return o.random ? 4 : 6
    case 'relic':
      return o.rarity === 'boss' ? 20 : o.rarity === 'rare' ? 14 : 10
    case 'fight':
      return 12 - (8 + 4 * run.act) * hpWeight
    case 'chance': {
      // Pourcentage effectif : celui que l'événement affiche, relevé par la Chance de la run.
      const pct = eventGamblePct(run, o.pct) / 100
      return pct * outcomeListValue(o.success, run, profile) + (1 - pct) * outcomeListValue(o.failure, run, profile)
    }
    case 'luck':
      // Statistique lente : environ +4 points de victoire à Chance 10 (docs/EQUILIBRAGE.md), rien de mesurable par point.
      return o.amount * 2
  }
}

export function relicValue(relic: RelicDef, run: RunState, profile = deckProfile(run)): number {
  return passiveCombatValue(relic, run.heroId, profile) + outcomeListValue(relic.onPickup ?? [], run, profile) * 0.5
}
