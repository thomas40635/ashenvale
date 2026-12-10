// Textes des nœuds de la carte d'acte (testés) : le boss d'un nœud, l'infobulle et le nom accessible d'un nœud.
import { getContent } from '../../../game/content'
import { describePlace } from '../../../game/engine/placeText'
import type { ActDef, EnemyDef, MapNode } from '../../../game/types'
import { NODE_LABELS } from '../../components/labels'

/** Le boss de la rencontre d'un nœud (le premier ennemi s'il n'y en a pas). */
export function bossOf(node: MapNode): EnemyDef | undefined {
  const content = getContent()
  const encounter = content.encounters.find((e) => e.id === node.encounterId)
  if (!encounter) return undefined
  const id = encounter.enemies.find((e) => content.enemies[e]?.tier === 'boss') ?? encounter.enemies[0]
  return content.enemies[id]
}

/**
 * Infobulle et nom accessible : type du nœud, puis le lieu et les effets qu'il aura dans cet acte (l'acte N applique
 * les N premiers), ceux du panneau du combat : une vraie information de décision.
 */
export function describeNode(node: MapNode, act: ActDef['id']): { title: string; body?: string } {
  const content = getContent()
  const place = node.placeId ? content.places[node.placeId] : undefined
  const boss = node.kind === 'boss' ? bossOf(node) : undefined
  const title = boss ? `${NODE_LABELS.boss} · ${boss.name}` : NODE_LABELS[node.kind]
  if (!place) return { title }
  return { title, body: [place.name, ...describePlace(place, act).map((e) => e.text)].join(' · ') }
}
