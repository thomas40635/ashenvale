// Lieux de combat : 1 à 3 effets dans l'ordre ; un combat de l'acte N applique et affiche les N premiers (REGLES §2.10).
// Acte 1 : un effet, souvent favorable ; acte 2 : un effet en plus, souvent hostile ; acte 3 : un troisième.
// Le texte du panneau est généré par describePlace (28 caractères au plus, testé) : aucun texte saisi ici.
// Une altération posée par un lieu ne reçoit aucun bonus (source neutre) : le lieu pose exactement le nombre écrit.
import type { PlaceDef } from '../types'
import { block, loseHp, self, status, summon, xp } from './fx'

const PLACE_LIST: PlaceDef[] = [
  {
    id: 'ruines',
    name: 'Ruines',
    art: 'ruines',
    acts: [1],
    tone: 'favorable',
    // Chance du combat et de son butin (cartes proposées).
    effects: [{ tone: 'favorable', modifiers: [{ kind: 'luck', amount: 3 }] }],
  },
  {
    id: 'foret',
    name: 'Forêt ancienne',
    art: 'foret',
    acts: [1, 2],
    tone: 'favorable',
    effects: [
      { tone: 'mixte', modifiers: [{ kind: 'healPct', pct: 50, side: 'all' }] },
      // Un seul ennemi au hasard : avec Esquive à tous, l'Hydre esquivait quatre coups au tour 1.
      { tone: 'hostile', triggers: [{ on: 'combatStart', effects: [status('esquive', 1, 'randomEnemy')] }] },
    ],
  },
  {
    id: 'bibliotheque',
    name: 'Bibliothèque interdite',
    art: 'bibliotheque',
    acts: [1],
    tone: 'favorable',
    // Toute l'XP : celle des cartes en combat, celle de la victoire à la fin du combat (run).
    effects: [{ tone: 'favorable', modifiers: [{ kind: 'xpPct', pct: 50, source: 'all' }] }],
  },
  {
    id: 'marais',
    name: 'Marais toxiques',
    art: 'marais',
    acts: [2],
    tone: 'mixte',
    effects: [
      { tone: 'mixte', modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 1, side: 'all' }] },
      // Source neutre : Poison 2 exactement, sans les bonus de Poison du héros ni du Marais (l'Ombre en avait 6).
      { tone: 'hostile', triggers: [{ on: 'combatStart', effects: [self('poison', 2)] }] },
    ],
  },
  {
    id: 'caverne',
    name: 'Cavernes glacées',
    art: 'caverne',
    acts: [2, 3],
    tone: 'mixte',
    effects: [
      { tone: 'mixte', modifiers: [{ kind: 'damageBonus', amount: 2, element: 'glace', side: 'all' }] },
      // Remplace « coût +1 au tour 1 », illisible : le Gel retire 1 dégât à chaque coup du tour 1.
      { tone: 'hostile', triggers: [{ on: 'combatStart', effects: [self('gel', 1)] }] },
      { tone: 'hostile', triggers: [{ on: 'combatStart', side: 'enemies', effects: [block(6)] }] },
    ],
  },
  {
    id: 'cimetiere',
    name: 'Cimetière maudit',
    art: 'cimetiere',
    acts: [2, 3],
    tone: 'mixte',
    effects: [
      // Côté 'player' : une seule invocation par déclenchement (avec 'enemies', une par ennemi vivant), y compris
      // quand le mort était le dernier ennemi. Pas après un chef : sa mort emporte ses invocations et gagne le combat.
      {
        tone: 'hostile',
        triggers: [{ on: 'enemyDied', filter: { notSummon: true, notLeader: true }, limit: 1, effects: [summon('squelette-invoque')] }],
      },
      // Dans le plafond d'XP des cartes par combat.
      { tone: 'favorable', triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [xp(2)] }] },
      // Son propre compteur : le deuxième mort qui n'est ni invocation ni chef (les squelettes relevés ne comptent pas).
      {
        tone: 'hostile',
        triggers: [
          { on: 'enemyDied', filter: { notSummon: true, notLeader: true, everyN: 2 }, limit: 1, effects: [summon('squelette-invoque')] },
        ],
      },
    ],
  },
  {
    id: 'volcan',
    name: 'Terres volcaniques',
    art: 'volcan',
    acts: [3],
    tone: 'hostile',
    effects: [
      { tone: 'mixte', modifiers: [{ kind: 'damageBonus', amount: 2, element: 'feu', side: 'all' }] },
      { tone: 'hostile', triggers: [{ on: 'roundEnd', side: 'all', effects: [loseHp(2, 'self')] }] },
      // Levier pour durcir l'acte 3 : « Ennemis : Force 1 au départ » (side 'enemies').
      { tone: 'mixte', triggers: [{ on: 'combatStart', side: 'all', effects: [self('force', 1)] }] },
    ],
  },
  {
    id: 'citadelle',
    name: 'Citadelle damnée',
    art: 'citadelle',
    acts: [3],
    tone: 'hostile',
    effects: [
      // Modificateur et non Force posée au départ : vaut aussi pour les invocations, et l'intention en tient compte.
      { tone: 'hostile', modifiers: [{ kind: 'damageBonus', amount: 1, side: 'enemies' }] },
      { tone: 'favorable', modifiers: [{ kind: 'luck', amount: 4 }] },
      // La Herse : l'Entrave réduit le mana du tour 1, puis disparaît (REGLES §2.2 étape 6).
      { tone: 'hostile', triggers: [{ on: 'combatStart', effects: [self('entrave', 1)] }] },
    ],
  },
]

export const PLACES: Record<string, PlaceDef> = Object.fromEntries(PLACE_LIST.map((p) => [p.id, p]))
