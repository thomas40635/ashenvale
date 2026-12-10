// Annonces pour les lecteurs d'écran (pures, testées) : une phrase très courte par événement important.
import { getContent } from '../../../game/content'
import type { CombatEvent, CombatState } from '../../../game/types'
import { findCard, getCombatant, resolveCard } from '../../../game/engine'

/** Défaite par la limite de tours (RULES.maxTurns) : fin de combat et écran de fin. */
export const TIMED_OUT = 'Le temps est écoulé'

/** Coup de chance au début du tour (REGLES §2.9). */
export const LUCKY_DRAW = 'Coup de chance : une carte de plus'

function nameOf(state: CombatState, uid: string): string {
  return getCombatant(state, uid)?.name ?? uid
}

/** Nom d'un pouvoir équipé (emplacement `slot`). */
function powerName(state: CombatState, slot: number, powerId?: string): string {
  const id = powerId ?? state.powers[slot]?.id
  return (id && getContent().powers?.[id]?.name) || 'Pouvoir'
}

function cardName(state: CombatState, uid: string): string {
  const inst = findCard(state, uid)
  return inst ? resolveCard(inst).name : 'Une carte'
}

/** Phrase d'un événement, ou null s'il ne mérite pas d'être annoncé. `state` sert aux noms. */
export function announce(ev: CombatEvent, state: CombatState): string | null {
  const me = state.player.uid
  switch (ev.t) {
    case 'hit': {
      const self = ev.target === me
      const who = nameOf(state, ev.target)
      if (ev.dodged) return self ? 'Vous esquivez' : `${who} esquive`
      if (ev.amount > 0) {
        if (ev.kind === 'attack') return self ? `Vous subissez ${ev.amount} dégâts` : `${who} subit ${ev.amount} dégâts`
        return self ? `Vous perdez ${ev.amount} PV` : `${who} perd ${ev.amount} PV`
      }
      if (ev.blocked > 0) return self ? `Vous bloquez ${ev.blocked}` : `${who} bloque ${ev.blocked}`
      return null
    }
    case 'heal':
      return ev.target === me ? `Vous récupérez ${ev.amount} PV` : `${nameOf(state, ev.target)} récupère ${ev.amount} PV`
    case 'death':
      return ev.uid !== me ? `${nameOf(state, ev.uid)} est vaincu` : null
    case 'summon':
      return `${nameOf(state, ev.uid)} apparaît`
    case 'phaseChange':
      return `${nameOf(state, ev.uid)} change de phase`
    case 'turnStart':
      return 'Votre tour'
    case 'draw':
      return ev.lucky ? LUCKY_DRAW : null
    case 'power':
      return powerName(state, ev.slot, ev.powerId)
    case 'powerReady':
      return `${powerName(state, ev.slot)} est prêt`
    case 'recall':
      return `${cardName(state, ev.uid)} revient en main`
    case 'gamble':
      return ev.won ? 'Pari gagné' : 'Pari perdu'
    case 'enemyTurn':
      return null
    case 'won':
      return 'Victoire'
    case 'lost':
      return ev.reason === 'turns' ? TIMED_OUT : 'Défaite'
    default:
      return null
  }
}

/** Annonce d'une étape : ses phrases dans l'ordre, sans répétition immédiate, au plus `max`. */
export function announceStep(events: readonly CombatEvent[], state: CombatState, max = 6): string {
  const out: string[] = []
  for (const ev of events) {
    const line = announce(ev, state)
    if (line && out[out.length - 1] !== line) out.push(line)
  }
  const kept = out.length > max ? [...out.slice(0, max - 1), out[out.length - 1]] : out
  return kept.join('. ')
}

/** Ennemi visé, avec son rang parmi les homonymes vivants et ses PV : « Squelette 2, 34 PV ». */
export function targetLabel(state: CombatState, uid: string): string {
  const e = state.enemies.find((x) => x.uid === uid)
  if (!e) return nameOf(state, uid)
  const same = state.enemies.filter((x) => x.alive && x.name === e.name)
  const rank = same.length > 1 ? ` ${same.indexOf(e) + 1}` : ''
  return `${e.name}${rank}, ${e.hp} PV`
}
