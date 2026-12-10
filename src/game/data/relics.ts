// Reliques : bonus passifs rares et marquants. Les reliques de boss changent la façon de jouer.
import type { RelicDef } from '../types'
import { block, draw, energy, heal, self, status } from './fx'

const RELIC_LIST: RelicDef[] = [
  // Communes
  {
    id: 'pierre-a-aiguiser',
    name: 'Pierre à aiguiser',
    text: 'Début de combat : Rage 3',
    art: 'epee',
    rarity: 'commune',
    triggers: [{ on: 'combatStart', effects: [self('rage', 3)] }],
  },
  {
    id: 'lanterne-sourde',
    name: 'Lanterne sourde',
    text: 'Premier tour : +1 carte',
    art: 'lanterne',
    rarity: 'commune',
    triggers: [{ on: 'turnStart', limit: 1, effects: [draw(1)] }],
  },
  {
    id: 'fiole-de-sang',
    name: 'Fiole de sang',
    text: 'Début de combat : Soigne 3',
    art: 'fiole',
    rarity: 'commune',
    triggers: [{ on: 'combatStart', effects: [heal(3)] }],
  },
  {
    id: 'plume-noire',
    name: 'Plume noire',
    text: 'Premier tour : Esquive 1',
    art: 'plume',
    rarity: 'commune',
    // turnStart et non combatStart : l'Esquive est retirée au début du tour.
    triggers: [{ on: 'turnStart', limit: 1, effects: [self('esquive', 1)] }],
  },
  {
    id: 'cle-rouillee',
    name: 'Clé rouillée',
    text: '+75 or',
    art: 'cle',
    rarity: 'commune',
    onPickup: [{ kind: 'gold', amount: 75 }],
  },
  {
    // Source de Chance (document §1.4).
    id: 'de-pipe',
    name: 'Dé pipé',
    text: 'Chance +1',
    art: 'de',
    rarity: 'commune',
    modifiers: [{ kind: 'luck', amount: 1 }],
  },
  // Rares
  {
    id: 'sablier',
    name: 'Sablier',
    text: 'Chaque 3e tour : +1 mana',
    art: 'sablier',
    rarity: 'rare',
    triggers: [{ on: 'turnStart', filter: { everyN: 3 }, effects: [energy(1)] }],
  },
  {
    id: 'livre-des-secrets',
    name: 'Livre des secrets',
    text: 'XP +20 %',
    art: 'livre',
    rarity: 'rare',
    modifiers: [{ kind: 'xpPct', pct: 20, source: 'all' }],
  },
  {
    id: 'orbe-de-givre',
    name: 'Orbe de givre',
    text: 'Début de combat : Gel 2 à tous les ennemis',
    art: 'orbe',
    rarity: 'rare',
    triggers: [{ on: 'combatStart', effects: [status('gel', 2, 'allEnemies')] }],
  },
  {
    id: 'trophee',
    name: 'Trophée de chasse',
    text: 'Ennemi tué (hors invocation) : +1 mana',
    art: 'crane',
    rarity: 'rare',
    triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [energy(1)] }],
  },
  {
    id: 'croc-de-loup',
    name: 'Croc de loup',
    text: '+2 dégâts par coup contre une cible en Saignement',
    art: 'croc',
    rarity: 'rare',
    modifiers: [{ kind: 'damageBonus', amount: 2, vsStatus: 'saignement' }],
  },
  {
    // Source de Chance (document §1.4).
    id: 'as-de-trefle',
    name: 'As de trèfle',
    text: 'Chance +2',
    art: 'trefle',
    rarity: 'rare',
    modifiers: [{ kind: 'luck', amount: 2 }],
  },
  {
    id: 'goutte-de-venin',
    name: 'Goutte de venin',
    text: 'Début de combat : Poison 3 à tous les ennemis',
    art: 'goutte',
    rarity: 'rare',
    triggers: [{ on: 'combatStart', effects: [status('poison', 3, 'allEnemies')] }],
  },
  // Boss
  {
    id: 'coeur-de-braise',
    name: 'Cœur de braise',
    text: '+1 mana max',
    art: 'coeur',
    rarity: 'boss',
    onPickup: [{ kind: 'maxEnergy', amount: 1 }],
  },
  {
    id: 'lune-noire',
    name: 'Lune noire',
    text: '+1 carte à chaque tour',
    art: 'lune',
    rarity: 'boss',
    triggers: [{ on: 'turnStart', effects: [draw(1)] }],
  },
  {
    id: 'couronne-damnee',
    name: 'Couronne damnée',
    text: '+2 dégâts par coup',
    art: 'couronne',
    rarity: 'boss',
    modifiers: [{ kind: 'damageBonus', amount: 2 }],
  },
  {
    id: 'ailes-de-cendre',
    name: 'Ailes de cendre',
    text: 'Début de tour : 4 armure',
    art: 'aile',
    rarity: 'boss',
    triggers: [{ on: 'turnStart', effects: [block(4)] }],
  },
]

export const RELICS: Record<string, RelicDef> = Object.fromEntries(RELIC_LIST.map((r) => [r.id, r]))
