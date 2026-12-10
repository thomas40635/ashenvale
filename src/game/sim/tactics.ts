// Bot tactique, combat : cherche la meilleure suite de coups du tour (cartes et pouvoirs du héros) avec le vrai moteur
// (recherche en profondeur bornée), puis l'évalue sans tricher : PV perdus ce round d'après les intentions affichées
// (previewIntent), coût des rounds suivants (ennemis tués par ordre de menace, chef compris), effets durables (Force,
// Rage, Auras, Poison, Fantôme, Écho et Réserve en attente…). Un pouvoir utilisé coûte un peu, tant que son délai court :
// le bot le garde pour un moment où il sert vraiment. Une carte qui pioche arrête la recherche : les cartes piochées ne
// sont connues qu'après coup.
import { getContent } from '../content'
// usePower du moteur n'est pas un crochet React : renommé pour la lecture (et pour la règle des crochets).
import { usePower as applyPower, canPlayCard, canUsePower, livingEnemies, playCard, powerTargets, previewIntent, resolveCard } from '../engine'
import { activeMoves } from '../engine/intents'
import type { CombatState, EnemyState, IntentPreview, StatusId, Step } from '../types'
import type { CombatMove } from './bot'

/** Nœuds explorés au plus par décision. */
const NODE_BUDGET = 700
/**
 * Coût d'un tour de délai d'un pouvoir, en PV équivalents (borné aux tours que le combat devrait encore durer). Sans
 * lui, le bot gâche un pouvoir pour un gain infime ; avec 0,5, un pouvoir de délai 3 doit rapporter 1,5 au moins.
 */
const POWER_WAIT_COST = 0.5
/** Part de sa valeur qu'un effet en attente garde (Fantôme, Écho : la carte qui en profite n'est pas encore là). */
const PENDING_SHARE = 0.7
/** Valeur d'un bonus élémentaire doublé par l'Écho, avant la part ci-dessus (document de conception §5.7). */
const ECHO_VALUE = 3.5

interface Model {
  /** Dégâts du joueur par tour (estimation tirée du deck). */
  dpt: number
  energy: number
  hitsPerAttack: number
  hitsPerTurn: number
  /** Dégâts moyens d'un coup d'Attaque du deck, Force comprise (coups du Fantôme). */
  avgHit: number
  /** Menace par round de chaque ennemi vivant (dégâts et nuisances, en PV). */
  threat: Map<string, number>
  hitsPerMove: Map<string, number>
  /** Dégâts moyens d'un coup de chaque ennemi (le Gel au-delà ne sert à rien). */
  hitDamage: Map<string, number>
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** Coût, en PV équivalents, d'une altération posée sur le joueur. */
function playerStatusCost(status: StatusId, stacks: number): number {
  switch (status) {
    case 'entrave':
      return 6 * stacks
    case 'gel':
      return 2.5 * stacks
    case 'poison':
      return (stacks * (stacks + 1)) / 2
    case 'saignement':
      return 2 * stacks
    case 'brulure':
      return stacks
    case 'marque':
      return 1.5 * stacks
    default:
      return 0
  }
}

const onPlayerTarget = (t: string) => t === 'target' || t === 'allEnemies' || t === 'randomEnemy'

function enemyThreat(state: CombatState, e: EnemyState): { threat: number; hits: number; hitDamage: number } {
  const { moves, pattern } = activeMoves(e)
  const order = pattern.type === 'cycle' && pattern.order ? pattern.order : moves.map((m) => m.id)
  const force = e.statuses.force ?? 0
  const allies = livingEnemies(state).length - 1
  let total = 0
  let hits = 0
  let raw = 0
  for (const id of order) {
    const move = moves.find((m) => m.id === id)
    if (!move) continue
    for (const fx of move.effects) {
      if (fx.kind === 'damage') {
        const n = fx.hits ?? 1
        const hit = Math.max(0, fx.amount + force + (fx.scalePerAlly ?? 0) * allies)
        total += hit * n
        raw += hit * n
        hits += n
        if (fx.onHit) total += playerStatusCost(fx.onHit.status, fx.onHit.stacks) * n
      } else if (fx.kind === 'status') {
        if (onPlayerTarget(fx.target)) total += playerStatusCost(fx.status, fx.stacks)
        else if (fx.status === 'force') total += 2.5 * fx.stacks
      } else if (fx.kind === 'summon') total += 5 * fx.count
      else if (fx.kind === 'heal') total += fx.amount * 0.4
      else if (fx.kind === 'block') total += fx.amount * 0.3
      else if (fx.kind === 'loseHp' && fx.target !== 'self') total += fx.amount
    }
  }
  const n = Math.max(1, order.length)
  return { threat: total / n, hits: hits / n, hitDamage: hits ? raw / hits : 0 }
}

function buildModel(state: CombatState): Model {
  const cards = [...state.hand, ...state.drawPile, ...state.discardPile].map((c) => resolveCard(c))
  let damage = 0
  let raw = 0
  let cost = 0
  let hits = 0
  let attacks = 0
  for (const c of cards) {
    let d = 0
    let r = 0
    let h = 0
    for (const fx of c.effects) {
      if (fx.kind !== 'damage') continue
      d += fx.amount * (fx.hits ?? 1) * (fx.target === 'allEnemies' ? 1.3 : 1)
      r += fx.amount * (fx.hits ?? 1)
      h += fx.hits ?? 1
    }
    if (d <= 0) continue
    damage += d
    raw += r
    cost += Math.max(c.cost, 0.5)
    hits += h
    attacks++
  }
  const perEnergy = cost > 0 ? damage / cost : 4
  const hitsPerAttack = attacks ? hits / attacks : 1
  const hitsPerTurn = hitsPerAttack * state.maxEnergy * 0.7
  const force = state.player.statuses.force ?? 0
  const model: Model = {
    dpt: Math.max(6, perEnergy * state.maxEnergy * 0.75 + force * hitsPerTurn),
    energy: state.maxEnergy,
    hitsPerAttack,
    hitsPerTurn,
    avgHit: (hits ? raw / hits : 4) + force,
    threat: new Map(),
    hitsPerMove: new Map(),
    hitDamage: new Map(),
  }
  for (const e of livingEnemies(state)) {
    const t = enemyThreat(state, e)
    model.threat.set(e.uid, Math.max(1, t.threat))
    model.hitsPerMove.set(e.uid, t.hits)
    model.hitDamage.set(e.uid, t.hitDamage)
  }
  return model
}

/** PV que le joueur perdrait si le tour finissait maintenant, et dégâts d'Épines rendus à chaque ennemi. */
function incoming(state: CombatState): { loss: number; thorns: Map<string, number> } {
  const p = state.player
  let block = p.block
  let dodge = p.statuses.esquive ?? 0
  const bleed = p.statuses.saignement ?? 0
  const spikes = p.statuses.epines ?? 0
  const thorns = new Map<string, number>()
  let loss = 0
  for (const e of livingEnemies(state)) {
    // Tué par son Poison avant d'agir.
    if ((e.statuses.poison ?? 0) >= e.hp) continue
    const preview: IntentPreview | null = previewIntent(state, e.uid)
    if (!preview) continue
    if (preview.damage !== undefined) {
      for (let i = 0; i < (preview.hits ?? 1); i++) {
        if (dodge > 0) {
          dodge--
          continue
        }
        const absorbed = Math.min(block, preview.damage)
        block -= absorbed
        loss += preview.damage - absorbed + bleed
        if (spikes > 0) thorns.set(e.uid, (thorns.get(e.uid) ?? 0) + spikes)
      }
    }
    for (const st of preview.statuses ?? []) if (st.onPlayer) loss += playerStatusCost(st.status, st.stacks)
  }
  return { loss, thorns }
}

/** Menace moyenne par round d'un ennemi d'après sa définition (pour une invocation pas encore là). */
function defThreat(defId: string): number {
  const def = getContent().enemies[defId]
  if (!def) return 0
  let total = 0
  for (const m of def.moves) {
    for (const fx of m.effects) if (fx.kind === 'damage') total += fx.amount * (fx.hits ?? 1)
  }
  return total / Math.max(1, def.moves.length)
}

/**
 * Phases pas encore atteintes : menace des invocations d'entrée, PV à partir desquels elles arrivent.
 * Sans ce coût, le bot laisserait un boss juste au-dessus de son seuil indéfiniment.
 */
function pendingPhases(e: EnemyState): { threat: number; atHp: number } {
  let threat = 0
  let atHp = 0
  ;(getContent().enemies[e.defId]?.phases ?? []).forEach((p, i) => {
    if (i <= e.phase) return
    atHp = Math.max(atHp, (p.belowHpPct / 100) * e.maxHp)
    for (const fx of p.onEnter ?? []) {
      if (fx.kind === 'summon') threat += fx.count * defThreat(fx.enemyId)
      if (fx.kind === 'status' && fx.status === 'force' && fx.target === 'self') threat += fx.stacks
    }
  })
  return { threat, atHp }
}

/** PV qu'il reste à infliger à un ennemi, Poison, Brûlure, Saignement et Épines à venir déduits. */
function effectiveHp(e: EnemyState, thorns: number): number {
  const poison = e.statuses.poison ?? 0
  let ticks = 0
  for (let k = 0; k < Math.min(poison, 4); k++) ticks += poison - k
  return Math.max(0, e.hp - ticks * 0.85 - (e.statuses.brulure ?? 0) - (e.statuses.saignement ?? 0) * 1.3 - thorns)
}

/**
 * Coût des rounds suivants : chaque ennemi coûte sa menace par round tant qu'il vit ; le joueur tue dans l'ordre
 * menace / PV décroissant. Les invocations meurent avec leur chef.
 */
function futureCost(state: CombatState, model: Model, thorns: Map<string, number>): { cost: number; turns: number; threat: number } {
  const alive = livingEnemies(state)
  const leader = alive.find((e) => e.leader)
  const entries = alive.map((e) => ({
    e,
    hp: effectiveHp(e, thorns.get(e.uid) ?? 0),
    threat: model.threat.get(e.uid) ?? enemyThreat(state, e).threat,
  }))
  const summonThreat = leader ? entries.filter((x) => x.e.tier === 'invocation').reduce((s, x) => s + x.threat, 0) : 0
  const priority = (x: (typeof entries)[number]) => (x.threat + (x.e === leader ? summonThreat : 0)) / Math.max(1, x.hp)
  entries.sort((a, b) => priority(b) - priority(a))
  let time = 0
  const done = new Map<string, number>()
  for (const x of entries) {
    time += x.hp / model.dpt
    done.set(x.e.uid, time)
  }
  const leaderTime = leader ? (done.get(leader.uid) ?? Infinity) : Infinity
  let cost = 0
  let threat = 0
  for (const x of entries) {
    const t = x.e.tier === 'invocation' ? Math.min(done.get(x.e.uid) ?? 0, leaderTime) : (done.get(x.e.uid) ?? 0)
    cost += x.threat * t
    threat += x.threat
    // Les invocations d'une phase à venir vivront du passage du seuil jusqu'à la mort de l'ennemi.
    const pending = pendingPhases(x.e)
    if (pending.threat > 0) {
      const own = done.get(x.e.uid) ?? 0
      cost += pending.threat * Math.max(0, own - Math.max(0, x.hp - pending.atHp) / model.dpt)
    }
  }
  return { cost, turns: time, threat }
}

/** Évaluation d'un état en cours de tour du joueur, comme si le tour finissait maintenant. */
function evaluate(state: CombatState, model: Model): number {
  const p = state.player
  if (state.phase === 'won') return 100000 + p.hp * 3 + state.xpEarned
  if (state.phase === 'lost' || p.hp <= 0) return -100000
  const { loss, thorns } = incoming(state)
  const after = p.hp - loss
  if (after <= 0) return -50000 - loss * 10 + p.hp
  const future = futureCost(state, model, thorns)
  const turns = clamp(future.turns, 0, 8)
  const dmgValue = clamp(future.threat / model.dpt, 0.3, 3)
  const perEnergy = model.dpt / model.energy
  const missing = 1 - after / p.maxHp
  let score = p.hp * 1.2 - loss * (1 + 0.9 * missing * missing + (after < 15 ? 0.5 : 0))
  score -= future.cost
  // Effets durables du joueur.
  score += (p.statuses.force ?? 0) * model.hitsPerTurn * turns * dmgValue
  score += (p.statuses.rage ?? 0) * model.hitsPerAttack * dmgValue * 0.9
  const auras = state.sources.filter((s) => s.origin === 'power').length
  score += auras * 0.6 * perEnergy * dmgValue * turns
  // Effets des pouvoirs en attente : coups du Fantôme, bonus élémentaire de l'Écho, mana gardé par la Réserve.
  score += (p.statuses.fantome ?? 0) * model.avgHit * PENDING_SHARE * dmgValue
  if ((p.statuses.echo ?? 0) > 0) score += ECHO_VALUE * PENDING_SHARE * dmgValue
  score += Math.min(p.statuses.reserve ?? 0, state.energy) * 0.8 * perEnergy * dmgValue
  // Délai des pouvoirs : un pouvoir utilisé manque pendant les tours qui restent (au plus son délai).
  for (const power of state.powers) score -= Math.min(power.wait, turns) * POWER_WAIT_COST
  // Gel restant après ce round : coups ennemis affaiblis plus tard.
  for (const e of livingEnemies(state)) {
    const gel = e.statuses.gel ?? 0
    const hits = model.hitsPerMove.get(e.uid) ?? 1
    const perHit = model.hitDamage.get(e.uid) ?? 6
    for (let k = 1; k < gel && k < 4; k++) score += Math.min(gel - k, perHit) * hits * 0.8
  }
  score += state.xpEarned * 0.9
  return score
}

/** Bonus d'une pioche : les cartes piochées ne sont pas connues, seulement leur nombre et l'énergie restante. */
function drawBonus(state: CombatState, drawn: number, model: Model): number {
  const future = futureCost(state, model, new Map())
  const dmgValue = clamp(future.threat / model.dpt, 0.3, 3)
  const perCard = 0.8 * (model.dpt / model.energy) * dmgValue
  const playable = Math.min(drawn, state.energy)
  return playable * perCard + (drawn - playable) * perCard * 0.25
}

/** Un coup possible : une carte de la main, ou un pouvoir prêt (une option par cible pour un pouvoir qui vise). */
type Option = { kind: 'card'; uid: string; targetUid?: string } | { kind: 'power'; slot: number; targetUid?: string }

function options(state: CombatState): Option[] {
  const out: Option[] = []
  const seen = new Set<string>()
  const enemies = livingEnemies(state)
  for (const inst of state.hand) {
    const key = `${inst.defId}|${inst.upgraded}|${inst.mod ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    const card = resolveCard(inst)
    if (card.target === 'enemy' && enemies.length > 1) {
      for (const e of enemies) if (canPlayCard(state, inst.uid, e.uid).ok) out.push({ kind: 'card', uid: inst.uid, targetUid: e.uid })
    } else if (canPlayCard(state, inst.uid, enemies[0]?.uid).ok) {
      out.push(card.target === 'enemy' && enemies[0] ? { kind: 'card', uid: inst.uid, targetUid: enemies[0].uid } : { kind: 'card', uid: inst.uid })
    }
  }
  state.powers.forEach((power, slot) => {
    if (power.wait > 0) return
    // Pouvoir qui vise un ennemi : chaque ennemi où il sert ; sinon une seule option, sans cible.
    const targets = powerTargets(state, slot)
    if (targets.length) for (const targetUid of targets) out.push({ kind: 'power', slot, targetUid })
    else if (canUsePower(state, slot).ok) out.push({ kind: 'power', slot })
  })
  return out
}

function apply(state: CombatState, option: Option): Step {
  return option.kind === 'card' ? playCard(state, option.uid, option.targetUid) : applyPower(state, option.slot, option.targetUid)
}

/** Empreinte d'un état pour ne pas explorer deux fois la même position (ordres différents, même résultat). */
function signature(s: CombatState): string {
  const enemies = s.enemies.map((e) => [e.hp, e.block, e.alive, e.intent, e.statuses])
  const hand = s.hand.map((c) => c.uid).sort()
  const powers = s.powers.map((p) => p.wait)
  return JSON.stringify([s.energy, hand, enemies, s.player.hp, s.player.block, s.player.statuses, s.sources.length, s.counters, s.xpEarned, powers])
}

interface Plan {
  moves: Option[]
  /** Empreinte attendue avant chaque coup du plan. */
  expect: string[]
}

let cached: Plan | null = null

/** Meilleure suite de coups depuis l'état donné (recherche bornée). */
function search(root: CombatState): Plan {
  const model = buildModel(root)
  const seen = new Set<string>([signature(root)])
  let nodes = 0
  const dfs = (s: CombatState): { score: number; path: { option: Option; state: CombatState; open: boolean }[] } => {
    nodes++
    let best = { score: evaluate(s, model), path: [] as { option: Option; state: CombatState; open: boolean }[] }
    if (s.phase !== 'player' || nodes > NODE_BUDGET) return best
    for (const option of options(s)) {
      if (nodes > NODE_BUDGET) break
      const step = apply(s, option)
      if (step.state === s) continue
      const sig = signature(step.state)
      if (seen.has(sig)) continue
      seen.add(sig)
      const drawn = step.events.filter((e) => e.t === 'draw').length
      const hidden = drawn > 0 || step.events.some((e) => e.t === 'shuffle')
      let score: number
      let path: { option: Option; state: CombatState; open: boolean }[] = []
      if (hidden || step.state.phase !== 'player') {
        nodes++
        score = evaluate(step.state, model) + (hidden ? drawBonus(step.state, drawn, model) : 0)
      } else {
        const sub = dfs(step.state)
        score = sub.score
        path = sub.path
      }
      if (score > best.score + 1e-6) best = { score, path: [{ option, state: step.state, open: !hidden }, ...path] }
    }
    return best
  }
  const best = dfs(root)
  // Le plan s'arrête à la première pioche : la suite dépend des cartes piochées.
  const moves: Option[] = []
  const expect: string[] = [signature(root)]
  for (const step of best.path) {
    moves.push(step.option)
    if (!step.open) break
    expect.push(signature(step.state))
  }
  return { moves, expect }
}

function toMove(option: Option): CombatMove {
  const target = option.targetUid ? { targetUid: option.targetUid } : {}
  return option.kind === 'card' ? { type: 'play', uid: option.uid, ...target } : { type: 'power', slot: option.slot, ...target }
}

/** Coup de combat du bot tactique sur l'état donné (phase 'player'). */
export function chooseTacticalMove(state: CombatState): CombatMove {
  if (state.phase !== 'player') return { type: 'end' }
  const sig = signature(state)
  if (!cached || cached.expect[0] !== sig || cached.moves.length === 0) {
    cached = search(state)
  }
  const plan = cached
  const next = plan.moves.shift()
  plan.expect.shift()
  if (!next) {
    cached = null
    return { type: 'end' }
  }
  if (plan.moves.length === 0 || plan.expect.length === 0) cached = null
  return toMove(next)
}

/** Oublie le plan en cours (nouveau combat, tests). */
export function resetTactics(): void {
  cached = null
}

/** Score de chaque coup jouable depuis l'état (et de la fin de tour), pour comprendre un choix du bot. */
export function scoreOptions(state: CombatState): { move: string; score: number }[] {
  const model = buildModel(state)
  const out = [{ move: 'fin de tour', score: evaluate(state, model) }]
  for (const option of options(state)) {
    const step = apply(state, option)
    const label =
      option.kind === 'card'
        ? (state.hand.find((c) => c.uid === option.uid)?.defId ?? option.uid)
        : `pouvoir ${state.powers[option.slot]?.id ?? option.slot}`
    out.push({ move: `${label} → ${option.targetUid ?? '-'}`, score: evaluate(step.state, model) })
  }
  return out
}
