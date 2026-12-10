// API publique du moteur de combat. Signatures figées : le reste du jeu dépend de ces fonctions.
// Toutes les fonctions qui renvoient un Step clonent l'état reçu et ne le modifient jamais.

/** Met en place le combat, choisit les intentions, déclenche 'combatStart' puis ouvre le tour 1 (pioche comprise). */
export { createCombat } from './turns'

/** Carte effective : définition + forge + transformation. */
export { resolveCard } from './resolve'

/**
 * getCardCost : coût effectif d'une carte de la main, modificateurs compris (jamais négatif).
 * needsTarget : vrai si la carte vise un ennemi et qu'il y a plusieurs ennemis vivants.
 * canPlayCard : conditions du §2.3.
 * playCard : joue une carte de la main. Sans effet (state inchangé, events vides) si canPlayCard échoue.
 */
export { canPlayCard, getCardCost, needsTarget, playCard } from './cards'

/**
 * endPlayerTurn : déclencheurs 'turnEnd', altérations de fin de tour, défausse. phase -> 'enemy'.
 * enemyActionOrder : ordre d'action des ennemis vivants au début de la phase ennemie.
 * resolveEnemyTurn : armure remise à zéro, poison, action, altérations de fin de tour, intention suivante.
 * startPlayerTurn : fin de round (déclencheurs 'roundEnd', Marques retirées) puis tour suivant. phase -> 'player'.
 * endTurn : raccourci endPlayerTurn, chaque ennemi, startPlayerTurn. S'arrête dès la victoire ou la défaite.
 */
export { endPlayerTurn, endTurn, enemyActionOrder, resolveEnemyTurn, startPlayerTurn } from './turns'

/** Ce que l'ennemi fera à sa prochaine action, avec les valeurs exactes. null si mort ou sans intention. */
export { previewIntent } from './intents'

/**
 * Pouvoirs du héros (REGLES §2.8). `slot` : indice dans state.powers (0 = emplacement 1, 1 = emplacement 2).
 * canUsePower : conditions (PowerCheck). usePower : utilise le pouvoir ; sans effet (state inchangé, events vides) si
 * canUsePower échoue. powerNeedsTarget : vise un ennemi et plusieurs ennemis vivent. powerHasEffect : l'effet a une
 * prise (sinon refus 'nothing'). powerTargets : ennemis sur lesquels il peut servir. resolvePower : coût, délai de
 * base et effets, amélioration comprise (hors combat : choix du héros, arbre).
 */
export { canUsePower, powerHasEffect, powerNeedsTarget, powerTargets, resolvePower, usePower } from './powers'

/**
 * Chance (REGLES §2.9). combatLuck : Chance effective du combat (0 à RULES.maxLuck). luckyRoll : coup de chance avec
 * le générateur donné (aucun tirage à Chance 0 ; la run peut le réutiliser avec son propre état). luckGamble :
 * pourcentage effectif d'un pari. compareQuality / cardQuality : rang de qualité d'une carte (Bonne pioche, coup de
 * chance du début de tour).
 */
export { cardQuality, combatLuck, compareQuality, luckGamble, luckyRoll } from './luck'

/** Texte court généré depuis les effets. Avec un état de combat, les valeurs sont effectives (tons 'up' / 'down'). */
export { describeCard } from './text'

/** Texte d'un pouvoir (version améliorée si `upgraded`) ; avec un état de combat, ce qu'il fera maintenant. */
export { describePower } from './text'

// Aides supplémentaires pour l'interface.

/** Texte d'un passif (Aura, amélioration, relique, lieu) : déclencheurs puis modificateurs. */
export { describeEffects, describePassive } from './text'
/** Ennemis vivants, combattant par uid, carte du combat par uid, combat terminé, source d'un effet de lieu. */
export { findCard, getCombatant, isCombatOver, livingEnemies, placeSourceId } from './util'
/** Part du mana du tour venue de la Réserve : state.counters[RESERVE_TURN_KEY] (absent : 0). */
export { RESERVE_TURN_KEY } from './util'
/** Occurrences comptées d'un déclencheur everyN (pour afficher « 2/3 »). */
export { triggerCount } from './triggers'
/** Icônes déduites des effets d'un coup ennemi. */
export { deduceIcons } from './intents'
