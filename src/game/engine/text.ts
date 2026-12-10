// Texte de carte généré depuis les effets : très court, une ligne par effet, valeurs effectives en combat.
// Chaque ligne d'effet commence par une icône (partie 'icon', texte vide) choisie par son effet principal.
import { ELEMENT_PROC, RULES } from '../config'
import { getContent } from '../content'
import { KEYWORDS } from '../keywords'
import { ELEMENTAL } from '../types'
import type {
  CardType,
  Combatant,
  CombatState,
  Effect,
  EffectGlyph,
  EffectTarget,
  Element,
  HeroPowerDef,
  KeywordId,
  Modifier,
  ModifierSide,
  ResolvedCard,
  StatusId,
  TextLine,
  TextPart,
  Trigger,
} from '../types'
import { damageSpec, hitAmount, playerLifesteal } from './damage'
import { xpAmount } from './effects'
import { healAmount } from './life'
import { combatLuck, luckGamble } from './luck'
import { statusCap, statusStacks } from './statuses'
import { PLAYER, getEnemy, isAlive, livingEnemies, statusOf } from './util'

/** Contexte de combat pour afficher les valeurs effectives. */
interface View {
  state: CombatState
  /** Carte décrite (absente pour un pouvoir du héros). */
  card?: ResolvedCard
  /** Le joueur, avec les altérations déjà posées par les effets précédents de la carte. */
  player: Combatant
  /** Cible des effets 'target' (choisie, ou l'unique ennemi vivant), même remarque. */
  target: Combatant | null
}

const ELEMENT_NAMES: Record<Element, string> = {
  physique: 'Physique',
  feu: 'Feu',
  glace: 'Glace',
  foudre: 'Foudre',
  poison: 'Poison',
  arcane: 'Arcane',
}

// Le type 'pouvoir' s'affiche « Aura » : « Pouvoir » désigne les pouvoirs du héros (boutons hors deck).
const TYPE_NOUNS: Record<CardType, { one: string; fem: boolean }> = {
  attaque: { one: 'Attaque', fem: true },
  defense: { one: 'Défense', fem: true },
  competence: { one: 'Compétence', fem: true },
  pouvoir: { one: 'Aura', fem: true },
}

/** Altérations au féminin, et au pluriel (Épines), pour les articles : « ta Rage », « du Poison », « des Épines ». */
const FEMININE: ReadonlySet<StatusId> = new Set<StatusId>(['force', 'rage', 'marque', 'brulure', 'esquive', 'epines', 'entrave', 'reserve'])
const PLURAL: ReadonlySet<StatusId> = new Set<StatusId>(['epines'])
const startsWithVowel = (status: StatusId) => /^[aeiouéèêh]/i.test(KEYWORDS[status].name)

/** Article d'une altération : possessif (« ta »), partitif (« du »), défini (« la »), espace compris sauf élision. */
function article(status: StatusId, kind: 'mine' | 'some' | 'the'): string {
  const fem = FEMININE.has(status)
  if (PLURAL.has(status)) return { mine: 'tes ', some: 'des ', the: 'les ' }[kind]
  if (startsWithVowel(status)) return { mine: 'ton ', some: 'de l’', the: 'l’' }[kind]
  if (fem) return { mine: 'ta ', some: 'de la ', the: 'la ' }[kind]
  return { mine: 'ton ', some: 'du ', the: 'le ' }[kind]
}

const txt = (t: string): TextPart => ({ t })

/** Icône d'effet en tête de ligne : texte vide, le texte brut d'une ligne n'en garde rien. */
const icon = (glyph: EffectGlyph): TextPart => ({ t: '', tone: 'icon', icon: glyph })

/** Icône de tête d'une ligne, s'il y en a une. */
const glyphOf = (line: TextLine | undefined): EffectGlyph | undefined => (line?.[0]?.tone === 'icon' ? line[0].icon : undefined)

/** La ligne sans son icône (effets mis bout à bout sur une ligne de déclencheur). */
const bare = (line: TextLine): TextLine => line.filter((p) => p.tone !== 'icon')

/** Bonus de dégâts d'un élément : l'icône de l'élément ; le poison prend celle de l'altération, le physique la lame. */
const ELEMENT_GLYPHS: Record<Element, EffectGlyph> = {
  physique: 'degats',
  feu: 'feu',
  glace: 'glace',
  foudre: 'foudre',
  poison: 'poison',
  arcane: 'arcane',
}

/** Nombre : 'num' s'il vaut la base, sinon 'up' ou 'down'. */
function num(value: number, base: number = value, prefix = ''): TextPart {
  const tone = value === base ? 'num' : value > base ? 'up' : 'down'
  return { t: `${prefix}${value}`, tone }
}

function signed(value: number, base: number = value): TextPart {
  return num(value, base, value > 0 ? '+' : '')
}

function kw(id: KeywordId, lower = false): TextPart {
  const name = KEYWORDS[id].name
  return { t: lower ? name.toLowerCase() : name, tone: 'kw', kw: id }
}

/** « de » élidé devant une voyelle (« d’Épines »). */
const de = (word: string) => (/^[aeiouéèêh]/i.test(word) ? 'd’' : 'de ')

function targetSuffix(target: EffectTarget): TextPart[] {
  if (target === 'allEnemies') return [txt(' à tous')]
  if (target === 'randomEnemy') return [txt(' au hasard')]
  return []
}

/** Nom d'une carte, au pluriel sur le premier mot (« 2 Lances », « 2 Coups de grâce »). */
function cardName(id: string, count = 1): string {
  const name = getContent().cards[id]?.name ?? id
  if (count <= 1) return name
  const [first, ...rest] = name.split(' ')
  return [/[sxz]$/i.test(first) ? first : `${first}s`, ...rest].join(' ')
}

/** Coups du Fantôme en attente : ils s'ajoutent à chaque effet 'damage' d'une carte Attaque (pas à ses bonus). */
const ghostHits = (view: View | undefined) => (view?.card?.type === 'attaque' ? statusOf(view.player, 'fantome') : 0)

function describeDamage(e: Extract<Effect, { kind: 'damage' }>, view?: View, extraHits = 0, baseAmount = e.amount): TextLine[] {
  const value = view
    ? hitAmount(
        view.state,
        view.player,
        e.target === 'target' ? view.target : null,
        damageSpec(e, { rage: view.card?.type === 'attaque', element: view.card?.element ?? 'physique' }),
      )
    : e.amount
  const baseHits = e.hits ?? 1
  const hits = baseHits + extraHits
  const dmg = num(value, baseAmount)
  // Dégâts par coup × nombre de coups, comme sur les intentions ennemies ; les coups du Fantôme en ton 'up'.
  const main: TextLine =
    hits > 1 ? [icon('degats'), dmg, txt('×'), num(hits, baseHits), txt(' dégâts')] : [icon('degats'), dmg, txt(' dégâts')]
  main.push(...targetSuffix(e.target))
  // Perce sur la même ligne : une carte transformée (Tir barbelé) garde deux lignes.
  if (e.pierce) main.push(txt(', Perce '), num(e.pierce))
  const lines: TextLine[] = [main]
  if (e.bonusVsBlock) {
    lines.push([icon('brise-armure'), num(e.bonusVsBlock, e.bonusVsBlock, '+'), txt(' si la cible a de l’'), kw('armure', true)])
  }
  if (e.scalePerAlly) lines.push([icon('degats'), num(e.scalePerAlly, e.scalePerAlly, '+'), txt(' par allié')])
  if (e.lifesteal) {
    lines.push([icon('soin'), txt('Vol de vie '), num(view ? playerLifesteal(view.state, e.lifesteal) : e.lifesteal, e.lifesteal)])
  }
  if (e.onHit) {
    const stacks = view ? statusStacks(view.state, PLAYER, e.onHit.status, e.onHit.stacks) : e.onHit.stacks
    lines.push([icon(e.onHit.status), kw(e.onHit.status), txt(' '), num(stacks, e.onHit.stacks), txt(' par coup')])
  }
  return lines
}

/** Bonus élémentaire : l'effet réel si l'élément est connu, sinon le mot-clé (sa définition donne la table). */
function describeProc(element: Element | undefined, view?: View): TextLine[] {
  if (!element) return [[icon('elementaire'), kw('elementaire')]]
  const proc = ELEMENT_PROC[element]
  // Écho en attente : la valeur de base double (ton 'up'), les bonus d'altération s'ajoutent ensuite une fois.
  const k = echoFactor(view)
  const lines: TextLine[] = []
  if (proc.status && proc.stacks) {
    const v = view ? statusStacks(view.state, PLAYER, proc.status, proc.stacks * k) : proc.stacks
    lines.push([icon(proc.status), kw(proc.status), txt(' '), num(v, proc.stacks)])
  }
  if (proc.damage) {
    lines.push(...describeDamage({ kind: 'damage', amount: proc.damage * k, target: 'target', element }, view, 0, proc.damage))
  }
  if (proc.draw) lines.push([icon('pioche'), txt('Pioche '), num(proc.draw * k, proc.draw)])
  return lines
}

/** 2 si un Écho attend le prochain bonus élémentaire du joueur, sinon 1. */
const echoFactor = (view: View | undefined) => (view && statusOf(view.player, 'echo') > 0 ? 2 : 1)

/** Un bonus élémentaire a-t-il lieu pour cet élément (le physique n'en a pas) ? */
const hasProc = (element: Element | undefined) => {
  const p = element ? ELEMENT_PROC[element] : undefined
  return !!p && !!(p.status || p.damage || p.draw)
}

/** Mot-clé porté par une tournure (« Prochaine Attaque » pour le Fantôme) : sa définition au survol. */
const kwAs = (id: KeywordId, t: string): TextPart => ({ t, tone: 'kw', kw: id })

/**
 * Fantôme, Réserve et Écho posés sur soi (pouvoirs) : leur tournure propre plutôt que « Fantôme 2 » ; le mot-clé de
 * la tournure porte la définition. null pour les autres altérations.
 */
function selfStatusPhrase(status: StatusId, value: number, base: number): TextLine | null {
  switch (status) {
    case 'fantome':
      return [icon('fantome'), kwAs('fantome', 'Prochaine Attaque'), txt(' : '), num(value, base, '+'), txt(value > 1 ? ' coups' : ' coup')]
    case 'reserve':
      return [icon('reserve'), kwAs('reserve', 'Garde'), txt(' jusqu’à '), num(value, base), txt(' mana inutilisé pour le prochain tour')]
    case 'echo':
      return [icon('echo'), txt('Double ton '), kwAs('echo', 'prochain bonus élémentaire')]
    default:
      return null
  }
}

/** Effets mis bout à bout sans leurs icônes, joints par « et » (issues d'un pari). */
function joined(effects: readonly Effect[], view?: View): TextLine {
  const out: TextLine = []
  for (const line of effects.flatMap((e) => describeEffect(e, view))) {
    if (out.length > 0) out.push(txt(' et '))
    out.push(...bare(line))
  }
  return out
}

/** Dernière carte d'un type dans la défausse (celle que reprendrait Récupération). */
function lastDiscarded(state: CombatState, cardType: CardType): string | undefined {
  const cards = getContent().cards
  for (let i = state.discardPile.length - 1; i >= 0; i--) {
    const def = cards[state.discardPile[i].defId]
    if (def?.type === cardType) return def.name
  }
  return undefined
}

/** Lignes des effets propres aux pouvoirs et aux cartes de Chance (REGLES §2.8, §2.9). */
function describeSpecial(e: Exclude<Effect, { kind: BaseKind }>, view?: View): TextLine[] {
  switch (e.kind) {
    case 'blockToDamage': {
      const head: TextLine = [icon('degats'), txt('Perds ton '), kw('armure', true), txt(', inflige ')]
      const bonus = e.bonus ?? 0
      const block = view?.player.block ?? 0
      if (!view || block <= 0) return [[...head, txt('autant de dégâts'), ...(bonus ? [txt(', '), num(bonus, bonus, '+')] : [])]]
      // Armure du moment + bonus, puis Force, bonus de dégâts, Marque de la cible et Gel (sans la Rage).
      const base = block + bonus
      const value = hitAmount(view.state, view.player, view.target, damageSpec({ kind: 'damage', amount: base, target: 'target' }, { rage: false, element: 'physique' }))
      return [[...head, num(value, base), txt(' dégâts')]]
    }
    case 'multiplyStatus': {
      const verb = e.factor === 2 ? 'Double' : e.factor === 3 ? 'Triple' : undefined
      const line: TextLine = verb
        ? [icon(e.status), txt(`${verb} ${article(e.status, 'mine')}`), kw(e.status)]
        : [icon(e.status), kw(e.status), txt(' ×'), num(e.factor)]
      const cur = view ? statusOf(view.player, e.status) : 0
      if (cur > 0) {
        const after = Math.min(statusCap(e.status), Math.floor(cur * e.factor))
        line.push(txt(' ('), num(cur), txt(' → '), num(after, cur), txt(')'))
      }
      return [line]
    }
    case 'spreadStatus': {
      const ratio = e.ratio ?? 1
      const target = view?.target
      if (target) {
        // En combat : les cumuls que recevraient les autres ennemis.
        const given = e.statuses.map((s) => ({ s, n: Math.floor(statusOf(target, s) * ratio) })).filter((x) => x.n > 0)
        if (given.length > 0) {
          const line: TextLine = [icon(given[0].s)]
          given.forEach(({ s, n }, i) => line.push(...(i > 0 ? [txt(' et ')] : []), kw(s), txt(' '), num(n)))
          line.push(txt(' sur les autres ennemis'))
          return [line]
        }
      }
      const lead = ratio === 0.5 ? 'Moitié ' : ratio === 1 ? 'Copie ' : `${Math.round(ratio * 100)} % `
      const line: TextLine = [icon(e.statuses[0] ?? 'poison'), txt(lead)]
      e.statuses.forEach((s, i) => line.push(txt(`${i > 0 ? ' et ' : ''}${article(s, ratio === 1 ? 'the' : 'some')}`), kw(s)))
      line.push(txt(' de la cible sur les autres ennemis'))
      return [line]
    }
    case 'recall': {
      const name = view ? lastDiscarded(view.state, e.cardType) : undefined
      if (name) return [[icon('carte'), txt(`Reprends ${name} en main`)]]
      const noun = TYPE_NOUNS[e.cardType]
      return [[icon('carte'), txt(`Reprends en main ${noun.fem ? 'ta dernière' : 'ton dernier'} ${noun.one} ${noun.fem ? 'défaussée' : 'défaussé'}`)]]
    }
    case 'detonate': {
      const head: TextLine = [icon('perte-pv'), txt(`Retire ${article(e.status, 'the')}`), kw(e.status), txt(' de la cible : elle perd ')]
      const stacks = view?.target ? statusOf(view.target, e.status) : 0
      if (stacks > 0) return [[...head, num(stacks * e.perStack), txt(' PV')]]
      return [[...head, ...(e.perStack === 1 ? [txt('autant de PV')] : [num(e.perStack), txt(' PV par cumul')])]]
    }
    case 'resetPowers':
      return [[icon('mana'), txt('Tes pouvoirs sont prêts')]]
    case 'drawBest':
      if (e.among <= 1) return [[icon('pioche'), txt('Pioche '), num(1)]]
      return [[icon('pioche'), txt('Pioche la meilleure des '), num(e.among), txt(' prochaines cartes')]]
    case 'gamble': {
      // Pourcentage effectif en combat : relevé par la Chance (ton 'up').
      const pct = view ? luckGamble(e.pct, combatLuck(view.state)) : e.pct
      const line: TextLine = [icon('chance'), num(pct, e.pct), txt(' % : '), ...joined(e.success, view)]
      if (e.failure.length > 0) line.push(txt(', sinon '), ...joined(e.failure, view))
      return [line]
    }
  }
}

/** Effets du vocabulaire de départ (cartes, ennemis, passifs, lieux). */
type BaseKind = 'damage' | 'block' | 'heal' | 'draw' | 'energy' | 'xp' | 'status' | 'loseHp' | 'elementProc' | 'summon' | 'addCard'

/** Lignes d'un effet. Sans contexte, valeurs de base. */
export function describeEffect(e: Effect, view?: View): TextLine[] {
  switch (e.kind) {
    case 'damage':
      return describeDamage(e, view, ghostHits(view))
    case 'block':
      return [[icon('armure'), num(e.amount), txt(' '), kw('armure', true)]]
    case 'heal': {
      const v = view ? healAmount(view.state, PLAYER, e.amount) : e.amount
      return [[icon('soin'), txt('Soigne '), num(v, e.amount)]]
    }
    case 'draw':
      return [[icon('pioche'), txt('Pioche '), num(e.amount)]]
    case 'energy':
      return [[icon('mana'), signed(e.amount), txt(' mana')]]
    case 'xp': {
      if (!view) return [[icon('xp'), num(e.amount, e.amount, '+'), txt(' XP')]]
      // Plafond d'XP des cartes par combat : la valeur affichée est le gain réel.
      const boosted = xpAmount(view.state, e.amount)
      const v = Math.min(boosted, Math.max(0, RULES.maxCardXpPerCombat - view.state.xpEarned))
      return [[icon('xp'), v < boosted ? { t: `+${v}`, tone: 'down' } : num(v, e.amount, '+'), txt(' XP')]]
    }
    case 'status': {
      const v = view ? statusStacks(view.state, PLAYER, e.status, e.stacks) : e.stacks
      const phrase = e.target === 'self' ? selfStatusPhrase(e.status, v, e.stacks) : null
      if (phrase) return [phrase]
      return [[icon(e.status), kw(e.status), txt(' '), num(v, e.stacks), ...targetSuffix(e.target)]]
    }
    case 'loseHp':
      return e.target === 'self'
        ? [[icon('perte-pv'), txt('Perds '), num(e.amount), txt(' PV')]]
        : [[icon('perte-pv'), txt('Fait perdre '), num(e.amount), txt(' PV'), ...targetSuffix(e.target)]]
    case 'elementProc':
      return describeProc(e.element, view)
    case 'summon': {
      const name = getContent().enemies[e.enemyId]?.name ?? e.enemyId
      return [[icon('invocation'), txt('Invoque '), ...(e.count > 1 ? [num(e.count), txt(' ')] : []), txt(name)]]
    }
    case 'addCard': {
      const count = e.count ?? 1
      return [
        [
          icon('carte'),
          txt('Ajoute '),
          ...(count > 1 ? [num(count), txt(' ')] : []),
          txt(cardName(e.cardId, count)),
          txt(e.to === 'hand' ? ' en main' : ' en défausse'),
        ],
      ]
    }
    default:
      return describeSpecial(e, view)
  }
}

/** Effets d'une liste, sans contexte (une ligne par effet, ou plus pour les dégâts). */
export function describeEffects(effects: readonly Effect[]): TextLine[] {
  return effects.flatMap((e) => describeEffect(e))
}

/** Lignes d'effets mises bout à bout, séparées par des virgules, sans leurs icônes. */
function inline(lines: readonly TextLine[]): TextLine {
  const out: TextLine = []
  for (const line of lines) {
    if (out.length > 0) out.push(txt(', '))
    out.push(...bare(line))
  }
  return out
}

/** « Chaque 3e … » : une seule tournure pour tous les compteurs everyN. */
const everyNth = (every: number, noun: string, lead = 'Chaque '): TextLine => [txt(lead), num(every), txt(`e ${noun}`)]

function cardPlayedPrefix(trig: Trigger, every: number): TextLine {
  const f = trig.filter ?? {}
  const noun = f.cardType ? TYPE_NOUNS[f.cardType] : { one: 'carte', fem: true }
  const element = f.element ? ` de ${ELEMENT_NAMES[f.element].toLowerCase()}` : ''
  const elemental = f.elemental ? ' élémentaire' : ''
  if (every > 1) return everyNth(every, `${noun.one}${elemental}${element}`)
  if (f.elemental && !f.cardType && !f.element) return [txt('Après un élément')]
  return [txt(`Après ${noun.fem ? 'une' : 'un'} ${noun.one}${elemental}${element}`)]
}

function triggerPrefix(trig: Trigger): TextLine {
  const every = trig.filter?.everyN ?? 1
  switch (trig.on) {
    case 'combatStart':
      return [txt('Début du combat')]
    case 'turnStart':
      return every > 1 ? everyNth(every, 'tour') : [txt('Début de tour')]
    case 'turnEnd':
      return every > 1 ? everyNth(every, 'tour', 'Fin de chaque ') : [txt('Fin de tour')]
    case 'roundEnd':
      return every > 1 ? everyNth(every, 'round', 'Fin de chaque ') : [txt('Fin du round')]
    case 'cardPlayed':
      return cardPlayedPrefix(trig, every)
    case 'enemyDied':
      return every > 1 ? everyNth(every, 'ennemi vaincu') : [txt('Ennemi vaincu')]
    case 'playerHit':
      return every > 1 ? everyNth(every, 'coup subi') : [txt('Coup subi')]
  }
}

function describeTrigger(trig: Trigger): TextLine {
  const line = triggerPrefix(trig)
  const notes: TextLine[] = []
  if (trig.on === 'enemyDied' && trig.filter?.notSummon) notes.push([txt('hors invocation')])
  if (trig.on === 'enemyDied' && trig.filter?.notLeader) notes.push([txt('hors chef')])
  if (trig.side === 'enemies') notes.push([txt('ennemis')])
  else if (trig.side === 'all') notes.push([txt('tous')])
  if (trig.filter?.firstPerTurn) notes.push([txt('1×/tour')])
  if (trig.limit !== undefined) notes.push([txt('max '), num(trig.limit)])
  if (notes.length > 0) {
    line.push(txt(' ('))
    notes.forEach((n, i) => line.push(...(i > 0 ? [txt(', ')] : []), ...n))
    line.push(txt(')'))
  }
  const effectLines = describeEffects(trig.effects)
  const effects = inline(effectLines)
  // « Après un élément : bonus » : le déclencheur nomme déjà l'élément, le mot-clé garde son infobulle.
  if (trig.filter?.elemental) {
    effects.forEach((p, i) => {
      if (p.kw === 'elementaire') effects[i] = { ...p, t: 'bonus' }
    })
  }
  line.push(txt(' : '), ...effects)
  // L'icône de la ligne est celle de son premier effet (« Début de tour : 3 armure » : l'écu).
  const glyph = glyphOf(effectLines[0])
  return glyph ? [icon(glyph), ...line] : line
}

function sidePrefix(side: ModifierSide | undefined): TextPart[] {
  if (side === 'enemies') return [txt('Ennemis : ')]
  if (side === 'all') return [txt('Tous : ')]
  return []
}

function describeModifier(m: Modifier): TextLine {
  switch (m.kind) {
    case 'damageBonus': {
      const line: TextLine = [
        icon(m.element ? ELEMENT_GLYPHS[m.element] : 'degats'),
        ...sidePrefix(m.side),
        txt(m.element ? ELEMENT_NAMES[m.element] : 'Dégâts'),
        txt(' '),
        signed(m.amount),
      ]
      if (m.vsStatus) line.push(txt(' contre '), kw(m.vsStatus))
      if (m.whenSelfHpBelowPct !== undefined) line.push(txt(' sous '), num(m.whenSelfHpBelowPct), txt(' % PV'))
      if (m.vsTargetHpBelowPct !== undefined) {
        line.push(txt(' contre cible sous '), num(m.vsTargetHpBelowPct), txt(' % PV'))
      }
      return line
    }
    case 'healPct':
      return [icon('soin'), ...sidePrefix(m.side), txt('Soins '), signed(m.pct), txt(' %')]
    case 'xpPct':
      return [icon('xp'), txt(m.source === 'cards' ? 'XP des cartes ' : 'XP '), signed(m.pct), txt(' %')]
    case 'critChance':
      return [icon('coup-double'), txt('Coup double '), num(m.pct), txt(' %')]
    case 'costDelta': {
      const line: TextLine = [icon('mana'), txt(m.firstTurnOnly ? 'Tour 1 : coût ' : 'Coût '), signed(m.amount)]
      if (m.minCost) line.push(txt(' (cartes à '), num(m.minCost), txt('+)'))
      return line
    }
    case 'statusBonus': {
      // « +2 cumuls de Poison » : distinct de « Poison +2 » (dégâts des coups de poison).
      const name = KEYWORDS[m.status].name
      const unit = Math.abs(m.amount) > 1 ? ' cumuls ' : ' cumul '
      return [icon(m.status), ...sidePrefix(m.side), signed(m.amount), txt(`${unit}${de(name)}`), kw(m.status)]
    }
    case 'luck':
      return [icon('chance'), kw('chance'), txt(' '), signed(m.amount)]
  }
}

/** Bonus de dégâts d'un élément du bonus élémentaire, sans condition. */
function plainElementBonus(m: Modifier): m is Extract<Modifier, { kind: 'damageBonus' }> {
  return (
    m.kind === 'damageBonus' &&
    m.element !== undefined &&
    ELEMENTAL.includes(m.element) &&
    m.vsStatus === undefined &&
    m.whenSelfHpBelowPct === undefined &&
    m.vsTargetHpBelowPct === undefined
  )
}

/** Le même bonus aux quatre éléments (Convergence) : une ligne « Éléments +1 » au lieu de quatre. */
function elementsLine(modifiers: readonly Modifier[]): { line: TextLine; merged: Modifier[] } | null {
  const bonus = modifiers.filter(plainElementBonus)
  const first = bonus[0]
  if (!first || bonus.length !== ELEMENTAL.length) return null
  const same = bonus.every((m) => m.amount === first.amount && m.side === first.side)
  if (!same || ELEMENTAL.some((el) => !bonus.some((m) => m.element === el))) return null
  return { line: [icon('elementaire'), ...sidePrefix(first.side), txt('Éléments '), signed(first.amount)], merged: bonus }
}

/** Texte d'un passif (Aura, amélioration, relique, lieu) : déclencheurs puis modificateurs. */
export function describePassive(modifiers: readonly Modifier[] = [], triggers: readonly Trigger[] = []): TextLine[] {
  const elements = elementsLine(modifiers)
  const lines = triggers.map(describeTrigger)
  for (const m of modifiers) {
    if (!elements?.merged.includes(m)) lines.push(describeModifier(m))
    else if (m === elements.merged[0]) lines.push(elements.line)
  }
  return lines
}

/** Combattant après une altération posée `times` fois par la carte elle-même (plafond compris). */
function withStatus(view: View, c: Combatant, status: StatusId, stacks: number, times = 1): Combatant {
  const total = statusOf(c, status) + statusStacks(view.state, PLAYER, status, stacks) * times
  return { ...c, statuses: { ...c.statuses, [status]: Math.min(statusCap(status), total) } }
}

/**
 * Vue pour l'effet suivant : les altérations posées par cet effet sur soi ou sur la cible comptent pour la suite
 * de la carte (ex. Marque puis dégâts), comme à la résolution.
 */
function afterEffect(view: View, e: Effect): View {
  const t = view.target
  if (e.kind === 'status' && e.target === 'self') return { ...view, player: withStatus(view, view.player, e.status, e.stacks) }
  if (e.kind === 'status' && t && (e.target === 'target' || e.target === 'allEnemies')) {
    return { ...view, target: withStatus(view, t, e.status, e.stacks) }
  }
  if (e.kind === 'damage' && e.onHit && t && (e.target === 'target' || e.target === 'allEnemies')) {
    const hits = Math.max(0, (e.hits ?? 1) + ghostHits(view))
    return { ...view, target: withStatus(view, t, e.onHit.status, e.onHit.stacks, hits) }
  }
  if (e.kind === 'elementProc' && hasProc(e.element)) {
    // Le bonus consomme l'Écho : les bonus suivants de la carte ne sont plus doublés.
    const proc = ELEMENT_PROC[e.element ?? 'physique']
    const k = echoFactor(view)
    const statuses = { ...view.player.statuses }
    delete statuses.echo
    let next: View = k > 1 ? { ...view, player: { ...view.player, statuses } } : view
    if (proc.status && proc.stacks && t) next = { ...next, target: withStatus(view, t, proc.status, proc.stacks * k) }
    return next
  }
  return view
}

export function describeCard(card: ResolvedCard, ctx?: { state: CombatState; targetUid?: string }): TextLine[] {
  let view: View | undefined
  if (ctx) {
    let target: Combatant | null = null
    if (ctx.targetUid && isAlive(ctx.state, ctx.targetUid)) target = getEnemy(ctx.state, ctx.targetUid) ?? null
    else if (card.target === 'enemy') {
      const living = livingEnemies(ctx.state)
      if (living.length === 1) target = living[0]
    }
    view = { state: ctx.state, card, player: ctx.state.player, target }
  }
  const lines: TextLine[] = []
  for (const effect of card.effects) {
    // Un bonus élémentaire sans élément prend celui de la carte, comme à la résolution.
    const e: Effect = effect.kind === 'elementProc' && !effect.element ? { ...effect, element: card.element } : effect
    lines.push(...describeEffect(e, view))
    if (view) view = afterEffect(view, e)
  }
  if (card.power) lines.push(...describePassive(card.power.modifiers, card.power.triggers))
  // Sans icône : le texte libre, et les mots-clés seuls (propriétés de la carte, pas des effets).
  if (card.text) lines.push([txt(card.text)])
  if (card.unplayable) lines.push([kw('injouable')])
  if (card.ephemeral) lines.push([kw('ephemere')])
  return lines
}

/**
 * Texte d'un pouvoir du héros (REGLES §2.8), généré depuis ses effets (version améliorée si `upgraded`). Avec un état
 * de combat, il dit ce que le pouvoir fera maintenant, en ton 'up' ou 'down' comme les cartes : armure du moment pour
 * Charge, Rage avant et après pour Sang bouillant, carte qui reviendrait pour Récupération, PV perdus et cumuls
 * transmis par la cible (choisie, ou l'unique ennemi vivant). Le délai ne fait pas partie du texte.
 */
export function describePower(def: HeroPowerDef, upgraded: boolean, ctx?: { state: CombatState; targetUid?: string }): TextLine[] {
  const effects = upgraded ? (def.upgrade.effects ?? def.effects) : def.effects
  let view: View | undefined
  if (ctx) {
    let target: Combatant | null = null
    if (ctx.targetUid && isAlive(ctx.state, ctx.targetUid)) target = getEnemy(ctx.state, ctx.targetUid) ?? null
    else if (def.target === 'enemy') {
      const living = livingEnemies(ctx.state)
      if (living.length === 1) target = living[0]
    }
    view = { state: ctx.state, player: ctx.state.player, target }
  }
  const lines: TextLine[] = []
  for (const e of effects) {
    lines.push(...describeEffect(e, view))
    if (view) view = afterEffect(view, e)
  }
  return lines
}
