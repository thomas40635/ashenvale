import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ResolvedCard, TextLine } from '../../game/types'
import { STATUS_IDS } from '../../game/types'
import '../../game/data'
import { resolveCard } from '../../game/engine/resolve'
import { INTENT_LABELS } from '../../game/keywords'
import { Icon, ICON_NAMES } from '../icons/Icon'
import { BlockBadge } from './BlockBadge'
import { CardText } from './CardText'
import { CardView } from './CardView'
import { EnergyPips } from './EnergyPips'
import { IntentChip } from './IntentChip'
import { ELEMENTS, NODE_KINDS } from './labels'
import { Pile } from './Pile'
import { Portrait } from './Portrait'
import { StatusRow } from './StatusRow'

// Les illustrations sont écrites en parallèle : on teste le kit sans elles.
vi.mock('../art', () => ({ Illustration: () => null, ART: {} }))

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)
const count = (s: string, needle: string) => s.split(needle).length - 1

const epee: ResolvedCard = {
  id: 'epee',
  defId: 'epee',
  uid: 'c1',
  name: 'Épée',
  type: 'attaque',
  cost: 1,
  rarity: 'base',
  target: 'enemy',
  effects: [],
  element: 'physique',
  art: 'epee',
  upgraded: false,
}
const text: TextLine[] = [[{ t: '6', tone: 'num' }, { t: ' dégâts' }]]

describe('CardView', () => {
  it('titre, un losange par point de mana, coût lisible par les lecteurs d’écran', () => {
    const out = html(createElement(CardView, { card: epee, text, cost: 2 }))
    expect(out).toContain('Épée')
    expect(count(out, '<path d="M5 1.2')).toBe(2)
    expect(out).toContain('2 mana')
    expect(out).not.toContain('role="button"')
  })

  it('forgée : « + » ; transformée : suffixe et glyphe d’élément', () => {
    const out = html(
      createElement(CardView, { card: { ...epee, upgraded: true, modId: 'embrasee', modName: 'embrasée', element: 'feu' }, text, cost: 1 }),
    )
    expect(out).toContain('Épée embrasée')
    expect(out).toContain('>+<')
    expect(out).toContain('aria-label="Feu"')
  })

  it('Épée embrasée : la transformation du vrai contenu donne son visuel peint, posé en image dans le cadre', () => {
    const inst = { uid: 'e1', defId: 'epee', upgraded: false, mod: 'embrasee' }
    const card = resolveCard(inst)
    expect(card.art).toBe('epee-embrasee')
    const out = html(createElement(CardView, { card, text, cost: 1 }))
    expect(out).toMatch(/<img src="[^"]*epee-embrasee[^"]*"/)
    expect(resolveCard({ ...inst, mod: undefined }).art).toBe('epee')
  })

  it('Bouclier : son propre visuel peint, les autres cartes de bouclier gardent le dessin à l’encre', () => {
    const shield = resolveCard({ uid: 'b1', defId: 'bouclier', upgraded: false })
    expect(shield.art).toBe('carte-bouclier')
    expect(html(createElement(CardView, { card: shield, text, cost: 1 }))).toMatch(/<img src="[^"]*bouclier-carte[^"]*"/)
    expect(resolveCard({ uid: 'b2', defId: 'bouclier', upgraded: false, mod: 'epineux' }).art).toBe('carte-bouclier')
  })

  it('cliquable : bouton accessible, sélection et état injouable exposés', () => {
    const out = html(createElement(CardView, { card: epee, text, cost: 1, onClick: () => {}, selected: true, dimmed: true }))
    expect(out).toContain('role="button"')
    expect(out).toContain('tabindex="0"')
    expect(out).toContain('aria-pressed="true"')
    expect(out).toContain('aria-disabled="true"')
  })

  it('bouton : nom accessible séparé, définitions des mots-clés reliées à la carte', () => {
    const withKw: TextLine[] = [...text, [{ t: 'Saignement', tone: 'kw', kw: 'saignement' }, { t: ' 2' }]]
    const out = html(createElement(CardView, { card: epee, text: withKw, cost: 1, onClick: () => {}, 'aria-describedby': 'prix' }))
    expect(out).toContain('aria-label="Épée, Attaque, 1 mana, 6 dégâts. Saignement 2"')
    const ids = /aria-describedby="([^"]+)"/.exec(out)?.[1].split(' ') ?? []
    expect(ids[0]).toBe('prix')
    expect(out).toContain(`<span id="${ids[1]}" class="sr-only">Saignement : `)
    // Plusieurs mots-clés : une phrase chacun, un seul point entre deux (les définitions finissent déjà par un point).
    const many: TextLine[] = [...withKw, [{ t: 'Épines', tone: 'kw', kw: 'epines' }], [{ t: 'Éphémère', tone: 'kw', kw: 'ephemere' }]]
    const desc = /class="sr-only">([^<]*Éphémère[^<]*)</.exec(html(createElement(CardView, { card: epee, text: many, cost: 1, onClick: () => {} })))?.[1] ?? ''
    expect(desc).toContain('porteur. Éphémère : ')
    expect(desc).not.toContain('..')
    // Hors bouton, les mots-clés gardent leur propre focus : pas de description sur la carte.
    expect(html(createElement(CardView, { card: epee, text: withKw, cost: 1 }))).not.toContain('aria-describedby')
  })

  it('rare : finition propre ; légendaire : l’illustration garde le ton de son type', () => {
    expect(html(createElement(CardView, { card: { ...epee, rarity: 'rare' }, text, cost: 1 }))).toMatch(/class="[^"]*_rare_/)
    const legend = html(createElement(CardView, { card: { ...epee, rarity: 'legendaire' }, text, cost: 1 }))
    expect(legend).toContain('tone-creme')
  })

  it('transmet les attributs data-*', () => {
    const props = { card: epee, text, cost: 1, 'data-uid': 'c1' } as Parameters<typeof CardView>[0]
    expect(html(createElement(CardView, props))).toContain('data-uid="c1"')
  })
})

describe('CardText', () => {
  it('mots-clés soulignés et focalisables, valeurs modifiées distinguées', () => {
    const lines: TextLine[] = [
      [{ t: '9', tone: 'up' }, { t: ' dégâts' }],
      [{ t: 'Brûlure', tone: 'kw', kw: 'brulure' }, { t: ' ' }, { t: '2', tone: 'down' }],
    ]
    const out = html(createElement(CardText, { lines }))
    expect(out).toContain('9')
    expect(out).toContain('Brûlure')
    expect(out).toContain('tabindex="0"')
    expect(html(createElement(CardText, { lines, focusableKeywords: false }))).not.toContain('tabindex')
  })
})

describe('chiffres de combat', () => {
  it('armure masquée à 0', () => {
    expect(html(createElement(BlockBadge, { value: 0 }))).toBe('')
    expect(html(createElement(BlockBadge, { value: 7 }))).toContain('Armure 7')
  })

  it('altérations : seulement les cumuls actifs, avec leur nom', () => {
    expect(html(createElement(StatusRow, { statuses: {} }))).toBe('')
    const out = html(createElement(StatusRow, { statuses: { poison: 3, gel: 0, force: 2 } }))
    expect(out).toContain('Poison 3')
    expect(out).toContain('Force 2')
    expect(out).not.toContain('Gel')
    expect(out.indexOf('Force 2')).toBeLessThan(out.indexOf('Poison 3'))
  })

  it('intention : chiffre et nom du coup', () => {
    expect(html(createElement(IntentChip, { intent: null }))).toBe('')
    const out = html(createElement(IntentChip, { intent: { moveId: 'm', name: 'Coup d’os', icons: ['attaque'], damage: 3, hits: 4 } }))
    expect(out).toContain('3×4')
    expect(out).toContain('Coup d’os')
  })

  it('mana : un losange par point, plein pour le mana restant', () => {
    const out = html(createElement(EnergyPips, { current: 2, max: 3 }))
    expect(count(out, '<svg')).toBe(3)
    expect(out).toContain('Mana 2 sur 3')
    expect(count(html(createElement(EnergyPips, { current: 5, max: 3 })), '<svg')).toBe(5)
  })

  it('pile : compteur et nom accessible', () => {
    const out = html(createElement(Pile, { count: 12, label: 'Pioche' }))
    expect(out).toContain('aria-label="Pioche : 12 cartes"')
    expect(out).toContain('>12<')
    expect(html(createElement(Pile, { count: 1, label: 'Défausse' }))).toContain('Défausse : 1 carte"')
  })
})

describe('Portrait', () => {
  it('nom avec césure, bouton seulement s’il est cliquable et vivant', () => {
    const base = { name: 'Nécromancien', art: 'necromancien', palette: 'cyan' } as const
    expect(html(createElement(Portrait, base))).toContain(`Nécro${String.fromCharCode(0xad)}mancien`)
    expect(html(createElement(Portrait, { ...base, onClick: () => {} }))).toContain('role="button"')
    expect(html(createElement(Portrait, { ...base, onClick: () => {}, state: 'dead' }))).not.toContain('role="button"')
  })
})

describe('icônes', () => {
  it('une icône pour chaque intention, altération, nœud et élément', () => {
    const names = new Set<string>(ICON_NAMES)
    for (const i of Object.keys(INTENT_LABELS)) expect(names.has(`intent-${i}`)).toBe(true)
    for (const s of STATUS_IDS) expect(names.has(`status-${s}`)).toBe(true)
    for (const n of NODE_KINDS) expect(names.has(`node-${n}`)).toBe(true)
    for (const e of ELEMENTS) expect(names.has(`element-${e}`)).toBe(true)
    for (const u of ['or', 'coeur', 'energie', 'deck', 'reglages', 'son-on', 'son-off', 'animations', 'fermer', 'fleche', 'xp', 'armure'])
      expect(names.has(u)).toBe(true)
  })

  it('chaque icône dessine quelque chose ; décorative sans nom, image avec nom', () => {
    for (const name of ICON_NAMES) {
      const out = html(createElement(Icon, { name }))
      expect(out, name).toMatch(/<(path|circle|rect|ellipse|g)\b/)
      expect(out).toContain('aria-hidden="true"')
    }
    expect(html(createElement(Icon, { name: 'or', label: 'Or' }))).toContain('role="img"')
  })
})
