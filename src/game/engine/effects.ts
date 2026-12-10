// Résolution des effets (le vocabulaire unique des cartes, ennemis, passifs, pouvoirs et lieux).
import { ELEMENT_PROC, RULES } from '../config'
import { getContent } from '../content'
import { pick, rand } from '../rng'
import type { CombatState, Effect, EffectTarget, Element, ResolvedCard } from '../types'
import { applyDamage } from './damage'
import { drawBestCard, drawCards } from './draw'
import { chooseIntent } from './intents'
import { afterHpLoss, heal, loseHp } from './life'
import { combatLuck, luckGamble } from './luck'
import { addStatus, setStatus, statusCap } from './statuses'
import {
  BANKED_ENERGY_KEY,
  type Ctx,
  PLAYER,
  adversaries,
  allies,
  getCombatant,
  isAlive,
  isOver,
  livingEnemies,
  modifiers,
  spawnEnemy,
  statusOf,
  summonRoom,
} from './util'

/** D'où vient un effet : carte jouée ou déclenchante, cible, règles propres aux cartes Attaque. */
export interface Origin {
  /** Carte jouée ou déclenchante (élément de 'elementProc'). */
  card?: ResolvedCard
  /** Cible choisie (carte, pouvoir) ou cible de la carte déclenchante (déclencheur). */
  targetUid?: string
  /** Déclencheur : si la cible est morte ou absente, un ennemi aléatoire (tiré une fois). */
  randomTarget?: boolean
  /** Effets propres d'une carte Attaque du joueur : la Rage s'applique. */
  rage?: boolean
  /** Élément par défaut des coups. */
  element?: Element
  /** Déclencheur d'un lieu : les altérations posées ne reçoivent aucun bonus (statusBonus), le lieu pose le nombre écrit. */
  neutral?: boolean
}

/** Cible 'target' du point de vue de la source. */
function mainTarget(ctx: Ctx, sourceUid: string, origin: Origin): string | undefined {
  const s = ctx.state
  if (sourceUid !== PLAYER) return isAlive(s, PLAYER) ? PLAYER : undefined
  if (origin.targetUid && origin.targetUid !== PLAYER && isAlive(s, origin.targetUid)) return origin.targetUid
  if (!origin.randomTarget) return undefined
  const pool = adversaries(s, PLAYER)
  if (pool.length === 0) return undefined
  origin.targetUid = pick(s, pool)
  return origin.targetUid
}

export function resolveTargets(ctx: Ctx, sourceUid: string, target: EffectTarget, origin: Origin): string[] {
  const s = ctx.state
  switch (target) {
    case 'self':
      return [sourceUid]
    case 'allAllies':
      return [sourceUid, ...allies(s, sourceUid)]
    case 'allEnemies':
      return adversaries(s, sourceUid)
    case 'randomEnemy': {
      const pool = adversaries(s, sourceUid)
      return pool.length > 0 ? [pick(s, pool)] : []
    }
    case 'target': {
      const t = mainTarget(ctx, sourceUid, origin)
      return t ? [t] : []
    }
  }
}

function gainBlock(ctx: Ctx, uid: string, amount: number): void {
  const c = getCombatant(ctx.state, uid)
  if (!c || amount <= 0 || !isAlive(ctx.state, uid)) return
  c.block += amount
  ctx.events.push({ t: 'block', target: uid, amount, blockAfter: c.block })
}

export function gainEnergy(ctx: Ctx, amount: number): void {
  const s = ctx.state
  // Pendant la phase ennemie, l'énergie serait remise à zéro au début du tour : elle attend ce tour.
  if (s.phase === 'enemy') {
    s.counters[BANKED_ENERGY_KEY] = Math.max(0, (s.counters[BANKED_ENERGY_KEY] ?? 0) + amount)
    return
  }
  const before = s.energy
  s.energy = Math.max(0, s.energy + amount)
  if (s.energy !== before) ctx.events.push({ t: 'energy', delta: s.energy - before, total: s.energy })
}

export function xpAmount(state: CombatState, amount: number): number {
  let pct = 0
  for (const m of modifiers(state, 'xpPct')) pct += m.pct
  return Math.floor(amount * (1 + pct / 100))
}

function gainXp(ctx: Ctx, amount: number): void {
  const s = ctx.state
  const gained = Math.min(xpAmount(s, amount), RULES.maxCardXpPerCombat - s.xpEarned)
  if (gained <= 0) return
  s.xpEarned += gained
  ctx.events.push({ t: 'xp', amount: gained })
}

function elementProc(ctx: Ctx, sourceUid: string, element: Element | undefined, origin: Origin): void {
  if (!element) return
  const proc = ELEMENT_PROC[element]
  if (!proc.status && !proc.damage && !proc.draw) return
  // Écho (§2.8) : le prochain bonus du joueur double sa valeur de base ; les bonus d'altération s'ajoutent ensuite une
  // fois (statusStacks). Consommé au moment du bonus, il ne peut pas doubler un bonus imbriqué.
  const echo = sourceUid === PLAYER && statusOf(ctx.state.player, 'echo') > 0
  if (echo) setStatus(ctx, PLAYER, 'echo', 0)
  const k = echo ? 2 : 1
  if (proc.status && proc.stacks) {
    const [t] = resolveTargets(ctx, sourceUid, 'target', origin)
    if (t) addStatus(ctx, sourceUid, t, proc.status, proc.stacks * k)
  }
  if (proc.damage) applyDamage(ctx, sourceUid, { kind: 'damage', amount: proc.damage * k, target: 'target', element }, origin)
  if (proc.draw && sourceUid === PLAYER) drawCards(ctx, proc.draw * k, true)
}

function summon(ctx: Ctx, enemyId: string, count: number): void {
  const def = getContent().enemies[enemyId]
  if (!def) return
  for (let i = 0; i < count; i++) {
    if (livingEnemies(ctx.state).length >= RULES.maxEnemies) return
    if (def.tier === 'invocation' && summonRoom(ctx.state) <= 0) return
    const enemy = spawnEnemy(ctx.state, def, `e${ctx.state.enemies.length + 1}`)
    ctx.state.enemies.push(enemy)
    ctx.events.push({ t: 'summon', uid: enemy.uid, defId: def.id })
    chooseIntent(ctx, enemy, 'first')
  }
}

function addCards(ctx: Ctx, cardId: string, to: 'hand' | 'discard', count: number): void {
  const s = ctx.state
  if (!getContent().cards[cardId]) return
  for (let i = 0; i < count; i++) {
    const inst = { uid: `t${s.nextUid++}`, defId: cardId, upgraded: false, temporary: true }
    const dest = to === 'hand' && s.hand.length < RULES.maxHandSize ? 'hand' : 'discard'
    if (dest === 'hand') s.hand.push(inst)
    else s.discardPile.push(inst)
    ctx.events.push({ t: 'cardCreated', uid: inst.uid, defId: cardId, to: dest })
  }
}

/** Charge : l'armure de la source tombe à 0, puis un coup d'attaque de base l'armure perdue + bonus (sans la Rage). */
function blockToDamage(ctx: Ctx, sourceUid: string, bonus: number, origin: Origin): void {
  const c = getCombatant(ctx.state, sourceUid)
  if (!c) return
  const lost = c.block
  if (lost > 0) {
    c.block = 0
    ctx.events.push({ t: 'block', target: sourceUid, amount: -lost, blockAfter: 0 })
  }
  const amount = lost + bonus
  if (amount <= 0) return
  applyDamage(ctx, sourceUid, { kind: 'damage', amount, target: 'target', element: 'physique' }, { ...origin, rage: false })
}

/** Contagion : chaque autre adversaire vivant de la source gagne floor(cumuls de la cible × ratio), sans bonus. */
function spreadStatus(ctx: Ctx, sourceUid: string, e: Extract<Effect, { kind: 'spreadStatus' }>, origin: Origin): void {
  const s = ctx.state
  const [t] = resolveTargets(ctx, sourceUid, 'target', origin)
  const target = t ? getCombatant(s, t) : undefined
  if (!t || !target) return
  const ratio = e.ratio ?? 1
  const amounts = e.statuses.map((status) => ({ status, n: Math.floor(statusOf(target, status) * ratio) }))
  for (const other of adversaries(s, sourceUid).filter((uid) => uid !== t)) {
    for (const { status, n } of amounts) if (n > 0) addStatus(ctx, null, other, status, n)
  }
}

/** Récupération : la carte de ce type la plus récemment défaussée revient en main, si la main n'est pas pleine. */
function recall(ctx: Ctx, cardType: Extract<Effect, { kind: 'recall' }>['cardType']): void {
  const s = ctx.state
  if (s.hand.length >= RULES.maxHandSize) return
  const cards = getContent().cards
  for (let i = s.discardPile.length - 1; i >= 0; i--) {
    if (cards[s.discardPile[i].defId]?.type !== cardType) continue
    const [card] = s.discardPile.splice(i, 1)
    s.hand.push(card)
    ctx.events.push({ t: 'recall', uid: card.uid })
    return
  }
}

/** Mise à mort : l'altération de la cible est retirée, puis elle perd cumuls × perStack PV (perte directe). */
function detonate(ctx: Ctx, sourceUid: string, e: Extract<Effect, { kind: 'detonate' }>, origin: Origin): void {
  const [t] = resolveTargets(ctx, sourceUid, 'target', origin)
  const target = t ? getCombatant(ctx.state, t) : undefined
  if (!t || !target) return
  const stacks = statusOf(target, e.status)
  if (stacks <= 0) return
  setStatus(ctx, t, e.status, 0)
  loseHp(ctx, sourceUid, t, stacks * e.perStack, 'direct')
  afterHpLoss(ctx, t)
}

/** Tous les pouvoirs du joueur sont prêts. */
function resetPowers(ctx: Ctx): void {
  ctx.state.powers.forEach((p, slot) => {
    if (p.wait <= 0) return
    p.wait = 0
    ctx.events.push({ t: 'powerReady', slot })
  })
}

/** Pari : pourcentage relevé par la Chance du joueur, tirage avec le générateur du combat, puis la liste qui suit. */
function gamble(ctx: Ctx, sourceUid: string, e: Extract<Effect, { kind: 'gamble' }>, origin: Origin): void {
  const s = ctx.state
  const pct = luckGamble(e.pct, sourceUid === PLAYER ? combatLuck(s) : 0)
  const won = rand(s) * 100 < pct
  ctx.events.push({ t: 'gamble', pct, won })
  applyEffects(ctx, sourceUid, won ? e.success : e.failure, origin)
}

export function applyEffect(ctx: Ctx, sourceUid: string, e: Effect, origin: Origin): void {
  switch (e.kind) {
    case 'damage':
      applyDamage(ctx, sourceUid, e, origin)
      return
    case 'block':
      for (const t of resolveTargets(ctx, sourceUid, e.target ?? 'self', origin)) gainBlock(ctx, t, e.amount)
      return
    case 'heal':
      for (const t of resolveTargets(ctx, sourceUid, e.target ?? 'self', origin)) heal(ctx, t, e.amount)
      return
    case 'draw':
      if (sourceUid === PLAYER) drawCards(ctx, e.amount, true)
      return
    case 'energy':
      if (sourceUid === PLAYER) gainEnergy(ctx, e.amount)
      return
    case 'xp':
      if (sourceUid === PLAYER) gainXp(ctx, e.amount)
      return
    case 'status': {
      // Source neutre (lieu) : aucun bonus d'altération, comme la Contagion.
      const by = origin.neutral ? null : sourceUid
      for (const t of resolveTargets(ctx, sourceUid, e.target, origin)) addStatus(ctx, by, t, e.status, e.stacks)
      return
    }
    case 'loseHp':
      for (const t of resolveTargets(ctx, sourceUid, e.target, origin)) {
        if (isOver(ctx.state)) return
        loseHp(ctx, sourceUid, t, e.amount, 'direct')
        afterHpLoss(ctx, t)
      }
      return
    case 'elementProc':
      elementProc(ctx, sourceUid, e.element ?? origin.card?.element ?? origin.element, origin)
      return
    case 'summon':
      summon(ctx, e.enemyId, e.count)
      return
    case 'addCard':
      addCards(ctx, e.cardId, e.to, e.count ?? 1)
      return
    case 'blockToDamage':
      blockToDamage(ctx, sourceUid, e.bonus ?? 0, origin)
      return
    case 'multiplyStatus': {
      // Sur soi : cumuls × factor, plafonds normaux, sans statusBonus.
      const c = getCombatant(ctx.state, sourceUid)
      const cur = c ? statusOf(c, e.status) : 0
      if (cur > 0) setStatus(ctx, sourceUid, e.status, Math.min(statusCap(e.status), Math.floor(cur * e.factor)))
      return
    }
    case 'spreadStatus':
      spreadStatus(ctx, sourceUid, e, origin)
      return
    case 'recall':
      if (sourceUid === PLAYER) recall(ctx, e.cardType)
      return
    case 'detonate':
      detonate(ctx, sourceUid, e, origin)
      return
    case 'resetPowers':
      if (sourceUid === PLAYER) resetPowers(ctx)
      return
    case 'drawBest':
      if (sourceUid === PLAYER) drawBestCard(ctx, e.among, true)
      return
    case 'gamble':
      gamble(ctx, sourceUid, e, origin)
      return
  }
}

/** Résout les effets dans l'ordre ; s'arrête si le combat se termine ou si la source meurt. */
export function applyEffects(ctx: Ctx, sourceUid: string, effects: readonly Effect[], origin: Origin): void {
  for (const e of effects) {
    if (isOver(ctx.state) || !isAlive(ctx.state, sourceUid)) return
    applyEffect(ctx, sourceUid, e, origin)
  }
}
