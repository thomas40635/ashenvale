// Texte des effets d'un lieu : une icône et une ligne courte par effet, écrite comme la règle d'un lieu
// (« Glace +2 », « Soins +50 % pour tous », « Héros : Gel 1 au départ »). Sert au panneau du lieu en combat
// (une pastille par effet, suivie de son texte), à l'infobulle des nœuds de la carte d'acte et au catalogue.
// Chaque ligne fait PLACE_TEXT_MAX caractères au plus (testé) et se lit sans connaître le moteur.
import { KEYWORDS } from '../keywords'
import type {
  ActDef,
  EffectGlyph,
  Element,
  KeywordId,
  Modifier,
  ModifierSide,
  PlaceDef,
  PlaceEffectDef,
  PlaceTone,
  TextLine,
  TextPart,
  Trigger,
} from '../types'
import { describePassive } from './text'
import { placeSourceId } from './util'

/** Effets d'un lieu affichés au plus (panneau du combat) ; le contenu n'en donne jamais davantage (testé). */
export const PLACE_EFFECTS_MAX = 3
/** Longueur maximale d'une ligne de lieu (panneau du combat). */
export const PLACE_TEXT_MAX = 28

export { placeSourceId }

/** Un effet de lieu : son icône et sa ligne. */
export interface PlaceEffect {
  glyph: EffectGlyph
  /** La ligne en clair, ex. « Glace +2 ». */
  text: string
  /** La même ligne en morceaux, sans icône : valeurs ('num') et mots-clés ('kw', avec leur définition). */
  line: TextLine
  /** Ton de l'effet : couleur du rond quand son glyphe n'a pas de couleur propre. */
  tone: PlaceTone
  /** Rang de l'effet dans le lieu : sa source en combat est placeSourceId(place.id, index) (le rond pulse). */
  index: number
}

interface Described {
  glyph: EffectGlyph
  line: TextLine
}

const ELEMENT_NAMES: Record<Element, string> = {
  physique: 'Physique',
  feu: 'Feu',
  glace: 'Glace',
  foudre: 'Foudre',
  poison: 'Poison',
  arcane: 'Arcane',
}

/** Bonus de dégâts d'un élément : l'icône de l'élément, celle de l'altération pour le poison, la lame sinon. */
const ELEMENT_GLYPHS: Record<Element, EffectGlyph> = {
  physique: 'degats',
  feu: 'feu',
  glace: 'glace',
  foudre: 'foudre',
  poison: 'poison',
  arcane: 'arcane',
}

const txt = (t: string): TextPart => ({ t })
const num = (n: number): TextPart => ({ t: String(n), tone: 'num' })
/** Valeur signée avec un vrai signe moins (« +2 », « −2 »), comme les règles écrites. */
const signed = (n: number): TextPart => ({ t: n < 0 ? `−${-n}` : `+${n}`, tone: 'num' })
const kw = (id: KeywordId, lower = false): TextPart => {
  const name = KEYWORDS[id].name
  return { t: lower ? name.toLowerCase() : name, tone: 'kw', kw: id }
}

/** Qui reçoit un effet de début de combat : « Héros : », « Ennemis : », « Tous : ». */
const WHO: Record<ModifierSide, string> = { player: 'Héros : ', enemies: 'Ennemis : ', all: 'Tous : ' }

/**
 * Qui l'effet concerne. Un lieu qui renforce un élément ou une altération change l'élément lui-même : l'effet vaut
 * pour tous sans le dire (« Glace +2 »). Le reste (soins, PV, dégâts) se lit comme réservé au héros : un effet pour
 * tous le dit (« Soins +50 % pour tous »), un effet réservé aux ennemis aussi (« Ennemis : +1 dégât par coup »).
 */
function forWhom(line: TextLine, side: ModifierSide | undefined, natural: ModifierSide): TextLine {
  const s = side ?? 'player'
  if (s === natural) return line
  if (s === 'enemies') return [txt('Ennemis : '), ...line]
  if (s === 'player') return [txt('Héros : '), ...line]
  return [...line, txt(' pour tous')]
}

/** Ligne du moteur (describePassive) pour un effet sans tournure propre au lieu : son icône et son texte. */
function engineLine(modifiers: Modifier[], triggers: Trigger[]): Described {
  const full = describePassive(modifiers, triggers)[0] ?? []
  const head = full[0]
  // Toute ligne d'effet du moteur commence par son icône ; la rosace ne sert que de filet de sécurité.
  const glyph = head?.tone === 'icon' && head.icon ? head.icon : 'elementaire'
  // Un vrai signe moins, comme dans les autres lignes du lieu.
  const line = full.filter((p) => p.tone !== 'icon').map((p) => (/^-\d/.test(p.t) ? { ...p, t: `−${p.t.slice(1)}` } : p))
  return { glyph, line }
}

function modifierEffect(m: Modifier): Described {
  switch (m.kind) {
    case 'damageBonus': {
      const elemental = m.element !== undefined && m.element !== 'physique'
      const line: TextLine = m.element
        ? [txt(`${ELEMENT_NAMES[m.element]} `), signed(m.amount)]
        : [signed(m.amount), txt(Math.abs(m.amount) > 1 ? ' dégâts par coup' : ' dégât par coup')]
      if (m.vsStatus) line.push(txt(' contre '), kw(m.vsStatus))
      if (m.whenSelfHpBelowPct !== undefined) line.push(txt(' sous '), num(m.whenSelfHpBelowPct), txt(' % PV'))
      if (m.vsTargetHpBelowPct !== undefined) line.push(txt(' contre cible sous '), num(m.vsTargetHpBelowPct), txt(' % PV'))
      return { glyph: m.element ? ELEMENT_GLYPHS[m.element] : 'degats', line: forWhom(line, m.side, elemental ? 'all' : 'player') }
    }
    case 'healPct':
      return { glyph: 'soin', line: forWhom([txt('Soins '), signed(m.pct), txt(' %')], m.side, 'player') }
    case 'statusBonus':
      // Chaque application gagne des cumuls : « Poison +1 » seul se lirait comme un bonus de dégâts du poison.
      return { glyph: m.status, line: forWhom([kw(m.status), txt(' '), signed(m.amount), txt(' par application')], m.side, 'all') }
    case 'luck':
      return { glyph: 'chance', line: [kw('chance'), txt(' '), signed(m.amount)] }
    default:
      // XP, coût des cartes, coup double : sans côté, la tournure du moteur est déjà celle d'une règle de lieu.
      return engineLine([m], [])
  }
}

/** Début du combat : altération sur soi, Esquive sur un ennemi au hasard, armure (« Héros : Gel 1 au départ »). */
function combatStartEffect(trig: Trigger): Described | null {
  const [effect] = trig.effects
  const who = WHO[trig.side ?? 'player']
  if (effect.kind === 'status' && effect.target === 'self') {
    // L'Entrave se dit en mana : elle retire du mana au tour 1, puis disparaît.
    if (effect.status === 'entrave') return { glyph: 'mana', line: [txt(who), signed(-effect.stacks), txt(' mana au tour 1')] }
    return { glyph: effect.status, line: [txt(who), kw(effect.status), txt(' '), num(effect.stacks), txt(' au départ')] }
  }
  if (effect.kind === 'status' && effect.target === 'randomEnemy' && effect.status === 'esquive' && (trig.side ?? 'player') === 'player') {
    const hits = effect.stacks > 1 ? ' coups' : ' coup'
    return { glyph: 'esquive', line: [txt('Un ennemi '), kw('esquive', true), txt(' '), num(effect.stacks), txt(hits)] }
  }
  if (effect.kind === 'block' && (effect.target ?? 'self') === 'self') {
    return { glyph: 'armure', line: [txt(who), num(effect.amount), txt(' '), kw('armure', true), txt(' au départ')] }
  }
  return null
}

/** Morts relevés : « Un mort se relève », « Un 2e mort se relève », « Chaque mort se relève ». */
function riseEffect(trig: Trigger, count: number): Described {
  const every = trig.filter?.everyN ?? 1
  const times = count > 1 ? [txt(' ×'), num(count)] : []
  if (every > 1) {
    const lead = trig.limit === 1 ? 'Un ' : 'Chaque '
    return { glyph: 'invocation', line: [txt(lead), num(every), txt('e mort se relève'), ...times] }
  }
  if (trig.limit === undefined) return { glyph: 'invocation', line: [txt('Chaque mort se relève'), ...times] }
  if (trig.limit === 1) return { glyph: 'invocation', line: [txt('Un mort se relève'), ...times] }
  return { glyph: 'invocation', line: [txt('Jusqu’à '), num(trig.limit), txt(' morts se relèvent'), ...times] }
}

function triggerEffect(trig: Trigger): Described {
  const [effect] = trig.effects
  const f = trig.filter ?? {}
  const single = trig.effects.length === 1 && !f.firstPerTurn && !f.cardType && !f.element && !f.elemental
  const plain = single && !f.everyN
  const side = trig.side ?? 'player'
  // Cimetière : le nom du squelette est sur sa carte ; la mort d'un chef finit le combat, le texte n'a pas à le dire.
  if (single && trig.on === 'enemyDied' && effect.kind === 'summon' && side === 'player') return riseEffect(trig, effect.count)
  if (plain && trig.on === 'enemyDied' && effect.kind === 'xp' && side === 'player' && trig.limit === undefined) {
    return { glyph: 'xp', line: [txt('Ennemi vaincu : '), signed(effect.amount), txt(' XP')] }
  }
  if (plain && trig.on === 'combatStart' && trig.limit === undefined) {
    const start = combatStartEffect(trig)
    if (start) return start
  }
  // Volcan : « −2 PV par round pour tous ».
  if (plain && trig.on === 'roundEnd' && effect.kind === 'loseHp' && effect.target === 'self' && trig.limit === undefined) {
    return { glyph: 'perte-pv', line: forWhom([signed(-effect.amount), txt(' PV par round')], trig.side, 'player') }
  }
  return engineLine([], [trig])
}

/** Ligne d'un effet de lieu : son modificateur, sinon son déclencheur (un seul par effet, testé). */
function placeEffect(fx: PlaceEffectDef): Described | null {
  const m = fx.modifiers?.[0]
  if (m) return modifierEffect(m)
  const trig = fx.triggers?.[0]
  return trig && trig.effects.length > 0 ? triggerEffect(trig) : null
}

/**
 * Effets d'un lieu dans l'ordre des données. Un combat de l'acte N applique et affiche les N premiers ; sans acte,
 * tous (catalogue, carte d'acte sans combat).
 */
export function describePlace(place: Pick<PlaceDef, 'effects'>, act?: ActDef['id']): PlaceEffect[] {
  const shown = act === undefined ? place.effects : place.effects.slice(0, act)
  return shown.flatMap((fx, index) => {
    const d = placeEffect(fx)
    if (!d) return []
    return [{ glyph: d.glyph, text: d.line.map((p) => p.t).join(''), line: d.line, tone: fx.tone, index }]
  })
}
