// Panneau du lieu (TopLeft), rendu serveur avec le vrai contenu : un bloc titré du nom du lieu, un rond
// par effet dessiné comme une relique (le texte en infobulle), puis un bloc « Reliques ».
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CONTENT } from '../../../game/data'
import { PLACE_EFFECTS_MAX, describePlace } from '../../../game/engine/placeText'
import type { PlaceDef } from '../../../game/types'
import { TopLeft } from './TopLeft'

const bind = () => () => () => {}
const html = (placeId: string | undefined, relicCount = 0, place: PlaceDef | undefined = placeId ? CONTENT.places[placeId] : undefined) =>
  renderToStaticMarkup(
    createElement(TopLeft, {
      place,
      act: 2,
      relics: Object.values(CONTENT.relics)
        .slice(0, relicCount)
        .map((relic) => ({ relic, counter: null })),
      bind,
    }),
  )
const count = (s: string, needle: string) => s.split(needle).length - 1
/** Texte visible, espaces insécables (keepUnits) rendus ordinaires. */
const visible = (s: string) => s.replace(/<[^>]+>/g, '').replace(/ /g, ' ')
/** Nom accessible du rond d'un glyphe : l'attribut aria-label de la balise qui porte data-glyph. */
const labelOf = (s: string, glyph: string) => s.match(new RegExp(`<[^>]*data-glyph="${glyph}"[^>]*>`))?.[0].match(/aria-label="([^"]+)"/)?.[1]
/** Titres des blocs : texte visible de chaque h2. */
const titles = (s: string) => [...s.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => visible(m[1]).trim())

describe('panneau du lieu (rendu serveur, vrai contenu)', () => {
  it('le nom du lieu seul en titre, puis un rond par effet, nommé par son texte', () => {
    for (const p of Object.values(CONTENT.places)) {
      const out = html(p.id)
      const effects = describePlace(p, 2).slice(0, PLACE_EFFECTS_MAX)
      expect(out, p.id).toContain(`data-place="${p.id}"`)
      expect(titles(out)[0], p.id).toBe(p.name)
      expect(count(out, 'data-glyph='), p.id).toBe(effects.length)
      for (const e of effects) {
        expect(out, p.id).toContain(`data-glyph="${e.glyph}"`)
        expect(out, p.id).toContain(`aria-label="${e.text}"`)
      }
    }
  })

  it('effets du lieu et reliques : le même rond (même classe), l’icône d’effet à la place de l’illustration', () => {
    const out = html('caverne', 2)
    const tokenClass = (needle: string) => out.match(new RegExp(`<span[^>]*class="([^"]+)"[^>]*${needle}`))?.[1]
    expect(tokenClass('data-glyph="glace"')).toBeDefined()
    const relicName = Object.values(CONTENT.relics)[0].name
    expect(out.match(new RegExp(`<span[^>]*class="([^"]+)"[^>]*aria-label="${relicName} :`))?.[1]).toBe(tokenClass('data-glyph="glace"'))
    expect(labelOf(out, 'glace')).toBe(describePlace(CONTENT.places.caverne, 2)[0].text)
  })

  it('l’acte du combat : l’acte N montre les N premiers effets, chacun avec son rang (son rond pulse seul)', () => {
    const caverne = CONTENT.places.caverne
    for (const act of [1, 2, 3] as const) {
      const out = renderToStaticMarkup(createElement(TopLeft, { place: caverne, act, relics: [], bind }))
      expect(count(out, 'data-glyph='), `acte ${act}`).toBe(Math.min(act, caverne.effects.length))
      for (let i = 0; i < Math.min(act, caverne.effects.length); i++) expect(out).toContain(`data-place-effect="${i}"`)
    }
    const act3 = renderToStaticMarkup(createElement(TopLeft, { place: caverne, act: 3, relics: [], bind }))
    expect(act3).toContain('aria-label="Ennemis : 6 armure au départ"')
  })

  it('un lieu sans effet : son nom seul', () => {
    const out = html(undefined, 0, { ...CONTENT.places.ruines, effects: [] })
    expect(visible(out)).toContain(CONTENT.places.ruines.name)
    expect(out).not.toContain('data-glyph=')
    expect(out).not.toContain('<ul')
  })

  it('deux blocs, le lieu puis « Reliques », chacun seulement s’il a un contenu', () => {
    const both = html('foret', 2)
    expect(titles(both)).toEqual([CONTENT.places.foret.name, 'Reliques'])
    expect(visible(both)).not.toContain('Lieu')
    // Le lieu, ses ronds, puis le bloc des reliques et leurs ronds.
    expect(both.indexOf('data-place=')).toBeLessThan(both.indexOf('data-glyph='))
    expect(both.indexOf('data-glyph=')).toBeLessThan(both.indexOf('>Reliques<'))
    expect(both.indexOf('>Reliques<')).toBeLessThan(both.indexOf('aria-label="Reliques"'))
    expect(count(both, '<section')).toBe(2)
    expect(html('foret', 0)).not.toContain('>Reliques<')
    expect(html(undefined, 1)).not.toContain('combat-lieu')
  })

  it('reliques sous le lieu ; sans lieu ni relique, rien', () => {
    const out = html('foret', 2)
    expect(out).toContain('aria-label="Reliques"')
    expect(out.indexOf('data-place=')).toBeLessThan(out.indexOf('aria-label="Reliques"'))
    expect(html(undefined, 1)).not.toContain('data-place=')
    expect(html(undefined, 1)).toContain('aria-label="Reliques"')
    expect(html(undefined)).toBe('')
  })
})
