// Règles pures des primitives d'effet (testées) : nom et ton d'un glyphe d'effet, icône d'une ligne de texte, jauge.
import { KEYWORDS } from '../../game/keywords'
import { STATUS_IDS } from '../../game/types'
import type { EffectGlyph, PlaceTone, StatusId, TextLine } from '../../game/types'

/**
 * Ton d'une pastille d'effet : neutre, bénéfique (cyan), nuisible (corail), la couleur d'un élément, ou anthracite
 * (liseré brume : la branche Armure de l'arbre et les héros à carte anthracite).
 */
export type EffectTone = 'neutral' | 'good' | 'bad' | 'feu' | 'glace' | 'foudre' | 'poison' | 'sombre'

export const EFFECT_TONES: readonly EffectTone[] = ['neutral', 'good', 'bad', 'feu', 'glace', 'foudre', 'poison', 'sombre']

/**
 * Ton d'une altération pour son porteur : bénéfique (Force, Rage, Esquive, Épines), nuisible (Marque, Saignement,
 * Entrave), ou la couleur de son élément (Brûlure, Gel, Poison). Le même pour le héros et les ennemis.
 */
export const STATUS_TONES: Record<StatusId, EffectTone> = {
  force: 'good',
  rage: 'good',
  marque: 'bad',
  saignement: 'bad',
  poison: 'poison',
  brulure: 'feu',
  gel: 'glace',
  esquive: 'good',
  epines: 'good',
  entrave: 'bad',
  fantome: 'good',
  reserve: 'good',
  echo: 'good',
}

const isStatus = (glyph: EffectGlyph): glyph is StatusId => (STATUS_IDS as readonly string[]).includes(glyph)

/**
 * Ton par défaut d'un glyphe : celui de l'altération, la couleur de l'élément (feu, glace, foudre), cyan pour la
 * Chance (toujours favorable : le trèfle des coups de chance), neutre sinon.
 */
export function glyphTone(glyph: EffectGlyph): EffectTone {
  if (isStatus(glyph)) return STATUS_TONES[glyph]
  if (glyph === 'feu' || glyph === 'glace' || glyph === 'foudre') return glyph
  if (glyph === 'chance') return 'good'
  return 'neutral'
}

/** Ton d'un effet de lieu pour sa pastille sans couleur propre (soin, XP, PV, dégâts…) : cyan, crème ou corail. */
export const PLACE_TONES: Record<PlaceTone, EffectTone> = { favorable: 'good', mixte: 'neutral', hostile: 'bad' }

/**
 * Pastille d'un effet de lieu : la couleur de son élément ou de son altération, sinon le ton de l'effet (favorable,
 * mixte, hostile : PlaceEffect.tone, jamais celui du lieu entier).
 */
export function placeBadgeTone(glyph: EffectGlyph, tone: PlaceTone): EffectTone {
  const own = glyphTone(glyph)
  return own === 'neutral' ? PLACE_TONES[tone] : own
}

const GLYPH_LABELS: Record<Exclude<EffectGlyph, StatusId>, string> = {
  degats: 'Dégâts',
  'brise-armure': 'Contre l’armure',
  armure: 'Armure',
  soin: 'Soin',
  'perte-pv': 'Perte de PV',
  pioche: 'Pioche',
  mana: 'Mana',
  xp: 'Expérience',
  carte: 'Carte ajoutée',
  invocation: 'Invocation',
  elementaire: 'Bonus élémentaire',
  feu: 'Feu',
  glace: 'Glace',
  foudre: 'Foudre',
  arcane: 'Arcane',
  'coup-double': 'Coup double',
  chance: 'Chance',
}

/** Nom en clair d'un glyphe d'effet (nom accessible par défaut d'une pastille, légende de la planche ?kit). */
export function glyphLabel(glyph: EffectGlyph): string {
  return isStatus(glyph) ? KEYWORDS[glyph].name : GLYPH_LABELS[glyph]
}

/** Icône de tête d'une ligne de texte (describeCard, describePassive) ; undefined pour un mot-clé seul ou un texte libre. */
export function lineGlyph(line: TextLine): EffectGlyph | undefined {
  const first = line[0]
  return first?.tone === 'icon' ? first.icon : undefined
}

/** La ligne sans son icône : le texte à poser à côté d'une pastille qui montre déjà l'icône. */
export function lineText(line: TextLine): TextLine {
  return line.filter((p) => p.tone !== 'icon')
}

/**
 * Pastilles d'une rangée de `room` places au plus : toutes si elles tiennent, sinon les premières, la dernière place
 * allant à « +N » (le reste, en infobulle). Moins d'une place compte pour une.
 */
export function badgeOverflow<T>(items: readonly T[], room: number): { shown: T[]; hidden: T[] } {
  const places = Math.max(1, Math.floor(room))
  if (items.length <= places) return { shown: [...items], hidden: [] }
  return { shown: items.slice(0, places - 1), hidden: items.slice(places - 1) }
}

/** Part remplie d'une jauge, de 0 à 1 (maximum nul ou négatif : vide ; au-delà du maximum : pleine). */
export function gaugeRatio(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0
  return Math.min(1, value / max)
}

/**
 * Largeur réservée au chiffre d'une jauge, en caractères : celle de « max/max » (« 80/80 ») ou du libellé s'il est plus
 * long. Le chiffre change sans jamais déplacer ni rétrécir la barre.
 */
export function gaugeLabelChars(label: string | undefined, max: number): number {
  const digits = String(Math.max(0, Math.round(max))).length
  return Math.max(label?.length ?? 0, digits * 2 + 1)
}
