// Ennemis. Une identité mécanique simple par ennemi, motifs en cycle pour rester prévisibles.
// Repères : deck de départ ≈ 15 dégâts par tour ; acte 1 ≈ 5 à 8 dégâts par ennemi et par tour.
import type { EnemyDef } from '../types'
import { block, dmg, heal, self, status, summon } from './fx'

// ---------------------------------------------------------------------------
// Acte 1
// ---------------------------------------------------------------------------

const ACT1: EnemyDef[] = [
  {
    id: 'squelette',
    name: 'Squelette',
    tier: 'commun',
    hp: [30, 34],
    art: 'squelette',
    palette: 'creme',
    moves: [
      { id: 'coup-os', name: 'Coup d’os', effects: [dmg(8)] },
      { id: 'garde-osseuse', name: 'Garde osseuse', effects: [block(6), dmg(5)] },
    ],
    pattern: { type: 'cycle', randomStart: true },
  },
  {
    // Deux entailles, puis vole une énergie.
    id: 'gobelin',
    name: 'Gobelin voleur',
    tier: 'commun',
    hp: [33, 37],
    art: 'gobelin',
    palette: 'rouge',
    moves: [
      { id: 'entaille', name: 'Entaille', effects: [dmg(7)] },
      { id: 'vol', name: 'Vol', effects: [dmg(5), status('entrave', 1)] },
    ],
    pattern: { type: 'cycle', order: ['entaille', 'entaille', 'vol'] },
  },
  {
    id: 'rat',
    name: 'Rat des cryptes',
    tier: 'commun',
    hp: [15, 18],
    art: 'rat',
    palette: 'sombre',
    moves: [
      { id: 'morsure', name: 'Morsure', effects: [dmg(6)] },
      { id: 'furie', name: 'Furie', effects: [dmg(3, { hits: 2 })] },
    ],
    pattern: { type: 'cycle', randomStart: true },
  },
  {
    // Commence par se renforcer : à tuer vite.
    id: 'cultiste',
    name: 'Cultiste',
    tier: 'commun',
    hp: [56, 60],
    art: 'cultiste',
    palette: 'rouge',
    moves: [
      { id: 'incantation', name: 'Incantation', effects: [self('force', 3)] },
      { id: 'frappe', name: 'Frappe rituelle', effects: [dmg(6)] },
    ],
    pattern: { type: 'cycle', order: ['incantation', 'frappe', 'frappe', 'frappe'] },
  },
  // Élites
  {
    // Une action sur deux le couvre d'armure : la Lance et le perce-armure brillent ici.
    id: 'chevalier',
    name: 'Chevalier déchu',
    tier: 'elite',
    hp: [92, 98],
    art: 'chevalier',
    palette: 'sombre',
    startBlock: 8,
    moves: [
      { id: 'taille', name: 'Taille', effects: [dmg(13)] },
      { id: 'rempart', name: 'Rempart', effects: [block(12), dmg(7)] },
      { id: 'fente', name: 'Fente', effects: [dmg(7, { hits: 2 })] },
    ],
    pattern: { type: 'cycle', order: ['taille', 'rempart', 'fente', 'rempart'] },
  },
  {
    id: 'loup',
    name: 'Loup alpha',
    tier: 'elite',
    hp: [92, 98],
    art: 'loup',
    palette: 'sombre',
    moves: [
      { id: 'lacerer', name: 'Lacérer', effects: [dmg(5, { hits: 2, onHit: { status: 'saignement', stacks: 1 } })] },
      { id: 'morsure', name: 'Morsure', effects: [dmg(12)] },
      { id: 'hurlement', name: 'Hurlement', effects: [self('force', 2), block(8)] },
    ],
    pattern: { type: 'cycle', order: ['lacerer', 'morsure', 'hurlement'] },
  },
  // Boss
  {
    // Rythme fixe : relève un mort (3 squelettes au plus, RULES.maxSummons), draine, maudit, draine.
    // Le tuer emporte ses squelettes ; le vol de vie reste modéré pour qu'il ne bloque jamais un combat.
    // Premier mur du débutant : un seul squelette par invocation, pour qu'un joueur qui les tue d'abord avance quand même.
    id: 'necromancien',
    name: 'Nécromancien',
    tier: 'boss',
    leader: true,
    hp: [150, 158],
    art: 'necromancien',
    palette: 'cyan',
    moves: [
      { id: 'invocation', name: 'Relever les morts', effects: [summon('squelette-invoque', 1)] },
      { id: 'drain', name: 'Drain', effects: [dmg(11, { lifesteal: 4 })] },
      { id: 'malediction', name: 'Malédiction', effects: [dmg(7), status('gel', 1)] },
    ],
    pattern: { type: 'cycle', order: ['invocation', 'drain', 'malediction', 'drain'] },
  },
]

// ---------------------------------------------------------------------------
// Acte 2
// ---------------------------------------------------------------------------

const ACT2: EnemyDef[] = [
  {
    // Esquive une action sur deux : les coups multiples la dissipent.
    id: 'spectre',
    name: 'Spectre',
    tier: 'commun',
    hp: [36, 40],
    art: 'spectre',
    palette: 'cyan',
    startStatuses: { esquive: 1 },
    moves: [
      { id: 'frisson', name: 'Frisson', effects: [dmg(10)] },
      { id: 'evanescence', name: 'Évanescence', effects: [self('esquive', 2), dmg(6)] },
    ],
    pattern: { type: 'cycle', order: ['frisson', 'evanescence'] },
  },
  {
    id: 'araignee',
    name: 'Araignée',
    tier: 'commun',
    hp: [38, 41],
    art: 'araignee',
    palette: 'sombre',
    moves: [
      { id: 'crochets', name: 'Crochets', effects: [dmg(6, { onHit: { status: 'poison', stacks: 2 } })] },
      { id: 'morsure', name: 'Morsure', effects: [dmg(10)] },
      { id: 'toile', name: 'Toile', effects: [status('gel', 2), block(8)] },
    ],
    pattern: { type: 'cycle', order: ['crochets', 'morsure', 'toile'] },
  },
  {
    id: 'goule',
    name: 'Goule',
    tier: 'commun',
    hp: [45, 49],
    art: 'goule',
    palette: 'rouge',
    moves: [
      { id: 'griffes', name: 'Griffes', effects: [dmg(5, { hits: 2, onHit: { status: 'saignement', stacks: 1 } })] },
      { id: 'devorer', name: 'Dévorer', effects: [dmg(10, { lifesteal: 5 })] },
    ],
    pattern: { type: 'cycle', order: ['griffes', 'devorer'] },
  },
  {
    // Lente : une action sur deux se pétrifie, l'autre écrase.
    id: 'gargouille',
    name: 'Gargouille',
    tier: 'commun',
    hp: [49, 52],
    art: 'gargouille',
    palette: 'sombre',
    startBlock: 14,
    moves: [
      { id: 'petrification', name: 'Pétrification', effects: [block(16), self('force', 1)] },
      { id: 'ecrasement', name: 'Écrasement', effects: [dmg(16)] },
    ],
    pattern: { type: 'cycle', order: ['petrification', 'ecrasement'] },
  },
  // Élites
  {
    id: 'vampire',
    name: 'Seigneur vampire',
    tier: 'elite',
    hp: [172, 182],
    art: 'vampire',
    palette: 'rouge',
    moves: [
      { id: 'morsure', name: 'Morsure', effects: [dmg(15, { lifesteal: 8 })] },
      { id: 'nuee', name: 'Nuée', effects: [dmg(5, { hits: 3 })] },
      { id: 'festin', name: 'Festin', effects: [heal(18), self('force', 2)] },
    ],
    pattern: { type: 'cycle', order: ['morsure', 'nuee', 'festin'] },
  },
  {
    id: 'sorciere',
    name: 'Sorcière des tourbes',
    tier: 'elite',
    hp: [185, 195],
    art: 'sorciere',
    palette: 'cyan',
    moves: [
      { id: 'malefice', name: 'Maléfice', effects: [status('poison', 5)] },
      { id: 'eclat', name: 'Éclat', effects: [dmg(13)] },
      { id: 'entraves', name: 'Entraves', effects: [dmg(8), status('entrave', 1)] },
    ],
    pattern: { type: 'cycle', order: ['malefice', 'eclat', 'entraves', 'eclat'] },
  },
  // Boss : chaque tête vivante renforce la morsure ; une tête repousse toutes les 3 actions.
  // Les Écailles frappent aussi : sans cela, l'Hydre seule n'attaquait qu'une action sur trois.
  // 202 à 212 PV, têtes 22 à 26 (vague 5) : sans les anciennes améliorations, elle arrêtait une première run sur
  // trois, et l'Ombre, qui frappe une cible à la fois, une sur deux.
  {
    id: 'hydre',
    name: 'Hydre ancienne',
    tier: 'boss',
    leader: true,
    hp: [202, 212],
    art: 'hydre',
    palette: 'sombre',
    moves: [
      { id: 'morsure', name: 'Morsure', effects: [dmg(9, { scalePerAlly: 3 })] },
      { id: 'ecailles', name: 'Écailles', effects: [block(12), dmg(8)] },
      { id: 'repousse-feu', name: 'Repousse', effects: [summon('tete-feu')] },
      { id: 'repousse-glace', name: 'Repousse', effects: [summon('tete-glace')] },
      { id: 'repousse-venin', name: 'Repousse', effects: [summon('tete-venin')] },
    ],
    pattern: {
      type: 'cycle',
      order: [
        'morsure',
        'ecailles',
        'repousse-feu',
        'morsure',
        'ecailles',
        'repousse-glace',
        'morsure',
        'ecailles',
        'repousse-venin',
      ],
    },
  },
  {
    id: 'tete-feu',
    name: 'Tête de feu',
    tier: 'invocation',
    hp: [22, 26],
    art: 'tete-hydre',
    palette: 'rouge',
    moves: [
      { id: 'souffle', name: 'Souffle ardent', effects: [dmg(3, { element: 'feu', onHit: { status: 'brulure', stacks: 3 } })] },
      { id: 'crocs', name: 'Crocs', effects: [dmg(7)] },
    ],
    pattern: { type: 'cycle', order: ['souffle', 'crocs'] },
  },
  {
    id: 'tete-glace',
    name: 'Tête de glace',
    tier: 'invocation',
    hp: [22, 26],
    art: 'tete-hydre',
    palette: 'cyan',
    moves: [
      { id: 'souffle', name: 'Souffle gelé', effects: [dmg(3, { element: 'glace' }), status('gel', 1)] },
      { id: 'crocs', name: 'Crocs', effects: [dmg(7)] },
    ],
    pattern: { type: 'cycle', order: ['crocs', 'souffle'] },
  },
  {
    id: 'tete-venin',
    name: 'Tête de venin',
    tier: 'invocation',
    hp: [22, 26],
    art: 'tete-hydre',
    palette: 'sombre',
    moves: [
      { id: 'crachat', name: 'Crachat', effects: [dmg(3, { element: 'poison', onHit: { status: 'poison', stacks: 2 } })] },
      { id: 'crocs', name: 'Crocs', effects: [dmg(7)] },
    ],
    pattern: { type: 'cycle', order: ['crachat', 'crocs'] },
  },
]

// ---------------------------------------------------------------------------
// Acte 3
// ---------------------------------------------------------------------------

// Communs : PV −15 % et dégâts −40 % depuis la vague 5 (sans les anciennes améliorations, ils coûtaient 19 PV par
// combat à une première run). Le joueur arrive au Souverain avec ses PV : c'est le boss qui décide de la run.
const ACT3: EnemyDef[] = [
  {
    id: 'demon',
    name: 'Démon',
    tier: 'commun',
    hp: [75, 81],
    art: 'demon',
    palette: 'rouge',
    moves: [
      { id: 'flammes', name: 'Flammes', effects: [dmg(5, { element: 'feu', onHit: { status: 'brulure', stacks: 3 } })] },
      { id: 'griffes', name: 'Griffes', effects: [dmg(4, { hits: 2 })] },
      { id: 'rugissement', name: 'Rugissement', effects: [self('force', 2), block(10)] },
    ],
    pattern: { type: 'cycle', order: ['flammes', 'griffes', 'rugissement'] },
  },
  {
    // Le Séisme est annoncé : c'est le tour pour se protéger.
    id: 'golem',
    name: 'Golem de cendres',
    tier: 'commun',
    hp: [105, 111],
    art: 'golem',
    palette: 'sombre',
    startBlock: 12,
    moves: [
      { id: 'poing', name: 'Poing de pierre', effects: [dmg(8)] },
      { id: 'carapace', name: 'Carapace', effects: [block(18)] },
      { id: 'seisme', name: 'Séisme', effects: [dmg(14)] },
    ],
    pattern: { type: 'cycle', order: ['poing', 'carapace', 'seisme'] },
  },
  {
    id: 'squelette-ancien',
    name: 'Squelette ancien',
    tier: 'commun',
    hp: [64, 67],
    art: 'squelette',
    palette: 'creme',
    // −33 % seulement : il frappe encore autant que le Squelette de l'acte 1.
    moves: [
      { id: 'coup-os', name: 'Coup d’os', effects: [dmg(8)] },
      { id: 'garde-osseuse', name: 'Garde osseuse', effects: [block(10), dmg(5)] },
    ],
    pattern: { type: 'cycle', randomStart: true },
  },
  {
    id: 'fanatique',
    name: 'Fanatique',
    tier: 'commun',
    hp: [69, 73],
    art: 'cultiste',
    palette: 'rouge',
    moves: [
      { id: 'incantation', name: 'Incantation', effects: [self('force', 3)] },
      { id: 'frappe', name: 'Frappe rituelle', effects: [dmg(3, { hits: 2 })] },
    ],
    pattern: { type: 'cycle', order: ['incantation', 'frappe', 'frappe', 'frappe'] },
  },
  // Élites
  {
    // Entrave juste avant la Décapitation : il faut garder de l'armure en main.
    id: 'bourreau',
    name: 'Bourreau',
    tier: 'elite',
    hp: [275, 285],
    art: 'bourreau',
    palette: 'sombre',
    moves: [
      { id: 'taille', name: 'Taille', effects: [dmg(12)] },
      { id: 'chaines', name: 'Chaînes', effects: [dmg(8), status('entrave', 1)] },
      { id: 'decapitation', name: 'Décapitation', effects: [dmg(27)] },
    ],
    pattern: { type: 'cycle', order: ['taille', 'chaines', 'decapitation'] },
  },
  {
    id: 'reine-araignee',
    name: 'Reine des toiles',
    tier: 'elite',
    leader: true,
    hp: [230, 240],
    art: 'araignee',
    palette: 'rouge',
    moves: [
      { id: 'ponte', name: 'Ponte', effects: [summon('araignon', 2)] },
      { id: 'morsure', name: 'Morsure', effects: [dmg(14, { onHit: { status: 'poison', stacks: 2 } })] },
      { id: 'toile', name: 'Toile', effects: [status('gel', 2), block(12)] },
    ],
    pattern: { type: 'cycle', order: ['ponte', 'morsure', 'toile', 'morsure'] },
  },
  {
    id: 'araignon',
    name: 'Araignon',
    tier: 'invocation',
    hp: [12, 14],
    art: 'araignee',
    palette: 'sombre',
    moves: [{ id: 'piqure', name: 'Piqûre', effects: [dmg(3, { onHit: { status: 'poison', stacks: 1 } })] }],
    pattern: { type: 'cycle' },
  },
  // Boss final : sous 50 % de PV, appelle sa garde et frappe plus fort. 365 à 383 PV et Force 2 en phase 2 (vague 5) :
  // il décide de la run, et sa phase 2 (gardes, Force) reste la menace d'un arbre complet dans les combats longs.
  {
    id: 'souverain',
    name: 'Le Souverain damné',
    tier: 'boss',
    leader: true,
    hp: [365, 383],
    art: 'souverain',
    palette: 'sombre',
    moves: [
      { id: 'jugement', name: 'Jugement', effects: [dmg(15)] },
      { id: 'chatiment', name: 'Châtiment', effects: [dmg(5, { hits: 3 })] },
      { id: 'decret', name: 'Décret', effects: [block(20), status('entrave', 1)] },
    ],
    pattern: { type: 'cycle', order: ['jugement', 'chatiment', 'decret'] },
    phases: [
      {
        belowHpPct: 50,
        onEnter: [summon('garde-damne', 2), self('force', 2)],
        moves: [
          { id: 'execution', name: 'Exécution', effects: [dmg(16)] },
          { id: 'tempete', name: 'Tempête d’acier', effects: [dmg(4, { hits: 3 })] },
          { id: 'ordre', name: 'Ordre royal', effects: [block(10, 'allAllies'), status('force', 1, 'allAllies')] },
        ],
        pattern: { type: 'cycle', order: ['execution', 'tempete', 'ordre'] },
      },
    ],
  },
  {
    id: 'garde-damne',
    name: 'Garde damné',
    tier: 'invocation',
    hp: [34, 38],
    art: 'chevalier',
    palette: 'sombre',
    moves: [
      { id: 'hallebarde', name: 'Hallebarde', effects: [dmg(7)] },
      { id: 'protection', name: 'Protection', effects: [block(6, 'allAllies')] },
    ],
    pattern: { type: 'cycle', randomStart: true },
  },
]

// Invocation de l'acte 1 (Nécromancien, Cimetière maudit).
const SUMMONS: EnemyDef[] = [
  {
    id: 'squelette-invoque',
    name: 'Squelette',
    tier: 'invocation',
    hp: [11, 13],
    art: 'squelette-invoque',
    palette: 'creme',
    moves: [
      { id: 'coup-os', name: 'Coup d’os', effects: [dmg(5)] },
      { id: 'garde-osseuse', name: 'Garde osseuse', effects: [block(4), dmg(3)] },
    ],
    pattern: { type: 'cycle', randomStart: true },
  },
]

export const ENEMY_LIST: EnemyDef[] = [...ACT1, ...ACT2, ...ACT3, ...SUMMONS]

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(ENEMY_LIST.map((e) => [e.id, e]))
