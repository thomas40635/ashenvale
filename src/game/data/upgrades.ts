// Anciennes améliorations de niveau (runs v1). La montée de niveau ne les propose plus : l'arbre de compétences porte
// tous les gains (src/game/data/tree.ts, docs/CONCEPTION-ASHENVALE.md §4.4). Elles restent pour les runs v1 migrées :
// identifiants connus de la sauvegarde, passifs (modifiers, triggers) qui agissent jusqu'à la fin de la run. Leurs
// effets immédiats (PV max, mana max, or, forges, transformations) sont déjà inscrits dans une run migrée.
// À retirer dans une vague suivante, quand plus aucune sauvegarde v1 ne peut exister.
import { RULES } from '../config'
import type { UpgradeDef } from '../types'
import { CARD_MODS } from './cardMods'
import { block, dmg, draw, energy, heal, self, status } from './fx'

// ---------------------------------------------------------------------------
// Communes à tous les héros
// ---------------------------------------------------------------------------

const COMMON: UpgradeDef[] = [
  {
    // L'énergie est remise à zéro au début du tour : le bonus passe par turnStart.
    id: 'adrenaline',
    name: 'Adrénaline',
    text: 'Premier tour : +1 mana',
    kind: 'passive',
    rarity: 'rare',
    art: 'coeur',
    triggers: [{ on: 'turnStart', limit: 1, effects: [energy(1)] }],
  },
  {
    // Les invocations ne comptent pas : pas de soin infini contre un invocateur.
    id: 'vampire',
    name: 'Vampire',
    text: 'Ennemi tué (hors invocation) : Soigne 3',
    kind: 'passive',
    rarity: 'commune',
    art: 'croc',
    triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [heal(3)] }],
  },
  {
    id: 'predateur',
    name: 'Prédateur',
    text: '+3 dégâts contre une cible à 50 % PV ou moins',
    kind: 'passive',
    rarity: 'commune',
    art: 'griffe',
    modifiers: [{ kind: 'damageBonus', amount: 3, vsTargetHpBelowPct: 50 }],
  },
  {
    id: 'erudit',
    name: 'Érudit',
    text: 'XP +25 %',
    kind: 'passive',
    rarity: 'commune',
    art: 'livre',
    modifiers: [{ kind: 'xpPct', pct: 25, source: 'all' }],
  },
  {
    // Affichée « Coups redoublés » pour ne pas la prendre pour de la Chance (identifiant inchangé).
    id: 'chance-insolente',
    name: 'Coups redoublés',
    text: '10 % de coup double',
    kind: 'passive',
    rarity: 'rare',
    art: 'etoile',
    modifiers: [{ kind: 'critChance', pct: 10 }],
  },
  {
    // L'armure est remise à zéro au début du tour : le bonus passe par turnStart.
    id: 'forteresse',
    name: 'Forteresse',
    text: 'Premier tour : 8 armure',
    kind: 'passive',
    rarity: 'commune',
    art: 'bouclier',
    triggers: [{ on: 'turnStart', limit: 1, effects: [block(8)] }],
  },
  {
    id: 'berserker',
    name: 'Berserker',
    text: '+3 dégâts si vos PV ≤ 50 %',
    kind: 'passive',
    rarity: 'commune',
    art: 'cri',
    modifiers: [{ kind: 'damageBonus', amount: 3, whenSelfHpBelowPct: 50 }],
  },
  {
    id: 'alchimiste',
    name: 'Alchimiste',
    text: 'Soins +50 %',
    kind: 'passive',
    rarity: 'commune',
    art: 'potion',
    modifiers: [{ kind: 'healPct', pct: 50 }],
  },
  {
    id: 'tacticien',
    name: 'Tacticien',
    text: 'Premier tour : +2 cartes',
    kind: 'passive',
    rarity: 'rare',
    art: 'parchemin',
    triggers: [{ on: 'turnStart', limit: 1, effects: [draw(2)] }],
  },
  {
    id: 'rancune',
    name: 'Rancune',
    text: 'Coup subi : 3 dégâts à un ennemi au hasard',
    kind: 'passive',
    rarity: 'commune',
    art: 'poing',
    triggers: [{ on: 'playerHit', effects: [dmg(3, { target: 'randomEnemy' })] }],
  },
  {
    id: 'affutage',
    name: 'Affûtage',
    text: '+1 dégât par coup',
    kind: 'passive',
    rarity: 'commune',
    art: 'epee',
    modifiers: [{ kind: 'damageBonus', amount: 1 }],
  },
  {
    // 2 et non 3 : l'armure revient à chaque tour de chaque combat, c'était l'amélioration la plus forte du jeu.
    id: 'carapace',
    name: 'Carapace',
    text: 'Fin de tour : 2 armure',
    kind: 'passive',
    rarity: 'commune',
    art: 'main',
    triggers: [{ on: 'turnEnd', effects: [block(2)] }],
  },
  // Statistiques
  {
    id: 'vigueur',
    name: 'Vigueur',
    text: '+8 PV max',
    kind: 'stat',
    rarity: 'commune',
    art: 'coeur',
  },
  {
    id: 'coeur-ardent',
    name: 'Cœur ardent',
    text: '+1 mana max',
    kind: 'stat',
    rarity: 'epique',
    art: 'flamme',
  },
  {
    id: 'pecule',
    name: 'Pécule',
    text: '+60 or',
    kind: 'stat',
    rarity: 'commune',
    art: 'cle',
  },
  {
    id: 'aiguisage',
    name: 'Aiguisage',
    text: 'Forge 2 cartes au hasard',
    kind: 'stat',
    rarity: 'rare',
    art: 'masse',
  },
]

// ---------------------------------------------------------------------------
// Exclusives : transformations (une par carte de départ concernée) et passifs de héros (branche Héros de l'arbre)
// ---------------------------------------------------------------------------

const SENTINELLE: UpgradeDef[] = [
  {
    id: 'lame-embrasee',
    name: 'Lame embrasée',
    text: 'Épées : +3 dégâts, feu, Brûlure 2 par coup',
    kind: 'cardMod',
    rarity: 'commune',
    hero: 'sentinelle',
    cardMod: CARD_MODS.embrasee,
    art: 'flamme',
  },
  {
    id: 'lame-vampirique',
    name: 'Lame vampirique',
    text: `Épées : vol de vie 2 (${RULES.maxLifestealPerCombat} PV max par combat)`,
    kind: 'cardMod',
    rarity: 'rare',
    hero: 'sentinelle',
    cardMod: CARD_MODS.vampirique,
    art: 'croc',
  },
  {
    id: 'bouclier-epineux',
    name: 'Bouclier épineux',
    text: 'Boucliers : + Épines 2',
    kind: 'cardMod',
    rarity: 'commune',
    hero: 'sentinelle',
    cardMod: CARD_MODS.epineux,
    art: 'bouclier',
  },
  {
    id: 'colosse',
    name: 'Colosse',
    text: 'Début de combat : Force 1',
    kind: 'passive',
    rarity: 'rare',
    hero: 'sentinelle',
    art: 'poing',
    triggers: [{ on: 'combatStart', effects: [self('force', 1)] }],
  },
  {
    id: 'riposte',
    name: 'Riposte',
    text: 'Début de tour : Épines 2',
    kind: 'passive',
    rarity: 'commune',
    hero: 'sentinelle',
    art: 'main',
    triggers: [{ on: 'turnStart', effects: [self('epines', 2)] }],
  },
]

const OMBRE: UpgradeDef[] = [
  {
    id: 'lame-de-givre',
    name: 'Lame de givre',
    text: 'Dagues : glace, Gel 1 par coup',
    kind: 'cardMod',
    rarity: 'commune',
    hero: 'ombre',
    cardMod: CARD_MODS['de-givre'],
    art: 'flocon',
  },
  {
    id: 'dague-venimeuse',
    name: 'Dague venimeuse',
    text: 'Dagues : poison, Poison 1 par coup',
    kind: 'cardMod',
    rarity: 'commune',
    hero: 'ombre',
    cardMod: CARD_MODS.venimeuse,
    art: 'goutte',
  },
  {
    id: 'hemorragie',
    name: 'Hémorragie',
    text: 'Saignement : +1 cumul par application',
    kind: 'passive',
    rarity: 'rare',
    hero: 'ombre',
    art: 'goutte',
    modifiers: [{ kind: 'statusBonus', status: 'saignement', amount: 1 }],
  },
  {
    id: 'toxines',
    name: 'Toxines',
    text: 'Poison : +1 cumul par application',
    kind: 'passive',
    rarity: 'commune',
    hero: 'ombre',
    art: 'fiole',
    modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 1 }],
  },
  {
    id: 'insaisissable',
    name: 'Insaisissable',
    text: 'Premier tour : Esquive 2',
    kind: 'passive',
    rarity: 'rare',
    hero: 'ombre',
    art: 'fumee',
    triggers: [{ on: 'turnStart', limit: 1, effects: [self('esquive', 2)] }],
  },
]

const TRAQUEUSE: UpgradeDef[] = [
  {
    id: 'tir-barbele',
    name: 'Tir barbelé',
    text: 'Tirs : Saignement 1 par coup',
    kind: 'cardMod',
    rarity: 'commune',
    hero: 'traqueuse',
    cardMod: CARD_MODS.barbele,
    art: 'griffe',
  },
  {
    id: 'tir-incendiaire',
    name: 'Tir incendiaire',
    text: 'Tirs : feu, Brûlure 2 par coup',
    kind: 'cardMod',
    rarity: 'commune',
    hero: 'traqueuse',
    cardMod: CARD_MODS.incendiaire,
    art: 'flamme',
  },
  {
    id: 'pisteuse',
    name: 'Pisteuse',
    text: 'Premier tour : Marque 3 à tous les ennemis',
    kind: 'passive',
    rarity: 'rare',
    hero: 'traqueuse',
    art: 'oeil',
    triggers: [{ on: 'turnStart', limit: 1, effects: [status('marque', 3, 'allEnemies')] }],
  },
  {
    id: 'traque',
    name: 'Traque',
    text: 'Marque : +1 cumul par application',
    kind: 'passive',
    rarity: 'commune',
    hero: 'traqueuse',
    art: 'cible',
    modifiers: [{ kind: 'statusBonus', status: 'marque', amount: 1 }],
  },
  {
    id: 'ronces',
    name: 'Ronces',
    text: 'Épines : +2 cumuls par application',
    kind: 'passive',
    rarity: 'commune',
    hero: 'traqueuse',
    art: 'piege',
    modifiers: [{ kind: 'statusBonus', status: 'epines', amount: 2 }],
  },
]

const HERETIQUE: UpgradeDef[] = [
  {
    id: 'projectile-instable',
    name: 'Projectile instable',
    text: 'Projectiles : foudre, −2 dégâts, +1 coup',
    kind: 'cardMod',
    rarity: 'commune',
    hero: 'heretique',
    cardMod: CARD_MODS.instable,
    art: 'eclair',
  },
  {
    id: 'egide-gelee',
    name: 'Égide gelée',
    text: 'Égides : glace, Gel 1 à tous les ennemis',
    kind: 'cardMod',
    rarity: 'commune',
    hero: 'heretique',
    cardMod: CARD_MODS.gelee,
    art: 'flocon',
  },
  {
    id: 'pyromane',
    name: 'Pyromane',
    text: 'Brûlure : +1 cumul par application',
    kind: 'passive',
    rarity: 'commune',
    hero: 'heretique',
    art: 'flamme',
    modifiers: [{ kind: 'statusBonus', status: 'brulure', amount: 1 }],
  },
  {
    id: 'hiver-eternel',
    name: 'Hiver éternel',
    text: 'Gel : +1 cumul par application',
    kind: 'passive',
    rarity: 'rare',
    hero: 'heretique',
    art: 'flocon',
    modifiers: [{ kind: 'statusBonus', status: 'gel', amount: 1 }],
  },
  {
    id: 'conducteur',
    name: 'Conducteur',
    text: 'Dégâts de foudre +2',
    kind: 'passive',
    rarity: 'commune',
    hero: 'heretique',
    art: 'eclair',
    modifiers: [{ kind: 'damageBonus', amount: 2, element: 'foudre' }],
  },
]

const UPGRADE_LIST: UpgradeDef[] = [...COMMON, ...SENTINELLE, ...OMBRE, ...TRAQUEUSE, ...HERETIQUE]

export const UPGRADES: Record<string, UpgradeDef> = Object.fromEntries(UPGRADE_LIST.map((u) => [u.id, u]))
