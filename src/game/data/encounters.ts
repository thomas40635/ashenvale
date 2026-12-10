// Rencontres par acte. L'ordre des ennemis est l'ordre d'affichage et d'action.
import type { EncounterDef } from '../types'

export const ENCOUNTERS: EncounterDef[] = [
  // Acte 1 : combats (≈ 40 à 60 PV au total)
  { id: 'a1-rats', act: 1, kind: 'combat', enemies: ['rat', 'rat'] },
  { id: 'a1-squelettes', act: 1, kind: 'combat', enemies: ['squelette', 'squelette'] },
  { id: 'a1-gobelin', act: 1, kind: 'combat', enemies: ['gobelin', 'rat'] },
  { id: 'a1-cultiste', act: 1, kind: 'combat', enemies: ['cultiste'] },
  { id: 'a1-squelette-rat', act: 1, kind: 'combat', enemies: ['squelette', 'rat'] },
  { id: 'a1-gobelins', act: 1, kind: 'combat', enemies: ['gobelin', 'gobelin'], weight: 0.5 },
  // Acte 1 : élites et boss
  { id: 'a1-chevalier', act: 1, kind: 'elite', enemies: ['chevalier'] },
  { id: 'a1-loup', act: 1, kind: 'elite', enemies: ['loup'] },
  { id: 'a1-necromancien', act: 1, kind: 'boss', enemies: ['necromancien'] },

  // Acte 2 : combats (≈ 75 à 90 PV au total)
  { id: 'a2-spectres', act: 2, kind: 'combat', enemies: ['spectre', 'spectre'] },
  { id: 'a2-araignees', act: 2, kind: 'combat', enemies: ['araignee', 'araignee'] },
  { id: 'a2-goule-araignee', act: 2, kind: 'combat', enemies: ['goule', 'araignee'] },
  { id: 'a2-gargouille', act: 2, kind: 'combat', enemies: ['rat', 'gargouille', 'rat'] },
  { id: 'a2-spectre-goule', act: 2, kind: 'combat', enemies: ['spectre', 'goule'] },
  { id: 'a2-gargouille-spectre', act: 2, kind: 'combat', enemies: ['gargouille', 'spectre'] },
  // Acte 2 : élites et boss
  { id: 'a2-vampire', act: 2, kind: 'elite', enemies: ['vampire'] },
  { id: 'a2-sorciere', act: 2, kind: 'elite', enemies: ['sorciere'] },
  { id: 'a2-hydre', act: 2, kind: 'boss', enemies: ['tete-feu', 'hydre', 'tete-glace', 'tete-venin'] },

  // Acte 3 : combats (≈ 110 à 155 PV au total, des coups plus légers qu'à l'acte 2)
  { id: 'a3-demons', act: 3, kind: 'combat', enemies: ['demon', 'demon'] },
  { id: 'a3-golem', act: 3, kind: 'combat', enemies: ['golem'] },
  { id: 'a3-squelettes', act: 3, kind: 'combat', enemies: ['squelette-ancien', 'squelette-ancien'] },
  { id: 'a3-fanatiques', act: 3, kind: 'combat', enemies: ['fanatique', 'fanatique'] },
  { id: 'a3-demon-fanatique', act: 3, kind: 'combat', enemies: ['fanatique', 'demon'] },
  { id: 'a3-demon-squelette', act: 3, kind: 'combat', enemies: ['squelette-ancien', 'demon'] },
  // Acte 3 : élites et boss
  { id: 'a3-bourreau', act: 3, kind: 'elite', enemies: ['bourreau'] },
  { id: 'a3-reine', act: 3, kind: 'elite', enemies: ['reine-araignee'] },
  { id: 'a3-souverain', act: 3, kind: 'boss', enemies: ['souverain'] },
]
