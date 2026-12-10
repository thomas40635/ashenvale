// Faces de cartes hors combat : carte effective (forge, transformation) et texte généré.
import { describeCard, resolveCard } from '../../../game/engine'
import type { CardInstance, ResolvedCard, TextLine } from '../../../game/types'

export interface CardFace {
  card: ResolvedCard
  text: TextLine[]
}

export function cardFace(inst: CardInstance): CardFace {
  const card = resolveCard(inst)
  return { card, text: describeCard(card) }
}

/** Carte proposée (récompense, marchand) : instance factice, ni forgée ni transformée. */
export function offerFace(defId: string, key = 'offre'): CardFace {
  return cardFace({ uid: `${key}-${defId}`, defId, upgraded: false })
}
