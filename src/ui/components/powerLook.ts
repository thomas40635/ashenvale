// Règles pures d'affichage des pouvoirs du héros (testées) : état du bouton, textes courts, motif d'un refus.
// Le texte de l'effet vient du moteur (describePower) ; l'interface écrit le coût, le délai et l'état.
import { ART_KEYS } from '../../game/types'
import type { ArtKey, PowerCheck } from '../../game/types'

/**
 * État d'un bouton de pouvoir : prêt et utilisable, prêt mais bloqué (mana, aucune prise, pas le tour du joueur),
 * délai en cours (grand chiffre des tours restants), emplacement verrouillé (rond en pointillé).
 */
export type PowerButtonState = 'ready' | 'blocked' | 'cooldown' | 'locked'

/** Motif d'un refus, celui de canUsePower (PowerCheck). */
export type PowerRefusal = Extract<PowerCheck, { ok: false }>['reason']

/** État du bouton d'après la vérification du moteur (une cible à choisir ne bloque pas : elle se choisit ensuite). */
export function powerButtonState(check: PowerCheck | null): PowerButtonState {
  if (!check) return 'locked'
  if (check.ok || check.reason === 'target') return 'ready'
  if (check.reason === 'cooldown') return 'cooldown'
  if (check.reason === 'empty') return 'locked'
  return 'blocked'
}

/** Illustration de la carte d'un pouvoir (`pouvoir-<id>`) ; aucune pour un pouvoir sans dessin (contenu de test). */
export function powerArt(id: string): ArtKey | undefined {
  const key = `pouvoir-${id}`
  return (ART_KEYS as readonly string[]).includes(key) ? (key as ArtKey) : undefined
}

/** Part rechargée du délai, de 0 (pouvoir tout juste utilisé) à 1 (prêt) : la crème remonte d'un cran par tour. */
export function powerRefill(state: PowerButtonState, wait: number, cooldown: number): number {
  if (state !== 'cooldown' || cooldown <= 0) return 1
  return Math.max(0, Math.min(1, (cooldown - Math.max(0, wait)) / cooldown))
}

/** Coût en clair : « Gratuit », « 1 mana ». */
export function powerCostText(cost: number): string {
  return cost <= 0 ? 'Gratuit' : `${cost} mana`
}

/** Délai en clair : « Délai 3 tours ». */
export function powerDelayText(turns: number): string {
  return `Délai ${turns} ${turns > 1 ? 'tours' : 'tour'}`
}

/** État en clair : « Prêt », « Dans 2 tours ». */
export function powerWaitText(wait: number): string {
  if (wait <= 0) return 'Prêt'
  return `Dans ${wait} ${wait > 1 ? 'tours' : 'tour'}`
}

/** Infobulle d'un emplacement verrouillé : le second pouvoir arrive avec le nœud Éveil de l'arbre de compétences. */
export const LOCKED_POWER_TEXT = 'Se débloque dans l’arbre (Éveil)'

/** Le même texte au milieu d'une phrase (« Second pouvoir : se débloque dans l’arbre (Éveil) »). */
export const LOCKED_POWER_INLINE = LOCKED_POWER_TEXT.charAt(0).toLowerCase() + LOCKED_POWER_TEXT.slice(1)

/** Phrase courte d'un refus : annoncée aux lecteurs d'écran et posée au-dessus du bouton. */
export function refusalText(reason: PowerRefusal): string {
  switch (reason) {
    case 'phase':
      return 'Pas votre tour'
    case 'empty':
      return LOCKED_POWER_TEXT
    case 'cooldown':
      return 'Pas prêt'
    case 'energy':
      return 'Pas assez de mana'
    case 'target':
      return 'Aucune cible'
    case 'nothing':
      return 'Aucun effet'
  }
}
