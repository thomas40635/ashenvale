import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import { getContent } from '../../../game/content'
import '../../../game/data'
import { newRun } from '../../../game/run'
import type { HeroRuns } from '../../../game/run'
import { GAME_TITLE } from '../../brand'
import { TitleScreen } from './TitleScreen'
import type { TitleScreenProps } from './TitleScreen'

const noop = () => {}
const render = (props: Partial<TitleScreenProps> = {}) =>
  renderToStaticMarkup(createElement(TitleScreen, { saves: {}, wins: 0, onContinue: noop, onStart: noop, onReset: noop, ...props }))

/** Balise ouvrante de l'emplacement d'un héros. */
const spotOf = (out: string, heroId: string) => new RegExp(`<div[^>]*data-hero="${heroId}"[^>]*>`).exec(out)?.[0] ?? ''

let heroIds: string[] = []
beforeAll(() => {
  heroIds = Object.keys(getContent().heroes)
})

describe('accueil', () => {
  it('le logo est le titre de la page : nom accessible du jeu, détouré par un filtre rendu dans l’écran', () => {
    const out = render()
    const h1 = /<h1[^>]*>(.*?)<\/h1>/.exec(out)?.[1] ?? ''
    expect(h1).toContain(`alt="${GAME_TITLE}"`)
    expect(h1).toContain('ashenvale-logo')
    const filter = /url\(#([^)]+)\)/.exec(h1)?.[1]
    expect(filter).toBeTruthy()
    expect(out).toContain(`<filter id="${filter}"`)
  })

  it('chaque héros se tient debout ; sans partie, il repart de zéro (nouvelle partie), sans état ni « Recommencer »', () => {
    const out = render()
    for (const id of heroIds) {
      expect(spotOf(out, id)).not.toBe('')
      expect(spotOf(out, id)).not.toContain('data-alive')
    }
    expect(out).toContain(': nouvelle partie')
    expect(out).not.toContain('Recommencer')
    expect(out).not.toContain('Acte ')
  })

  it('un héros en cours de partie : continuer, son acte, son niveau et ses PV au-dessus de lui, « Recommencer » à maintenir', () => {
    const run = { ...newRun('ombre', 3), act: 2 as const, level: 5 }
    const saves: HeroRuns = { ombre: run }
    const out = render({ saves })
    expect(spotOf(out, 'ombre')).toContain('data-alive="true"')
    expect(spotOf(out, 'sentinelle')).not.toContain('data-alive')
    expect(out).toContain('Acte 2')
    expect(out).toContain(`${run.hp}/${run.maxHp}`)
    expect(out).toContain(`continuer la partie, acte 2 · niveau 5 · ${run.hp}/${run.maxHp} pv`)
    expect(out.match(/aria-label="Recommencer avec/g)).toHaveLength(1)
  })

  it('l’arbre : un bouton seulement s’il s’ouvre, ses points à dépenser en clair', () => {
    expect(render()).not.toContain('Arbre de compétences')
    const out = render({ onTree: noop, treePoints: 3 })
    expect(out).toContain('aria-label="Arbre de compétences, 3 points à dépenser"')
    expect(out).toContain('3 points à dépenser')
  })

  it('coin haut droit : Lieux, Kit et FX avec leur nom, Paramètres tout à droite (avec les réglages) ; parties gagnées', () => {
    const settings = { animations: 'full', sound: true, speed: 1 } as const
    const bare = render()
    expect(bare).not.toContain('aria-label="Paramètres"')
    expect(bare).not.toContain('gagnée')
    const full = render({ settings, onSettings: noop, wins: 3 })
    const order = ['Lieux', 'Kit', 'FX'].map((t) => full.indexOf(`>${t}</span>`))
    expect(order.every((at) => at >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(full.indexOf('aria-label="Paramètres"')).toBeGreaterThan(order[2])
    expect(full).toContain('3 parties gagnées')
  })
})
