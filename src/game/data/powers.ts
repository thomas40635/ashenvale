// Pouvoirs des héros (REGLES §2.8) : deux par héros, hors deck, un coût et un délai ; prêts au début du combat.
// Aucun ne reprend la liste d'effets d'une carte, d'une transformation, d'une amélioration ou d'une relique (test
// d'unicité, content.test.ts) ; chacun vaut moins qu'une bonne carte de son coût par usage (docs/CONCEPTION-ASHENVALE.md
// §2.3). Leviers de réglage, dans l'ordre : le coût, puis le délai, puis le chiffre de l'effet.
import type { HeroPowerDef } from '../types'
import { self } from './fx'

const POWER_LIST: HeroPowerDef[] = [
  // La Sentinelle : Rage et armure
  {
    // Double, ne donne pas : récompense l'ordre des cartes (Rage, puis Sang bouillant, puis une Attaque). Mesure :
    // +10 points de victoire à la première run ; le délai 5 n'y change rien, 1 mana le rend inutile (docs/EQUILIBRAGE.md).
    id: 'sang-bouillant',
    name: 'Sang bouillant',
    hero: 'sentinelle',
    glyph: 'power-sang-bouillant',
    cost: 0,
    cooldown: 4,
    target: 'none',
    effects: [{ kind: 'multiplyStatus', status: 'rage', factor: 2 }],
    upgrade: { cooldown: 3 },
  },
  {
    // Convertit l'armure qui ne servira plus (dernier ennemi presque mort, ennemi qui se renforce).
    id: 'charge',
    name: 'Charge',
    hero: 'sentinelle',
    glyph: 'power-charge',
    cost: 0,
    cooldown: 3,
    target: 'enemy',
    effects: [{ kind: 'blockToDamage' }],
    upgrade: { cooldown: 2 },
  },
  // L'Ombre : coups multiples et altérations
  {
    // +2 coups à 1 mana : +1 coup ne valait pas une carte (Ombre à 40 % au profil neuf, document §2.3).
    id: 'lame-fantome',
    name: 'Lame fantôme',
    hero: 'ombre',
    glyph: 'power-lame-fantome',
    cost: 1,
    cooldown: 3,
    target: 'none',
    effects: [self('fantome', 2)],
    upgrade: { cooldown: 2 },
  },
  {
    // Propage la moitié de ce que l'Ombre a accumulé, sans rien créer : sa réponse aux combats à plusieurs ennemis.
    id: 'contagion',
    name: 'Contagion',
    hero: 'ombre',
    glyph: 'power-contagion',
    cost: 0,
    cooldown: 4,
    target: 'enemy',
    effects: [{ kind: 'spreadStatus', statuses: ['poison', 'saignement'], ratio: 0.5 }],
    upgrade: { cooldown: 3 },
  },
  // La Traqueuse : Attaques et Marque
  {
    // Une carte connue revient, mais elle se paie : un choix de plus, ni mana ni dégâts. Délai 4 (amélioré 2) : environ
    // +10 points de victoire à la première run (+11,5 au délai 3, cible +2 à +8) ; à 1 mana, +2 et presque jamais
    // utilisée (docs/EQUILIBRAGE.md).
    id: 'recuperation',
    name: 'Récupération',
    hero: 'traqueuse',
    glyph: 'power-recuperation',
    cost: 0,
    cooldown: 4,
    target: 'none',
    effects: [{ kind: 'recall', cardType: 'attaque' }],
    upgrade: { cooldown: 2 },
  },
  {
    // Seul effet qui consomme une altération ennemie : perte directe (ni armure, ni Esquive). Premier réglage si la
    // Traqueuse dépasse les autres de plus de 6 points : délai 5.
    id: 'mise-a-mort',
    name: 'Mise à mort',
    hero: 'traqueuse',
    glyph: 'power-mise-a-mort',
    cost: 0,
    cooldown: 4,
    target: 'enemy',
    effects: [{ kind: 'detonate', status: 'marque', perStack: 1 }],
    upgrade: { cooldown: 3 },
  },
  // L'Hérétique : bonus élémentaires et mana
  {
    // Ne crée aucun bonus : sans carte élémentaire, il ne fait rien (Rémanence, écartée, copiait Catalyse).
    id: 'echo',
    name: 'Écho',
    hero: 'heretique',
    glyph: 'power-echo',
    cost: 0,
    cooldown: 4,
    target: 'none',
    effects: [self('echo', 1)],
    upgrade: { cooldown: 3 },
  },
  {
    // Déplace le mana d'un tour à l'autre, n'en crée pas : prépare un tour de Météore ou d'Orage.
    id: 'canalisation',
    name: 'Canalisation',
    hero: 'heretique',
    glyph: 'power-canalisation',
    cost: 0,
    cooldown: 3,
    target: 'none',
    effects: [self('reserve', 2)],
    upgrade: { effects: [self('reserve', 3)] },
  },
]

export const POWERS: Record<string, HeroPowerDef> = Object.fromEntries(POWER_LIST.map((p) => [p.id, p]))
