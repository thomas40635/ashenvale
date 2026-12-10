// Registre du contenu actif. Le moteur et la run lisent les définitions ici.
// L'application enregistre le contenu réel (src/game/data) ; les tests peuvent enregistrer des fixtures.
import type { Content } from './types'

let current: Content | null = null

export function setContent(content: Content): void {
  current = content
}

export function getContent(): Content {
  if (!current) throw new Error('Contenu non enregistré : appeler setContent() (import de src/game/data).')
  return current
}
