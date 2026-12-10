// Les trois chiffres de fin de run, et la ligne des points d'arbre gagnés.
import type { RunState } from '../../../game/types'
import { pointsGainText } from '../tree/treeLook'

export function endFigures(run: Pick<RunState, 'stats' | 'level'>): { label: string; value: number }[] {
  const s = run.stats
  return [
    { label: 'Étages', value: s.floorsClimbed },
    { label: 'Niveau', value: run.level },
    { label: 'Combats', value: s.combatsWon + s.elitesWon + s.bossesWon },
  ]
}

/** « +5 points d'arbre » sous le résultat (points gagnés dans la run, déjà versés au profil) ; rien sans point. */
export function endPointsText(points: number): string | null {
  return points > 0 ? pointsGainText(points) : null
}
