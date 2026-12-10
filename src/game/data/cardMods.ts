// Transformations des cartes de départ, données en direct par les nœuds Héros de l'arbre (src/game/data/tree.ts) à
// toutes les copies concernées. Une run v1 migrée garde celles de ses anciennes améliorations, inscrites dans ses
// cartes (elles passent avant celle de l'arbre : une carte n'a qu'une transformation).
import type { CardMod } from '../types'
import { self, status } from './fx'

const MOD_LIST: CardMod[] = [
  // La Sentinelle
  {
    // Brûlure 1 et non 2 : avec le reste de l'arbre, la Sentinelle dépassait les autres héros (docs/EQUILIBRAGE.md).
    id: 'embrasee',
    name: 'embrasée',
    appliesTo: ['epee'],
    art: 'epee-embrasee',
    element: 'feu',
    damage: { amountDelta: 3, onHit: { status: 'brulure', stacks: 1 } },
  },
  {
    id: 'vampirique',
    name: 'vampirique',
    appliesTo: ['epee'],
    // Soin répété à chaque Épée, borné par RULES.maxLifestealPerCombat (REGLES §6) : pas de ferme de soin.
    damage: { lifesteal: 2 },
  },
  {
    id: 'epineux',
    name: 'épineux',
    appliesTo: ['bouclier'],
    addEffects: [self('epines', 2)],
  },
  // L'Ombre
  {
    id: 'de-givre',
    name: 'de givre',
    appliesTo: ['dague'],
    element: 'glace',
    damage: { onHit: { status: 'gel', stacks: 1 } },
  },
  {
    // Poison 2 par Dague, et non 1 par coup : avec la Lame fantôme (deux coups de plus) et Toxines, chaque coup en plus
    // empoisonnait encore, et l'Ombre gagnait presque toutes ses runs une fois l'arbre avancé.
    id: 'venimeuse',
    name: 'venimeuse',
    appliesTo: ['dague'],
    element: 'poison',
    addEffects: [status('poison', 2)],
  },
  // La Traqueuse
  {
    id: 'barbele',
    name: 'barbelé',
    appliesTo: ['tir'],
    damage: { onHit: { status: 'saignement', stacks: 1 } },
  },
  {
    id: 'incendiaire',
    name: 'incendiaire',
    appliesTo: ['tir'],
    element: 'feu',
    damage: { onHit: { status: 'brulure', stacks: 2 } },
  },
  // L'Hérétique
  {
    // −1 et non −2 : l'Hérétique était la plus faible à la première run.
    id: 'instable',
    name: 'instable',
    appliesTo: ['projectile'],
    element: 'foudre',
    damage: { amountDelta: -1, hitsDelta: 1 },
  },
  {
    id: 'gelee',
    name: 'gelée',
    appliesTo: ['egide'],
    element: 'glace',
    addEffects: [status('gel', 1, 'allEnemies')],
  },
]

export const CARD_MODS: Record<string, CardMod> = Object.fromEntries(MOD_LIST.map((m) => [m.id, m]))
