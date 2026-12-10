// Règles visuelles pures des cartes de relique (testées) : fond, rang, texte d'effet, nom accessible.
import { describePassive } from '../../game/engine/text'
import { KEYWORDS } from '../../game/keywords'
import type { CardPalette, EffectGlyph, KeywordId, RelicDef, RunOutcome, TextLine, TextPart } from '../../game/types'
import { lineGlyph } from './effectLook'

/** Fond de la carte : crème, cyan pour une relique de boss (comme une carte légendaire). */
export function relicSurface(relic: Pick<RelicDef, 'rarity'>): CardPalette {
  return relic.rarity === 'boss' ? 'cyan' : 'creme'
}

/** Rang en clair, dans l'infobulle du titre : « Relique », « Relique · rare », « Relique de boss ». */
export function relicKind(relic: Pick<RelicDef, 'rarity'>): string {
  if (relic.rarity === 'rare') return 'Relique · rare'
  if (relic.rarity === 'boss') return 'Relique de boss'
  return 'Relique'
}

/** Icône d'une relique qui n'agit qu'à la prise (PV max, mana max...). L'or n'a pas d'icône d'effet. */
const PICKUP_GLYPH: Partial<Record<RunOutcome['kind'], EffectGlyph>> = {
  hp: 'soin',
  maxHp: 'soin',
  maxEnergy: 'mana',
  xp: 'xp',
  luck: 'chance',
  addCard: 'carte',
}

/** Icône d'effet de la relique : celle de son premier passif, sinon celle de son effet à la prise. */
export function relicGlyph(relic: Pick<RelicDef, 'modifiers' | 'triggers' | 'onPickup'>): EffectGlyph | undefined {
  const first = describePassive(relic.modifiers, relic.triggers)[0]
  const glyph = first ? lineGlyph(first) : undefined
  if (glyph) return glyph
  for (const o of relic.onPickup ?? []) {
    const g = PICKUP_GLYPH[o.kind]
    if (g) return g
  }
  return undefined
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const KEYWORD_BY_NAME = new Map<string, KeywordId>(
  (Object.entries(KEYWORDS) as [KeywordId, { name: string }][]).map(([id, def]) => [def.name.toLowerCase(), id]),
)
/** Un mot-clé entier (« Rage », « armure »), ou un nombre signé (« +1 », « 3 »). */
const TOKENS = new RegExp(
  `(?<![\\p{L}])(${[...KEYWORD_BY_NAME.keys()].map(escape).join('|')})(?![\\p{L}])|([+\\u2212-]?\\d+)`,
  'giu',
)

/**
 * Texte d'effet sur la carte : le texte écrit de la relique (celui des infobulles du combat), avec les codes des
 * cartes jouables : l'icône d'effet en tête, les nombres en valeur, les mots-clés soulignés (définition au survol).
 */
export function relicLines(relic: Pick<RelicDef, 'text' | 'modifiers' | 'triggers' | 'onPickup'>): TextLine[] {
  const parts: TextPart[] = []
  const glyph = relicGlyph(relic)
  if (glyph) parts.push({ t: '', tone: 'icon', icon: glyph })
  let at = 0
  for (const m of relic.text.matchAll(TOKENS)) {
    const i = m.index ?? 0
    if (i > at) parts.push({ t: relic.text.slice(at, i) })
    if (m[1]) parts.push({ t: m[1], tone: 'kw', kw: KEYWORD_BY_NAME.get(m[1].toLowerCase()) })
    else parts.push({ t: m[0], tone: 'num' })
    at = i + m[0].length
  }
  if (at < relic.text.length) parts.push({ t: relic.text.slice(at) })
  return [parts]
}

/**
 * Taille relative du titre (em). La carte carrée est moins haute qu'une carte jouable : le nom tient sur une ligne
 * (les plus longs, « Pierre à aiguiser », se resserrent), pour laisser la place à l'illustration et à l'effet.
 */
export function relicTitleScale(name: string): number {
  const n = name.length
  if (n > 15) return 0.82
  if (n > 12) return 0.92
  return 1
}

/** Nom accessible : nom, rang, texte (« Sablier, Relique rare, Chaque 3e tour : +1 mana »). */
export function relicLabel(relic: Pick<RelicDef, 'name' | 'rarity' | 'text'>): string {
  return [relic.name, relicKind(relic).replace(' · ', ' '), relic.text].join(', ')
}
