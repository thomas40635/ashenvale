// Rencontres hors combat (événement, marchand, trésor, repos) : leur décor, leur titre et ce que dit leur hôte.
// Règles pures, testées. Le décor est une clé de DECOR_LOOKS ou un lieu de combat (PLACE_LOOKS) quand il convient.
import type { NodeKind } from '../../../game/types'
import { NODE_LABELS } from '../../components/labels'

export type EncounterKind = Extract<NodeKind, 'evenement' | 'marchand' | 'tresor' | 'repos'>

/** Décor de chaque événement : là où il se passe. Le sujet (personnage, objet) est sur la carte de l'hôte. */
export const EVENT_DECORS: Record<string, string> = {
  'autel-sanglant': 'chapelle',
  fontaine: 'village',
  statue: 'chapelle',
  'coffre-scelle': 'tresor',
  'os-et-or': 'tresor',
  puits: 'village',
  colporteur: 'route',
  'lanterne-errante': 'marais',
  grimoire: 'bibliotheque',
  portail: 'ruines',
  miroir: 'chapelle',
  'trone-de-cendres': 'volcan',
}

/** Décor d'un événement sans décor attitré : la route. */
export const DEFAULT_EVENT_DECOR = 'route'

export function eventDecor(eventId: string): string {
  return EVENT_DECORS[eventId] ?? DEFAULT_EVENT_DECOR
}

/** Décor des autres rencontres. */
export const KIND_DECORS: Record<Exclude<EncounterKind, 'evenement'>, string> = {
  marchand: 'marchand',
  tresor: 'tresor',
  repos: 'campement',
}

/** Titre du coin haut gauche : la nature de la rencontre, comme sur la carte d'acte. */
export function encounterTitle(kind: EncounterKind): string {
  return NODE_LABELS[kind]
}

export interface Host {
  name: string
  speaker: 'personnage' | 'lieu'
  text: string
}

/** Hôte du marchand, du trésor et du repos : un nom et une phrase dans la bulle, comme un événement. */
export const HOSTS: Record<Exclude<EncounterKind, 'evenement'>, Host> = {
  marchand: { name: 'Marchand', speaker: 'personnage', text: 'Tout se vend, tout s’achète. Même ce dont tu veux te défaire.' },
  tresor: { name: 'Coffre oublié', speaker: 'lieu', text: 'Personne ne l’a ouvert depuis longtemps. Il cède sans un bruit.' },
  repos: { name: 'Feu de camp', speaker: 'lieu', text: 'Les braises tiennent la nuit à distance. Le temps d’un souffle.' },
}

/** Le coffre sans relique à offrir. */
export const EMPTY_TREASURE = 'Le coffre est vide. Quelqu’un est passé avant vous.'
