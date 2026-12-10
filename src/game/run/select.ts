// Sélection d'une carte du deck : retrait ou forge (REGLES §7.8, §7.9, §7.10).
import { pick } from '../rng'
import type { CardSelectState, RunState } from '../types'
import { continueFlow } from './flow'
import { runCard } from './tree'

/**
 * Cartes sélectionnables pour un usage. On ne retire jamais la dernière carte du deck ; on ne forge que les cartes qui
 * ne le sont pas déjà, forges de l'arbre en vigueur comprises (Savoir-faire).
 */
export function selectableUids(run: RunState, purpose: CardSelectState['purpose']): string[] {
  if (purpose === 'remove') return run.deck.length > 1 ? run.deck.map((c) => c.uid) : []
  return run.deck.filter((c) => !runCard(run, c).upgraded).map((c) => c.uid)
}

/** Cartes sélectionnables sur l'écran 'cardSelect' en cours. */
export function selectableCards(run: RunState): string[] {
  return run.cardSelect ? selectableUids(run, run.cardSelect.purpose) : []
}

/** Ouvre l'écran 'cardSelect'. Faux (rien n'est ouvert) si aucune carte n'est sélectionnable. */
export function openCardSelect(run: RunState, select: CardSelectState): boolean {
  if (!selectableUids(run, select.purpose).length) return false
  run.cardSelect = select
  run.screen = 'cardSelect'
  return true
}

export function selectCard(run: RunState, uid: string): boolean {
  const select = run.cardSelect
  if (run.screen !== 'cardSelect' || !select || !selectableUids(run, select.purpose).includes(uid)) return false
  if (select.price !== undefined && run.gold < select.price) return false
  if (select.purpose === 'remove') run.deck = run.deck.filter((c) => c.uid !== uid)
  else {
    for (const c of run.deck) if (c.uid === uid) c.upgraded = true
    // Forgeron : des cartes de plus, au hasard parmi celles qui restent à forger (aucune : rien).
    for (let i = 0; i < (select.forgeBonus ?? 0); i++) {
      const left = selectableUids(run, 'upgrade')
      if (!left.length) break
      const id = pick(run, left)
      for (const c of run.deck) if (c.uid === id) c.upgraded = true
    }
  }
  // Seul le retrait payant du marchand a un prix.
  if (select.price !== undefined) {
    run.gold -= select.price
    run.removals += 1
    if (run.shop) run.shop.removeUsed = true
  }
  run.cardSelect = null
  if (select.returnTo === 'map') continueFlow(run)
  else run.screen = select.returnTo
  return true
}

export function cancelCardSelect(run: RunState): boolean {
  const select = run.cardSelect
  if (run.screen !== 'cardSelect' || !select || !select.cancellable) return false
  run.cardSelect = null
  run.screen = select.cancelTo
  return true
}
