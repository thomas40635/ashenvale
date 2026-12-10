// Aides de test : mise en place d'un combat contrôlé, retouches d'état, lecture des événements.
import type { CardInstance, CombatEvent, CombatSetup, CombatState, PassiveSource, Statuses } from '../../types'
import { createCombat } from '../index'

export interface SetupOptions extends Partial<Omit<CombatSetup, 'deck'>> {
  /** Identifiants de cartes (uid d1, d2…) ou instances. Défaut : aucun (main vide, on donne les cartes à la main). */
  deck?: (string | CardInstance)[]
}

export function makeSetup(opts: SetupOptions = {}): CombatSetup {
  const deck = (opts.deck ?? []).map((c, i) =>
    typeof c === 'string' ? { uid: `d${i + 1}`, defId: c, upgraded: false } : c,
  )
  return {
    seed: 1,
    heroId: 'sentinelle',
    hp: 70,
    maxHp: 80,
    maxEnergy: 3,
    sources: [],
    enemies: ['mannequin'],
    kind: 'combat',
    ...opts,
    deck,
  }
}

export function start(opts: SetupOptions = {}): CombatState {
  return createCombat(makeSetup(opts)).state
}

/** Copie retouchée d'un état (les tests ne modifient jamais un état reçu). */
export function edit(state: CombatState, fn: (s: CombatState) => void): CombatState {
  const s = structuredClone(state)
  fn(s)
  return s
}

let giveCounter = 0

/** Met une carte en main et renvoie l'état et son uid. */
export function give(
  state: CombatState,
  defId: string,
  extra: Partial<Omit<CardInstance, 'defId'>> = {},
): [CombatState, string] {
  const uid = extra.uid ?? `g${++giveCounter}`
  return [edit(state, (s) => s.hand.push({ upgraded: false, ...extra, uid, defId })), uid]
}

export function setStatuses(state: CombatState, uid: string, statuses: Statuses): CombatState {
  return edit(state, (s) => {
    const c = uid === 'player' ? s.player : s.enemies.find((e) => e.uid === uid)
    if (c) c.statuses = { ...c.statuses, ...statuses }
  })
}

export function patch(state: CombatState, uid: string, values: { hp?: number; maxHp?: number; block?: number }): CombatState {
  return edit(state, (s) => {
    const c = uid === 'player' ? s.player : s.enemies.find((e) => e.uid === uid)
    if (c) Object.assign(c, values)
  })
}

export function source(id: string, extra: Partial<PassiveSource> = {}): PassiveSource {
  return { id, name: id, origin: 'relic', modifiers: [], triggers: [], ...extra }
}

export function withSources(state: CombatState, ...sources: PassiveSource[]): CombatState {
  return edit(state, (s) => s.sources.push(...sources))
}

export type HitEvent = Extract<CombatEvent, { t: 'hit' }>

export function hitsOf(events: CombatEvent[], filter: Partial<HitEvent> = {}): HitEvent[] {
  return events.filter(
    (e): e is HitEvent =>
      e.t === 'hit' && Object.entries(filter).every(([k, v]) => (e as unknown as Record<string, unknown>)[k] === v),
  )
}

export function eventTypes(events: CombatEvent[]): string[] {
  return events.map((e) => e.t)
}

export function enemy(state: CombatState, uid = 'e1') {
  const e = state.enemies.find((x) => x.uid === uid)
  if (!e) throw new Error(`ennemi ${uid} absent`)
  return e
}

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const v of Object.values(value)) deepFreeze(v)
  }
  return value
}
