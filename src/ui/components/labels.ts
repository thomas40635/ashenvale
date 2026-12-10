// Noms courts affichés dans les infobulles et les noms accessibles.
import { RULES } from '../../game/config'
import type { CardType, Element, NodeKind, Rarity } from '../../game/types'

/**
 * Infobulle du trèfle d'un coup de chance, selon ce qu'il a donné (docs/CONCEPTION-ASHENVALE.md §1.6) : la carte
 * piochée en plus au début du tour, la 4e carte proposée, la bonne affaire du marchand.
 */
export const LUCKY_TIPS = {
  draw: `Coup de chance : la meilleure des ${RULES.luckyDrawAmong} prochaines cartes`,
  reward: `Coup de chance : une ${RULES.maxCardRewardChoices}e carte au choix`,
  bargain: `Coup de chance : bonne affaire, prix −${100 - RULES.luckBargainPct} %`,
} as const

export const ELEMENT_LABELS: Record<Element, string> = {
  physique: 'Physique',
  feu: 'Feu',
  glace: 'Glace',
  foudre: 'Foudre',
  poison: 'Poison',
  arcane: 'Arcane',
}

export const NODE_LABELS: Record<NodeKind, string> = {
  combat: 'Combat',
  elite: 'Élite',
  evenement: 'Événement',
  marchand: 'Marchand',
  repos: 'Repos',
  tresor: 'Trésor',
  boss: 'Boss',
}

/** Le type 'pouvoir' s'affiche « Aura » : « pouvoir » désigne les pouvoirs du héros (boutons hors deck). */
export const CARD_TYPE_LABELS: Record<CardType, string> = {
  attaque: 'Attaque',
  defense: 'Défense',
  competence: 'Compétence',
  pouvoir: 'Aura',
}

/** Rareté dite en clair (seules les cartes rares et légendaires la portent). */
export const RARITY_LABELS: Record<Rarity, string | null> = {
  base: null,
  commune: null,
  rare: 'rare',
  legendaire: 'légendaire',
}

export const ELEMENTS: readonly Element[] = Object.keys(ELEMENT_LABELS) as Element[]
export { NODE_KINDS } from '../../game/types'
