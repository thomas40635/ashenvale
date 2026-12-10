import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ArtKey, CardPalette } from '../../../game/types'
import { CREATURE_ART } from '../creatures'
import { PAINTED_ART } from '../paintedArt'

const REQUIRED: ArtKey[] = [
  'hero-sentinelle', 'hero-ombre', 'hero-traqueuse', 'hero-heretique',
  'squelette', 'squelette-invoque', 'gobelin', 'rat', 'cultiste', 'chevalier', 'gargouille', 'necromancien', 'spectre', 'araignee',
  'goule', 'vampire', 'loup', 'hydre', 'tete-hydre', 'demon', 'golem', 'bourreau', 'sorciere', 'souverain',
  'foret', 'ruines', 'bibliotheque', 'volcan', 'caverne', 'marais', 'cimetiere', 'citadelle',
  'autel', 'fontaine', 'statue', 'coffre', 'portail', 'puits', 'miroir', 'feu-de-camp', 'marchand',
]
const TONES: CardPalette[] = ['creme', 'sombre', 'rouge', 'cyan']
// Mêmes identifiants que INK (src/ui/art/index.tsx).
const DEF_IDS = ['ink-rough', 'ink-wash', 'ink-grain', 'halftone', 'halftone-fade', 'speckle']
const ART_VARS = ['ink', 'mid', 'light', 'pale', 'wash', 'accent', 'hi', 'bg']

function render(key: ArtKey, tone: CardPalette): string {
  const Comp = CREATURE_ART[key]
  if (!Comp) throw new Error(`illustration manquante : ${key}`)
  return renderToStaticMarkup(createElement(Comp, { tone }))
}

describe('CREATURE_ART', () => {
  it('dessine toutes les clés demandées', () => {
    expect(REQUIRED.filter((k) => !CREATURE_ART[k])).toEqual([])
  })

  it.each(REQUIRED)('%s respecte le contrat des illustrations', (key) => {
    const svg = render(key, 'creme')
    expect(svg.startsWith('<g')).toBe(true)
    expect(svg).not.toMatch(/<svg|<text|<animate|<set\b/)

    const paints = [...svg.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1])
    const bad = paints.filter((v) => v !== 'none' && !/^var\(--art-([a-z]+)\)$/.test(v))
    expect(bad).toEqual([])
    const vars = new Set(paints.flatMap((v) => /^var\(--art-([a-z]+)\)$/.exec(v)?.[1] ?? []))
    expect([...vars].filter((v) => !ART_VARS.includes(v))).toEqual([])
    expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b(?!\))/i)

    const refs = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])
    expect(refs.filter((id) => !DEF_IDS.includes(id))).toEqual([])
    expect((svg.match(/filter="/g) ?? []).length).toBeLessThanOrEqual(3)
    // Un héros peint porte son œil rouge dans l'image ; un dessin à l'encre, dans la variable d'accent.
    if (PAINTED_ART[key]) expect(svg).toMatch(/^<g><image href="[^"]+"/)
    else expect(svg).toContain('var(--art-accent)')
    expect(svg).not.toMatch(/\bid="/)
    expect(svg).not.toMatch(/NaN|undefined/)
  })

  it('rend un dessin identique quel que soit le ton (seules les variables changent)', () => {
    for (const key of REQUIRED) {
      const ref = render(key, 'creme')
      for (const tone of TONES) expect(render(key, tone)).toBe(ref)
    }
  })
})
