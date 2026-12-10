import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ART_KEYS } from '../../game/types'
import KitPreview from '../kit/KitPreview'
import { ART, INK } from './index'

const count = (s: string, needle: string) => s.split(needle).length - 1

describe('ART', () => {
  it('dessine toutes les clés ArtKey du contrat, et seulement elles', () => {
    expect(ART_KEYS.filter((k) => typeof ART[k] !== 'function')).toEqual([])
    expect(Object.keys(ART).filter((k) => !(ART_KEYS as readonly string[]).includes(k))).toEqual([])
  })

  it('chaque illustration se rend en un fragment <g>', () => {
    for (const key of ART_KEYS) {
      const Comp = ART[key]!
      expect(renderToStaticMarkup(createElement(Comp, { tone: 'creme' })), key).toMatch(/^<g[\s>]/)
    }
  })
})

describe('KitPreview', () => {
  it('monte InkDefs une seule fois (identifiants SVG uniques)', () => {
    const html = renderToStaticMarkup(createElement(KitPreview))
    for (const id of Object.values(INK)) expect(count(html, `id="${id}"`), id).toBe(1)
  })
})
