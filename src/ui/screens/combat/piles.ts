// Contenu des piles et des passifs affichés (pur, testé).
import { getContent } from '../../../game/content'
import { describeCard, describePassive, findCard, getCardCost, resolveCard, triggerCount } from '../../../game/engine'
import type { CardInstance, CardType, CombatState, EffectGlyph, HeroDef, PassiveSource, ResolvedCard, TextLine, Trigger } from '../../../game/types'
import { cardTitle } from '../../components/cardLook'
import { lineGlyph, lineText } from '../../components/effectLook'

const TYPE_ORDER: Record<CardType, number> = { attaque: 0, defense: 1, competence: 2, pouvoir: 3 }

/** Ordre d'affichage de la pioche : type, coût, nom. Ne dépend jamais de l'ordre de tirage. */
export function compareCards(a: ResolvedCard, b: ResolvedCard): number {
  return (
    TYPE_ORDER[a.type] - TYPE_ORDER[b.type] ||
    a.cost - b.cost ||
    a.name.localeCompare(b.name, 'fr') ||
    Number(a.upgraded) - Number(b.upgraded) ||
    (a.modId ?? '').localeCompare(b.modId ?? '') ||
    a.uid.localeCompare(b.uid)
  )
}

export type PileName = 'draw' | 'discard' | 'exhaust'

export const PILE_LABELS: Record<PileName, string> = {
  draw: 'Pioche',
  discard: 'Défausse',
  exhaust: 'Éphémères',
}

export function pileCards(state: CombatState, pile: PileName): CardInstance[] {
  if (pile === 'draw') return state.drawPile
  if (pile === 'discard') return state.discardPile
  return state.exhaustPile
}

export interface ViewerCard {
  card: ResolvedCard
  text: TextLine[]
  cost: number
  costTone?: 'up' | 'down'
}

/** Coût affiché d'une carte du combat et son ton par rapport au coût de la carte. */
export function costView(state: CombatState, card: ResolvedCard): { cost: number; costTone?: 'up' | 'down' } {
  const cost = getCardCost(state, card.uid)
  if (cost > card.cost) return { cost, costTone: 'up' }
  if (cost < card.cost) return { cost, costTone: 'down' }
  return { cost }
}

/**
 * Carte du dessus d'une pile face visible (défausse, éphémères) : la dernière arrivée, avec son texte et son coût
 * effectifs ; null si la pile est vide. La pioche reste face cachée : jamais de carte du dessus.
 */
export function topCard(state: CombatState, pile: PileName): ViewerCard | null {
  if (pile === 'draw') return null
  const list = pileCards(state, pile)
  const inst = list[list.length - 1]
  if (!inst) return null
  const card = resolveCard(inst)
  return { card, text: describeCard(card, { state }), ...costView(state, card) }
}

/** Cartes d'une pile pour la visionneuse : la pioche triée (jamais dans l'ordre), les autres de la plus récente à la plus ancienne. */
export function viewerCards(state: CombatState, pile: PileName): ViewerCard[] {
  const cards = pileCards(state, pile).map((inst) => resolveCard(inst))
  const ordered = pile === 'draw' ? cards.sort(compareCards) : cards.reverse()
  return ordered.map((card) => ({ card, text: describeCard(card, { state }), ...costView(state, card) }))
}

// ---------------------------------------------------------------------------
// Passifs : compteur « 2/3 », glyphe du passif du héros, Auras posées, cible d'un flash de déclencheur
// ---------------------------------------------------------------------------

/** Progression du premier déclencheur everyN d'une source (« 2/3 »), ou null. */
export function everyNCounter(state: CombatState, sourceId: string, triggers: readonly Trigger[] | undefined): string | null {
  const i = (triggers ?? []).findIndex((t) => (t.filter?.everyN ?? 1) > 1)
  if (i < 0 || !triggers) return null
  const n = triggers[i].filter?.everyN ?? 1
  return `${triggerCount(state, sourceId, i) % n}/${n}`
}

/** Glyphe de la pastille du passif d'un héros : l'icône de la première ligne de son texte généré. */
export function passiveGlyph(hero: HeroDef): EffectGlyph {
  const [first] = describePassive(hero.passive.modifiers, hero.passive.triggers)
  return (first && lineGlyph(first)) || 'xp'
}

/**
 * Une Aura posée (carte de type 'pouvoir', origine de source 'power'), en pastille sous le héros. Les copies
 * identiques (même nom, même effet) n'en font qu'une.
 */
export interface AuraBadge {
  /** uid de la première copie posée : clé de la pastille, de son élément et de son flash. */
  key: string
  /** Nom de la carte, suffixe de transformation et « + » de forge compris. */
  name: string
  glyph: EffectGlyph
  /** Passif installé (describePassive), une ligne par effet. */
  lines: TextLine[]
  /** Le même passif en clair (« Début de tour : 3 armure »). */
  text: string
  /** Copies posées. */
  count: number
  /** uids des copies : le déclenchement de l'une fait flasher la pastille. */
  uids: string[]
}

/** Une ligne de texte en clair, sans son icône. */
const plain = (line: TextLine) => lineText(line).map((p) => p.t).join('')

/** Auras posées pendant ce combat, dans l'ordre où elles l'ont été. */
export function auraBadges(state: CombatState): AuraBadge[] {
  const out: AuraBadge[] = []
  for (const src of state.sources) {
    if (src.origin !== 'power' || !src.id.startsWith('power:')) continue
    const uid = src.id.slice('power:'.length)
    const inst = findCard(state, uid)
    const card = inst ? resolveCard(inst) : undefined
    const name = card ? `${cardTitle(card)}${card.upgraded ? '+' : ''}` : src.name
    const lines = describePassive(src.modifiers, src.triggers)
    const text = lines.map(plain).join('. ')
    const same = out.find((b) => b.name === name && b.text === text)
    if (same) {
      same.count += 1
      same.uids.push(uid)
      continue
    }
    out.push({ key: uid, name, glyph: (lines[0] && lineGlyph(lines[0])) || 'carte', lines, text, count: 1, uids: [uid] })
  }
  return out
}

export type FlashTarget =
  | { kind: 'passive' }
  | { kind: 'relic'; id: string }
  /** index : rang de l'effet du lieu (source `place:<id>:<i>`, son rond pulse) ; absent : le panneau entier. */
  | { kind: 'place'; index?: number }
  | { kind: 'aura'; uid: string }
  | null

/**
 * Qui doit flasher quand une source se déclenche : héros → pastille de passif, relique, effet du lieu → son rond (une
 * source par effet, `place:<id>:<i>`), Aura posée → sa pastille (uid de la carte : auraBadges donne la pastille de
 * ses copies) ; rien sinon (améliorations de niveau).
 */
export function flashTarget(sourceId: string): FlashTarget {
  const [origin, id, rank] = sourceId.split(':')
  if (origin === 'hero') return { kind: 'passive' }
  if (origin === 'relic' && id) return { kind: 'relic', id }
  if (origin === 'place') {
    const index = rank === undefined || rank === '' ? Number.NaN : Number(rank)
    return Number.isInteger(index) && index >= 0 ? { kind: 'place', index } : { kind: 'place' }
  }
  if (origin === 'power' && id) return { kind: 'aura', uid: id }
  return null
}

/** Source du passif du héros dans le combat. */
export function heroSource(state: CombatState): PassiveSource | undefined {
  return state.sources.find((s) => s.id === `hero:${state.player.heroId}`)
}

/** Reliques de la run, dans l'ordre d'obtention (identifiants inconnus ignorés). */
export function relicList(ids: readonly string[]) {
  const relics = getContent().relics
  return ids.flatMap((id) => (relics[id] ? [relics[id]] : []))
}
