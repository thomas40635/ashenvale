// Marques de l'arbre sur les cartes du deck (testé) : une carte transformée ou forgée en direct par un nœud en vigueur
// le dit au survol de sa marque. Rien n'est inscrit dans le deck : la marque disparaît après un oubli (au combat suivant).
import { activeVersions, runCard } from '../../game/run'
import type { RunState } from '../../game/types'

export interface TreeMark {
  kind: 'mod' | 'forge'
  /** Nom de la version du nœud (« Lame embrasée », « Savoir-faire »). */
  node: string
}

/** Cartes du deck changées par l'arbre en vigueur : uid → la transformation, puis la forge, et le nœud qui les donne. */
export function treeMarks(run: Pick<RunState, 'heroId' | 'tree' | 'deck'>): Map<string, TreeMark[]> {
  const versions = activeVersions(run).map((a) => a.version)
  const out = new Map<string, TreeMark[]>()
  for (const inst of run.deck) {
    const card = runCard(run, inst)
    const marks: TreeMark[] = []
    const mod = !inst.mod && card.mod ? versions.find((v) => v.cardMod === card.mod) : undefined
    if (mod) marks.push({ kind: 'mod', node: mod.name })
    const forge = !inst.upgraded && card.upgraded ? versions.find((v) => v.forgeCards?.includes(inst.defId)) : undefined
    if (forge) marks.push({ kind: 'forge', node: forge.name })
    if (marks.length) out.set(inst.uid, marks)
  }
  return out
}

/** Ligne de l'infobulle d'une marque : « Transformée par l'arbre : Lame embrasée ». */
export function treeMarkText(mark: TreeMark): string {
  return `${mark.kind === 'mod' ? 'Transformée' : 'Forgée'} par l’arbre : ${mark.node}`
}
