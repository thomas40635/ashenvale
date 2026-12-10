// Repos (REGLES §7.9).
import { RULES } from '../config'
import type { RunState } from '../types'
import { continueFlow } from './flow'
import { openCardSelect } from './select'
import { playerHealPct } from './sources'
import { healRun } from './state'
import { restForgeBonus } from './tree'

/** Soin du repos avant les bornes : RULES.restHealPct % des PV max, bonus de soin hors combat compris. */
function restHealBase(run: RunState): number {
  const base = Math.floor((run.maxHp * RULES.restHealPct) / 100)
  return Math.floor(base * (1 + playerHealPct(run) / 100))
}

/** PV réellement rendus par le soin du repos (bonus de soin compris, bornés aux PV perdus et aux PV max). */
export function restHealAmount(run: RunState): number {
  const healed = Math.max(0, Math.min(restHealBase(run), run.hpLost))
  const after = Math.min(run.maxHp, Math.max(1, run.maxHp - (run.hpLost - healed)))
  return Math.max(0, after - run.hp)
}

export function rest(run: RunState, choice: 'heal' | 'forge'): boolean {
  if (run.screen !== 'rest') return false
  if (choice === 'forge') {
    // Forgeron : la carte choisie, puis des cartes au hasard parmi celles qui restent à forger.
    const bonus = restForgeBonus(run)
    return openCardSelect(run, {
      purpose: 'upgrade',
      returnTo: 'map',
      cancelTo: 'rest',
      cancellable: true,
      ...(bonus > 0 ? { forgeBonus: bonus } : {}),
    })
  }
  if (choice !== 'heal') return false
  healRun(run, restHealBase(run))
  continueFlow(run)
  return true
}
