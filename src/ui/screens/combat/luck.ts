// Coup de chance du premier tour (pur, testé). La mise en place du combat n'est pas animée : ses événements, et le
// draw marqué lucky du tour 1, ne parviennent pas à l'écran. La carte piochée en plus se reconnaît à la main de départ.
import { RULES } from '../../../game/config'
import { combatLuck } from '../../../game/engine'
import type { CombatState, Effect } from '../../../game/types'

/** Effets qui ajoutent une carte en main. */
const TO_HAND: ReadonlySet<Effect['kind']> = new Set<Effect['kind']>(['draw', 'drawBest', 'addCard', 'recall'])

/** Un passif ajoute-t-il une carte en main au début du combat ou du tour (la main ne dirait plus rien) ? */
function drawsAtStart(state: CombatState): boolean {
  return state.sources.some((src) =>
    src.triggers.some((t) => (t.on === 'combatStart' || t.on === 'turnStart') && t.effects.some((e) => TO_HAND.has(e.kind))),
  )
}

/**
 * Carte du coup de chance du tour 1, d'après l'état de départ : Chance positive, aucune carte jouée, aucun passif qui
 * pioche au début du combat ou du tour, et une main d'une carte de plus que la pioche du tour. C'est alors la
 * dernière carte de la main (le coup de chance suit la pioche de la main, REGLES §2.9). Sinon null : on ne devine pas.
 */
export function openingLucky(state: CombatState): string | null {
  if (state.turn !== 1 || state.phase !== 'player' || state.cardsPlayedThisTurn > 0) return null
  if (combatLuck(state) <= 0 || drawsAtStart(state)) return null
  if (state.hand.length !== RULES.handSize + 1) return null
  return state.hand[state.hand.length - 1]?.uid ?? null
}
