// Récompense : la carte d'un coup de chance (testé).
import type { RewardState } from '../../../game/types'

/** Coup de chance : une carte de plus au choix, la dernière de cardChoices, qui porte le trèfle. */
export function luckyChoice(reward: Pick<RewardState, 'lucky' | 'cardChoices'>, index: number): boolean {
  return reward.lucky === true && reward.cardChoices.length > 0 && index === reward.cardChoices.length - 1
}
