// Événements (REGLES §7.10, §7.13).
import { getContent } from '../content'
import type { EventChoice, EventDef, RelicDef, RunOutcome, RunState } from '../types'
import { startCombat } from './combat'
import { continueFlow } from './flow'
import { eventGamblePct } from './luck'
import { applyOutcomes } from './outcomes'
import type { OutcomeRequests } from './outcomes'
import { openCardSelect } from './select'

/** Vrai si le choix existe, si aucun choix n'a encore été fait et si ses conditions (or, PV) sont remplies. */
export function eventChoiceAvailable(run: RunState, index: number): boolean {
  const event = run.event
  if (run.screen !== 'event' || !event || event.chosen !== null) return false
  const choice = getContent().events[event.eventId]?.choices[index]
  if (!choice) return false
  const req = choice.requires
  return run.gold >= (req?.gold ?? 0) && run.hp >= (req?.hp ?? 0)
}

/** Premier pari (issue 'chance') d'une liste d'issues : celui dont le libellé écrit `{pct}`. */
function firstGamble(outcomes: readonly RunOutcome[]): Extract<RunOutcome, { kind: 'chance' }> | undefined {
  return outcomes.find((o): o is Extract<RunOutcome, { kind: 'chance' }> => o.kind === 'chance')
}

/**
 * Pari d'un choix d'événement : pourcentage écrit et pourcentage effectif avec la Chance de la run (relevé : ton
 * 'up'). Null si le choix n'a pas de pari.
 */
export function eventChoiceGamble(run: RunState, eventId: string, index: number): { base: number; pct: number } | null {
  const choice: EventChoice | undefined = getContent().events[eventId]?.choices[index]
  const gamble = choice ? firstGamble(choice.outcomes) : undefined
  return gamble ? { base: gamble.pct, pct: eventGamblePct(run, gamble.pct) } : null
}

/** Libellé d'un choix : `{pct}` devient le pourcentage effectif de son pari (« Plonger (56 % : 70 or, sinon −8 PV) »). */
export function eventChoiceLabel(run: RunState, eventId: string, index: number): string {
  const label = getContent().events[eventId]?.choices[index]?.label ?? ''
  if (!label.includes('{pct}')) return label
  const gamble = eventChoiceGamble(run, eventId, index)
  return gamble ? label.replaceAll('{pct}', `${gamble.pct} %`) : label
}

/** « Partir » : le choix sans issue. Il s'affiche en bouton discret, jamais en carte. */
export function isLeaveChoice(choice: Pick<EventChoice, 'outcomes'>): boolean {
  return choice.outcomes.length === 0
}

/** Indice du choix « Partir » d'un événement, ou -1. */
export function eventLeaveIndex(def: Pick<EventDef, 'choices'>): number {
  return def.choices.findIndex(isLeaveChoice)
}

/** Indice de la proposition d'un événement (son seul choix qui n'est pas « Partir »), ou -1. */
export function eventActionIndex(def: Pick<EventDef, 'choices'>): number {
  return def.choices.findIndex((c) => !isLeaveChoice(c))
}

/** Ligne d'une carte de choix : ce qu'on gagne, ce qu'on paie à coup sûr, ce qu'on risque. */
export interface ChoiceRow {
  kind: 'gain' | 'prix' | 'risque'
  text: string
  /** Probabilité de la ligne quand elle dépend d'un pari : réussite pour un gain, échec pour un risque. */
  pct?: number
  /** Pourcentage changé par la Chance de la run (réussite relevée, échec abaissé). */
  luck?: true
}

const MINUS = '\u2212'
const signed = (n: number, unit: string) => `${n < 0 ? MINUS : '+'}${Math.abs(n)} ${unit}`
const RELIC_RANK: Record<RelicDef['rarity'], string> = { commune: 'Relique', rare: 'Relique rare', boss: 'Relique de boss' }

/**
 * Texte d'une issue simple et son sens ; null pour un pari (écrit par eventChoiceFace). `done` : au passé, pour le
 * résultat d'une carte retournée (« Carte forgée » au lieu de « Forger une carte »).
 */
function outcomeLine(o: RunOutcome, done = false): { text: string; good: boolean; fight?: true } | null {
  const content = getContent()
  switch (o.kind) {
    case 'hp':
      return { text: signed(o.amount, 'PV'), good: o.amount > 0 }
    case 'maxHp':
      return { text: signed(o.amount, 'PV max'), good: o.amount > 0 }
    case 'gold':
      return { text: signed(o.amount, 'or'), good: o.amount > 0 }
    case 'xp':
      return { text: signed(o.amount, 'XP'), good: o.amount > 0 }
    case 'maxEnergy':
      return { text: signed(o.amount, 'mana max'), good: o.amount > 0 }
    case 'luck':
      return { text: `Chance ${o.amount < 0 ? MINUS : '+'}${Math.abs(o.amount)}`, good: o.amount > 0 }
    case 'addCard': {
      const name = o.cardId ? content.cards[o.cardId]?.name : undefined
      return { text: name ? `Carte ${name}` : `Carte ${o.rarity === 'legendaire' ? 'légendaire' : (o.rarity ?? 'commune')}`, good: true }
    }
    case 'removeCard':
      return { text: done ? 'Carte retirée' : 'Retirer une carte', good: true }
    case 'upgradeCard':
      if (done) return { text: 'Carte forgée', good: true }
      return { text: o.random ? 'Forger une carte au hasard' : 'Forger une carte', good: true }
    case 'relic': {
      const named = o.relicId ? content.relics[o.relicId]?.name : undefined
      return { text: named ?? RELIC_RANK[o.rarity ?? 'commune'], good: true }
    }
    case 'fight':
      return { text: 'Un combat', good: false, fight: true }
    case 'chance':
      return null
  }
}

/**
 * Textes d'une liste d'issues simples, les forges au hasard regroupées (« Forger 2 cartes au hasard », au passé
 * « 2 cartes forgées »).
 */
function lines(outcomes: readonly RunOutcome[], done = false): { text: string; good: boolean; fight?: true }[] {
  const out: { text: string; good: boolean; fight?: true }[] = []
  const randomForges = outcomes.filter((o) => o.kind === 'upgradeCard' && o.random).length
  let forgeWritten = false
  for (const o of outcomes) {
    if (o.kind === 'upgradeCard' && o.random && randomForges > 1) {
      if (!forgeWritten) out.push({ text: done ? `${randomForges} cartes forgées` : `Forger ${randomForges} cartes au hasard`, good: true })
      forgeWritten = true
      continue
    }
    const line = outcomeLine(o, done)
    if (line) out.push(line)
  }
  return out
}

/**
 * Face d'une carte de choix : une ligne « Gain », « Prix » (perte certaine) ou « Risque » (échec d'un pari, combat).
 * Les lignes d'un pari portent leur probabilité, Chance de la run comprise. Ordre : gains, prix, risques.
 */
export function eventChoiceFace(run: RunState, eventId: string, index: number): ChoiceRow[] {
  const choice = getContent().events[eventId]?.choices[index]
  if (!choice) return []
  const gains: ChoiceRow[] = []
  const costs: ChoiceRow[] = []
  const risks: ChoiceRow[] = []
  const join = (rows: { text: string }[]) => rows.map((r) => r.text).join(', ')
  const certain = lines(choice.outcomes)
  const sure = certain.filter((l) => l.good)
  const paid = certain.filter((l) => !l.good && !l.fight)
  const fights = certain.filter((l) => l.fight)
  if (sure.length) gains.push({ kind: 'gain', text: join(sure) })
  if (paid.length) costs.push({ kind: 'prix', text: join(paid) })
  if (fights.length) risks.push({ kind: 'risque', text: join(fights) })
  const gamble = firstGamble(choice.outcomes)
  if (gamble) {
    const pct = eventGamblePct(run, gamble.pct)
    const luck = pct !== gamble.pct ? ({ luck: true } as const) : {}
    const won = lines(gamble.success)
    const lost = lines(gamble.failure)
    if (won.length) gains.unshift({ kind: 'gain', text: join(won), pct, ...luck })
    if (lost.length) risks.unshift({ kind: 'risque', text: join(lost), pct: 100 - pct, ...luck })
  }
  return [...gains, ...costs, ...risks]
}

/** Ligne du recto d'une carte retournée : ce qu'on a gagné, ce qu'on a perdu, ce qui suit (un combat). */
export interface ResultRow {
  kind: 'gagne' | 'perdu' | 'suite'
  text: string
}

/**
 * Recto de la carte choisie, une fois retournée : ses issues telles qu'elles sont tombées (le pari résolu par
 * EventState.won), au passé. Gains, puis pertes, puis la suite. Vide avant le choix ou pour « Partir ».
 */
export function eventResultFace(run: RunState): ResultRow[] {
  const event = run.event
  if (!event || event.chosen === null) return []
  const choice = getContent().events[event.eventId]?.choices[event.chosen]
  if (!choice || isLeaveChoice(choice)) return []
  const fell = choice.outcomes.flatMap((o) => (o.kind === 'chance' ? (event.won ? o.success : o.failure) : [o]))
  const all = lines(fell, true)
  return [
    ...all.filter((l) => l.good).map((l) => ({ kind: 'gagne' as const, text: l.text })),
    ...all.filter((l) => !l.good && !l.fight).map((l) => ({ kind: 'perdu' as const, text: l.text })),
    ...all.filter((l) => l.fight).map((l) => ({ kind: 'suite' as const, text: l.text })),
  ]
}

/**
 * Issues appliquées dans l'ordre. Un combat est promis (EventState.fight) et commence quand on quitte l'événement,
 * après avoir vu le résultat ; sinon un retrait ou une forge au choix ouvre 'cardSelect' avec retour vers 'event'.
 * Un pari garde son issue (EventState.won) et sa réplique (result, ou failResult s'il est raté) ; les reliques
 * gagnées (EventState.relics) et les cartes gagnées ou forgées au hasard (EventState.cards) sont notées pour être
 * montrées.
 */
export function chooseEvent(run: RunState, index: number): boolean {
  if (!eventChoiceAvailable(run, index) || !run.event) return false
  const choice = getContent().events[run.event.eventId].choices[index]
  run.event.chosen = index
  const requests: OutcomeRequests = {}
  const before = run.relics.length
  const known = new Set(run.deck.map((c) => c.uid))
  const forged = new Set(run.deck.filter((c) => c.upgraded).map((c) => c.uid))
  applyOutcomes(run, choice.outcomes, requests)
  if (requests.won !== undefined) run.event.won = requests.won
  if (run.relics.length > before) run.event.relics = run.relics.slice(before)
  // Cartes nouvelles, puis cartes déjà là que le choix a forgées (forge au hasard).
  const cards = [
    ...run.deck.filter((c) => !known.has(c.uid)),
    ...run.deck.filter((c) => known.has(c.uid) && c.upgraded && !forged.has(c.uid)),
  ].map((c) => c.uid)
  if (cards.length) run.event.cards = cards
  const result = requests.won === false ? (choice.failResult ?? choice.result) : choice.result
  if (result) run.event.result = result
  if (requests.fight && getContent().encounters.some((e) => e.id === requests.fight)) {
    run.event.fight = requests.fight
    return true
  }
  if (requests.select) {
    // Non annulable : le choix est fait. Sans carte sélectionnable, l'issue est simplement ignorée.
    // Retour à l'événement seulement s'il reste quelque chose à y voir (tampon d'un pari, relique ou carte gagnée) ;
    // sinon la sélection mène droit à la carte, et sa réplique s'affiche sur l'écran de sélection.
    const show = run.event.won !== undefined || (run.event.relics?.length ?? 0) > 0 || (run.event.cards?.length ?? 0) > 0
    openCardSelect(run, {
      purpose: requests.select,
      returnTo: show ? 'event' : 'map',
      cancelTo: 'event',
      cancellable: false,
      ...(!show && result ? { note: result } : {}),
    })
  }
  return true
}

/**
 * Quitte l'événement : après un choix (vers le combat qu'il a promis, s'il y en a un) ; avant tout choix, par
 * « Partir » (le choix sans issue, fait au passage) ; ou sans choix si aucun n'est possible (pour ne jamais bloquer
 * la run).
 */
export function leaveEvent(run: RunState): boolean {
  const event = run.event
  if (run.screen !== 'event' || !event) return false
  const choices = getContent().events[event.eventId]?.choices ?? []
  if (event.chosen === null) {
    const leave = choices.findIndex((c, i) => isLeaveChoice(c) && eventChoiceAvailable(run, i))
    if (leave >= 0) event.chosen = leave
    else if (choices.some((_, i) => eventChoiceAvailable(run, i))) return false
  }
  if (event.fight && startCombat(run, event.fight)) return true
  continueFlow(run)
  return true
}
