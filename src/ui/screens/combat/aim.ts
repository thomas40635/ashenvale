// Où file une carte jouée (pure, testée) : sur sa cible, sur la ligne des ennemis, ou sur le héros quand ses effets
// s'appliquent au joueur. Une carte mixte (attaque et armure) file vers sa cible ; sa part sur le héros s'anime sur lui.
// La même règle vaut pour un pouvoir du héros (une traînée part de son bouton).
import type { CardType, Effect, EffectTarget } from '../../../game/types'

/** Côté sur lequel agit un effet d'une carte du joueur. */
export type EffectSide = 'target' | 'enemies' | 'self' | 'none'

/** Destination du vol d'une carte jouée. */
export type FlightAim = { kind: 'target'; uid: string } | { kind: 'enemies' } | { kind: 'hero' }

export interface PlayAim {
  to: FlightAim
  /**
   * Part de la carte sur le héros qu'aucun autre effet ne montre sur lui (pioche, mana, carte créée, pouvoir) :
   * une gerbe sur la carte du héros. L'armure, le soin, une altération sur soi et la perte de PV ont déjà la leur.
   */
  heroBurst: boolean
}

function sideOf(target: EffectTarget): EffectSide {
  if (target === 'self' || target === 'allAllies') return 'self'
  if (target === 'target') return 'target'
  return 'enemies'
}

/** Côté d'un effet joué par le joueur (cibles vues depuis la source, voir types.ts). */
export function effectSide(e: Effect): EffectSide {
  switch (e.kind) {
    case 'damage':
    case 'status':
    case 'loseHp':
      return sideOf(e.target)
    case 'elementProc':
      return 'target'
    case 'block':
    case 'heal':
    case 'draw':
    case 'energy':
    case 'xp':
    case 'addCard':
      return 'self'
    case 'summon':
      return 'none'
    // Effets des pouvoirs et des cartes de Chance.
    case 'blockToDamage':
    case 'spreadStatus':
    case 'detonate':
      return 'target'
    case 'multiplyStatus':
    case 'recall':
    case 'resetPowers':
    case 'drawBest':
    case 'gamble':
      return 'self'
  }
}

/**
 * Effets sur soi qui jouent déjà leur propre animation sur le héros (gerbe d'armure, de soin, icône d'altération ;
 * Sang bouillant pose sa Rage comme une altération).
 */
function showsOnHero(e: Effect): boolean {
  if (effectSide(e) !== 'self') return false
  return e.kind === 'block' || e.kind === 'heal' || e.kind === 'status' || e.kind === 'loseHp' || e.kind === 'xp' || e.kind === 'multiplyStatus'
}

/**
 * Destination d'une carte jouée (ou d'un pouvoir, sans type) : sa cible si elle en a une et qu'un effet la vise, sinon
 * la ligne des ennemis si un effet les touche (tous, ou un au hasard), sinon le héros. Une Aura s'installe sur le héros.
 */
export function playAim(card: { type?: CardType; effects: readonly Effect[] }, targetUid?: string): PlayAim {
  const sides = card.effects.map(effectSide)
  const self = sides.includes('self') || card.type === 'pouvoir'
  const ownVisual = card.effects.some(showsOnHero)
  let to: FlightAim = { kind: 'hero' }
  if (targetUid && sides.includes('target')) to = { kind: 'target', uid: targetUid }
  else if (sides.includes('enemies')) to = { kind: 'enemies' }
  return { to, heroBurst: self && !ownVisual }
}
