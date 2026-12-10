import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { OBJECT_ART } from '../objects'
import { PAINTED_ART } from '../paintedArt'
import InkDefs, { InkDefsContent } from '../InkDefs'

const KEYS = [
  'epee', 'epee-embrasee', 'dague', 'dagues', 'hache', 'arc', 'fleche', 'lance', 'baton', 'bouclier', 'carte-bouclier', 'masse', 'piege',
  'potion', 'fiole', 'livre', 'parchemin', 'chaine', 'couronne', 'sablier', 'cle', 'lanterne',
  'flamme', 'flocon', 'eclair', 'orbe', 'fumee', 'goutte', 'oeil', 'cible', 'spirale', 'lune', 'etoile',
  'coeur', 'crane', 'trefle', 'de', 'main', 'poing', 'croc', 'griffe', 'plume', 'aile', 'cri', 'meditation',
  'pouvoir-sang-bouillant', 'pouvoir-charge', 'pouvoir-lame-fantome', 'pouvoir-contagion', 'pouvoir-recuperation',
  'pouvoir-mise-a-mort', 'pouvoir-echo', 'pouvoir-canalisation',
]
const INK_IDS = ['ink-rough', 'ink-wash', 'ink-grain', 'halftone', 'halftone-fade', 'speckle']
const PAINTS = new Set(['none', ...['bg', 'ink', 'mid', 'light', 'pale', 'wash', 'accent', 'hi'].map((v) => `var(--art-${v})`)])

const defs = renderToStaticMarkup(createElement(InkDefsContent))
const definedIds = new Set([...defs.matchAll(/id="([^"]+)"/g)].map((m) => m[1]))
const render = (k: string) =>
  renderToStaticMarkup(createElement(OBJECT_ART[k as keyof typeof OBJECT_ART], { tone: 'creme' }))

describe('InkDefs', () => {
  it('définit exactement les identifiants attendus par INK', () => {
    for (const id of INK_IDS) expect(definedIds.has(id), id).toBe(true)
  })

  it('monte un svg invisible qui ne prend pas de place', () => {
    const html = renderToStaticMarkup(createElement(InkDefs))
    expect(html.startsWith('<svg')).toBe(true)
    expect(html).toContain('width="0"')
    expect(html).toContain('height="0"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('position:absolute')
  })
})

describe('OBJECT_ART', () => {
  it('couvre les 53 clés', () => {
    expect(Object.keys(OBJECT_ART).sort()).toEqual([...KEYS].sort())
  })

  it.each(KEYS)('%s : fragment <g> sans svg ni texte', (k) => {
    const html = render(k)
    expect(html.startsWith('<g')).toBe(true)
    expect(html).not.toContain('<svg')
    expect(html).not.toContain('<text')
  })

  it.each(KEYS)('%s : couleurs du ton seulement, au plus 3 groupes filtrés, un accent (visuel peint : son image)', (k) => {
    const html = render(k)
    if (PAINTED_ART[k as keyof typeof PAINTED_ART]) {
      expect(html).toMatch(/^<g><image href="[^"]+"/)
      return
    }
    const paints = [...html.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1])
    expect(paints.filter((p) => !PAINTS.has(p))).toEqual([])
    expect(html.split('filter="url(').length - 1).toBeLessThanOrEqual(3)
    expect(html).toContain('var(--art-accent)')
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b(?!\))/i)
  })

  it.each(KEYS)('%s : ne référence que des définitions d’InkDefs', (k) => {
    const refs = [...render(k).matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])
    expect(refs.filter((id) => !definedIds.has(id))).toEqual([])
  })
})
