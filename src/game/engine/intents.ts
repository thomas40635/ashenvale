// Ennemis : choix de l'intention (§4.1), phases (§4.3) et intention affichée (§4.2).
import { RULES } from '../config'
import { pickWeighted, randInt } from '../rng'
import type {
  CombatState,
  Effect,
  EffectTarget,
  EnemyDef,
  EnemyMove,
  EnemyPattern,
  EnemyState,
  IntentIcon,
  IntentPreview,
} from '../types'
import { damageSpec, hitAmount } from './damage'
import { applyEffects } from './effects'
import { statusCap, statusStacks } from './statuses'
import { healAmount } from './life'
import { type Ctx, PLAYER, enemyDef, getEnemy, hpBelowPct, isAlive, isOver, livingEnemies, summonRoom } from './util'

/** Coups et motif actifs (phase courante ou comportement de base). */
export function activeMoves(enemy: EnemyState): { moves: EnemyMove[]; pattern: EnemyPattern } {
  const def = enemyDef(enemy.defId)
  const phase = enemy.phase >= 0 ? def.phases?.[enemy.phase] : undefined
  return phase ? { moves: phase.moves, pattern: phase.pattern } : { moves: def.moves, pattern: def.pattern }
}

export function findMove(enemy: EnemyState, moveId: string): EnemyMove | undefined {
  const def = enemyDef(enemy.defId)
  const lists = [activeMoves(enemy).moves, def.moves, ...(def.phases ?? []).map((p) => p.moves)]
  for (const list of lists) {
    const m = list.find((x) => x.id === moveId)
    if (m) return m
  }
  return undefined
}

function summonOnly(m: EnemyMove): boolean {
  return m.effects.length > 0 && m.effects.every((e) => e.kind === 'summon')
}

/**
 * 'first' : première intention (mise en place ou invocation, `firstMove` s'applique).
 * 'phase' : entrée en phase (curseur à 0). 'next' : après une action.
 */
export type IntentMode = 'first' | 'phase' | 'next'

function pickMove(
  state: CombatState,
  enemy: EnemyState,
  def: EnemyDef,
  moves: EnemyMove[],
  pattern: EnemyPattern,
  mode: IntentMode,
): string | null {
  if (moves.length === 0) return null
  const full = summonRoom(state) <= 0
  const allowed = (m: EnemyMove | undefined) => !!m && !(full && summonOnly(m))
  const forced = mode === 'first' && def.firstMove && moves.some((m) => m.id === def.firstMove) ? def.firstMove : null

  if (pattern.type === 'cycle') {
    const ids = moves.map((m) => m.id)
    const ordered = (pattern.order ?? ids).filter((id) => ids.includes(id))
    const seq = ordered.length > 0 ? ordered : ids
    if (forced) {
      // Le cycle reprend après le premier coup imposé.
      const i = seq.indexOf(forced)
      enemy.cursor = i >= 0 ? (i + 1) % seq.length : 0
      return forced
    }
    const start = mode === 'next' ? enemy.cursor % seq.length : pattern.randomStart ? randInt(state, 0, seq.length - 1) : 0
    for (let k = 0; k < seq.length; k++) {
      const i = (start + k) % seq.length
      if (allowed(moves.find((m) => m.id === seq[i]))) {
        enemy.cursor = (i + 1) % seq.length
        return seq[i]
      }
    }
    enemy.cursor = (start + 1) % seq.length
    return seq[start]
  }

  if (forced) return forced
  const maxRepeat = pattern.maxRepeat ?? 2
  const streak = (id: string) => {
    let n = 0
    for (let i = enemy.history.length - 1; i >= 0 && enemy.history[i] === id; i--) n++
    return n
  }
  const fresh = moves.filter((m) => streak(m.id) < maxRepeat)
  const preferred = fresh.filter((m) => allowed(m))
  const pool = preferred.length > 0 ? preferred : fresh.length > 0 ? fresh : moves
  return pickWeighted(state, pool, (m) => m.weight ?? 1).id
}

export function chooseIntent(ctx: Ctx, enemy: EnemyState, mode: IntentMode): void {
  const { moves, pattern } = activeMoves(enemy)
  enemy.intent = pickMove(ctx.state, enemy, enemyDef(enemy.defId), moves, pattern, mode)
  ctx.events.push({ t: 'intent', uid: enemy.uid, moveId: enemy.intent })
}

/** Phases atteintes pendant la phase ennemie, en attente (compteur : indice de phase atteint). */
const PENDING_PHASE = 'phase:'

/** Indice de la phase la plus avancée atteinte (seuils de PV « à X % ou moins »), ou la phase courante. */
function reachedPhase(e: EnemyState): number {
  const phases = enemyDef(e.defId).phases ?? []
  let next = e.phase
  phases.forEach((p, i) => {
    if (i > next && hpBelowPct(e, p.belowHpPct)) next = i
  })
  return next
}

/** Entrée en phase : effets d'entrée, curseur à 0, nouvelle intention tirée dans la phase. */
function enterPhase(ctx: Ctx, e: EnemyState, next: number): void {
  const phases = enemyDef(e.defId).phases ?? []
  e.phase = next
  ctx.events.push({ t: 'phaseChange', uid: e.uid, phase: next })
  const onEnter = phases[next].onEnter
  if (onEnter) applyEffects(ctx, e.uid, onEnter, { targetUid: PLAYER, element: 'physique' })
  if (isOver(ctx.state) || !isAlive(ctx.state, e.uid)) return
  e.cursor = 0
  chooseIntent(ctx, e, 'phase')
}

/**
 * Changement de phase (§4.3). Pendant le tour du joueur, il s'applique aussitôt et l'intention affichée change.
 * Pendant la phase ennemie, il attend la fin de celle-ci (applyPendingPhases) : l'intention annoncée est exécutée.
 */
export function checkPhase(ctx: Ctx, uid: string): void {
  const e = getEnemy(ctx.state, uid)
  if (!e || !isAlive(ctx.state, uid)) return
  const next = reachedPhase(e)
  if (next === e.phase) return
  if (ctx.state.phase !== 'player') {
    const key = PENDING_PHASE + uid
    ctx.state.counters[key] = Math.max(ctx.state.counters[key] ?? next, next)
    return
  }
  enterPhase(ctx, e, next)
}

/** Applique les phases atteintes pendant la phase ennemie (avant le tour du joueur). */
export function applyPendingPhases(ctx: Ctx): void {
  const s = ctx.state
  for (let pass = 0; pass < RULES.maxEnemies + 1; pass++) {
    const keys = Object.keys(s.counters).filter((k) => k.startsWith(PENDING_PHASE))
    if (keys.length === 0) return
    for (const key of keys) {
      const target = s.counters[key]
      delete s.counters[key]
      const e = getEnemy(s, key.slice(PENDING_PHASE.length))
      if (!e || isOver(s) || !isAlive(s, e.uid)) continue
      const next = Math.max(target, reachedPhase(e))
      if (next > e.phase) enterPhase(ctx, e, next)
    }
  }
}

/** Vu par un ennemi : la cible vise-t-elle le joueur ? */
function onPlayer(target: EffectTarget): boolean {
  return target === 'target' || target === 'allEnemies' || target === 'randomEnemy'
}

export function deduceIcons(effects: readonly Effect[]): IntentIcon[] {
  const icons: IntentIcon[] = []
  const add = (i: IntentIcon) => {
    if (!icons.includes(i)) icons.push(i)
  }
  for (const e of effects) {
    switch (e.kind) {
      case 'damage':
        add('attaque')
        if (e.onHit && onPlayer(e.target)) add(e.onHit.status === 'entrave' ? 'vol' : 'malediction')
        if (e.lifesteal) add('soin')
        break
      case 'block':
        add('defense')
        break
      case 'heal':
        add('soin')
        break
      case 'summon':
        add('invocation')
        break
      case 'status':
        if (onPlayer(e.target)) add(e.status === 'entrave' ? 'vol' : 'malediction')
        else add('renfort')
        break
      case 'loseHp':
        if (onPlayer(e.target)) add('malediction')
        break
      case 'addCard':
        add('malediction')
        break
      default:
        break
    }
  }
  return icons.length > 0 ? icons : ['mystere']
}

/** Marque des ennemis qui ont déjà agi pendant la phase ennemie en cours. */
export const ACTED_PREFIX = 'acted:'

/**
 * L'ennemi tel qu'il agira : avec les altérations que lui donneront les alliés qui agissent avant lui et n'ont pas
 * encore agi (ex. « Ordre royal » : Force à tous ses alliés).
 */
function asItWillAct(state: CombatState, e: EnemyState): EnemyState {
  if (isOver(state)) return e
  const statuses = { ...e.statuses }
  for (const ally of livingEnemies(state)) {
    if (ally.uid === e.uid) break
    if (state.phase === 'enemy' && state.counters[ACTED_PREFIX + ally.uid]) continue
    const move = ally.intent ? findMove(ally, ally.intent) : undefined
    for (const fx of move?.effects ?? []) {
      if (fx.kind !== 'status' || fx.target !== 'allAllies') continue
      const total = (statuses[fx.status] ?? 0) + statusStacks(state, ally.uid, fx.status, fx.stacks)
      statuses[fx.status] = Math.min(statusCap(fx.status), total)
    }
  }
  return { ...e, statuses }
}

export function previewIntent(state: CombatState, enemyUid: string): IntentPreview | null {
  const e = getEnemy(state, enemyUid)
  if (!e || !isAlive(state, enemyUid) || !e.intent) return null
  const move = findMove(e, e.intent)
  if (!move) return null
  const preview: IntentPreview = { moveId: move.id, name: move.name, icons: move.icons ?? deduceIcons(move.effects) }
  const actor = asItWillAct(state, e)
  let block = 0
  let heal = 0
  let lifesteal = 0
  let summon = 0
  const statuses: NonNullable<IntentPreview['statuses']> = []
  for (const fx of move.effects) {
    if (fx.kind === 'damage') {
      const hits = Math.max(0, fx.hits ?? 1)
      if (preview.damage === undefined) {
        preview.damage = hitAmount(state, actor, state.player, damageSpec(fx, { element: 'physique' }))
        preview.hits = hits
      }
      if (fx.onHit) {
        const perHit = statusStacks(state, enemyUid, fx.onHit.status, fx.onHit.stacks)
        statuses.push({ status: fx.onHit.status, stacks: perHit * hits, onPlayer: onPlayer(fx.target), perHit })
      }
      if (fx.lifesteal) lifesteal += healAmount(state, enemyUid, fx.lifesteal)
    } else if (fx.kind === 'block') {
      block += fx.amount
    } else if (fx.kind === 'heal') {
      heal += healAmount(state, enemyUid, fx.amount)
    } else if (fx.kind === 'status') {
      statuses.push({ status: fx.status, stacks: statusStacks(state, enemyUid, fx.status, fx.stacks), onPlayer: onPlayer(fx.target) })
    } else if (fx.kind === 'summon') {
      summon += fx.count
    }
  }
  if (block > 0) preview.block = block
  if (heal > 0) preview.heal = heal
  if (lifesteal > 0) preview.lifesteal = lifesteal
  if (statuses.length > 0) preview.statuses = statuses
  if (summon > 0) preview.summon = Math.min(summon, summonRoom(state))
  return preview
}
