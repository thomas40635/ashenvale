// État affiché pendant une animation (pur, testé) : chaque événement d'une étape est appliqué à l'état
// affiché au moment où il est mis en scène. Les événements portent les valeurs résultantes (PV, armure, cumuls,
// énergie) ; ce qu'ils ne portent pas est lu dans l'état final de l'étape. En fin d'étape, l'état affiché
// devient exactement l'état final.
import type { CardInstance, Combatant, CombatEvent, CombatState, EnemyState } from '../../../game/types'
import { findCard } from '../../../game/engine'

type PileKey = 'hand' | 'drawPile' | 'discardPile' | 'exhaustPile'
const PILES: readonly PileKey[] = ['hand', 'drawPile', 'discardPile', 'exhaustPile']

function withCombatant(s: CombatState, uid: string, fn: <C extends Combatant>(c: C) => C): CombatState {
  if (uid === s.player.uid) return { ...s, player: fn(s.player) }
  if (!s.enemies.some((e) => e.uid === uid)) return s
  return { ...s, enemies: s.enemies.map((e) => (e.uid === uid ? fn(e) : e)) }
}

function withEnemy(s: CombatState, uid: string, fn: (e: EnemyState) => EnemyState): CombatState {
  if (!s.enemies.some((e) => e.uid === uid)) return s
  return { ...s, enemies: s.enemies.map((e) => (e.uid === uid ? fn(e) : e)) }
}

/** Retire une carte de la pile où elle se trouve. */
function take(s: CombatState, uid: string): { state: CombatState; card: CardInstance | undefined } {
  for (const key of PILES) {
    const i = s[key].findIndex((c) => c.uid === uid)
    if (i >= 0) {
      const pile = s[key].slice()
      const [card] = pile.splice(i, 1)
      return { state: { ...s, [key]: pile }, card }
    }
  }
  return { state: s, card: undefined }
}

/** Déplace une carte vers une pile ; une carte en vol (jouée) est reprise de l'état final. */
function moveCard(s: CombatState, uid: string, to: PileKey, final: CombatState): CombatState {
  const taken = take(s, uid)
  const card = taken.card ?? findCard(final, uid)
  if (!card) return taken.state
  return { ...taken.state, [to]: [...taken.state[to], card] }
}

/** Délai d'un pouvoir affiché (les autres emplacements ne changent pas). */
function withWait(s: CombatState, slot: number, wait: (cooldown: number) => number): CombatState {
  if (!s.powers[slot]) return s
  return { ...s, powers: s.powers.map((p, i) => (i === slot ? { ...p, wait: wait(p.cooldown) } : p)) }
}

export function applyEvent(s: CombatState, ev: CombatEvent, final: CombatState): CombatState {
  switch (ev.t) {
    // Le tour du joueur s'ouvre : les cartes piochées s'affichent déjà jouables (les gestes restent bloqués), les
    // délais des pouvoirs ont baissé d'un tour (sans événement, sauf ceux qui reviennent : powerReady).
    case 'turnStart':
      return { ...s, phase: 'player', turn: ev.turn, player: { ...s.player, block: 0 }, powers: final.powers.map((p) => ({ ...p })) }
    case 'enemyTurn':
      return withEnemy(s, ev.uid, (e) => ({ ...e, block: 0 }))
    case 'draw':
    case 'recall':
      return moveCard(s, ev.uid, 'hand', final)
    // Pouvoir utilisé : son délai commence ; revenu (début de tour, Résurgence) : il est prêt.
    case 'power':
      return withWait(s, ev.slot, (cooldown) => cooldown)
    case 'powerReady':
      return withWait(s, ev.slot, () => 0)
    case 'discard':
      return moveCard(s, ev.uid, 'discardPile', final)
    case 'exhaust':
      return moveCard(s, ev.uid, 'exhaustPile', final)
    case 'play':
      // La carte quitte la main : elle est en vol jusqu'à sa défausse (ou ses éphémères).
      return take(s, ev.uid).state
    case 'shuffle':
      return { ...s, drawPile: [...s.drawPile, ...s.discardPile], discardPile: [] }
    case 'cardCreated': {
      const card = findCard(final, ev.uid) ?? { uid: ev.uid, defId: ev.defId, upgraded: false, temporary: true }
      const to: PileKey = ev.to === 'hand' ? 'hand' : 'discardPile'
      const rest = take(s, ev.uid).state
      return { ...rest, [to]: [...rest[to], card] }
    }
    case 'energy':
      return { ...s, energy: ev.total }
    case 'hit':
      return withCombatant(s, ev.target, (c) => ({ ...c, hp: ev.hpAfter, block: ev.blockAfter }))
    case 'block':
      return withCombatant(s, ev.target, (c) => ({ ...c, block: ev.blockAfter }))
    case 'heal':
      return withCombatant(s, ev.target, (c) => ({ ...c, hp: ev.hpAfter }))
    case 'status':
      return withCombatant(s, ev.target, (c) => {
        const statuses = { ...c.statuses }
        if (ev.total > 0) statuses[ev.status] = ev.total
        else delete statuses[ev.status]
        return { ...c, statuses }
      })
    case 'xp':
      return { ...s, xpEarned: s.xpEarned + ev.amount }
    case 'summon': {
      if (s.enemies.some((e) => e.uid === ev.uid)) return s
      const born = final.enemies.find((e) => e.uid === ev.uid)
      return born ? { ...s, enemies: [...s.enemies, born] } : s
    }
    case 'death':
      if (ev.uid === s.player.uid) return { ...s, player: { ...s.player, hp: 0 } }
      return withEnemy(s, ev.uid, (e) => ({ ...e, alive: false, hp: 0 }))
    case 'phaseChange':
      return withEnemy(s, ev.uid, (e) => ({ ...e, phase: ev.phase }))
    case 'intent':
      return withEnemy(s, ev.uid, (e) => ({ ...e, intent: ev.moveId }))
    // Combat fini en cours de carte : le moteur range la carte sans événement ; les piles sont celles de la fin.
    case 'won':
    case 'lost':
      return { ...s, phase: ev.t, hand: final.hand, drawPile: final.drawPile, discardPile: final.discardPile, exhaustPile: final.exhaustPile }
    default:
      return s
  }
}

/** Tous les événements d'une étape, dans l'ordre (sert aux tests de cohérence). */
export function applyEvents(s: CombatState, events: readonly CombatEvent[], final: CombatState): CombatState {
  return events.reduce((acc, ev) => applyEvent(acc, ev, final), s)
}
