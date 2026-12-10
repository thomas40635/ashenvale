// Ordre d'affichage du deck : par type, puis par coût, puis par nom.
import type { CardType, ResolvedCard } from '../../game/types'

const TYPE_ORDER: Record<CardType, number> = { attaque: 0, defense: 1, competence: 2, pouvoir: 3 }

type Sortable = Pick<ResolvedCard, 'uid' | 'type' | 'cost' | 'name' | 'upgraded'>

export function sortDeck<T extends Sortable>(cards: readonly T[]): T[] {
  return [...cards].sort(
    (a, b) =>
      TYPE_ORDER[a.type] - TYPE_ORDER[b.type] ||
      a.cost - b.cost ||
      a.name.localeCompare(b.name, 'fr') ||
      Number(a.upgraded) - Number(b.upgraded) ||
      a.uid.localeCompare(b.uid, 'fr', { numeric: true }),
  )
}
