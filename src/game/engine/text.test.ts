import { beforeAll, describe, expect, it } from 'vitest'
import { setContent } from '../content'
import { FIXTURE } from './__fixtures__/content'
import { patch, setStatuses, source, start, withSources } from './__fixtures__/helpers'
import { KEYWORDS } from '../keywords'
import { describeCard, describeEffects, describePassive, resolveCard } from './index'
import type { CardDef, Effect, EffectGlyph, Modifier, TextLine, TextPart, Trigger } from '../types'

beforeAll(() => setContent(FIXTURE))

/** Ligne sans son icône de tête : les indices des parties sont ceux du texte. */
const body = (line: TextLine) => line.filter((p) => p.tone !== 'icon')
/** Texte brut : l'icône (texte vide) n'y laisse rien. */
const plain = (lines: TextLine[]) => lines.map((l) => body(l).map((p) => p.t).join(''))
/** Icône de tête de chaque ligne (null : ligne sans icône). */
const glyphs = (lines: TextLine[]) => lines.map((l) => (l[0]?.tone === 'icon' ? l[0].icon : null))
const icon = (glyph: EffectGlyph): TextPart => ({ t: '', tone: 'icon', icon: glyph })
/** Lignes d'une carte sans leurs icônes. */
const parts = (...args: Parameters<typeof describeCard>) => describeCard(...args).map(body)
const card = (defId: string, extra: { upgraded?: boolean; mod?: string } = {}) =>
  resolveCard({ uid: 'u', defId, upgraded: false, ...extra })

/** Carte de test construite à partir d'effets. */
function fake(effects: Effect[], extra: Partial<CardDef> = {}) {
  setContent({
    ...FIXTURE,
    cards: {
      ...FIXTURE.cards,
      fake: { id: 'fake', name: 'Test', type: 'competence', cost: 1, rarity: 'commune', target: 'enemy', art: 'epee', upgrade: {}, effects, ...extra },
    },
  })
  const c = card('fake')
  setContent(FIXTURE)
  return c
}

describe('describeCard : formats', () => {
  it('dégâts : simple, coups multiples, à tous, au hasard', () => {
    expect(plain(describeCard(card('frappe')))).toEqual(['6 dégâts'])
    expect(plain(describeCard(card('triple')))).toEqual(['2×3 dégâts'])
    expect(plain(describeCard(card('balayage')))).toEqual(['4 dégâts à tous'])
    expect(plain(describeCard(card('rafale')))).toEqual(['3×4 dégâts au hasard'])
  })

  it('dégâts : perce, bonus contre l’armure, vol de vie, altération à l’impact ; l’élément ne s’écrit pas', () => {
    expect(plain(describeCard(card('percee')))).toEqual(['5 dégâts, Perce 3'])
    expect(plain(describeCard(card('brisegarde')))).toEqual(['4 dégâts', '+5 si la cible a de l’armure'])
    expect(plain(describeCard(card('morsure')))).toEqual(['3×2 dégâts', 'Vol de vie 3'])
    expect(plain(describeCard(card('tison')))).toEqual(['3 dégâts', 'Brûlure 2 par coup'])
    const onHit = parts(card('tison'))[1]
    expect(onHit[0]).toEqual({ t: 'Brûlure', tone: 'kw', kw: 'brulure' })
    expect(parts(card('brisegarde'))[1][2]).toEqual({ t: 'armure', tone: 'kw', kw: 'armure' })
  })

  it('armure, soin, pioche, mana, XP, altérations, perte de PV, carte ajoutée, bonus élémentaire', () => {
    expect(describeCard(card('garde'))).toEqual([
      [icon('armure'), { t: '5', tone: 'num' }, { t: ' ' }, { t: 'armure', tone: 'kw', kw: 'armure' }],
    ])
    expect(plain(describeCard(card('soin')))).toEqual(['Soigne 6', 'Éphémère'])
    expect(plain(describeCard(card('pioche')))).toEqual(['Pioche 2', 'Éphémère'])
    expect(plain(describeCard(card('elan')))).toEqual(['+1 mana', 'Éphémère'])
    expect(plain(describeCard(card('etude')))).toEqual(['+3 XP', 'Éphémère'])
    expect(plain(describeCard(card('marque')))).toEqual(['Marque 3'])
    expect(plain(describeCard(card('marques')))).toEqual(['Marque 2 à tous'])
    expect(plain(describeCard(card('colere')))).toEqual(['Rage 4'])
    expect(plain(describeCard(card('sacrifice')))).toEqual(['Perds 3 PV', '+2 mana'])
    expect(plain(describeCard(card('renfort')))).toEqual(['Ajoute Frappe en main'])
    expect(plain(describeCard(card('etincelle')))).toEqual(['4 dégâts'])
    expect(plain(describeCard(card('coup_garde')))).toEqual(['4 dégâts', '4 armure'])
  })

  it('icône en tête de chaque ligne d’effet, selon l’effet principal ; aucune sur un mot-clé seul', () => {
    expect(glyphs(describeCard(card('brisegarde')))).toEqual(['degats', 'brise-armure'])
    expect(glyphs(describeCard(card('morsure')))).toEqual(['degats', 'soin'])
    expect(glyphs(describeCard(card('tison')))).toEqual(['degats', 'brulure'])
    expect(glyphs(describeCard(card('soin')))).toEqual(['soin', null])
    expect(glyphs(describeCard(card('pioche')))).toEqual(['pioche', null])
    expect(glyphs(describeCard(card('elan')))).toEqual(['mana', null])
    expect(glyphs(describeCard(card('etude')))).toEqual(['xp', null])
    expect(glyphs(describeCard(card('marques')))).toEqual(['marque'])
    expect(glyphs(describeCard(card('colere')))).toEqual(['rage'])
    expect(glyphs(describeCard(card('sacrifice')))).toEqual(['perte-pv', 'mana'])
    expect(glyphs(describeCard(card('renfort')))).toEqual(['carte'])
    expect(glyphs(describeCard(card('coup_garde')))).toEqual(['degats', 'armure'])
    expect(glyphs(describeCard(card('blessure')))).toEqual([null])
    expect(glyphs(describeCard(card('frappe', { mod: 'embrasee' })))).toEqual(['degats', 'soin', 'brulure', 'pioche', null])
    expect(glyphs(describeEffects([{ kind: 'summon', enemyId: 'serviteur', count: 2 }]))).toEqual(['invocation'])
    expect(glyphs(describeEffects([{ kind: 'loseHp', amount: 2, target: 'allEnemies' }]))).toEqual(['perte-pv'])
    expect(glyphs(describeEffects([{ kind: 'damage', amount: 2, target: 'target', scalePerAlly: 1 }]))).toEqual(['degats', 'degats'])
  })

  it('mots-clés : Éphémère et Injouable en dernière ligne', () => {
    const last = describeCard(card('soin')).at(-1)
    expect(last).toEqual([{ t: 'Éphémère', tone: 'kw', kw: 'ephemere' }])
    expect(describeCard(card('blessure'))).toEqual([[{ t: 'Injouable', tone: 'kw', kw: 'injouable' }]])
  })

  it('nombres : ton « num » sans contexte ; dégâts par coup × coups, comme les intentions', () => {
    const [line] = describeCard(card('triple'))
    expect(line).toEqual([icon('degats'), { t: '2', tone: 'num' }, { t: '×' }, { t: '3', tone: 'num' }, { t: ' dégâts' }])
  })

  it('forge et transformation', () => {
    expect(plain(describeCard(card('frappe', { upgraded: true })))).toEqual(['9 dégâts'])
    expect(plain(describeCard(card('frappe', { mod: 'embrasee' })))).toEqual([
      '8×2 dégâts, Perce 2',
      'Vol de vie 1',
      'Brûlure 1 par coup',
      'Pioche 1',
      'Éphémère',
    ])
  })

  it('autres formats', () => {
    expect(plain(describeCard(fake([{ kind: 'loseHp', amount: 2, target: 'allEnemies' }])))).toEqual(['Fait perdre 2 PV à tous'])
    expect(plain(describeCard(fake([{ kind: 'addCard', cardId: 'blessure', to: 'discard', count: 2 }])))).toEqual([
      'Ajoute 2 Blessures en défausse',
    ])
    expect(plain(describeCard(fake([{ kind: 'energy', amount: -1 }])))).toEqual(['-1 mana'])
    // Texte libre : sans icône, comme un mot-clé seul.
    expect(describeCard(fake([], { text: 'Texte libre.' }))).toEqual([[{ t: 'Texte libre.' }]])
    expect(plain(describeEffects([{ kind: 'summon', enemyId: 'serviteur', count: 2 }]))).toEqual(['Invoque 2 Serviteur'])
  })

  it('une icône par ligne au plus : en tête, texte vide ; les effets d’un déclencheur n’en gardent qu’une', () => {
    const lines = [
      ...describeCard(card('frappe', { mod: 'embrasee', upgraded: true })),
      ...describeCard(card('aura')),
      ...describePassive([], [{ on: 'combatStart', effects: [{ kind: 'status', status: 'force', stacks: 1, target: 'self' }, { kind: 'draw', amount: 2 }] }]),
    ]
    for (const line of lines) {
      const icons = line.filter((p) => p.tone === 'icon')
      expect(icons.length).toBeLessThanOrEqual(1)
      if (icons.length === 0) continue
      expect(line[0]).toBe(icons[0])
      expect(icons[0].t).toBe('')
      expect(icons[0].icon).toBeTruthy()
    }
    expect(glyphs(lines.slice(-1))).toEqual(['force'])
  })
})

describe('describeCard : valeurs effectives en combat', () => {
  it('Force : dégâts en hausse (up)', () => {
    const s = setStatuses(start(), 'player', { force: 2 })
    const [line] = parts(card('frappe'), { state: s, targetUid: 'e1' })
    expect(line[0]).toEqual({ t: '8', tone: 'up' })
  })

  it('Gel : dégâts en baisse (down), plancher 0', () => {
    let [line] = parts(card('triple'), { state: setStatuses(start(), 'player', { gel: 1 }) })
    expect(line).toEqual([{ t: '1', tone: 'down' }, { t: '×' }, { t: '3', tone: 'num' }, { t: ' dégâts' }])
    ;[line] = parts(card('frappe'), { state: setStatuses(start(), 'player', { gel: 9 }) })
    expect(line[0]).toEqual({ t: '0', tone: 'down' })
  })

  it('valeur identique à la base : ton « num »', () => {
    const s = setStatuses(start(), 'player', { force: 2, gel: 2 })
    expect(parts(card('frappe'), { state: s })[0][0]).toEqual({ t: '6', tone: 'num' })
  })

  it('cible : Marque, bonus contre l’armure, vsStatus ; l’unique ennemi vivant est la cible par défaut', () => {
    let s = setStatuses(start({ enemies: ['mannequin', 'mannequin'] }), 'e2', { marque: 3 })
    expect(parts(card('frappe'), { state: s })[0][0].t).toBe('6')
    expect(parts(card('frappe'), { state: s, targetUid: 'e2' })[0][0]).toEqual({ t: '9', tone: 'up' })
    s = patch(start(), 'e1', { block: 2 })
    expect(parts(card('brisegarde'), { state: s })[0][0]).toEqual({ t: '9', tone: 'up' })
    // Dégâts à tous : la Marque d'un seul ennemi ne compte pas.
    s = setStatuses(start({ enemies: ['mannequin', 'mannequin'] }), 'e1', { marque: 3 })
    expect(parts(card('balayage'), { state: s, targetUid: 'e1' })[0][0]).toEqual({ t: '4', tone: 'num' })
  })

  it('Rage : seulement pour une carte Attaque', () => {
    const s = setStatuses(start(), 'player', { rage: 3 })
    expect(parts(card('frappe'), { state: s })[0][0]).toEqual({ t: '9', tone: 'up' })
    expect(parts(card('coup_garde'), { state: s })[0][0]).toEqual({ t: '4', tone: 'num' })
  })

  it('élément et modificateurs : lieu, pouvoir, soins, XP, altérations', () => {
    let s = withSources(start(), source('m', { modifiers: [{ kind: 'damageBonus', amount: 2, element: 'feu' }] }))
    expect(parts(card('tison'), { state: s })[0][0]).toEqual({ t: '5', tone: 'up' })
    expect(parts(card('frappe', { mod: 'embrasee' }), { state: s })[0][0]).toEqual({ t: '10', tone: 'up' })
    s = start({ placeId: 'sanctuaire' })
    expect(parts(card('soin'), { state: s })[0][1]).toEqual({ t: '9', tone: 'up' })
    s = withSources(start(), source('x', { modifiers: [{ kind: 'xpPct', pct: 50, source: 'cards' }] }))
    expect(parts(card('etude'), { state: s })[0][0]).toEqual({ t: '+4', tone: 'up' })
    s = withSources(start(), source('b', { modifiers: [{ kind: 'statusBonus', status: 'brulure', amount: 1 }] }))
    expect(parts(card('tison'), { state: s })[1][2]).toEqual({ t: '3', tone: 'up' })
  })

  it('en combat, les icônes restent celles du texte de base', () => {
    const s = setStatuses(start(), 'player', { force: 2 })
    expect(glyphs(describeCard(card('frappe', { mod: 'embrasee' }), { state: s }))).toEqual(
      glyphs(describeCard(card('frappe', { mod: 'embrasee' }))),
    )
  })
})

describe('describeCard : la carte ne ment pas sur ses propres effets', () => {
  it('Marque posée par la carte, puis dégâts : la Marque et le bonus contre cible marquée comptent (R3)', () => {
    const c = fake(
      [
        { kind: 'status', status: 'marque', stacks: 2, target: 'target' },
        { kind: 'damage', amount: 4, target: 'target' },
      ],
      { type: 'attaque' },
    )
    const s = withSources(start(), source('oeil', { modifiers: [{ kind: 'damageBonus', amount: 3, vsStatus: 'marque' }] }))
    expect(parts(c, { state: s, targetUid: 'e1' })[1][0]).toEqual({ t: '9', tone: 'up' })
    // Sans contexte de combat : valeurs de base.
    expect(plain(describeCard(c))).toEqual(['Marque 2', '4 dégâts'])
  })

  it('Force posée sur soi avant les dégâts, altération à l’impact avant un second coup', () => {
    const c = fake([
      { kind: 'status', status: 'force', stacks: 2, target: 'self' },
      { kind: 'damage', amount: 3, hits: 2, target: 'target', onHit: { status: 'marque', stacks: 1 } },
      { kind: 'damage', amount: 1, target: 'target' },
    ])
    const lines = parts(c, { state: start(), targetUid: 'e1' })
    expect(lines[1][0]).toEqual({ t: '5', tone: 'up' })
    // 1 + Force 2 + Marque 2 (deux coups à l'impact).
    expect(lines[3][0]).toEqual({ t: '5', tone: 'up' })
  })

  it('XP : plafond par combat appliqué, ton « down » quand il réduit le gain (ABUS-3)', () => {
    let s = withSources(start(), source('x', { modifiers: [{ kind: 'xpPct', pct: 100, source: 'cards' }] }))
    expect(parts(card('etude'), { state: s })[0][0]).toEqual({ t: '+6', tone: 'up' })
    s = { ...s, xpEarned: 6 }
    expect(parts(card('etude'), { state: s })[0][0]).toEqual({ t: '+4', tone: 'down' })
    s = { ...s, xpEarned: 10 }
    expect(parts(card('etude'), { state: s })[0][0]).toEqual({ t: '+0', tone: 'down' })
  })

  it('vol de vie : bonus de soin compris, puis plafond par combat (ABUS-1, ABUS-3)', () => {
    let s = withSources(start(), source('alchimie', { modifiers: [{ kind: 'healPct', pct: 50 }] }))
    expect(describeCard(card('morsure'), { state: s })[1]).toEqual([icon('soin'), { t: 'Vol de vie ' }, { t: '4', tone: 'up' }])
    s = { ...s, counters: { ...s.counters, lifesteal: 8 } }
    expect(parts(card('morsure'), { state: s })[1][1]).toEqual({ t: '2', tone: 'down' })
  })

  it('bonus élémentaire : effet réel quand l’élément est connu, sinon le mot-clé expliqué (R5)', () => {
    expect(describeCard(card('etincelle'))[0]).toEqual([icon('degats'), { t: '4', tone: 'num' }, { t: ' dégâts' }])
    expect(plain(describeEffects([{ kind: 'elementProc', element: 'feu' }]))).toEqual(['Brûlure 3'])
    expect(glyphs(describeEffects([{ kind: 'elementProc', element: 'feu' }]))).toEqual(['brulure'])
    expect(plain(describeEffects([{ kind: 'elementProc', element: 'arcane' }]))).toEqual(['Pioche 1'])
    expect(glyphs(describeEffects([{ kind: 'elementProc', element: 'arcane' }]))).toEqual(['pioche'])
    const [line] = describeEffects([{ kind: 'elementProc' }])
    expect(line).toEqual([icon('elementaire'), { t: 'Bonus élémentaire', tone: 'kw', kw: 'elementaire' }])
    expect(KEYWORDS.elementaire.text).toBe('Selon l’élément de la carte : Brûlure 3 (feu), Gel 2 (glace), 4 dégâts (foudre), Poison 3 (poison).')
  })
})

describe('describePassive', () => {
  it('compteurs everyN : une seule tournure « Chaque Ne »', () => {
    const t = (on: Trigger['on']) => plain(describePassive([], [{ on, filter: { everyN: 3 }, effects: [{ kind: 'draw', amount: 1 }] }]))[0]
    expect(t('turnStart')).toBe('Chaque 3e tour : Pioche 1')
    expect(t('turnEnd')).toBe('Fin de chaque 3e tour : Pioche 1')
    expect(t('roundEnd')).toBe('Fin de chaque 3e round : Pioche 1')
    expect(t('cardPlayed')).toBe('Chaque 3e carte : Pioche 1')
    expect(t('enemyDied')).toBe('Chaque 3e ennemi vaincu : Pioche 1')
    expect(t('playerHit')).toBe('Chaque 3e coup subi : Pioche 1')
  })

  it('déclencheurs : texte, et l’icône du premier effet en tête de ligne', () => {
    const lines = describePassive(
      [],
      [
        { on: 'cardPlayed', filter: { cardType: 'attaque', everyN: 3 }, effects: [{ kind: 'status', status: 'rage', stacks: 4, target: 'self' }] },
        { on: 'cardPlayed', filter: { cardType: 'pouvoir' }, effects: [{ kind: 'draw', amount: 1 }] },
        { on: 'cardPlayed', filter: { elemental: true }, effects: [{ kind: 'elementProc' }] },
        { on: 'cardPlayed', filter: { element: 'feu', firstPerTurn: true }, effects: [{ kind: 'energy', amount: 1 }] },
        { on: 'combatStart', effects: [{ kind: 'status', status: 'force', stacks: 1, target: 'self' }, { kind: 'draw', amount: 2 }] },
        { on: 'enemyDied', filter: { notSummon: true }, limit: 1, effects: [{ kind: 'heal', amount: 5 }] },
        { on: 'playerHit', effects: [{ kind: 'damage', amount: 2, target: 'target' }] },
        { on: 'roundEnd', side: 'all', effects: [{ kind: 'loseHp', amount: 2, target: 'self' }] },
        { on: 'turnEnd', filter: { everyN: 2 }, effects: [{ kind: 'block', amount: 4 }] },
      ],
    )
    expect(plain(lines)).toEqual([
      'Chaque 3e Attaque : Rage 4',
      'Après une Aura : Pioche 1',
      'Après un élément : bonus',
      'Après une carte de feu (1×/tour) : +1 mana',
      'Début du combat : Force 1, Pioche 2',
      'Ennemi vaincu (hors invocation, max 1) : Soigne 5',
      'Coup subi : 2 dégâts',
      'Fin du round (tous) : Perds 2 PV',
      'Fin de chaque 2e tour : 4 armure',
    ])
    expect(glyphs(lines)).toEqual(['rage', 'pioche', 'elementaire', 'mana', 'force', 'soin', 'degats', 'perte-pv', 'armure'])
  })

  it('modificateurs : texte et icône', () => {
    const lines = describePassive([
      { kind: 'damageBonus', amount: 2, element: 'feu' },
      { kind: 'damageBonus', amount: 3, whenSelfHpBelowPct: 50 },
      { kind: 'damageBonus', amount: 2, vsStatus: 'marque' },
      { kind: 'damageBonus', amount: 1, side: 'enemies' },
      { kind: 'critChance', pct: 10 },
      { kind: 'healPct', pct: 50, side: 'all' },
      { kind: 'xpPct', pct: 20, source: 'cards' },
      { kind: 'costDelta', amount: -1, minCost: 2 },
      { kind: 'costDelta', amount: -1, firstTurnOnly: true },
      { kind: 'statusBonus', status: 'poison', amount: 1 },
    ])
    expect(plain(lines)).toEqual([
      'Feu +2',
      'Dégâts +3 sous 50 % PV',
      'Dégâts +2 contre Marque',
      'Ennemis : Dégâts +1',
      'Coup double 10 %',
      'Tous : Soins +50 %',
      'XP des cartes +20 %',
      'Coût -1 (cartes à 2+)',
      'Tour 1 : coût -1',
      '+1 cumul de Poison',
    ])
    expect(glyphs(lines)).toEqual(['feu', 'degats', 'degats', 'degats', 'coup-double', 'soin', 'xp', 'mana', 'mana', 'poison'])
    const element = (e: 'glace' | 'foudre' | 'poison' | 'arcane' | 'physique') => glyphs(describePassive([{ kind: 'damageBonus', amount: 1, element: e }]))[0]
    expect([element('glace'), element('foudre'), element('poison'), element('arcane'), element('physique')]).toEqual([
      'glace',
      'foudre',
      'poison',
      'arcane',
      'degats',
    ])
  })

  it('même bonus aux quatre éléments : une seule ligne ; le bonus élémentaire garde son infobulle', () => {
    const all = (amount: number, side?: 'enemies'): Modifier[] =>
      (['feu', 'glace', 'foudre', 'poison'] as const).map((element) => ({ kind: 'damageBonus', amount, element, side }))
    expect(plain(describePassive(all(2)))).toEqual(['Éléments +2'])
    expect(glyphs(describePassive(all(2)))).toEqual(['elementaire'])
    expect(plain(describePassive([{ kind: 'critChance', pct: 10 }, ...all(1, 'enemies')]))).toEqual(['Coup double 10 %', 'Ennemis : Éléments +1'])
    const uneven = [...all(1).slice(0, 3), { kind: 'damageBonus', amount: 2, element: 'poison' } as const]
    expect(plain(describePassive(uneven))).toEqual(['Feu +1', 'Glace +1', 'Foudre +1', 'Poison +2'])
    expect(glyphs(describePassive(uneven))).toEqual(['feu', 'glace', 'foudre', 'poison'])
    const [line] = describePassive([], [{ on: 'cardPlayed', filter: { elemental: true }, effects: [{ kind: 'elementProc' }] }])
    expect(line.at(-1)).toEqual({ t: 'bonus', tone: 'kw', kw: 'elementaire' })
  })

  it('carte Pouvoir : effets, puis passif', () => {
    expect(plain(describeCard(card('aura')))).toEqual(['Début de tour : 3 armure', 'Feu +2'])
    expect(glyphs(describeCard(card('aura')))).toEqual(['armure', 'feu'])
    expect(parts(card('aura'))[1][2]).toEqual({ t: '+2', tone: 'num' })
  })
})

describe('effets des pouvoirs et des cartes de Chance : chaînes exactes', () => {
  const one = (e: Effect) => plain(describeEffects([e]))
  const self = (status: 'fantome' | 'reserve' | 'echo', stacks: number): Effect => ({ kind: 'status', status, stacks, target: 'self' })

  it('pouvoirs : Charge, doublement, propagation, retour de la défausse, Mise à mort, pouvoirs prêts', () => {
    expect(one({ kind: 'blockToDamage' })).toEqual(['Perds ton armure, inflige autant de dégâts'])
    expect(one({ kind: 'multiplyStatus', status: 'rage', factor: 2 })).toEqual(['Double ta Rage'])
    expect(one({ kind: 'multiplyStatus', status: 'rage', factor: 3 })).toEqual(['Triple ta Rage'])
    expect(one({ kind: 'multiplyStatus', status: 'poison', factor: 2 })).toEqual(['Double ton Poison'])
    expect(one({ kind: 'multiplyStatus', status: 'epines', factor: 2 })).toEqual(['Double tes Épines'])
    expect(one({ kind: 'multiplyStatus', status: 'esquive', factor: 2 })).toEqual(['Double ton Esquive'])
    expect(one({ kind: 'multiplyStatus', status: 'rage', factor: 4 })).toEqual(['Rage ×4'])
    expect(one({ kind: 'spreadStatus', statuses: ['poison', 'saignement'], ratio: 0.5 })).toEqual([
      'Moitié du Poison et du Saignement de la cible sur les autres ennemis',
    ])
    expect(one({ kind: 'spreadStatus', statuses: ['marque'] })).toEqual(['Copie la Marque de la cible sur les autres ennemis'])
    expect(one({ kind: 'recall', cardType: 'attaque' })).toEqual(['Reprends en main ta dernière Attaque défaussée'])
    expect(one({ kind: 'recall', cardType: 'pouvoir' })).toEqual(['Reprends en main ta dernière Aura défaussée'])
    expect(one({ kind: 'detonate', status: 'marque', perStack: 1 })).toEqual(['Retire la Marque de la cible : elle perd autant de PV'])
    expect(one({ kind: 'detonate', status: 'poison', perStack: 2 })).toEqual(['Retire le Poison de la cible : elle perd 2 PV par cumul'])
    expect(one({ kind: 'resetPowers' })).toEqual(['Tes pouvoirs sont prêts'])
  })

  it('altérations des pouvoirs posées sur soi : leur tournure, le mot-clé porté par la tournure', () => {
    expect(one(self('fantome', 2))).toEqual(['Prochaine Attaque : +2 coups'])
    expect(one(self('fantome', 1))).toEqual(['Prochaine Attaque : +1 coup'])
    expect(one(self('reserve', 2))).toEqual(['Garde jusqu’à 2 mana inutilisé pour le prochain tour'])
    expect(one(self('echo', 1))).toEqual(['Double ton prochain bonus élémentaire'])
    expect(describeEffects([self('fantome', 2)])[0][1]).toEqual({ t: 'Prochaine Attaque', tone: 'kw', kw: 'fantome' })
    expect(describeEffects([self('reserve', 2)])[0][1]).toEqual({ t: 'Garde', tone: 'kw', kw: 'reserve' })
    expect(describeEffects([self('echo', 1)])[0].at(-1)).toEqual({ t: 'prochain bonus élémentaire', tone: 'kw', kw: 'echo' })
    // Sur une autre cible : la forme ordinaire.
    expect(one({ kind: 'status', status: 'fantome', stacks: 2, target: 'target' })).toEqual(['Fantôme 2'])
  })

  it('cartes de Chance : pioche choisie, pari ; modificateur de Chance', () => {
    expect(one({ kind: 'drawBest', among: 3 })).toEqual(['Pioche la meilleure des 3 prochaines cartes'])
    expect(one({ kind: 'drawBest', among: 1 })).toEqual(['Pioche 1'])
    const gamble: Effect = { kind: 'gamble', pct: 50, success: [{ kind: 'energy', amount: 1 }], failure: [{ kind: 'draw', amount: 1 }] }
    expect(one(gamble)).toEqual(['50 % : +1 mana, sinon Pioche 1'])
    expect(one({ ...gamble, failure: [] })).toEqual(['50 % : +1 mana'])
    expect(plain(describePassive([{ kind: 'luck', amount: 3 }]))).toEqual(['Chance +3'])
    expect(describePassive([{ kind: 'luck', amount: 3 }])[0]).toEqual([icon('chance'), { t: 'Chance', tone: 'kw', kw: 'chance' }, { t: ' ' }, { t: '+3', tone: 'num' }])
    // Chaîne du document de conception (§1.6) : la règle de la pioche (décision 4) et celle du butin.
    expect(KEYWORDS.chance.text).toBe(
      '4 % de coup de chance par point : en combat, la meilleure des 3 prochaines cartes en plus ; au butin, une 4e carte ou une bonne affaire. 10 au plus.',
    )
  })

  it('icônes des nouvelles lignes', () => {
    const lines = describeEffects([
      { kind: 'blockToDamage' },
      { kind: 'multiplyStatus', status: 'rage', factor: 2 },
      { kind: 'spreadStatus', statuses: ['poison', 'saignement'], ratio: 0.5 },
      { kind: 'recall', cardType: 'attaque' },
      { kind: 'detonate', status: 'marque', perStack: 1 },
      { kind: 'resetPowers' },
      { kind: 'drawBest', among: 3 },
      { kind: 'gamble', pct: 50, success: [], failure: [] },
      self('fantome', 2),
      self('reserve', 2),
      self('echo', 1),
    ])
    expect(glyphs(lines)).toEqual(['degats', 'rage', 'poison', 'carte', 'perte-pv', 'mana', 'pioche', 'chance', 'fantome', 'reserve', 'echo'])
  })

  it('en combat : un Écho en attente double le bonus élémentaire de la carte (valeur de base), en ton up', () => {
    const s = setStatuses(start(), 'player', { echo: 1 })
    expect(parts(card('etincelle'), { state: s })[0][0]).toEqual({ t: '8', tone: 'up' })
    expect(parts(card('givre'), { state: s })[0]).toEqual([{ t: 'Gel', tone: 'kw', kw: 'gel' }, { t: ' ' }, { t: '4', tone: 'up' }])
    expect(parts(card('savoir'), { state: s })[0]).toEqual([{ t: 'Pioche ' }, { t: '2', tone: 'up' }])
    // Un seul bonus doublé par carte : le second redevient normal.
    const twice = fake([{ kind: 'elementProc', element: 'foudre' }, { kind: 'elementProc', element: 'foudre' }])
    expect(parts(twice, { state: s }).map((l) => l[0])).toEqual([{ t: '8', tone: 'up' }, { t: '4', tone: 'num' }])
  })
})
