// Aperçu des effets d'une carte (ou d'un pouvoir) avant de la jouer : la carte est jouée « à blanc » sur l'état du combat
// par le vrai moteur, plusieurs fois avec des tirages différents, sans coup double. Seul ce qui sort pareil à chaque
// fois est annoncé (le certain) : un pari, une cible au hasard ou un coup double ne promettent jamais rien. PV, armure,
// mort et altérations.
import { useMemo } from 'react'
// usePower du moteur n'est pas un crochet React : renommé (règle des crochets).
import { livingEnemies, playCard, powerTargets, resolveCard, usePower as applyPower } from '../../../game/engine'
import type { CombatState, PassiveSource, StatusId, Statuses, Step } from '../../../game/types'
import type { VitalsForecast } from '../../components'

/** Ce que chacun aura après le geste ; un champ absent ne change pas (ou n'est pas certain). */
export interface PlayForecast {
  player: VitalsForecast
  enemies: Record<string, VitalsForecast>
}

/** Geste à prévoir : une carte de la main ou un pouvoir, sur l'ennemi visé (absent : pas encore de cible). */
export type ForecastSubject =
  | { kind: 'card'; uid: string; target?: string | null }
  | { kind: 'power'; slot: number; target?: string | null }

/**
 * Graines aux deux premiers tirages extrêmes (moins de 0,4 % ou plus de 99,6 %) dans les quatre combinaisons : un pari
 * qui n'est pas joué d'avance gagne avec l'une et perd avec l'autre, une cible au hasard change d'un bout à l'autre de
 * la rangée. La graine du combat s'y ajoute.
 */
export const FORECAST_SEEDS = [117742, 61503, 10631, 16539] as const

/** Copie sans coup double : l'aperçu montre le coup normal, jamais un bonus de hasard. */
function withoutCrits(state: CombatState): CombatState {
  if (!state.sources.some((s) => s.modifiers.some((m) => m.kind === 'critChance'))) return state
  const sources: PassiveSource[] = state.sources.map((s) =>
    s.modifiers.some((m) => m.kind === 'critChance') ? { ...s, modifiers: s.modifiers.filter((m) => m.kind !== 'critChance') } : s,
  )
  return { ...state, sources }
}

interface Snapshot {
  hp: number
  block: number
  alive: boolean
  statuses: Statuses
}

function snapshot(state: CombatState): Map<string, Snapshot> {
  const out = new Map<string, Snapshot>()
  const p = state.player
  out.set('player', { hp: p.hp, block: p.block, alive: p.hp > 0, statuses: p.statuses })
  for (const e of state.enemies) out.set(e.uid, { hp: e.hp, block: e.block, alive: e.alive && e.hp > 0, statuses: e.statuses })
  return out
}

/** Altérations dont la valeur après le geste est la même à chaque essai et diffère de maintenant (0 : elle part). */
function sureStatuses(now: Statuses, after: readonly Statuses[]): Statuses | undefined {
  const ids = new Set<StatusId>()
  for (const st of [now, ...after]) for (const id of Object.keys(st) as StatusId[]) ids.add(id)
  const out: Statuses = {}
  for (const id of ids) {
    const first = Math.max(0, after[0][id] ?? 0)
    if (!after.every((st) => Math.max(0, st[id] ?? 0) === first)) continue
    if (first !== Math.max(0, now[id] ?? 0)) out[id] = first
  }
  return Object.keys(out).length > 0 ? out : undefined
}

/** Cibles à essayer : la cible donnée, sinon chacune des possibles (le certain est alors ce qui ne dépend pas d'elle). */
function candidates(state: CombatState, subject: ForecastSubject): (string | undefined)[] {
  if (subject.target) return [subject.target]
  if (subject.kind === 'card') {
    const inst = state.hand.find((c) => c.uid === subject.uid)
    if (!inst || resolveCard(inst).target !== 'enemy') return [undefined]
    const uids = livingEnemies(state).map((e) => e.uid)
    return uids.length > 1 ? uids : [undefined]
  }
  const uids = powerTargets(state, subject.slot)
  return uids.length > 1 ? uids : [undefined]
}

function run(state: CombatState, subject: ForecastSubject, target: string | undefined): Step {
  return subject.kind === 'card' ? playCard(state, subject.uid, target) : applyPower(state, subject.slot, target)
}

/**
 * Ce que le geste changera à coup sûr aux PV, à l'armure et aux altérations de chacun. null : le geste est impossible maintenant (mana,
 * phase, carte injouable) ou ne change rien de certain.
 */
export function forecastPlay(state: CombatState, subject: ForecastSubject): PlayForecast | null {
  const base = withoutCrits(state)
  const seeds = [state.rngState, ...FORECAST_SEEDS]
  const outcomes: Map<string, Snapshot>[] = []
  for (const target of candidates(state, subject)) {
    for (const seed of seeds) {
      const step = run({ ...base, rngState: seed }, subject, target)
      if (step.events.length === 0) return null
      outcomes.push(snapshot(step.state))
    }
  }
  const before = snapshot(state)
  const forecast: PlayForecast = { player: {}, enemies: {} }
  let any = false
  for (const [uid, now] of before) {
    if (uid !== 'player' && !now.alive) continue
    const after = outcomes.map((o) => o.get(uid))
    if (after.some((a) => !a)) continue
    const sure = <K extends 'hp' | 'block' | 'alive'>(key: K): Snapshot[K] | undefined => {
      const first = after[0]![key]
      return after.every((a) => a![key] === first) ? first : undefined
    }
    const vitals: VitalsForecast = {}
    const hp = sure('hp')
    const block = sure('block')
    const alive = sure('alive')
    if (hp !== undefined && hp !== now.hp) vitals.hp = hp
    if (block !== undefined && block !== now.block) vitals.block = block
    if (alive === false && now.alive) vitals.dies = true
    // Un ennemi tué n'a plus d'altérations à annoncer.
    const statuses = vitals.dies ? undefined : sureStatuses(now.statuses, after.map((a) => a!.statuses))
    if (statuses) vitals.statuses = statuses
    if (Object.keys(vitals).length === 0) continue
    any = true
    if (uid === 'player') forecast.player = vitals
    else forecast.enemies[uid] = vitals
  }
  return any ? forecast : null
}

/** forecastPlay recalculé seulement quand l'état du combat ou le geste prévu changent. */
export function useForecast(state: CombatState, subject: ForecastSubject | null): PlayForecast | null {
  const kind = subject?.kind ?? null
  const id = subject ? (subject.kind === 'card' ? subject.uid : subject.slot) : null
  const target = subject?.target ?? null
  return useMemo(() => {
    if (kind === null || id === null) return null
    const s: ForecastSubject =
      kind === 'card' ? { kind, uid: String(id), target } : { kind: 'power', slot: Number(id), target }
    return forecastPlay(state, s)
  }, [state, kind, id, target])
}
