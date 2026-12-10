// Déroulé du combat (§2) : mise en place, tours du joueur et des ennemis, fin de round.
import { RULES } from '../config'
import { getContent } from '../content'
import { seedState, shuffle } from '../rng'
import type { CombatSetup, CombatState, Step } from '../types'
import { drawCards, luckyDraw } from './draw'
import { applyEffects, gainEnergy } from './effects'
import { ACTED_PREFIX, applyPendingPhases, chooseIntent, deduceIcons, findMove } from './intents'
import { checkVictory } from './life'
import { equipPower, tickPowers } from './powers'
import { addStatus, endOfTurnStatuses, setStatus, startOfTurnStatuses } from './statuses'
import { fireTriggers } from './triggers'
import {
  BANKED_ENERGY_KEY,
  type Ctx,
  PLAYER,
  RESERVE_ENERGY_KEY,
  RESERVE_TURN_KEY,
  TURN_PREFIX,
  begin,
  done,
  enemyDef,
  getEnemy,
  isAlive,
  isOver,
  livingEnemies,
  placeSourceId,
  spawnEnemy,
  statusOf,
  unchanged,
} from './util'

/** Ouverture d'un tour du joueur, étapes 3 à 9 du §2.2 (le numéro de tour est déjà posé). */
function openPlayerTurn(ctx: Ctx): void {
  const s = ctx.state
  s.stats.turns = s.turn
  ctx.events.push({ t: 'turnStart', turn: s.turn })
  startOfTurnStatuses(ctx, PLAYER)
  if (isOver(s)) return
  // L'énergie gagnée pendant la phase ennemie (ex. Trophée sur une mort par Poison) et celle de la Réserve s'ajoutent.
  const reserve = s.counters[RESERVE_ENERGY_KEY] ?? 0
  const energy = Math.max(0, s.maxEnergy - statusOf(s.player, 'entrave')) + (s.counters[BANKED_ENERGY_KEY] ?? 0) + reserve
  delete s.counters[BANKED_ENERGY_KEY]
  delete s.counters[RESERVE_ENERGY_KEY]
  const delta = energy - s.energy
  s.energy = energy
  if (delta !== 0) ctx.events.push({ t: 'energy', delta, total: energy })
  setStatus(ctx, PLAYER, 'entrave', 0)
  drawCards(ctx, RULES.handSize, false)
  // Coup de chance : une carte de plus, la meilleure des premières de la pioche (aucun tirage à Chance 0).
  luckyDraw(ctx)
  for (const key of Object.keys(s.counters)) if (key.startsWith(TURN_PREFIX)) delete s.counters[key]
  if (reserve > 0) s.counters[RESERVE_TURN_KEY] = reserve
  s.cardsPlayedThisTurn = 0
  fireTriggers(ctx, 'turnStart')
  if (isOver(s)) return
  s.phase = 'player'
  // Mana gagné pendant l'ouverture (déclencheurs turnStart : Maîtrise, Sablier), mis de côté tant que la phase valait
  // encore 'enemy' : il sert à ce tour-ci, pas au suivant.
  const opened = s.counters[BANKED_ENERGY_KEY] ?? 0
  if (opened > 0) {
    delete s.counters[BANKED_ENERGY_KEY]
    gainEnergy(ctx, opened)
  }
  applyPendingPhases(ctx)
}

export function createCombat(setup: CombatSetup): Step {
  const content = getContent()
  const hero = content.heroes[setup.heroId]
  const act = setup.act ?? 1
  const state: CombatState = {
    kind: setup.kind,
    rngState: seedState(setup.seed),
    turn: 1,
    phase: 'player',
    player: {
      uid: PLAYER,
      name: hero?.name ?? setup.heroId,
      hp: setup.hp,
      maxHp: setup.maxHp,
      block: 0,
      statuses: {},
      side: 'player',
      heroId: setup.heroId,
    },
    enemies: [],
    energy: 0,
    maxEnergy: setup.maxEnergy,
    drawPile: [],
    hand: [],
    discardPile: [],
    exhaustPile: [],
    act,
    luck: setup.luck ?? 0,
    // Pouvoirs prêts au début du combat ; l'emplacement 2 n'existe que si la run le donne.
    powers: (setup.powers ?? []).slice(0, RULES.powerSlots).map((p) => equipPower(p, setup.cooldownDelta ?? 0)),
    sources: structuredClone(setup.sources),
    counters: {},
    cardsPlayedThisTurn: 0,
    xpEarned: 0,
    nextUid: 1,
    stats: { damageDealt: 0, damageTaken: 0, cardsPlayed: 0, turns: 0 },
  }
  const ctx: Ctx = { state, events: [], depth: 0 }
  setup.enemies.forEach((id, i) => state.enemies.push(spawnEnemy(state, enemyDef(id), `e${i + 1}`)))
  state.drawPile = shuffle(state, structuredClone(setup.deck))
  const place = setup.placeId ? content.places[setup.placeId] : undefined
  if (place) {
    state.placeId = place.id
    // L'acte N applique les N premiers effets du lieu, chacun dans sa source (compteurs séparés).
    place.effects.slice(0, act).forEach((fx, i) => {
      state.sources.push({
        id: placeSourceId(place.id, i),
        name: place.name,
        origin: 'place',
        modifiers: structuredClone(fx.modifiers ?? []),
        triggers: structuredClone(fx.triggers ?? []),
      })
    })
  }
  for (const e of state.enemies) chooseIntent(ctx, e, 'first')
  fireTriggers(ctx, 'combatStart')
  checkVictory(ctx)
  if (!isOver(state)) openPlayerTurn(ctx)
  return done(ctx)
}

export function startPlayerTurn(state: CombatState): Step {
  if (state.phase !== 'enemy') return unchanged(state)
  const ctx = begin(state)
  const s = ctx.state
  // 1. Fin du round, puis les phases atteintes pendant la phase ennemie (§4.3).
  fireTriggers(ctx, 'roundEnd')
  if (!isOver(s)) applyPendingPhases(ctx)
  if (isOver(s)) return done(ctx)
  setStatus(ctx, PLAYER, 'marque', 0)
  for (const e of s.enemies) if (e.alive) setStatus(ctx, e.uid, 'marque', 0)
  // 2. Tour suivant, limite de durée (le joueur la voit venir : les ennemis s'enragent avant, §2.2).
  s.turn += 1
  if (s.turn > RULES.maxTurns) {
    s.phase = 'lost'
    s.timedOut = true
    ctx.events.push({ t: 'lost', reason: 'turns' })
    return done(ctx)
  }
  // Délais des pouvoirs : −1 à chaque début de tour du joueur à partir du tour 2.
  tickPowers(ctx)
  if (s.turn >= RULES.enrageTurn) {
    for (const e of livingEnemies(s)) addStatus(ctx, e.uid, e.uid, 'force', RULES.enrageForce)
  }
  openPlayerTurn(ctx)
  return done(ctx)
}

export function endPlayerTurn(state: CombatState): Step {
  if (state.phase !== 'player') return unchanged(state)
  const ctx = begin(state)
  const s = ctx.state
  fireTriggers(ctx, 'turnEnd')
  if (!isOver(s)) endOfTurnStatuses(ctx, PLAYER)
  if (isOver(s)) return done(ctx)
  // Réserve : jusqu'à N mana inutilisé passe au tour suivant, puis l'altération est retirée.
  const reserve = statusOf(s.player, 'reserve')
  if (reserve > 0) {
    const kept = Math.min(reserve, s.energy)
    if (kept > 0) s.counters[RESERVE_ENERGY_KEY] = (s.counters[RESERVE_ENERGY_KEY] ?? 0) + kept
    setStatus(ctx, PLAYER, 'reserve', 0)
  }
  for (const c of s.hand) {
    s.discardPile.push(c)
    ctx.events.push({ t: 'discard', uid: c.uid })
  }
  s.hand = []
  for (const key of Object.keys(s.counters)) if (key.startsWith(ACTED_PREFIX)) delete s.counters[key]
  s.phase = 'enemy'
  return done(ctx)
}

export function enemyActionOrder(state: CombatState): string[] {
  return livingEnemies(state).map((e) => e.uid)
}

export function resolveEnemyTurn(state: CombatState, enemyUid: string): Step {
  if (state.phase !== 'enemy' || !isAlive(state, enemyUid)) return unchanged(state)
  const ctx = begin(state)
  const s = ctx.state
  const e = getEnemy(s, enemyUid)
  if (!e) return unchanged(state)
  const alive = () => !isOver(s) && isAlive(s, enemyUid)
  s.counters[ACTED_PREFIX + enemyUid] = 1
  // 1-2. Armure, Épines, Esquive, Poison.
  ctx.events.push({ t: 'enemyTurn', uid: enemyUid })
  startOfTurnStatuses(ctx, enemyUid)
  if (!alive()) return done(ctx)
  // 3. Action : toujours l'intention annoncée (un changement de phase attend la fin de la phase ennemie).
  const move = e.intent ? findMove(e, e.intent) : undefined
  if (move) {
    ctx.events.push({ t: 'move', uid: enemyUid, moveId: move.id, icons: move.icons ?? deduceIcons(move.effects) })
    e.history.push(move.id)
    applyEffects(ctx, enemyUid, move.effects, { targetUid: PLAYER, element: 'physique' })
  }
  if (!alive()) return done(ctx)
  // 4. Fin de son tour.
  endOfTurnStatuses(ctx, enemyUid)
  if (!alive()) return done(ctx)
  // 5. Intention suivante.
  chooseIntent(ctx, e, 'next')
  return done(ctx)
}

export function endTurn(state: CombatState): Step {
  const first = endPlayerTurn(state)
  let s = first.state
  const events = [...first.events]
  if (s.phase !== 'enemy') return { state: s, events }
  for (const uid of enemyActionOrder(s)) {
    if (s.phase !== 'enemy') break
    const step = resolveEnemyTurn(s, uid)
    s = step.state
    events.push(...step.events)
  }
  if (s.phase === 'enemy') {
    const step = startPlayerTurn(s)
    s = step.state
    events.push(...step.events)
  }
  return { state: s, events }
}
