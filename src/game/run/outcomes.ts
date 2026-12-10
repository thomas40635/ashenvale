// Effets sur la run : issues d'événements (REGLES §7.10) et reliques ramassées.
import { RULES } from '../config'
import { getContent } from '../content'
import { pick, rand } from '../rng'
import type { RunOutcome, RunState } from '../types'
import { eventGamblePct, runLuck } from './luck'
import { LOOT_RELICS, randomCard, rollRelic } from './rewards'
import { changeMaxHp, healRun, loseRunHp } from './state'
import { runCard, unlockedNodes } from './tree'
import { boostedXp, gainXp } from './xp'

/** Issues qui demandent une suite interactive (événements seulement). La première de chaque sorte l'emporte. */
export interface OutcomeRequests {
  select?: 'remove' | 'upgrade'
  fight?: string
  /** Issue du premier pari (issue 'chance') rencontré. */
  won?: boolean
}

const MAX_DEPTH = 4

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function addCardToDeck(run: RunState, cardId: string): string | null {
  if (!getContent().cards[cardId]) return null
  const uid = `d${run.nextUid}`
  run.nextUid += 1
  run.deck.push({ uid, defId: cardId, upgraded: false })
  return uid
}

/** PV hors combat : un soin retire des PV perdus, une perte en ajoute sans jamais tuer (plancher 1 PV). */
export function changeHp(run: RunState, amount: number): void {
  if (amount >= 0) healRun(run, amount)
  else loseRunHp(run, -amount)
}

export { changeMaxHp } from './state'

export function changeMaxEnergy(run: RunState, amount: number): void {
  run.maxEnergy = clamp(run.maxEnergy + amount, 1, Math.max(RULES.maxEnergyCap, run.maxEnergy))
}

/** Forge une carte au hasard parmi celles qui restent à forger (les cartes forgées en direct par l'arbre exclues). */
export function upgradeRandomCard(run: RunState): void {
  const candidates = run.deck.filter((c) => !runCard(run, c).upgraded)
  if (candidates.length) pick(run, candidates).upgraded = true
}

/** Ajoute une relique non possédée et applique ses effets onPickup. */
export function addRelic(run: RunState, relicId: string, depth = 0): boolean {
  const def = getContent().relics[relicId]
  if (!def || run.relics.includes(relicId)) return false
  run.relics.push(relicId)
  applyOutcomes(run, def.onPickup ?? [], null, depth + 1)
  return true
}

/**
 * Applique les issues dans l'ordre. Sans `requests` (relique), les issues interactives sont simplifiées : forge au
 * choix → forge aléatoire, retrait et combat ignorés.
 */
export function applyOutcomes(
  run: RunState,
  outcomes: readonly RunOutcome[],
  requests: OutcomeRequests | null,
  depth = 0,
): void {
  if (depth > MAX_DEPTH) return
  for (const o of outcomes) {
    switch (o.kind) {
      case 'hp':
        changeHp(run, o.amount)
        break
      case 'maxHp':
        changeMaxHp(run, o.amount)
        break
      case 'gold':
        run.gold = Math.max(0, run.gold + o.amount)
        break
      case 'xp':
        gainXp(run, o.amount > 0 ? boostedXp(run, o.amount) : o.amount)
        break
      case 'maxEnergy':
        changeMaxEnergy(run, o.amount)
        break
      case 'addCard': {
        const id = o.cardId ?? randomCard(run, run.heroId, o.rarity, unlockedNodes(run))
        if (id) addCardToDeck(run, id)
        break
      }
      case 'removeCard':
        if (requests && !requests.select) requests.select = 'remove'
        break
      case 'upgradeCard':
        if (o.random || !requests) upgradeRandomCard(run)
        else if (!requests.select) requests.select = 'upgrade'
        break
      case 'relic': {
        // Rang écrit : la Chance n'y change rien. Sans rang : commune ou rare, les rares relevées par la Chance.
        const id = o.relicId ?? rollRelic(run, run.relics, o.rarity ? [o.rarity] : LOOT_RELICS, o.rarity ? 0 : runLuck(run))
        if (id) addRelic(run, id, depth)
        break
      }
      case 'fight':
        if (requests && !requests.fight) requests.fight = o.encounterId
        break
      case 'chance': {
        // Pourcentage relevé par la Chance de la run (luckGamble) ; à Chance 0, le pourcentage écrit.
        const won = rand(run) * 100 < eventGamblePct(run, o.pct)
        if (requests) requests.won ??= won
        applyOutcomes(run, won ? o.success : o.failure, requests, depth + 1)
        break
      }
      case 'luck':
        run.luck = clamp(run.luck + o.amount, 0, RULES.maxLuck)
        break
    }
  }
}
