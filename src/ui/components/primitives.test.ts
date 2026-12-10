// Primitives partagées : icônes d'effet, pastille d'effet (EffectBadge), jauge à place fixe (Gauge).
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import '../../game/data'
import { getContent } from '../../game/content'
import { describeCard, describeEffects, describePassive, resolveCard } from '../../game/engine'
import { STATUS_IDS } from '../../game/types'
import type { EffectGlyph, TextLine } from '../../game/types'
import { EFFECT_GLYPHS, ICON_NAMES, Icon } from '../icons/Icon'
import type { IconName } from '../icons/Icon'
import { EffectBadge } from './EffectBadge'
import {
  EFFECT_TONES,
  STATUS_TONES,
  badgeOverflow,
  gaugeLabelChars,
  gaugeRatio,
  glyphLabel,
  glyphTone,
  lineGlyph,
  lineText,
  placeBadgeTone,
} from './effectLook'
import { Gauge } from './Gauge'
import { StatusRow } from './StatusRow'

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)
const icon = (name: IconName) => html(createElement(Icon, { name }))

describe('icônes d’effet', () => {
  it('chaque glyphe d’effet a son icône ; chaque altération est un glyphe', () => {
    const names = new Set<string>(ICON_NAMES)
    for (const g of EFFECT_GLYPHS) expect(names.has(`effect-${g}`), g).toBe(true)
    for (const s of STATUS_IDS) expect(EFFECT_GLYPHS).toContain(s)
    expect(new Set(EFFECT_GLYPHS).size).toBe(EFFECT_GLYPHS.length)
  })

  it('le moteur n’écrit que des glyphes que l’interface sait dessiner (vrai contenu)', () => {
    const C = getContent()
    const lines: TextLine[] = [
      ...Object.values(C.cards).flatMap((d) => [false, true].flatMap((upgraded) => describeCard(resolveCard({ uid: 'c', defId: d.id, upgraded })))),
      ...[...Object.values(C.relics), ...Object.values(C.upgrades), ...Object.values(C.places).flatMap((p) => p.effects)].flatMap((p) => describePassive(p.modifiers, p.triggers)),
      ...Object.values(C.heroes).flatMap((h) => describePassive(h.passive.modifiers, h.passive.triggers)),
      ...Object.values(C.enemies).flatMap((e) => [...e.moves, ...(e.phases ?? []).flatMap((p) => p.moves)].flatMap((m) => describeEffects(m.effects))),
    ]
    const used = new Set(lines.map(lineGlyph).filter((g): g is EffectGlyph => g !== undefined))
    for (const g of used) expect(EFFECT_GLYPHS, g).toContain(g)
    expect(used.size).toBeGreaterThan(15)
  })

  it('une même chose garde un seul dessin : altérations, intentions, éléments, interface', () => {
    expect(icon('effect-force')).toBe(icon('status-force'))
    expect(icon('effect-degats')).toBe(icon('intent-attaque'))
    expect(icon('effect-armure')).toBe(icon('intent-defense'))
    expect(icon('effect-invocation')).toBe(icon('intent-invocation'))
    expect(icon('effect-mana')).toBe(icon('energie'))
    expect(icon('effect-soin')).toBe(icon('coeur'))
    expect(icon('effect-feu')).toBe(icon('element-feu'))
    // Dessins propres : écu fendu, cœur fêlé, carte ajoutée, rosace des éléments.
    for (const g of ['brise-armure', 'perte-pv', 'carte', 'elementaire'] as const) {
      expect(icon(`effect-${g}`), g).toMatch(/<(path|circle)\b/)
    }
  })
})

describe('effectLook', () => {
  it('tons : une altération selon sa nature, un élément selon sa couleur, neutre sinon', () => {
    expect([STATUS_TONES.force, STATUS_TONES.rage, STATUS_TONES.esquive, STATUS_TONES.epines]).toEqual(['good', 'good', 'good', 'good'])
    expect([STATUS_TONES.marque, STATUS_TONES.saignement, STATUS_TONES.entrave]).toEqual(['bad', 'bad', 'bad'])
    expect([glyphTone('brulure'), glyphTone('gel'), glyphTone('poison')]).toEqual(['feu', 'glace', 'poison'])
    expect([glyphTone('feu'), glyphTone('glace'), glyphTone('foudre')]).toEqual(['feu', 'glace', 'foudre'])
    expect([glyphTone('degats'), glyphTone('mana'), glyphTone('arcane')]).toEqual(['neutral', 'neutral', 'neutral'])
    for (const s of STATUS_IDS) expect(EFFECT_TONES).toContain(STATUS_TONES[s])
  })

  it('nom en clair de chaque glyphe : celui du mot-clé pour une altération', () => {
    expect(glyphLabel('saignement')).toBe('Saignement')
    expect(glyphLabel('epines')).toBe('Épines')
    expect(glyphLabel('mana')).toBe('Mana')
    expect(glyphLabel('perte-pv')).toBe('Perte de PV')
    for (const g of EFFECT_GLYPHS) expect(glyphLabel(g).length, g).toBeGreaterThan(0)
  })

  it('ligne de texte : icône de tête, puis le texte sans elle', () => {
    const line: TextLine = [{ t: '', tone: 'icon', icon: 'armure' }, { t: '5', tone: 'num' }, { t: ' armure' }]
    expect(lineGlyph(line)).toBe('armure')
    expect(lineText(line)).toEqual([{ t: '5', tone: 'num' }, { t: ' armure' }])
    expect(lineGlyph([{ t: 'Éphémère', tone: 'kw', kw: 'ephemere' }])).toBeUndefined()
    expect(lineGlyph([])).toBeUndefined()
  })

  it('jauge : part remplie bornée, largeur réservée au chiffre le plus long', () => {
    expect(gaugeRatio(40, 80)).toBe(0.5)
    expect([gaugeRatio(0, 80), gaugeRatio(-3, 80), gaugeRatio(5, 0), gaugeRatio(Number.NaN, 80)]).toEqual([0, 0, 0, 0])
    expect(gaugeRatio(90, 80)).toBe(1)
    expect(gaugeLabelChars('70/80', 80)).toBe(5)
    expect(gaugeLabelChars('8', 80)).toBe(5)
    expect(gaugeLabelChars(undefined, 120)).toBe(7)
    expect(gaugeLabelChars('12/20 XP', 20)).toBe(8)
  })

  it('effet d’un lieu : la couleur de son élément ou de son altération, sinon le ton du lieu', () => {
    expect(placeBadgeTone('glace', 'mixte')).toBe('glace')
    expect(placeBadgeTone('poison', 'favorable')).toBe('poison')
    expect(placeBadgeTone('soin', 'favorable')).toBe('good')
    expect(placeBadgeTone('mana', 'mixte')).toBe('neutral')
    expect(placeBadgeTone('perte-pv', 'hostile')).toBe('bad')
  })

  it('rangée bornée : tout tient, ou les premières pastilles et « +N » à la dernière place', () => {
    const items = ['a', 'b', 'c', 'd', 'e']
    expect(badgeOverflow(items, 5)).toEqual({ shown: items, hidden: [] })
    expect(badgeOverflow(items, Infinity)).toEqual({ shown: items, hidden: [] })
    expect(badgeOverflow(items, 4)).toEqual({ shown: ['a', 'b', 'c'], hidden: ['d', 'e'] })
    expect(badgeOverflow(items, 1)).toEqual({ shown: [], hidden: items })
    expect(badgeOverflow(items, -2)).toEqual({ shown: [], hidden: items })
    expect(badgeOverflow([], 0)).toEqual({ shown: [], hidden: [] })
  })
})

describe('EffectBadge', () => {
  it('rond accessible : glyphe, ton, taille, valeur ; le nom ne répète pas la valeur', () => {
    const out = html(createElement(EffectBadge, { glyph: 'saignement', tone: 'bad', value: 3 }))
    expect(out).toContain('role="img"')
    expect(out).toContain('aria-label="Saignement 3"')
    expect(out).toContain('data-glyph="saignement"')
    expect(out).toContain('data-tone="bad"')
    expect(out).toContain('data-size="md"')
    expect(out).toContain('>3<')
    const titled = (title: string, value?: string | number) => html(createElement(EffectBadge, { glyph: 'rage', title, value }))
    expect(titled('Saignement 3', 3)).toContain('aria-label="Saignement 3"')
    expect(titled('Élan', '1/3')).toContain('aria-label="Élan 1/3"')
    expect(html(createElement(EffectBadge, { glyph: 'rage', value: '1/3', label: 'Élan : Chaque 3e Attaque, 1/3' }))).toContain(
      'aria-label="Élan : Chaque 3e Attaque, 1/3"',
    )
    const bare = html(createElement(EffectBadge, { glyph: 'armure', size: 'lg' }))
    expect(bare).toContain('aria-label="Armure"')
    expect(bare).toContain('data-tone="neutral"')
    expect(bare).toContain('data-size="lg"')
    expect(bare).not.toContain('aria-hidden="true">')
  })

  it('accepte la ref de rappel de la table de combat (Binder : flash du passif, cible des étincelles d’XP)', () => {
    const bind = (key: string) => (el: HTMLElement | null) => {
      void key
      void el
      return () => {}
    }
    // Le rendu serveur n'appelle pas les refs : ce test vérifie le type accepté (tsc) et que le rendu reste le même.
    const withRef = html(createElement(EffectBadge, { glyph: 'rage', value: '1/3', ref: bind('passive') }))
    expect(withRef).toBe(html(createElement(EffectBadge, { glyph: 'rage', value: '1/3' })))
    expect(html(createElement(Gauge, { value: 3, max: 8, tone: 'xp', ref: bind('xp') }))).toContain('role="meter"')
  })

  it('sceau d’un Pouvoir posé : double liseré marqué, rien sinon', () => {
    expect(html(createElement(EffectBadge, { glyph: 'armure', seal: true, title: 'Bastion' }))).toContain('data-seal="true"')
    expect(html(createElement(EffectBadge, { glyph: 'armure', title: 'Armure' }))).not.toContain('data-seal')
  })

  it('infobulle seulement avec un titre ou un texte ; focus clavier sur demande', () => {
    expect(html(createElement(EffectBadge, { glyph: 'armure' }))).not.toContain('tabindex')
    expect(html(createElement(EffectBadge, { glyph: 'armure', title: 'Armure', text: 'Absorbe les dégâts.' }))).not.toContain('tabindex')
    expect(html(createElement(EffectBadge, { glyph: 'armure', title: 'Armure', text: 'Absorbe les dégâts.', focusable: true }))).toContain(
      'tabindex="0"',
    )
  })
})

describe('StatusRow', () => {
  const badges = (out: string) => count(out, 'data-glyph=')
  const count = (out: string, needle: string) => out.split(needle).length - 1

  it('pastilles de tête d’abord (passif, Pouvoirs), dans l’ordre donné, puis les altérations', () => {
    const lead = [
      createElement(EffectBadge, { key: 'p', glyph: 'rage', title: 'Élan' }),
      createElement(EffectBadge, { key: 'b', glyph: 'armure', title: 'Bastion', seal: true }),
    ]
    const out = html(createElement(StatusRow, { statuses: { poison: 2, force: 1 }, lead }))
    expect(badges(out)).toBe(4)
    const order = ['Élan', 'Bastion', 'Force 1', 'Poison 2'].map((t) => out.indexOf(`aria-label="${t}`))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(order[0]).toBeGreaterThanOrEqual(0)
  })

  it('au plus `max` pastilles, tête comprise : « +N » regroupe les altérations en trop, en infobulle', () => {
    const statuses = { force: 2, rage: 1, marque: 3, poison: 4 }
    const lead = createElement(EffectBadge, { glyph: 'rage', title: 'Élan' })
    const out = html(createElement(StatusRow, { statuses, lead, max: 4 }))
    // Élan, Force 2, Rage 1, puis « +2 » à la place de Marque et Poison.
    expect(badges(out)).toBe(3)
    expect(out).toContain('data-more="2"')
    expect(out).toContain('aria-label="Autres altérations : Marque 3, Poison 4"')
    expect(out).toContain('>+2<')
    // Tout tient : pas de « +N ».
    expect(html(createElement(StatusRow, { statuses, lead, max: 5 }))).not.toContain('data-more')
    expect(html(createElement(StatusRow, { statuses }))).not.toContain('data-more')
  })

  it('aperçu : valeur à venir qui monte, pastille qui part, pastille à venir ajoutée au bout sans déplacer les autres', () => {
    const out = html(createElement(StatusRow, { statuses: { force: 2, rage: 4, poison: 1 }, forecast: { force: 3, rage: 0, marque: 2 } }))
    expect(badges(out)).toBe(4)
    expect(out).toContain('aria-label="Force 3"')
    expect(out).toMatch(/data-glyph="force"[^>]*data-forecast="up"/)
    expect(out).toMatch(/data-glyph="rage"[^>]*data-forecast="gone"/)
    expect(out).toMatch(/data-glyph="marque"[^>]*data-forecast="new"/)
    expect(out).not.toMatch(/data-glyph="poison"[^>]*data-forecast/)
    // Ordre actuel gardé (Force, Rage, Poison), la Marque à venir au bout.
    const order = ['force', 'rage', 'poison', 'marque'].map((g) => out.indexOf(`data-glyph="${g}"`))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    // Sans altération ni aperçu : rien ; une seule altération à venir suffit à montrer la rangée.
    expect(html(createElement(StatusRow, { statuses: {}, forecast: { poison: 6 } }))).toContain('data-forecast="new"')
  })
})

describe('Gauge', () => {
  it('compteur accessible, part remplie et largeur réservée au chiffre', () => {
    const out = html(createElement(Gauge, { value: 62, max: 80, tone: 'hp', label: '62/80' }))
    expect(out).toContain('role="meter"')
    expect(out).toContain('aria-label="PV"')
    expect(out).toContain('aria-valuenow="62"')
    expect(out).toContain('aria-valuemax="80"')
    expect(out).toContain('aria-valuetext="62 sur 80"')
    expect(out).toContain('--p:0.775')
    expect(out).toContain('--gauge-chars:5')
    expect(out).toContain('>62/80<')
  })

  it('armure à 0 : la jauge garde sa place (barre et chiffre), marquée vide', () => {
    const out = html(createElement(Gauge, { value: 0, max: 80, tone: 'armor', label: '0' }))
    expect(out).toContain('data-empty="true"')
    expect(out).toContain('aria-label="Armure"')
    expect(out).toContain('aria-valuetext="0"')
    expect(out).toContain('--p:0;')
    expect(out).toContain('--gauge-chars:5')
    expect(out).toContain('>0<')
  })

  it('au-delà du maximum : pleine ; nom, taille et case de chiffre sans libellé', () => {
    const over = html(createElement(Gauge, { value: 95, max: 80, tone: 'hp', size: 'lg' }))
    expect(over).toContain('aria-valuenow="80"')
    expect(over).toContain('--p:1')
    expect(over).toContain('data-size="lg"')
    const xp = html(createElement(Gauge, { value: 12, max: 20, tone: 'xp', name: 'Niveau 3, expérience', labelChars: 6, icon: 'xp' }))
    expect(xp).toContain('aria-label="Niveau 3, expérience"')
    expect(xp).toContain('--gauge-chars:6')
    expect(xp).toContain('<svg')
  })
})
