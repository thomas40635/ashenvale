// Texte des cartes : l'icône d'effet de chaque ligne, dessinée à gauche dans sa colonne (rendu serveur).
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { EffectGlyph, TextLine, TextPart } from '../../game/types'
import { CardText } from './CardText'

const html = (lines: TextLine[]) => renderToStaticMarkup(createElement(CardText, { lines }))
const count = (s: string, needle: string) => s.split(needle).length - 1
const icon = (glyph: EffectGlyph): TextPart => ({ t: '', tone: 'icon', icon: glyph })
/** Texte visible, espaces insécables (keepUnits) rendus ordinaires. */
const visible = (s: string) => s.replace(/<[^>]+>/g, '').replace(/ /g, ' ')

const armure: TextLine = [icon('armure'), { t: '5', tone: 'num' }, { t: ' ' }, { t: 'armure', tone: 'kw', kw: 'armure' }]
const ephemere: TextLine = [{ t: 'Éphémère', tone: 'kw', kw: 'ephemere' }]

describe('CardText : icônes d’effet', () => {
  it('une icône par ligne qui en a une, avant son texte, muette pour les lecteurs d’écran', () => {
    const out = html([armure, [icon('soin'), { t: 'Soigne ' }, { t: '4', tone: 'num' }]])
    expect(count(out, '<svg')).toBe(2)
    expect(out.indexOf('<svg')).toBeLessThan(out.indexOf('>5<'))
    // Case de la colonne et dessin : tous deux cachés, le texte de la ligne dit l'effet.
    expect(count(out, 'aria-hidden="true"')).toBe(4)
    expect(visible(out)).toBe('5 armureSoigne 4')
  })

  it('une ligne sans icône (Éphémère) garde la colonne vide pour s’aligner sur les autres', () => {
    const out = html([armure, ephemere])
    expect(count(out, '<svg')).toBe(1)
    // Deux cases (une vide) et un dessin.
    expect(count(out, 'aria-hidden="true"')).toBe(3)
    expect(visible(out)).toBe('5 armureÉphémère')
  })

  it('aucune ligne à icône : pas de colonne', () => {
    const out = html([ephemere, [{ t: 'Texte libre' }]])
    expect(out).not.toContain('<svg')
    expect(out).not.toContain('aria-hidden')
  })

  it('mots-clés toujours soulignés et focalisables à côté d’une icône', () => {
    const out = html([armure])
    expect(out).toContain('tabindex="0"')
    expect(visible(out)).toContain('armure')
  })
})
