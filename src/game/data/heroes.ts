// Héros jouables : PV, deck de départ, passif, Chance de base et pouvoirs (data/powers.ts).
import { ELEMENTAL_BONUS_TEXT } from '../keywords'
import type { Content, HeroDef } from '../types'
import { self, status } from './fx'

const repeat = (id: string, n: number): string[] => Array.from({ length: n }, () => id)

const SENTINELLE: HeroDef = {
  id: 'sentinelle',
  name: 'La Sentinelle',
  title: 'Épée et bouclier',
  maxHp: 80,
  art: 'hero-sentinelle',
  palette: 'creme',
  startingDeck: [...repeat('epee', 4), ...repeat('bouclier', 4), 'rage', 'parade'],
  passive: {
    name: 'Élan',
    text: 'Chaque 3e Attaque : Rage 4',
    triggers: [{ on: 'cardPlayed', filter: { cardType: 'attaque', everyN: 3 }, effects: [self('rage', 4)] }],
  },
  // Soldat qui compte sur l'acier : le profil le plus simple, sans Chance.
  luck: 0,
  powers: ['sang-bouillant', 'charge'],
}

const OMBRE: HeroDef = {
  id: 'ombre',
  name: 'L’Ombre',
  title: 'Dagues et poisons',
  // 70 et non 64 : sans les anciennes améliorations, l'Hydre l'arrêtait une run sur deux (docs/EQUILIBRAGE.md).
  maxHp: 70,
  art: 'hero-ombre',
  palette: 'sombre',
  startingDeck: [...repeat('dague', 4), ...repeat('voile', 4), 'lame-enduite', 'fumigene'],
  passive: {
    name: 'Lames sanglantes',
    text: 'Chaque 3e Attaque : Saignement 1',
    triggers: [{ on: 'cardPlayed', filter: { cardType: 'attaque', everyN: 3 }, effects: [status('saignement', 1)] }],
  },
  // La chance du tire-laine : son jeu tient à quelques cartes clés.
  luck: 2,
  powers: ['lame-fantome', 'contagion'],
}

const TRAQUEUSE: HeroDef = {
  id: 'traqueuse',
  name: 'La Traqueuse',
  title: 'Arc et pièges',
  maxHp: 80,
  art: 'hero-traqueuse',
  palette: 'rouge',
  startingDeck: [...repeat('tir', 4), ...repeat('repli', 4), 'marquage', 'piege'],
  passive: {
    name: 'Œil du chasseur',
    text: '+3 dégâts contre une cible marquée ; 1re Attaque du tour : Marque 1',
    modifiers: [{ kind: 'damageBonus', amount: 3, vsStatus: 'marque' }],
    triggers: [{ on: 'cardPlayed', filter: { cardType: 'attaque', firstPerTurn: true }, effects: [status('marque', 1)] }],
  },
  // Instinct du chasseur.
  luck: 1,
  powers: ['recuperation', 'mise-a-mort'],
}

const HERETIQUE: HeroDef = {
  id: 'heretique',
  name: 'L’Hérétique',
  title: 'Magie élémentaire',
  maxHp: 74,
  art: 'hero-heretique',
  palette: 'cyan',
  startingDeck: [...repeat('projectile', 4), ...repeat('egide', 4), 'flammeche', 'givre'],
  passive: {
    name: 'Catalyse',
    text: `1re carte élémentaire du tour, selon son élément : ${ELEMENTAL_BONUS_TEXT}`,
    // Sans élément : celui de la carte déclenchante (feu, glace, foudre ou poison).
    triggers: [{ on: 'cardPlayed', filter: { elemental: true, firstPerTurn: true }, effects: [{ kind: 'elementProc' }] }],
  },
  // Lit les présages : une 4e carte proposée de temps en temps l'aide à trouver ses cartes élémentaires.
  luck: 1,
  powers: ['echo', 'canalisation'],
}

export const HEROES: Content['heroes'] = {
  sentinelle: SENTINELLE,
  ombre: OMBRE,
  traqueuse: TRAQUEUSE,
  heretique: HERETIQUE,
}
