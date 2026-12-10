// Passifs de la run (héros, anciennes améliorations, arbre, reliques) pour CombatSetup.sources, et sommes de
// modificateurs hors combat.
import { getContent } from '../content'
import type { CombatKind, Modifier, PassiveSource, RunState } from '../types'
import { treeSources } from './tree'

type SourceRun = Pick<RunState, 'heroId' | 'upgrades' | 'relics' | 'tree'>

/**
 * Passifs du héros, des anciennes améliorations (runs v1 migrées, une source par cumul), des nœuds de l'arbre en
 * vigueur (une source `tree:<id>` par nœud qui porte des modificateurs ou des déclencheurs et dont `combatKinds`
 * contient `kind`, ou n'existe pas) et des reliques, prêts pour CombatSetup.sources. Sans `kind` (sommes hors combat :
 * XP, soins, Chance) : seulement les nœuds sans `combatKinds`.
 */
export function buildSources(run: SourceRun, kind?: CombatKind): PassiveSource[] {
  const content = getContent()
  const out: PassiveSource[] = []
  const hero = content.heroes[run.heroId]
  if (hero) {
    out.push({
      id: `hero:${hero.id}`,
      name: hero.passive.name,
      origin: 'hero',
      modifiers: structuredClone(hero.passive.modifiers ?? []),
      triggers: structuredClone(hero.passive.triggers ?? []),
    })
  }
  const stacks = new Map<string, number>()
  for (const id of run.upgrades) {
    const n = (stacks.get(id) ?? 0) + 1
    stacks.set(id, n)
    const up = content.upgrades[id]
    if (!up || (!up.modifiers?.length && !up.triggers?.length)) continue
    out.push({
      id: `upgrade:${id}:${n}`,
      name: up.name,
      origin: 'upgrade',
      modifiers: structuredClone(up.modifiers ?? []),
      triggers: structuredClone(up.triggers ?? []),
    })
  }
  out.push(...treeSources(run, kind))
  for (const id of run.relics) {
    const relic = content.relics[id]
    if (!relic) continue
    out.push({
      id: `relic:${id}`,
      name: relic.name,
      origin: 'relic',
      modifiers: structuredClone(relic.modifiers ?? []),
      triggers: structuredClone(relic.triggers ?? []),
    })
  }
  return out
}

/** Somme d'une valeur sur les modificateurs d'une liste de sources. */
export function sumModifiers(sources: readonly PassiveSource[], value: (m: Modifier) => number): number {
  return sources.reduce((sum, s) => sum + s.modifiers.reduce((acc, m) => acc + value(m), 0), 0)
}

const xpAll = (m: Modifier) => (m.kind === 'xpPct' && m.source === 'all' ? m.pct : 0)

/** Somme des xpPct 'all' (hors combat) : s'applique à toute l'XP gagnée hors cartes. */
export function xpPctAll(run: SourceRun): number {
  return sumModifiers(buildSources(run), xpAll)
}

/** xpPct 'all' des sources d'un lieu (effets de lieu copiés dans le combat) : comptés aussi sur l'XP de victoire. */
export function placeXpPct(sources: readonly PassiveSource[]): number {
  return sumModifiers(
    sources.filter((s) => s.origin === 'place'),
    xpAll,
  )
}

/** Bonus de soin reçu par le joueur hors combat (côté 'player' par défaut, ou 'all'). */
export function playerHealPct(run: SourceRun): number {
  return sumModifiers(buildSources(run), (m) => (m.kind === 'healPct' && (m.side ?? 'player') !== 'enemies' ? m.pct : 0))
}
