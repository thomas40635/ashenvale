// Contrat de données partagé par le moteur, le contenu, la run et l'interface.
// Toute la logique de jeu est en TypeScript pur, sans dépendance à React.
// Les états (CombatState, RunState) sont sérialisables en JSON.

// ---------------------------------------------------------------------------
// Identifiants de base
// ---------------------------------------------------------------------------

export type HeroId = 'sentinelle' | 'ombre' | 'traqueuse' | 'heretique'

/** 'physique' et 'arcane' ne sont pas « élémentaires » au sens du passif du Mage. */
export type Element = 'physique' | 'feu' | 'glace' | 'foudre' | 'poison' | 'arcane'
export const ELEMENTAL: readonly Element[] = ['feu', 'glace', 'foudre', 'poison']

export type CardType = 'attaque' | 'defense' | 'competence' | 'pouvoir'

/** 'base' = cartes de départ, jamais proposées en récompense. */
export type Rarity = 'base' | 'commune' | 'rare' | 'legendaire'

export type StatusId =
  | 'force' // +N dégâts par coup d'attaque. Dure tout le combat.
  | 'rage' // +N dégâts par coup pour la prochaine carte Attaque, puis disparaît.
  | 'marque' // Subit +N dégâts par coup d'attaque. Disparaît à la fin du round.
  | 'saignement' // Chaque coup d'attaque subi fait perdre N PV de plus. -1 en fin de tour du porteur.
  | 'poison' // Début du tour du porteur : perd N PV, puis N-1.
  | 'brulure' // Fin du tour du porteur : perd N PV, puis la Brûlure disparaît.
  | 'gel' // Les attaques du porteur infligent N de moins par coup. -1 en fin de tour du porteur.
  | 'esquive' // Annule entièrement le prochain coup d'attaque subi (1 charge par coup). Disparaît au début du tour du porteur.
  | 'epines' // Quand il subit un coup d'attaque, l'attaquant perd N PV. Disparaît au début du tour du porteur.
  | 'entrave' // Au début de son prochain tour, le joueur reçoit N énergie de moins, puis disparaît.
  // Altérations du héros posées par les pouvoirs (REGLES §2.8).
  | 'fantome' // La prochaine carte Attaque ajoute N coups à chacun de ses effets 'damage', puis disparaît.
  | 'reserve' // Fin du tour du joueur : jusqu'à N mana inutilisé passe au tour suivant, puis disparaît.
  | 'echo' // Le prochain bonus élémentaire du joueur est doublé, puis disparaît.

export const STATUS_IDS: readonly StatusId[] = [
  'force',
  'rage',
  'marque',
  'saignement',
  'poison',
  'brulure',
  'gel',
  'esquive',
  'epines',
  'entrave',
  'fantome',
  'reserve',
  'echo',
]

export type Statuses = Partial<Record<StatusId, number>>

/**
 * Clés d'illustration. Chaque clé a une illustration SVG à l'encre dans src/ui/art.
 * Liste exécutable (ART_KEYS) : le type ArtKey en est dérivé, les deux ne peuvent pas diverger.
 */
export const ART_KEYS = [
  // Armes et objets
  'epee',
  'epee-embrasee',
  'dague',
  'dagues',
  'hache',
  'arc',
  'fleche',
  'lance',
  'baton',
  'bouclier',
  'carte-bouclier',
  'masse',
  'piege',
  'potion',
  'fiole',
  'livre',
  'parchemin',
  'chaine',
  'couronne',
  'sablier',
  'cle',
  'lanterne',
  // Éléments et symboles
  'flamme',
  'flocon',
  'eclair',
  'orbe',
  'fumee',
  'goutte',
  'oeil',
  'cible',
  'spirale',
  'lune',
  'etoile',
  'coeur',
  'crane',
  'trefle',
  'de',
  'main',
  'poing',
  'croc',
  'griffe',
  'plume',
  'aile',
  'cri',
  'meditation',
  // Pouvoirs des héros (pouvoir-<id> : la carte du pouvoir)
  'pouvoir-sang-bouillant',
  'pouvoir-charge',
  'pouvoir-lame-fantome',
  'pouvoir-contagion',
  'pouvoir-recuperation',
  'pouvoir-mise-a-mort',
  'pouvoir-echo',
  'pouvoir-canalisation',
  // Héros
  'hero-sentinelle',
  'hero-ombre',
  'hero-traqueuse',
  'hero-heretique',
  // Ennemis
  'squelette',
  'squelette-invoque',
  'gobelin',
  'rat',
  'cultiste',
  'chevalier',
  'gargouille',
  'necromancien',
  'spectre',
  'araignee',
  'goule',
  'vampire',
  'loup',
  'hydre',
  'tete-hydre',
  'demon',
  'golem',
  'bourreau',
  'sorciere',
  'souverain',
  // Lieux
  'foret',
  'ruines',
  'bibliotheque',
  'volcan',
  'caverne',
  'marais',
  'cimetiere',
  'citadelle',
  // Événements et nœuds
  'autel',
  'fontaine',
  'statue',
  'coffre',
  'portail',
  'puits',
  'miroir',
  'feu-de-camp',
  'marchand',
] as const

export type ArtKey = (typeof ART_KEYS)[number]

// ---------------------------------------------------------------------------
// Effets (le vocabulaire unique réutilisé par cartes, ennemis, passifs, lieux)
// ---------------------------------------------------------------------------

/**
 * Cibles, toujours du point de vue de la SOURCE de l'effet.
 * - 'target' : pour une carte, l'ennemi choisi (ou l'unique ennemi). Pour un ennemi, le joueur.
 *              Pour un déclencheur, la cible de la carte déclenchante si elle vit encore, sinon un ennemi aléatoire.
 * - 'self' : la source elle-même.
 * - 'allEnemies' : tous les adversaires vivants de la source.
 * - 'randomEnemy' : un adversaire vivant aléatoire (tiré séparément pour chaque coup).
 * - 'allAllies' : la source et ses alliés vivants (utile aux ennemis).
 */
export type EffectTarget = 'target' | 'self' | 'allEnemies' | 'randomEnemy' | 'allAllies'

export interface OnHitStatus {
  status: StatusId
  stacks: number
}

export type Effect =
  | {
      kind: 'damage'
      amount: number
      /** Nombre de coups (défaut 1). Chaque coup passe par tout le calcul de dégâts. */
      hits?: number
      target: EffectTarget
      /** Défaut : l'élément de la carte, sinon 'physique'. */
      element?: Element
      /** Ignore jusqu'à N points d'armure de la cible, par coup. */
      pierce?: number
      /** +N dégâts par coup si la cible a de l'armure avant le coup. */
      bonusVsBlock?: number
      /** Rend N PV à la source, une fois par effet, si au moins un coup a fait perdre des PV. */
      lifesteal?: number
      /** Altération appliquée à la cible à chaque coup non esquivé. */
      onHit?: OnHitStatus
      /** +N dégâts par coup pour chaque allié vivant de la source (hors elle-même). */
      scalePerAlly?: number
    }
  | { kind: 'block'; amount: number; target?: 'self' | 'allAllies' }
  | { kind: 'heal'; amount: number; target?: 'self' | 'allAllies' }
  | { kind: 'draw'; amount: number }
  | { kind: 'energy'; amount: number }
  | { kind: 'xp'; amount: number }
  | { kind: 'status'; status: StatusId; stacks: number; target: EffectTarget }
  /** Perte de PV directe (ignore armure, esquive, modificateurs). Ex. lieu volcanique, coût en PV. */
  | { kind: 'loseHp'; amount: number; target: EffectTarget }
  /** Applique le bonus élémentaire ELEMENT_PROC de l'élément donné, ou de l'élément de la carte déclenchante. */
  | { kind: 'elementProc'; element?: Element }
  /** Invoque des ennemis (plafonné par RULES.maxEnemies). Réservé aux ennemis et aux lieux. */
  | { kind: 'summon'; enemyId: string; count: number }
  /** Crée une copie temporaire (pour ce combat) d'une carte. */
  | { kind: 'addCard'; cardId: string; to: 'hand' | 'discard'; count?: number }
  /** Pouvoir Charge : l'armure de la source tombe à 0, puis un coup d'attaque de base l'armure perdue + bonus. */
  | { kind: 'blockToDamage'; bonus?: number }
  /** Sang bouillant : les cumuls de l'altération de la source × factor (plafonds normaux, sans statusBonus). */
  | { kind: 'multiplyStatus'; status: StatusId; factor: number }
  /** Contagion : chaque autre ennemi vivant gagne floor(cumuls de la cible × ratio) de chaque altération (défaut 1). */
  | { kind: 'spreadStatus'; statuses: StatusId[]; ratio?: number }
  /** Récupération : la dernière carte de ce type défaussée revient en main (main non pleine). */
  | { kind: 'recall'; cardType: CardType }
  /** Mise à mort : l'altération de la cible est retirée, puis elle perd cumuls × perStack PV (perte directe). */
  | { kind: 'detonate'; status: StatusId; perStack: number }
  /** Tous les pouvoirs du joueur sont prêts (délai à 0). */
  | { kind: 'resetPowers' }
  /** Pioche la meilleure (rang de qualité) des `among` premières cartes de la pioche ; les autres gardent leur ordre. */
  | { kind: 'drawBest'; among: number }
  /** Pari : réussit avec pct % (relevé par la Chance, plafond RULES.luckGambleCap), puis la liste correspondante. */
  | { kind: 'gamble'; pct: number; success: Effect[]; failure: Effect[] }

// ---------------------------------------------------------------------------
// Passifs : déclencheurs et modificateurs (héros, améliorations, reliques, pouvoirs, lieux)
// ---------------------------------------------------------------------------

export type TriggerOn =
  | 'combatStart' // une fois, après la mise en place, avant la première pioche
  | 'turnStart' // début du tour du joueur, après la pioche
  | 'turnEnd' // fin du tour du joueur, avant la défausse
  | 'cardPlayed' // après la résolution complète d'une carte jouée par le joueur
  | 'enemyDied' // quand un ennemi meurt
  | 'playerHit' // quand le joueur perd des PV sur un coup d'attaque ennemi
  | 'roundEnd' // après le tour de tous les ennemis, avant le tour suivant du joueur

export interface TriggerFilter {
  cardType?: CardType
  element?: Element
  /** La carte doit avoir un élément de ELEMENTAL. */
  elemental?: boolean
  /** Se déclenche une occurrence sur N (compteur par déclencheur, sur tout le combat). */
  everyN?: number
  /** Au plus une fois par tour du joueur. */
  firstPerTurn?: boolean
  /** Pour 'enemyDied' : ignore les ennemis de rang 'invocation'. */
  notSummon?: boolean
  /** Pour 'enemyDied' : ignore les chefs (leur mort emporte leurs invocations et gagne le combat). */
  notLeader?: boolean
}

export interface Trigger {
  on: TriggerOn
  filter?: TriggerFilter
  effects: Effect[]
  /**
   * Qui est la source des effets. Défaut 'player'.
   * 'enemies' / 'all' servent aux lieux : chaque combattant vivant concerné devient source à tour de rôle.
   */
  side?: 'player' | 'enemies' | 'all'
  /** Nombre maximum de déclenchements par combat. */
  limit?: number
}

export type ModifierSide = 'player' | 'enemies' | 'all'

export type Modifier =
  | {
      kind: 'damageBonus'
      amount: number
      side?: ModifierSide
      element?: Element
      /** Seulement si la cible porte cette altération. */
      vsStatus?: StatusId
      /** Seulement si la source est à X % de ses PV max ou moins (Berserker). */
      whenSelfHpBelowPct?: number
      /** Seulement si la cible est à X % de ses PV max ou moins (Prédateur). */
      vsTargetHpBelowPct?: number
    }
  /** Soins reçus +X %. */
  | { kind: 'healPct'; pct: number; side?: ModifierSide }
  /** XP gagnée +X %. 'cards' : seulement l'XP des cartes. 'all' : toute l'XP de la run. */
  | { kind: 'xpPct'; pct: number; source: 'cards' | 'all' }
  /** Chance en % qu'un coup d'attaque du joueur inflige le double (plafonné par RULES.maxCritPct). */
  | { kind: 'critChance'; pct: number }
  /** Modifie le coût des cartes du joueur (jamais sous 0). */
  | { kind: 'costDelta'; amount: number; minCost?: number; firstTurnOnly?: boolean }
  /** +N cumuls à chaque application de cette altération par la source. */
  | { kind: 'statusBonus'; status: StatusId; amount: number; side?: ModifierSide }
  /** Chance du joueur +N (0 à RULES.maxLuck au total, REGLES §2.9). */
  | { kind: 'luck'; amount: number }

/**
 * 'power' : passif installé par une carte Aura (type 'pouvoir'), pas un pouvoir du héros. 'tree' : nœud de l'arbre en
 * vigueur dans la run (source `tree:<id>`). 'upgrade' : ancienne amélioration de niveau (runs v1 migrées).
 */
export type PassiveOrigin = 'hero' | 'upgrade' | 'relic' | 'power' | 'place' | 'tree'

/** Un passif actif pendant un combat. Construit par la run (héros, arbre, reliques), le lieu ou une Aura jouée. */
export interface PassiveSource {
  id: string
  name: string
  origin: PassiveOrigin
  modifiers: Modifier[]
  triggers: Trigger[]
}

// ---------------------------------------------------------------------------
// Cartes
// ---------------------------------------------------------------------------

export interface CardDef {
  id: string
  name: string
  type: CardType
  cost: number
  rarity: Rarity
  element?: Element
  /** Carte exclusive à un héros. Absent = carte commune à tous. */
  hero?: HeroId
  /** 'enemy' : le joueur choisit un ennemi s'il y en a plusieurs. */
  target: 'enemy' | 'none'
  effects: Effect[]
  /** Éphémère : retirée pour le reste du combat une fois jouée. */
  ephemeral?: boolean
  /** Ne peut pas être jouée (malédictions, blessures). */
  unplayable?: boolean
  /** Carte Pouvoir (affichée « Aura ») : installe ce passif pour le reste du combat. */
  power?: { modifiers?: Modifier[]; triggers?: Trigger[] }
  art: ArtKey
  /** Version améliorée (forge). Les champs fournis remplacent ceux de base. */
  upgrade: CardUpgrade
  /** Texte libre, seulement si le texte généré ne suffit pas (à éviter). */
  text?: string
  /** Nœud de l'arbre qui met la carte dans les récompenses, le marchand et les événements (absent : toujours). */
  unlock?: string
}

export interface CardUpgrade {
  cost?: number
  effects?: Effect[]
  ephemeral?: boolean
  power?: { modifiers?: Modifier[]; triggers?: Trigger[] }
}

/**
 * Transformation d'une carte, donnée en direct par un nœud Héros de l'arbre (toutes les copies concernées), ou
 * inscrite dans l'instance par une ancienne amélioration de niveau (runs v1 migrées). Une seule par carte.
 */
export interface CardMod {
  id: string
  /** Suffixe affiché, ex. « embrasée ». */
  name: string
  /** Identifiants des cartes de base concernées. */
  appliesTo: string[]
  /** Illustration propre à la carte transformée (un visuel peint), à la place de celle de sa carte de base. */
  art?: ArtKey
  costDelta?: number
  element?: Element
  /** Appliqué à chaque effet 'damage' de la carte. */
  damage?: {
    amountDelta?: number
    hitsDelta?: number
    pierceDelta?: number
    lifesteal?: number
    onHit?: OnHitStatus
  }
  /** Ajouté à chaque effet 'block' de la carte. */
  blockDelta?: number
  addEffects?: Effect[]
  ephemeral?: boolean
}

export interface CardInstance {
  uid: string
  defId: string
  upgraded: boolean
  /** Identifiant d'un CardMod. */
  mod?: string
  /** Copie temporaire créée en combat (addCard) : ne rejoint pas le deck de la run. */
  temporary?: boolean
}

/** Carte effective : définition + forge + transformation appliquées. */
export interface ResolvedCard extends Omit<CardDef, 'upgrade'> {
  uid: string
  defId: string
  upgraded: boolean
  modId?: string
  modName?: string
  /** Toujours renseigné (défaut 'physique'). */
  element: Element
}

// ---------------------------------------------------------------------------
// Texte de carte généré (garantit la cohérence entre règles et affichage)
// ---------------------------------------------------------------------------

export type KeywordId = StatusId | 'ephemere' | 'armure' | 'injouable' | 'elementaire' | 'chance'

/**
 * Icône d'effet, en tête de chaque ligne d'effet (cartes, pouvoirs, passifs, reliques, lieux), choisie par l'effet
 * principal de la ligne. Une altération posée ou renforcée prend l'icône de l'altération (StatusId).
 * Les lignes d'un mot-clé seul (Éphémère, Injouable) et le texte libre n'en ont pas.
 */
export type EffectGlyph =
  | 'degats' // dégâts, bonus de dégâts (lame)
  | 'brise-armure' // bonus contre une cible qui a de l'armure (écu fendu)
  | 'armure' // armure gagnée (écu)
  | 'soin' // soin, vol de vie, soins augmentés (cœur)
  | 'perte-pv' // perte de PV directe (cœur fêlé)
  | 'pioche' // cartes piochées
  | 'mana' // mana gagné ou perdu, coût modifié (losange)
  | 'xp' // expérience (étoile)
  | 'carte' // carte ajoutée ou créée
  | 'invocation' // ennemi invoqué
  | 'elementaire' // bonus élémentaire, même bonus aux quatre éléments
  | 'feu' // bonus de dégâts d'un élément (poison : l'icône de l'altération)
  | 'glace'
  | 'foudre'
  | 'arcane'
  | 'coup-double' // chance de coup double
  | 'chance' // Chance, pari (trèfle)
  | StatusId

export interface TextPart {
  t: string
  /**
   * 'num' = valeur de base, 'up' = valeur augmentée par le contexte, 'down' = diminuée, 'kw' = mot-clé,
   * 'icon' = icône d'effet en tête de ligne : t vide (un texte brut qui joint les t n'en garde rien), glyphe dans icon.
   */
  tone?: 'num' | 'up' | 'down' | 'kw' | 'icon'
  kw?: KeywordId
  /** Avec tone 'icon' seulement. */
  icon?: EffectGlyph
}
export type TextLine = TextPart[]

// ---------------------------------------------------------------------------
// Héros
// ---------------------------------------------------------------------------

export interface HeroDef {
  id: HeroId
  name: string
  /** Spécialité en deux ou trois mots, ex. « Épée et bouclier ». */
  title: string
  maxHp: number
  art: ArtKey
  /** Teinte de la carte de portrait. */
  palette: CardPalette
  /** Identifiants de cartes (avec répétitions). */
  startingDeck: string[]
  passive: { name: string; text: string; modifiers?: Modifier[]; triggers?: Trigger[] }
  /** Chance de base, 0 à 2 (défaut 0). */
  luck?: number
  /** Pouvoirs (Content.powers) : [emplacement 1, connu au départ ; emplacement 2, débloqué par l'arbre]. */
  powers: [string, string]
}

export type CardPalette = 'creme' | 'sombre' | 'rouge' | 'cyan'

// ---------------------------------------------------------------------------
// Pouvoirs du héros (hors deck : ni carte, ni pile, REGLES §2.8)
// ---------------------------------------------------------------------------

export interface HeroPowerDef {
  id: string
  name: string
  hero: HeroId
  /** Nom d'icône du bouton (l'interface vérifie qu'il existe) : `power-<id>`. */
  glyph: string
  /** Mana, 0 à 2. */
  cost: number
  /** Délai en tours, 2 à 5 : tours du joueur avant de pouvoir resservir. */
  cooldown: number
  /** 'enemy' : le joueur choisit un ennemi s'il y en a plusieurs. */
  target: 'enemy' | 'none'
  effects: Effect[]
  /** Version améliorée (arbre) : les champs fournis remplacent ceux de base. */
  upgrade: { cost?: number; cooldown?: number; effects?: Effect[] }
}

/** Pouvoir effectif : définition + amélioration (délai de base, sans les réductions du combat). */
export interface ResolvedPower extends Omit<HeroPowerDef, 'upgrade'> {
  upgraded: boolean
}

/** Un pouvoir équipé pendant un combat. Son emplacement est son indice dans CombatState.powers (0 : emplacement 1). */
export interface PowerState {
  id: string
  upgraded: boolean
  /** Délai effectif (amélioration et CombatSetup.cooldownDelta compris, minimum RULES.minPowerCooldown). */
  cooldown: number
  /** Tours restants avant d'être prêt (0 = prêt). */
  wait: number
}

// ---------------------------------------------------------------------------
// Ennemis
// ---------------------------------------------------------------------------

export type EnemyTier = 'commun' | 'elite' | 'boss' | 'invocation'

export type IntentIcon =
  | 'attaque'
  | 'defense'
  | 'soin'
  | 'invocation'
  | 'malediction' // altération posée sur le joueur
  | 'renfort' // altération bénéfique sur soi ou ses alliés
  | 'vol' // Entrave
  | 'mystere'

export interface EnemyMove {
  id: string
  /** Nom court affiché au survol de l'intention, ex. « Coup d'os ». */
  name: string
  effects: Effect[]
  /** Poids pour le motif 'random'. Défaut 1. */
  weight?: number
  /** Si fourni, remplace les icônes déduites des effets. */
  icons?: IntentIcon[]
}

export type EnemyPattern =
  | { type: 'cycle'; order?: string[]; randomStart?: boolean }
  | { type: 'random'; maxRepeat?: number }

export interface EnemyPhase {
  /** Passe dans cette phase quand les PV tombent à X % ou moins. */
  belowHpPct: number
  moves: EnemyMove[]
  pattern: EnemyPattern
  /** Effets résolus immédiatement à l'entrée en phase (source = l'ennemi). */
  onEnter?: Effect[]
}

export interface EnemyDef {
  id: string
  name: string
  tier: EnemyTier
  hp: [number, number]
  art: ArtKey
  palette: CardPalette
  moves: EnemyMove[]
  pattern: EnemyPattern
  /** Premier coup imposé (identifiant de move). */
  firstMove?: string
  startStatuses?: Statuses
  startBlock?: number
  phases?: EnemyPhase[]
  /**
   * Si ce chef meurt, toutes les invocations meurent : le combat est gagné s'il ne reste que des invocations.
   * Les déclencheurs 'enemyDied' filtrés par notLeader (Cimetière maudit) ne relèvent pas un chef.
   */
  leader?: boolean
}

export interface EncounterDef {
  id: string
  act: 1 | 2 | 3
  kind: 'combat' | 'elite' | 'boss'
  enemies: string[]
  weight?: number
}

// ---------------------------------------------------------------------------
// Lieux, reliques, améliorations, événements, actes
// ---------------------------------------------------------------------------

export type PlaceTone = 'favorable' | 'mixte' | 'hostile'

/** Un effet de lieu : une ligne du panneau, une source du combat (`place:<id>:<i>`). */
export interface PlaceEffectDef {
  /** Ton de l'effet : couleur de son rond quand son glyphe n'en a pas. */
  tone: PlaceTone
  /** Un seul modificateur ou un seul déclencheur par effet : une ligne de panneau par effet (testé). */
  modifiers?: Modifier[]
  triggers?: Trigger[]
}

export interface PlaceDef {
  id: string
  name: string
  art: ArtKey
  acts: (1 | 2 | 3)[]
  /** Ton d'ensemble (ambiance de la table). */
  tone: PlaceTone
  /** Effets dans l'ordre : un combat de l'acte N applique les N premiers. 1 à 3. Le texte est généré (describePlace). */
  effects: PlaceEffectDef[]
}

export interface RelicDef {
  id: string
  name: string
  text: string
  art: ArtKey
  rarity: 'commune' | 'rare' | 'boss'
  modifiers?: Modifier[]
  triggers?: Trigger[]
  onPickup?: RunOutcome[]
}

/**
 * Ancienne amélioration de niveau. Plus jamais proposée (l'arbre porte tous les gains) : gardée pour les runs v1
 * migrées, dont les passifs agissent jusqu'à la fin de la run (sources `upgrade:<id>:<n>`). Ses effets immédiats
 * (PV max, mana max, or, forges, transformations) sont déjà inscrits dans la run migrée.
 */
export interface UpgradeDef {
  id: string
  name: string
  /** Une ligne courte. */
  text: string
  kind: 'cardMod' | 'passive' | 'stat'
  rarity: 'commune' | 'rare' | 'epique'
  /** Exclusive à un héros. Absent = commune à tous. */
  hero?: HeroId
  /** Transformation qu'elle donnait (déjà inscrite dans les instances d'une run migrée). */
  cardMod?: CardMod
  modifiers?: Modifier[]
  triggers?: Trigger[]
  art: ArtKey
}

export type RunOutcome =
  | { kind: 'hp'; amount: number }
  | { kind: 'maxHp'; amount: number }
  | { kind: 'gold'; amount: number }
  | { kind: 'xp'; amount: number }
  | { kind: 'maxEnergy'; amount: number }
  /** Ajoute une carte précise, ou une carte aléatoire de la rareté donnée tirée du pool du héros. */
  | { kind: 'addCard'; cardId?: string; rarity?: Exclude<Rarity, 'base'> }
  /** Ouvre la sélection d'une carte à retirer du deck. */
  | { kind: 'removeCard' }
  /** Améliore (forge) une carte : au choix, ou aléatoire. */
  | { kind: 'upgradeCard'; random?: boolean }
  | { kind: 'relic'; relicId?: string; rarity?: RelicDef['rarity'] }
  | { kind: 'fight'; encounterId: string }
  /** Pari : réussit avec pct % relevé par la Chance de la run (luckGamble), puis la liste correspondante. */
  | { kind: 'chance'; pct: number; success: RunOutcome[]; failure: RunOutcome[] }
  /** Chance permanente de la run (RunState.luck), bornée à RULES.maxLuck. */
  | { kind: 'luck'; amount: number }

/**
 * Choix d'un événement. Un choix sans issue est « Partir » (bouton discret, toujours le dernier) ; les autres sont des
 * cartes dont le gain, le prix et le risque s'écrivent depuis les issues (eventChoiceFace).
 */
export interface EventChoice {
  /** Titre court de la carte, un verbe (« Plonger »). `{pct}` y est remplacé par le pourcentage du pari. */
  label: string
  /** Illustration de la carte : la décision elle-même (absente pour « Partir »). */
  art?: ArtKey
  outcomes: RunOutcome[]
  requires?: { gold?: number; hp?: number }
  /** Réplique très courte après le choix (après la réussite, pour un pari). */
  result?: string
  /** Réplique après un pari raté. */
  failResult?: string
}

export interface EventDef {
  id: string
  title: string
  /**
   * Qui propose : un personnage rencontré (sa réplique s'écrit entre guillemets) ou un lieu (le texte le décrit).
   * Absent : un lieu.
   */
  speaker?: 'personnage' | 'lieu'
  /** La proposition, dans la bulle : une ou deux phrases courtes, un seul dilemme. */
  text: string
  art: ArtKey
  acts: (1 | 2 | 3)[]
  choices: EventChoice[]
}

export interface ActDef {
  id: 1 | 2 | 3
  name: string
  subtitle: string
  places: string[]
}

export interface Content {
  cards: Record<string, CardDef>
  cardMods: Record<string, CardMod>
  heroes: Record<HeroId, HeroDef>
  powers: Record<string, HeroPowerDef>
  enemies: Record<string, EnemyDef>
  encounters: EncounterDef[]
  places: Record<string, PlaceDef>
  relics: Record<string, RelicDef>
  /** Anciennes améliorations de niveau : runs v1 migrées seulement. */
  upgrades: Record<string, UpgradeDef>
  events: Record<string, EventDef>
  acts: ActDef[]
  /** Arbre de compétences partagé par les héros, dans l'ordre d'affichage. Absent : aucun nœud (contenus de test). */
  tree?: TreeNodeDef[]
}

// ---------------------------------------------------------------------------
// Arbre de compétences et profil du joueur (hors run)
// ---------------------------------------------------------------------------

export type TreeBranch = 'force' | 'armure' | 'chance' | 'pouvoirs' | 'heros'

/** Sorte de combat (rencontre, récompense, filtre `combatKinds` des nœuds). */
export type CombatKind = 'combat' | 'elite' | 'boss'

/** Ce que donne un nœud. Tout est relu depuis l'allocation en vigueur : rien n'est inscrit dans la run. */
export interface TreeGain {
  /** PV max en plus. */
  maxHp?: number
  /** PV max en plus par boss vaincu dans la run (Robustesse). */
  maxHpPerBoss?: number
  /** Passif de combat (une source `tree:<id>`), lu aussi hors combat pour l'XP, les soins et la Chance. */
  modifiers?: Modifier[]
  triggers?: Trigger[]
  /** Sortes de combat où modifiers, triggers et cooldownDelta agissent. Absent : toutes ; hors combat : jamais. */
  combatKinds?: CombatKind[]
  /** Transformation (CardMod.id) appliquée en direct à toutes les cartes qu'elle concerne. */
  cardMod?: string
  /** Cartes (CardDef.id) comptées comme forgées, en direct (Savoir-faire). */
  forgeCards?: string[]
  /** Emplacement 2 de pouvoir (Éveil). */
  powerSlot?: true
  /** Pouvoir amélioré : 1 (Discipline) ou 2 (Transcendance). */
  upgradePower?: 1 | 2
  /** Délais des pouvoirs (Vivacité : −1), dans CombatSetup.cooldownDelta. */
  cooldownDelta?: number
  /** Cartes proposées après une élite ou un boss (Flair : 4). */
  rewardCards?: number
  /** Cartes forgées au hasard en plus quand le repos forge (Forgeron : 1). */
  restForgeBonus?: number
  /** Or des victoires +X % (Bourse). */
  goldPct?: number
  /** Prix du marchand −X % (Marchandage). */
  shopDiscountPct?: number
  /** Cartes de plus au marchand, tirées du pool commun (Colporteur). */
  shopExtraCards?: number
}

export interface TreeNodeVersion extends TreeGain {
  name: string
  /** Une ligne, 40 caractères au plus. `{pouvoir 1}` et `{pouvoir 2}` : noms des pouvoirs du héros (nodeText). */
  text: string
  /** Nom d'icône de l'interface, ou 'pouvoir-1' / 'pouvoir-2' : le glyphe du pouvoir du héros joué. */
  glyph: string
}

export interface TreeNodeDef extends TreeNodeVersion {
  id: string
  branch: TreeBranch
  /** Rang, 1 en bas. Deux nœuds du même rang d'une branche forment une fourche (un seul des deux). */
  tier: number
  cost: number
  /** Branche Héros : la version de chaque héros remplace nom, texte, glyphe et gains de base. */
  heroes?: Record<HeroId, TreeNodeVersion>
}

/** Versement des points d'une run au profil : idempotent (creditRun), et la fin de run comptée une fois. */
export interface ProfileCredit {
  runId: string
  /** Points de la run déjà versés au profil. */
  points: number
  /** Fin de run déjà comptée dans Profile.runs. */
  closed?: true
}

/** Profil du joueur, hors run, gardé d'une run à l'autre. Clé de stockage 'cardshero.profile.v1'. */
export interface Profile {
  version: 1
  /** Points non dépensés. */
  points: number
  /** Points gagnés en tout. Invariant : points + coût des nœuds = earned. */
  earned: number
  /** Allocation : nœuds achetés, dans l'ordre d'achat. */
  nodes: string[]
  /** Versements des runs récentes (la plus récente à la fin, bornés) : une run rechargée ne reprend rien. */
  credits: ProfileCredit[]
  /** Runs terminées (victoire ou défaite). */
  runs: number
}

// ---------------------------------------------------------------------------
// État de combat
// ---------------------------------------------------------------------------

export interface Combatant {
  uid: string
  name: string
  hp: number
  maxHp: number
  block: number
  statuses: Statuses
}

export interface PlayerState extends Combatant {
  side: 'player'
  heroId: HeroId
}

export interface EnemyState extends Combatant {
  side: 'enemy'
  defId: string
  tier: EnemyTier
  alive: boolean
  leader: boolean
  /** Indice de phase actif (-1 = comportement de base). */
  phase: number
  /** Position dans le cycle de coups. */
  cursor: number
  /** Coups déjà joués (identifiants), le plus récent à la fin. */
  history: string[]
  /** Coup prévu pour sa prochaine action : c'est l'intention affichée. */
  intent: string | null
}

export type CombatPhase = 'player' | 'enemy' | 'won' | 'lost'

export interface CombatSetup {
  seed: number
  heroId: HeroId
  hp: number
  maxHp: number
  maxEnergy: number
  deck: CardInstance[]
  /** Passifs du héros, des améliorations et des reliques (le lieu est ajouté par le moteur). */
  sources: PassiveSource[]
  enemies: string[]
  placeId?: string
  kind: 'combat' | 'elite' | 'boss'
  /** Chance du héros pour ce combat, hors sources (base du héros + gains de la run). Absent : 0. */
  luck?: number
  /**
   * Pouvoirs équipés, dans l'ordre des emplacements : [emplacement 1] ou [emplacement 1, emplacement 2].
   * `upgraded` : version améliorée. Absent : aucun pouvoir.
   */
  powers?: { id: string; upgraded: boolean }[]
  /** Ajouté au délai de chaque pouvoir (négatif : plus court), jamais sous RULES.minPowerCooldown. Absent : 0. */
  cooldownDelta?: number
  /** Acte du combat : le lieu applique ses `act` premiers effets. Absent : 1. */
  act?: 1 | 2 | 3
}

export interface CombatState {
  kind: CombatSetup['kind']
  rngState: number
  /** Numéro du tour du joueur, à partir de 1. */
  turn: number
  phase: CombatPhase
  player: PlayerState
  enemies: EnemyState[]
  energy: number
  maxEnergy: number
  drawPile: CardInstance[]
  hand: CardInstance[]
  discardPile: CardInstance[]
  exhaustPile: CardInstance[]
  placeId?: string
  /** Acte du combat (le panneau du lieu en déduit ses lignes). */
  act: 1 | 2 | 3
  /** Chance de base du combat (CombatSetup.luck) ; la Chance effective ajoute les sources (combatLuck). */
  luck: number
  /** Pouvoirs équipés : indice 0 = emplacement 1, indice 1 = emplacement 2 (absent tant qu'il n'est pas débloqué). */
  powers: PowerState[]
  sources: PassiveSource[]
  /** Compteurs libres (déclencheurs everyN / limit / firstPerTurn, garde-fous). */
  counters: Record<string, number>
  /** Cartes jouées ce tour (garde-fou anti-boucle). */
  cardsPlayedThisTurn: number
  /** XP gagnée par les cartes pendant ce combat (déjà modifiée, plafonnée). */
  xpEarned: number
  /** Défaite parce que la limite de tours (RULES.maxTurns) est dépassée. */
  timedOut?: boolean
  nextUid: number
  stats: { damageDealt: number; damageTaken: number; cardsPlayed: number; turns: number }
}

export interface IntentPreview {
  moveId: string
  name: string
  icons: IntentIcon[]
  /** Dégâts par coup, tels qu'ils seront infligés au joueur (Force, Gel, Marque, lieu compris, hors armure). */
  damage?: number
  hits?: number
  block?: number
  heal?: number
  /**
   * Altérations posées. Pour une altération à l'impact (`onHit`), `stacks` est le total si tous les coups portent
   * et `perHit` les cumuls posés à chaque coup.
   */
  statuses?: { status: StatusId; stacks: number; onPlayer: boolean; perHit?: number }[]
  /** Vol de vie : PV rendus à l'ennemi si un de ses coups fait perdre des PV (bonus de soin compris). */
  lifesteal?: number
  summon?: number
}

// ---------------------------------------------------------------------------
// Événements de combat (pilotent les animations ; portent les valeurs résultantes)
// ---------------------------------------------------------------------------

export type HitKind = 'attack' | 'status' | 'thorns' | 'direct'

export type CombatEvent =
  | { t: 'turnStart'; turn: number }
  | { t: 'enemyTurn'; uid: string }
  /** lucky : la carte de plus d'un coup de chance au début du tour (REGLES §2.9). */
  | { t: 'draw'; uid: string; lucky?: true }
  /** Pouvoir utilisé (slot : indice dans CombatState.powers), après le paiement et avant ses effets. */
  | { t: 'power'; slot: number; powerId: string; targetUid?: string }
  /** Un pouvoir redevient prêt (délai écoulé au début du tour, ou effet resetPowers). */
  | { t: 'powerReady'; slot: number }
  /** Carte reprise de la défausse vers la main (effet recall). */
  | { t: 'recall'; uid: string }
  /** Pari résolu (effet gamble) : pourcentage effectif et issue. */
  | { t: 'gamble'; pct: number; won: boolean }
  | { t: 'shuffle'; count: number }
  | { t: 'discard'; uid: string }
  | { t: 'exhaust'; uid: string }
  | { t: 'play'; uid: string; defId: string; targetUid?: string; element: Element; cardType: CardType }
  | { t: 'move'; uid: string; moveId: string; icons: IntentIcon[] }
  | {
      t: 'hit'
      source: string
      target: string
      /** PV perdus. */
      amount: number
      /** Absorbé par l'armure. */
      blocked: number
      element: Element
      kind: HitKind
      crit: boolean
      dodged: boolean
      hpAfter: number
      blockAfter: number
    }
  | { t: 'block'; target: string; amount: number; blockAfter: number }
  | { t: 'heal'; target: string; amount: number; hpAfter: number }
  | { t: 'status'; target: string; status: StatusId; delta: number; total: number }
  | { t: 'energy'; delta: number; total: number }
  | { t: 'xp'; amount: number }
  | { t: 'summon'; uid: string; defId: string }
  | { t: 'death'; uid: string }
  | { t: 'trigger'; sourceId: string; name: string }
  | { t: 'phaseChange'; uid: string; phase: number }
  | { t: 'cardCreated'; uid: string; defId: string; to: 'hand' | 'discard' }
  | { t: 'intent'; uid: string; moveId: string | null }
  | { t: 'won' }
  /** reason 'turns' : limite de tours dépassée (RULES.maxTurns). */
  | { t: 'lost'; reason?: 'turns' }

export interface Step {
  state: CombatState
  events: CombatEvent[]
}

export type PlayCheck = { ok: true } | { ok: false; reason: 'phase' | 'energy' | 'unplayable' | 'target' | 'limit' }

/**
 * Refus d'un pouvoir, dans l'ordre des vérifications : 'phase' (pas le tour du joueur), 'empty' (emplacement vide),
 * 'cooldown' (délai en cours), 'energy' (mana insuffisant), 'target' (cible requise absente ou morte),
 * 'nothing' (l'effet n'aurait aucune prise : le délai n'est pas gâché).
 */
export type PowerCheck =
  | { ok: true }
  | { ok: false; reason: 'phase' | 'empty' | 'cooldown' | 'energy' | 'target' | 'nothing' }

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

export const NODE_KINDS = ['combat', 'elite', 'evenement', 'marchand', 'repos', 'tresor', 'boss'] as const
export type NodeKind = (typeof NODE_KINDS)[number]

export interface MapNode {
  id: string
  /** 0 = premier étage. Le boss est sur la dernière rangée. */
  row: number
  /** Position horizontale normalisée 0..1 (pour l'affichage). */
  x: number
  kind: NodeKind
  /** Identifiants des nœuds de la rangée suivante. */
  next: string[]
  placeId?: string
  encounterId?: string
  eventId?: string
}

export interface ActMap {
  act: 1 | 2 | 3
  rows: number
  nodes: MapNode[]
}

export type Screen =
  | 'map'
  | 'combat'
  | 'reward'
  | 'levelup'
  | 'shop'
  | 'event'
  | 'rest'
  | 'treasure'
  | 'cardSelect'
  | 'actComplete'
  | 'victory'
  | 'defeat'

export interface RewardState {
  gold: number
  xp: number
  cardChoices: string[]
  relicId?: string
  cardPicked: boolean
  /** Coup de chance : une carte de plus au choix (la dernière de cardChoices, qui porte un trèfle). */
  lucky?: boolean
}

export interface ShopState {
  /**
   * Prix tirés, sans Marchandage (prix payé et affiché : effectivePrice). lucky : la bonne affaire d'un coup de
   * chance (prix déjà divisé, trèfle).
   */
  cards: { cardId: string; price: number; sold: boolean; lucky?: boolean }[]
  relic: { relicId: string; price: number; sold: boolean } | null
  removePrice: number
  removeUsed: boolean
}

export interface CardSelectState {
  purpose: 'remove' | 'upgrade'
  /** Écran où aller après une sélection validée. */
  returnTo: Screen
  /** Écran où revenir après une annulation. */
  cancelTo: Screen
  /** Prix payé à la validation (retrait au marchand, Marchandage compris). */
  price?: number
  cancellable: boolean
  /** Forge du repos : cartes forgées au hasard en plus de la carte choisie (Forgeron). */
  forgeBonus?: number
  /** Réplique de l'événement qui a ouvert la sélection, affichée sous son titre (la sélection mène droit à la carte). */
  note?: string
}

export interface EventState {
  eventId: string
  /** Indice du choix fait, null tant qu'aucun choix. */
  chosen: number | null
  /** Texte de résultat affiché après le choix. */
  result?: string
  /** Issue du pari du choix fait (sa première issue 'chance') ; absent sans pari. */
  won?: boolean
  /** Reliques gagnées par le choix fait, montrées en cartes à côté de lui ; absent sans relique. */
  relics?: string[]
  /**
   * Cartes du deck (uid) gagnées ou forgées au hasard par le choix fait, montrées à côté de lui ; absent sans carte.
   * Une forge au choix n'y figure pas : le joueur a vu sa carte sur l'écran de sélection.
   */
  cards?: string[]
  /**
   * Combat promis par le choix fait (rencontre) : il commence quand on quitte l'événement, après avoir vu la carte
   * retournée et son résultat ; absent sans combat.
   */
  fight?: string
}

export interface RunStats {
  combatsWon: number
  elitesWon: number
  bossesWon: number
  damageDealt: number
  damageTaken: number
  cardsPlayed: number
  floorsClimbed: number
}

export interface RunState {
  version: 2
  /** Identité de la run : les points d'arbre qu'elle gagne sont versés au profil une seule fois (creditRun). */
  id: string
  seed: number
  rngState: number
  heroId: HeroId
  /**
   * Copies dérivées, recalculées par syncRun après chaque action : PV max = baseMaxHp + arbre ; PV = PV max − hpLost,
   * au moins 1 (0 sur l'écran 'defeat'). Lues partout, jamais écrites ailleurs.
   */
  hp: number
  maxHp: number
  /** PV perdus (≥ 0) : la vérité des PV, pour qu'un oubli de l'arbre soit neutre. */
  hpLost: number
  /** PV max sans l'arbre (héros, événements, reliques, anciennes améliorations). */
  baseMaxHp: number
  maxEnergy: number
  gold: number
  /** XP accumulée dans le niveau courant. */
  xp: number
  level: number
  /** Chance permanente gagnée en route (événements), 0 à RULES.maxLuck. */
  luck: number
  deck: CardInstance[]
  /** Anciennes améliorations de niveau (un identifiant par cumul) : runs v1 migrées seulement. */
  upgrades: string[]
  relics: string[]
  /** Allocation de l'arbre en vigueur dans la run (ordre de l'arbre) : tout ce que l'arbre donne en est relu. */
  tree: string[]
  /** Allocation du profil qui attend le début du prochain combat (null : aucune). */
  nextTree: string[] | null
  /** Points d'arbre gagnés dans la run (RULES.treePointsPerLevel par niveau), versés au profil par creditRun. */
  treePoints: number
  act: 1 | 2 | 3
  map: ActMap
  /** Nœud courant (null avant le premier choix de l'acte). */
  nodeId: string | null
  visited: string[]
  screen: Screen
  combat: CombatState | null
  reward: RewardState | null
  /**
   * Niveaux gagnés depuis le dernier retour à la carte (points d'arbre déjà comptés dans treePoints), montrés sur
   * l'écran où ils sont gagnés (récompense, événement) ; remis à zéro par la suite du parcours.
   */
  pendingLevelUps: number
  shop: ShopState | null
  event: EventState | null
  cardSelect: CardSelectState | null
  /** Relique proposée par un trésor. */
  treasure: { relicId: string; taken: boolean } | null
  /** Nombre de retraits déjà payés chez les marchands (prix croissant). */
  removals: number
  /** Défaite du dernier combat par la limite de tours (pour en donner la cause à l'écran de fin). */
  timedOut?: boolean
  nextUid: number
  stats: RunStats
}

export type RunAction =
  | { type: 'selectNode'; nodeId: string }
  /** L'interface pousse chaque nouvel état de combat après une étape animée. */
  | { type: 'combatUpdate'; combat: CombatState }
  /** À appeler quand combat.phase vaut 'won' ou 'lost'. */
  | { type: 'combatFinish' }
  | { type: 'pickCardReward'; cardId: string | null }
  /** Ferme l'écran 'levelup' (les points sont déjà comptés) et continue. */
  | { type: 'closeLevelUp' }
  /** Allocation du profil, appliquée au prochain combat (refusée en combat ou si elle est invalide). */
  | { type: 'setTree'; nodes: string[] }
  | { type: 'shopBuyCard'; index: number }
  | { type: 'shopBuyRelic' }
  | { type: 'shopRemoveCard' }
  | { type: 'leaveShop' }
  | { type: 'eventChoice'; index: number }
  | { type: 'eventContinue' }
  | { type: 'rest'; choice: 'heal' | 'forge' }
  | { type: 'selectCard'; uid: string }
  | { type: 'cancelCardSelect' }
  | { type: 'takeTreasure' }
  | { type: 'leaveTreasure' }
  | { type: 'nextAct' }
