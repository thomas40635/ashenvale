// Remplissage de la barre d'XP après une victoire : position avant le gain, puis une étape par niveau franchi.
import { xpToNext } from '../../../game/config'
import type { RunState } from '../../../game/types'

export interface XpPoint {
  level: number
  xp: number
  toNext: number
}

/** Position avant le gain : l'XP gagnée est retirée, niveau par niveau (inverse de gainXp). */
export function xpBefore(run: Pick<RunState, 'level' | 'xp'>, gained: number): XpPoint {
  let level = run.level
  let xp = run.xp - Math.max(0, gained)
  while (xp < 0 && level > 1) {
    level -= 1
    xp += xpToNext(level)
  }
  return { level, xp: Math.max(0, xp), toNext: xpToNext(level) }
}

/** Étapes à afficher : chaque niveau franchi se remplit en entier, puis la position finale. */
export function xpSteps(before: XpPoint, after: XpPoint): XpPoint[] {
  const steps: XpPoint[] = []
  for (let level = before.level; level < after.level; level++) {
    const need = xpToNext(level)
    steps.push({ level, xp: need, toNext: need })
  }
  steps.push(after)
  return steps
}
