// Règles visuelles pures des cartes (testées) : surface, taille, titre, losanges de coût, nom accessible.
import { KEYWORDS } from '../../game/keywords'
import type { CardPalette, CardType, KeywordId, Rarity, ResolvedCard, TextLine } from '../../game/types'
import { CARD_TYPE_LABELS, RARITY_LABELS } from './labels'
import { plainText } from './util'
import type { CssVars } from './util'

const TYPE_SURFACE: Record<CardType, CardPalette> = {
  attaque: 'creme',
  defense: 'sombre',
  competence: 'rouge',
  pouvoir: 'cyan',
}

/** Fond (et ton d'illustration) d'une carte : selon le type, cyan pour toute légendaire. */
export function cardSurface(card: { type: CardType; rarity: Rarity }): CardPalette {
  return card.rarity === 'legendaire' ? 'cyan' : TYPE_SURFACE[card.type]
}

/** Ton de l'illustration : celui du type, même sur une légendaire (le type reste visible sur sa carte cyan). */
export function artTone(card: { type: CardType }): CardPalette {
  return TYPE_SURFACE[card.type]
}

/** Type et rareté en clair : « Attaque », « Aura · rare », « Attaque · légendaire ». */
export function cardKind(card: { type: CardType; rarity: Rarity }): string {
  const rarity = RARITY_LABELS[card.rarity]
  return rarity ? `${CARD_TYPE_LABELS[card.type]} · ${rarity}` : CARD_TYPE_LABELS[card.type]
}

/** Nom accessible d'une carte bouton : titre, type, coût, texte, séparés (« Épée, Attaque, 1 mana, 6 dégâts »). */
export function cardLabel(card: Pick<ResolvedCard, 'type' | 'rarity' | 'upgraded'>, title: string, cost: number, text: TextLine[]): string {
  const name = card.upgraded ? `${title} +` : title
  const kind = cardKind(card).replace(' · ', ' ')
  const price = cost === 0 ? 'gratuite' : `${cost} mana`
  // Les icônes d'effet ne se lisent pas : le texte de la ligne dit déjà l'effet.
  const words = text.map((line) => line.filter((p) => p.tone !== 'icon'))
  return [name, kind, price, plainText(words)].filter(Boolean).join(', ')
}

/** Mots-clés du texte d'une carte, sans doublon, dans l'ordre de lecture. */
export function cardKeywords(text: TextLine[]): KeywordId[] {
  const out: KeywordId[] = []
  for (const line of text) for (const part of line) if (part.kw && KEYWORDS[part.kw] && !out.includes(part.kw)) out.push(part.kw)
  return out
}

export type CardSize = 'sm' | 'md' | 'lg' | number

/** Largeur de référence en px, égale au jeton --card-w (facteur d'échelle 1). */
export const CARD_BASE_WIDTH = 150

/** Variables de taille d'une carte : --cw (largeur) et --k (échelle par rapport à --card-w). */
export function cardSizeVars(size: CardSize = 'md'): CssVars {
  if (typeof size === 'number') return { '--cw': `${size}px`, '--k': Math.round((size / CARD_BASE_WIDTH) * 1000) / 1000 }
  if (size === 'sm') return { '--cw': 'var(--card-w-sm)', '--k': 'var(--card-k-sm)' }
  if (size === 'lg') return { '--cw': 'var(--card-w-lg)', '--k': 'var(--card-k-lg)' }
  return { '--cw': 'var(--card-w)', '--k': 1 }
}

/** Titre affiché : nom, puis suffixe de transformation. */
export function cardTitle(card: Pick<ResolvedCard, 'name' | 'modName'>): string {
  return card.modName ? `${card.name} ${card.modName}` : card.name
}

/** Taille relative du titre (em) : les titres longs se resserrent pour tenir sur deux lignes au plus. */
export function titleScale(title: string): number {
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length))
  const n = title.length
  if (longest > 11 || n > 22) return 0.82
  if (longest > 9 || n > 15) return 0.92
  return 1.06
}

/** Losanges de coût : au plus 5 dessinés ; au-delà, un seul losange suivi du chiffre. */
export function costGlyphs(cost: number): { diamonds: number; label: string | null } {
  const c = Math.max(0, Math.floor(cost))
  if (c > 5) return { diamonds: 1, label: String(c) }
  return { diamonds: c, label: null }
}

/** Le glyphe d'élément s'affiche pour un élément non physique, ou pour toute carte transformée. */
export function showsElementGlyph(card: Pick<ResolvedCard, 'element' | 'modId'>): boolean {
  return card.element !== 'physique' || Boolean(card.modId)
}
