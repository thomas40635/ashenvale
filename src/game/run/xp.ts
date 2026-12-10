// Expérience, niveaux et points d'arbre (REGLES §7.4, §7.7).
import { RULES, xpToNext } from '../config'
import type { RunState } from '../types'
import { xpPctAll } from './sources'

/** XP de victoire ou d'événement × (1 + (xpPct 'all' + `extraPct`) / 100), arrondi bas. */
export function boostedXp(run: RunState, base: number, extraPct = 0): number {
  return Math.floor(base * (1 + (xpPctAll(run) + extraPct) / 100))
}

/**
 * Ajoute de l'XP déjà modifiée. Tant que le seuil est atteint : seuil retiré, niveau +1, montée à montrer +1 et
 * RULES.treePointsPerLevel points d'arbre gagnés dans la run (versés au profil par creditRun).
 */
export function gainXp(run: RunState, amount: number): void {
  run.xp = Math.max(0, run.xp + amount)
  while (run.xp >= xpToNext(run.level)) {
    run.xp -= xpToNext(run.level)
    run.level += 1
    run.pendingLevelUps += 1
    run.treePoints += RULES.treePointsPerLevel
  }
}

export function xpProgress(run: RunState): { level: number; xp: number; toNext: number } {
  return { level: run.level, xp: run.xp, toNext: xpToNext(run.level) }
}

/**
 * Écran de montée de niveau : niveau atteint, niveaux gagnés depuis le dernier écran, points d'arbre qu'ils donnent
 * (déjà comptés dans treePoints).
 */
export function levelUpInfo(run: Pick<RunState, 'level' | 'pendingLevelUps'>): { level: number; levels: number; points: number } {
  const levels = Math.max(0, run.pendingLevelUps)
  return { level: run.level, levels, points: levels * RULES.treePointsPerLevel }
}
