// Valeurs de règles réglables. Toute valeur d'équilibrage globale vit ici.
import type { Element, StatusId } from './types'

export const RULES = {
  // Combat
  baseEnergy: 3,
  /** Plafond absolu d'énergie max (améliorations comprises). */
  maxEnergyCap: 5,
  handSize: 5,
  maxHandSize: 10,
  maxEnemies: 5,
  /** Invocations vivantes au plus en même temps (au-delà, une invocation n'a pas lieu). */
  maxSummons: 3,
  /** Garde-fou anti-boucle : cartes jouables par tour. */
  maxCardsPerTurn: 30,
  /** Garde-fou anti-boucle : cartes piochées par tour (hors pioche de début de tour). */
  maxExtraDrawPerTurn: 20,
  /**
   * Limite de tours, pour le joueur comme pour le simulateur : au-delà, le combat est perdu. Elle ne tombe pas sans
   * prévenir : dès RULES.enrageTurn, chaque ennemi gagne RULES.enrageForce Force par round (REGLES §2.2).
   */
  maxTurns: 50,
  enrageTurn: 30,
  enrageForce: 2,
  /** Plafond de chance de coup double. */
  maxCritPct: 25,
  /** Plafond d'XP gagnable par les cartes dans un seul combat (anti-farm). */
  maxCardXpPerCombat: 10,
  /** Plafond des PV rendus au joueur par le vol de vie dans un seul combat (anti-farm, REGLES §6). */
  maxLifestealPerCombat: 10,
  /** Plafond de cumuls d'une altération sur un combattant. */
  maxStatusStacks: 99,
  maxDodgeStacks: 3,
  /** Plafond du Gel : il affaiblit les coups sans pouvoir les annuler indéfiniment. */
  maxGelStacks: 3,

  // Chance (REGLES §2.9)
  maxLuck: 10,
  /** % de coup de chance par point : carte en plus au début du tour, 4e carte proposée, bonne affaire. */
  luckRollPct: 4,
  /** Coup de chance au début du tour : la meilleure des N premières cartes de la pioche vient en plus. */
  luckyDrawAmong: 3,
  /** % de poids en plus par point : cartes rares et légendaires proposées ; reliques rares (trésor, élite, marchand). */
  luckRarityPct: { rare: 5, legendaire: 12 },
  /** Points de réussite en plus par point de Chance sur un pari, et plafond (un pari déjà au plafond ne bouge pas). */
  luckGamblePts: 2,
  luckGambleCap: 90,
  /** Remise de la bonne affaire du marchand, en %. */
  luckBargainPct: 50,

  // Pouvoirs du héros (REGLES §2.8)
  powerSlots: 2,
  /** Délai minimum d'un pouvoir, toutes réductions comprises. */
  minPowerCooldown: 2,
  maxFantome: 3,
  maxReserve: 3,
  maxEcho: 1,

  // Progression
  startGold: 50,
  /**
   * XP nécessaire pour passer du niveau i+1 au niveau i+2 (index 0 : niveau 1 vers 2). Chaque niveau donne des points
   * d'arbre : la courbe règle le rythme de la progression (4 à 5 points par run, docs/EQUILIBRAGE.md).
   */
  xpCurve: [12, 19, 26, 32, 38, 45, 51, 58, 64, 70],
  xpPerVictory: { combat: 5, elite: 10, boss: 16 },
  goldPerVictory: { combat: [12, 18], elite: [28, 36], boss: [60, 70] } as Record<'combat' | 'elite' | 'boss', [number, number]>,
  /** Points d'arbre de compétences par niveau gagné dans une run, versés au profil aussitôt (REGLES §7.7). */
  treePointsPerLevel: 1,
  cardRewardChoices: 3,
  /** Cartes proposées au plus (Flair, coup de chance) : une 4e carte, jamais une 5e. */
  maxCardRewardChoices: 4,
  /** Probabilité qu'une carte proposée vienne du pool du héros (sinon pool commun). */
  heroCardShare: 0.7,
  /** Raretés des cartes proposées après un combat (et au marchand), une élite, un boss. */
  cardRarityWeights: { commune: 65, rare: 30, legendaire: 5 },
  eliteCardRarityWeights: { commune: 50, rare: 40, legendaire: 10 },
  bossCardRarityWeights: { commune: 0, rare: 70, legendaire: 30 },

  // Carte
  actFloors: 8, // rangées par acte, boss compris (dernière rangée)
  mapWidth: 4,
  mapPaths: 3,
  /** Chance (%) d'ajouter une arête latérale vers une case voisine occupée, si elle ne croise rien. */
  mapSideEdgePct: 40,
  /** Tracés tentés au plus pour obtenir des embranchements réels (REGLES §7.2). */
  mapTraceAttempts: 30,
  /** Poids des types de nœuds tirés au sort (rangées non imposées). */
  mapKindWeights: { combat: 45, evenement: 22, elite: 12, repos: 12, marchand: 9 },
  /** Pas d'élite, de marchand ni de repos avant cette rangée. */
  mapFirstSpecialRow: 2,
  mapTreasureRow: 3,
  /** Combats (combat ou élite) au moins sur tout chemin de la rangée 0 au boss, boss non compris. */
  minFightsPerPath: 3,

  // Repos, actes
  restHealPct: 30,
  /**
   * Soin entre deux actes : pourcentage des PV manquants. 100 (vague 5) : chaque acte commence aux PV max, ce qui aide
   * surtout une première run (un arbre avancé finit ses actes presque sans perte).
   */
  actHealMissingPct: 100,

  // Marchand
  prices: { commune: 50, rare: 80, legendaire: 130, relic: 140, remove: 75, removeStep: 25 },
  shopCards: 5,
  /** Parmi les cartes du marchand, celles du pool du héros (le reste vient du pool commun). */
  shopHeroCards: 3,
  /** Écart aléatoire des prix du marchand, en %. */
  shopPriceSpreadPct: 10,
} as const

/** Bonus élémentaire : passif de l'Hérétique et effet 'elementProc' (mot-clé « Bonus élémentaire »). */
export const ELEMENT_PROC: Record<Element, { status?: StatusId; stacks?: number; damage?: number; draw?: number }> = {
  feu: { status: 'brulure', stacks: 3 },
  glace: { status: 'gel', stacks: 2 },
  poison: { status: 'poison', stacks: 3 },
  foudre: { damage: 4 },
  arcane: { draw: 1 },
  physique: {},
}

export function xpToNext(level: number): number {
  const i = Math.max(0, level - 1)
  const curve = RULES.xpCurve
  return i < curve.length ? curve[i] : curve[curve.length - 1] + 5 * (i - curve.length + 1)
}
