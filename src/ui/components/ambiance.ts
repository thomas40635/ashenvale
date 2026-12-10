import type { ArtKey } from '../../game/types'

export type Ambiance = 'neutre' | 'foret' | 'ruines' | 'bibliotheque' | 'volcan' | 'caverne' | 'marais' | 'cimetiere' | 'citadelle'

export const AMBIANCES: readonly Ambiance[] = [
  'neutre',
  'foret',
  'ruines',
  'bibliotheque',
  'volcan',
  'caverne',
  'marais',
  'cimetiere',
  'citadelle',
]

/** Ambiance de table d'un lieu, d'après son illustration (PlaceDef.art). 'neutre' si la clé n'est pas un lieu. */
export function ambianceFor(art: ArtKey | undefined): Ambiance {
  return art && (AMBIANCES as readonly string[]).includes(art) ? (art as Ambiance) : 'neutre'
}
