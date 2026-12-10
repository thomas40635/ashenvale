// Arbre de compétences (docs/CONCEPTION-ASHENVALE.md §4) : un seul arbre pour les quatre héros, gardé dans le profil
// du joueur d'une run à l'autre. Quatre branches communes (Force, Armure, Chance, Pouvoirs) et une branche Héros dont
// chaque nœud a une version par héros. Un rang qui a deux nœuds est une fourche : un seul des deux à la fois.
// Coûts croissants avec le rang, réglés sur les campagnes du simulateur (docs/EQUILIBRAGE.md) : 1 au rang 1, jusqu'à 11
// au rang 6 ; branche Héros 1, 8, 9 et 11. Arbre complet (un nœud par rang) : 153 points, une trentaine de runs. Tout
// est relu depuis l'allocation en vigueur (src/game/run/tree.ts) : aucun nœud ne donne d'or, de carte ni de forge à
// l'achat (un oubli rejouerait le gain), aucun ne copie une relique ni un pouvoir de héros.
import { RULES } from '../config'
import type { HeroId, TreeNodeDef, TreeNodeVersion } from '../types'
import { block, dmg, draw, energy, heal, self, status } from './fx'

// ---------------------------------------------------------------------------
// Force : frapper plus fort, sans Force qui grandit
// ---------------------------------------------------------------------------

const FORCE: TreeNodeDef[] = [
  {
    // Un cumul de l'ancienne amélioration Affûtage (trois au plus) : un rang 1 vaut une ancienne amélioration.
    id: 'force-affutage',
    branch: 'force',
    tier: 1,
    cost: 1,
    name: 'Affûtage',
    text: '+1 dégât par coup',
    glyph: 'effect-degats',
    modifiers: [{ kind: 'damageBonus', amount: 1 }],
  },
  {
    id: 'force-armurerie',
    branch: 'force',
    tier: 2,
    cost: 2,
    name: 'Armurerie',
    text: 'Débloque Échauffement et Coup de bélier',
    glyph: 'effect-carte',
  },
  {
    // Rage 1 et non 2 : l'arbre complet gagnait plus de 90 % des runs (docs/EQUILIBRAGE.md).
    id: 'force-rage',
    branch: 'force',
    tier: 3,
    cost: 3,
    name: 'Premier sang',
    text: 'Début de combat : Rage 1',
    glyph: 'effect-rage',
    triggers: [{ on: 'combatStart', effects: [self('rage', 1)] }],
  },
  {
    // Ancienne amélioration Prédateur (+3 → +1) ; absorbe l'ancien nœud Achèvement.
    id: 'force-predateur',
    branch: 'force',
    tier: 4,
    cost: 4,
    name: 'Prédateur',
    text: 'Cible à 50 % PV ou moins : +1 dégât',
    glyph: 'effect-perte-pv',
    modifiers: [{ kind: 'damageBonus', amount: 1, vsTargetHpBelowPct: 50 }],
  },
  {
    id: 'force-berserker',
    branch: 'force',
    tier: 4,
    cost: 4,
    name: 'Berserker',
    text: 'Tes PV à 50 % ou moins : +2 dégâts',
    glyph: 'coeur',
    modifiers: [{ kind: 'damageBonus', amount: 2, whenSelfHpBelowPct: 50 }],
  },
  {
    // Coup double et non Chance : la Chance ne touche jamais un nombre de dégâts (document §1.1).
    id: 'force-coups',
    branch: 'force',
    tier: 5,
    cost: 5,
    name: 'Coups redoublés',
    text: 'Coup double +3 %',
    glyph: 'effect-coup-double',
    modifiers: [{ kind: 'critChance', pct: 3 }],
  },
  {
    id: 'force-rancune',
    branch: 'force',
    tier: 5,
    cost: 5,
    name: 'Rancune',
    text: 'Coup subi : 3 dégâts au hasard',
    glyph: 'effect-epines',
    triggers: [{ on: 'playerHit', effects: [dmg(3, { target: 'randomEnemy' })] }],
  },
  {
    id: 'force-geants',
    branch: 'force',
    tier: 6,
    cost: 11,
    name: 'Tueur de géants',
    text: 'Combats de boss : +1 dégât par coup',
    glyph: 'node-boss',
    combatKinds: ['boss'],
    modifiers: [{ kind: 'damageBonus', amount: 1 }],
  },
  {
    // Ne grandit pas : la Rage part avec la prochaine Attaque, et les invocations ne comptent pas.
    id: 'force-vaincre',
    branch: 'force',
    tier: 6,
    cost: 11,
    name: 'Rage de vaincre',
    text: 'Ennemi vaincu : Rage 2',
    glyph: 'node-elite',
    triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [self('rage', 2)] }],
  },
]

// ---------------------------------------------------------------------------
// Armure : durer
// ---------------------------------------------------------------------------

const ARMURE: TreeNodeDef[] = [
  {
    // Les PV sont la monnaie du bot (1 PV max ≈ 1,6 point de victoire) : premier levier si la première run est dure.
    id: 'armure-peau',
    branch: 'armure',
    tier: 1,
    cost: 1,
    name: 'Peau dure',
    text: '+6 PV max',
    glyph: 'coeur',
    maxHp: 6,
  },
  {
    id: 'armure-fonderie',
    branch: 'armure',
    tier: 2,
    cost: 2,
    name: 'Fonderie',
    text: 'Débloque Garde de fer et Cuirasse',
    glyph: 'effect-carte',
  },
  {
    // Absorbe l'ancienne amélioration Aiguisage : une forge à l'achat se rejouerait à chaque oubli.
    id: 'armure-forgeron',
    branch: 'armure',
    tier: 3,
    cost: 6,
    name: 'Forgeron',
    text: 'Repos : forge 1 carte de plus au hasard',
    glyph: 'node-repos',
    restForgeBonus: 1,
  },
  {
    // L'armure est remise à zéro au début du tour : le bonus passe par turnStart. 2 et non 4 : elle servait dans chaque
    // combat de chaque run, et l'arbre complet dépassait 90 % de victoires.
    id: 'armure-forteresse',
    branch: 'armure',
    tier: 4,
    cost: 7,
    name: 'Forteresse',
    text: 'Premier tour : 2 armure',
    glyph: 'effect-armure',
    triggers: [{ on: 'turnStart', limit: 1, effects: [block(2)] }],
  },
  {
    id: 'armure-alchimiste',
    branch: 'armure',
    tier: 4,
    cost: 7,
    name: 'Alchimiste',
    text: 'Soins reçus +50 %',
    glyph: 'intent-soin',
    modifiers: [{ kind: 'healPct', pct: 50 }],
  },
  {
    // Les invocations ne comptent pas : pas de soin infini contre un invocateur.
    id: 'armure-vampire',
    branch: 'armure',
    tier: 5,
    cost: 8,
    name: 'Vampire',
    text: 'Ennemi vaincu : soigne 3',
    glyph: 'node-elite',
    triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [heal(3)] }],
  },
  {
    id: 'armure-constitution',
    branch: 'armure',
    tier: 5,
    cost: 8,
    name: 'Constitution',
    text: '+1 PV max',
    glyph: 'coeur',
    maxHp: 1,
  },
  {
    // Boss vaincus de la run, lus en direct : achetée après deux boss, +2 PV max dès le combat suivant.
    id: 'armure-robustesse',
    branch: 'armure',
    tier: 6,
    cost: 11,
    name: 'Robustesse',
    text: '+1 PV max par boss vaincu',
    glyph: 'node-boss',
    maxHpPerBoss: 1,
  },
  {
    id: 'armure-vigilance',
    branch: 'armure',
    tier: 6,
    cost: 11,
    name: 'Vigilance',
    text: 'Combats de boss : 6 armure au tour 1',
    glyph: 'effect-armure',
    combatKinds: ['boss'],
    triggers: [{ on: 'turnStart', limit: 1, effects: [block(6)] }],
  },
]

// ---------------------------------------------------------------------------
// Chance : mieux piocher, mieux choisir, mieux s'enrichir
// ---------------------------------------------------------------------------

const CHANCE: TreeNodeDef[] = [
  {
    id: 'chance-trefle',
    branch: 'chance',
    tier: 1,
    cost: 1,
    name: 'Trèfle',
    text: 'Chance +1',
    glyph: 'effect-chance',
    modifiers: [{ kind: 'luck', amount: 1 }],
  },
  {
    id: 'chance-erudit',
    branch: 'chance',
    tier: 2,
    cost: 3,
    name: 'Érudit',
    text: 'XP +25 %',
    glyph: 'effect-xp',
    modifiers: [{ kind: 'xpPct', pct: 25, source: 'all' }],
  },
  {
    // Remplace l'ancienne amélioration Pécule (+60 or à l'achat, qu'un oubli rejouerait) : un gain lu à chaque victoire.
    id: 'chance-bourse',
    branch: 'chance',
    tier: 2,
    cost: 3,
    name: 'Bourse',
    text: 'Or des victoires +25 %',
    glyph: 'or',
    goldPct: 25,
  },
  {
    id: 'chance-tripot',
    branch: 'chance',
    tier: 3,
    cost: 6,
    name: 'Tripot',
    text: 'Débloque Bonne pioche et Coup de dés',
    glyph: 'effect-carte',
  },
  {
    id: 'chance-colporteur',
    branch: 'chance',
    tier: 3,
    cost: 6,
    name: 'Colporteur',
    text: 'Marchand : 1 carte de plus',
    glyph: 'deck',
    shopExtraCards: 1,
  },
  {
    id: 'chance-fer',
    branch: 'chance',
    tier: 4,
    cost: 7,
    name: 'Fer à cheval',
    text: 'Chance +2',
    glyph: 'effect-chance',
    modifiers: [{ kind: 'luck', amount: 2 }],
  },
  {
    // Jamais plus de 4 cartes : avec Flair, aucun coup de chance n'en ajoute une 5e.
    id: 'chance-flair',
    branch: 'chance',
    tier: 5,
    cost: 9,
    name: 'Flair',
    text: 'Élites et boss : 4 cartes au choix',
    glyph: 'node-tresor',
    rewardCards: 4,
  },
  {
    id: 'chance-tacticien',
    branch: 'chance',
    tier: 5,
    cost: 9,
    name: 'Tacticien',
    text: 'Élites et boss : Pioche 2 au tour 1',
    glyph: 'effect-pioche',
    combatKinds: ['elite', 'boss'],
    triggers: [{ on: 'turnStart', limit: 1, effects: [draw(2)] }],
  },
  {
    id: 'chance-fortune',
    branch: 'chance',
    tier: 6,
    cost: 11,
    name: 'Fortune',
    text: 'Chance +2',
    glyph: 'effect-chance',
    modifiers: [{ kind: 'luck', amount: 2 }],
  },
  {
    // Cartes, relique et retrait ; arrondi au plus proche. Lu au moment de l'achat, avec l'allocation en vigueur.
    id: 'chance-marchandage',
    branch: 'chance',
    tier: 6,
    cost: 11,
    name: 'Marchandage',
    text: 'Marchand : prix −20 %',
    glyph: 'node-marchand',
    shopDiscountPct: 20,
  },
]

// ---------------------------------------------------------------------------
// Pouvoirs : le second emplacement et la maîtrise des pouvoirs du héros joué
// ---------------------------------------------------------------------------

const POUVOIRS: TreeNodeDef[] = [
  {
    id: 'pouvoirs-eveil',
    branch: 'pouvoirs',
    tier: 1,
    cost: 1,
    name: 'Éveil',
    text: 'Débloque {pouvoir 2}',
    glyph: 'pouvoir-2',
    powerSlot: true,
  },
  {
    id: 'pouvoirs-discipline',
    branch: 'pouvoirs',
    tier: 2,
    cost: 3,
    name: 'Discipline',
    text: 'Améliore {pouvoir 1}',
    glyph: 'pouvoir-1',
    upgradePower: 1,
  },
  {
    id: 'pouvoirs-transcendance',
    branch: 'pouvoirs',
    tier: 3,
    cost: 6,
    name: 'Transcendance',
    text: 'Améliore {pouvoir 2}',
    glyph: 'pouvoir-2',
    upgradePower: 2,
  },
  {
    // Absorbe l'ancienne amélioration Adrénaline, réservée aux boss : +1 mana au premier tour de chaque combat
    // faisait partie de la version de l'arbre qui gagnait toutes ses runs.
    id: 'pouvoirs-ferveur',
    branch: 'pouvoirs',
    tier: 4,
    cost: 7,
    name: 'Ferveur',
    text: 'Combats de boss : +1 mana au tour 1',
    glyph: 'effect-mana',
    combatKinds: ['boss'],
    triggers: [{ on: 'turnStart', limit: 1, effects: [energy(1)] }],
  },
  {
    // Jamais sous RULES.minPowerCooldown : le moteur applique le plancher.
    id: 'pouvoirs-vivacite',
    branch: 'pouvoirs',
    tier: 4,
    cost: 7,
    name: 'Vivacité',
    text: 'Combats de boss : délais −1',
    glyph: 'node-boss',
    combatKinds: ['boss'],
    cooldownDelta: -1,
  },
  {
    // Combats de boss seulement : dans tous les combats, l'arbre complet dépassait 90 % de victoires.
    id: 'pouvoirs-resurgence',
    branch: 'pouvoirs',
    tier: 5,
    cost: 9,
    name: 'Résurgence',
    text: 'Boss : 1er ennemi vaincu, pouvoirs prêts',
    glyph: 'pouvoir-1',
    combatKinds: ['boss'],
    triggers: [{ on: 'enemyDied', filter: { notSummon: true }, limit: 1, effects: [{ kind: 'resetPowers' }] }],
  },
]

// ---------------------------------------------------------------------------
// Héros : une version par héros, l'achat est commun (un nœud Héros acheté sert aux quatre)
// ---------------------------------------------------------------------------

type Versions = Record<HeroId, TreeNodeVersion>

/** Rang 1, la transformation (fourche : une carte n'a qu'une transformation). Côté A. */
const ARME_A: Versions = {
  sentinelle: { name: 'Lame embrasée', text: 'Épées : +3 dégâts, feu, Brûlure 1', glyph: 'effect-feu', cardMod: 'embrasee' },
  ombre: { name: 'Lame de givre', text: 'Dagues : glace, Gel 1 par coup', glyph: 'effect-gel', cardMod: 'de-givre' },
  traqueuse: { name: 'Tir incendiaire', text: 'Tirs : feu, Brûlure 2 par coup', glyph: 'effect-feu', cardMod: 'incendiaire' },
  heretique: { name: 'Projectile instable', text: 'Projectiles : foudre, −1 dégât, +1 coup', glyph: 'effect-foudre', cardMod: 'instable' },
}

/** Rang 1, côté B. */
const ARME_B: Versions = {
  sentinelle: {
    name: 'Lame vampirique',
    text: `Épées : vol de vie 2 (${RULES.maxLifestealPerCombat} PV par combat)`,
    glyph: 'intent-soin',
    cardMod: 'vampirique',
  },
  ombre: { name: 'Dague venimeuse', text: 'Dagues : poison, Poison 2', glyph: 'effect-poison', cardMod: 'venimeuse' },
  traqueuse: { name: 'Tir barbelé', text: 'Tirs : Saignement 1 par coup', glyph: 'effect-saignement', cardMod: 'barbele' },
  heretique: { name: 'Égide gelée', text: 'Égides : glace, Gel 1 à tous les ennemis', glyph: 'effect-gel', cardMod: 'gelee' },
}

/**
 * Rang 2, le talent qui va avec la transformation A. Toxines n'est pas ici : avec la Dague venimeuse, chaque coup de
 * Dague posait 2 Poison et l'Ombre gagnait 94 % des runs à 20 points (document §4.3).
 */
const TALENT: Versions = {
  // Seul nœud qui agit à chaque tour : ses Épines ne servent que si l'ennemi frappe.
  sentinelle: {
    name: 'Riposte',
    text: 'Début de tour : Épines 2',
    glyph: 'effect-epines',
    triggers: [{ on: 'turnStart', effects: [self('epines', 2)] }],
  },
  ombre: {
    name: 'Hémorragie',
    text: 'Saignement : +1 cumul par application',
    glyph: 'effect-saignement',
    modifiers: [{ kind: 'statusBonus', status: 'saignement', amount: 1 }],
  },
  traqueuse: {
    name: 'Pisteuse',
    text: 'Premier tour : Marque 3 à tous',
    glyph: 'effect-marque',
    triggers: [{ on: 'turnStart', limit: 1, effects: [status('marque', 3, 'allEnemies')] }],
  },
  // Sans condition d'élément : c'est le joueur qui le choisit (Projectile instable, Éclair, Étincelle, Orage). +1 et non
  // +2 : sur les deux coups des quatre Projectiles instables, il valait à lui seul 28 points de victoire.
  heretique: {
    name: 'Conducteur',
    text: 'Dégâts de foudre +1',
    glyph: 'effect-foudre',
    modifiers: [{ kind: 'damageBonus', amount: 1, element: 'foudre' }],
  },
}

/** Rang 3, côté A : la défense. */
const GARDE: Versions = {
  sentinelle: { name: 'Bouclier épineux', text: 'Boucliers : + Épines 2', glyph: 'effect-armure', cardMod: 'epineux' },
  ombre: {
    name: 'Insaisissable',
    text: 'Premier tour : Esquive 2',
    glyph: 'effect-esquive',
    triggers: [{ on: 'turnStart', limit: 1, effects: [self('esquive', 2)] }],
  },
  traqueuse: {
    name: 'Ronces',
    text: 'Épines : +2 cumuls par application',
    glyph: 'effect-epines',
    modifiers: [{ kind: 'statusBonus', status: 'epines', amount: 2 }],
  },
  heretique: {
    name: 'Hiver éternel',
    text: 'Gel : +1 cumul par application',
    glyph: 'effect-gel',
    modifiers: [{ kind: 'statusBonus', status: 'gel', amount: 1 }],
  },
}

/** Rang 3, côté B : l'amplification. */
const MAITRISE: Versions = {
  sentinelle: {
    name: 'Colosse',
    text: 'Début de combat : Force 1',
    glyph: 'effect-force',
    triggers: [{ on: 'combatStart', effects: [self('force', 1)] }],
  },
  ombre: {
    name: 'Toxines',
    text: 'Poison : +1 cumul par application',
    glyph: 'effect-poison',
    modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 1 }],
  },
  traqueuse: {
    name: 'Traque',
    text: 'Marque : +1 cumul par application',
    glyph: 'effect-marque',
    modifiers: [{ kind: 'statusBonus', status: 'marque', amount: 1 }],
  },
  heretique: {
    name: 'Pyromane',
    text: 'Brûlure : +1 cumul par application',
    glyph: 'effect-brulure',
    modifiers: [{ kind: 'statusBonus', status: 'brulure', amount: 1 }],
  },
}

/**
 * Rang 4 : une carte « signature » du deck de départ compte comme forgée (remplace Aiguisage). Une et non deux : avec
 * le reste de l'arbre complet, la seconde le faisait passer au-dessus de 90 % de victoires.
 */
const SAVOIR: Versions = {
  sentinelle: { name: 'Savoir-faire', text: 'Rage forgée', glyph: 'node-repos', forgeCards: ['rage'] },
  ombre: { name: 'Savoir-faire', text: 'Lame enduite forgée', glyph: 'node-repos', forgeCards: ['lame-enduite'] },
  traqueuse: { name: 'Savoir-faire', text: 'Marquage forgé', glyph: 'node-repos', forgeCards: ['marquage'] },
  heretique: { name: 'Savoir-faire', text: 'Flammèche forgée', glyph: 'node-repos', forgeCards: ['flammeche'] },
}

const HEROS: TreeNodeDef[] = [
  { id: 'heros-arme-a', branch: 'heros', tier: 1, cost: 1, name: 'Arme', text: 'Transforme une arme du héros', glyph: 'effect-carte', heroes: ARME_A },
  { id: 'heros-arme-b', branch: 'heros', tier: 1, cost: 1, name: 'Arme', text: 'Transforme une arme du héros', glyph: 'effect-carte', heroes: ARME_B },
  { id: 'heros-talent', branch: 'heros', tier: 2, cost: 8, name: 'Talent', text: 'Talent du héros', glyph: 'effect-force', heroes: TALENT },
  { id: 'heros-garde', branch: 'heros', tier: 3, cost: 9, name: 'Garde', text: 'Défense du héros', glyph: 'effect-armure', heroes: GARDE },
  { id: 'heros-maitrise', branch: 'heros', tier: 3, cost: 9, name: 'Maîtrise', text: 'Maîtrise du héros', glyph: 'effect-force', heroes: MAITRISE },
  { id: 'heros-savoir', branch: 'heros', tier: 4, cost: 11, name: 'Savoir-faire', text: 'Une carte de départ forgée', glyph: 'node-repos', heroes: SAVOIR },
]

/** Les 40 nœuds, branche par branche (ordre d'affichage : Force, Armure, Chance, Pouvoirs, Héros), rang croissant. */
export const TREE_NODES: TreeNodeDef[] = [...FORCE, ...ARMURE, ...CHANCE, ...POUVOIRS, ...HEROS]
