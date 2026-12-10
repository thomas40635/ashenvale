import { createElement } from 'react'
import type { FunctionComponent, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { FxProvider, useFx } from './index'
import type { FxApi } from './index'
import FxPreview from './FxPreview'

// Les illustrations ne servent pas ici : on rend la planche sans elles.
vi.mock('../art', () => ({ Illustration: () => null, ART: {} }))

describe('couche d’effets', () => {
  it('monte les enfants puis une couche décorative avec son canvas', () => {
    const Provider = FxProvider as FunctionComponent<{ reduced: boolean; speed: number; children?: ReactNode }>
    const out = renderToStaticMarkup(createElement(Provider, { reduced: false, speed: 1 }, createElement('main', null, 'scène')))
    expect(out.startsWith('<main>scène</main>')).toBe(true)
    expect(out).toContain('aria-hidden="true"')
    expect(out).toContain('<canvas')
  })

  it('hors fournisseur, useFx renvoie une API muette', async () => {
    let api: FxApi | null = null
    const Probe = () => {
      api = useFx()
      return null
    }
    renderToStaticMarkup(createElement(Probe))
    expect(api).not.toBeNull()
    const fx = api as unknown as FxApi
    expect(() => {
      fx.impact({ x: 0, y: 0 }, { element: 'feu', amount: 3, blocked: 0, crit: false, dodged: false, kind: 'attack' })
      fx.burst({ x: 0, y: 0 }, 'death')
      fx.shake('heavy')
    }).not.toThrow()
    await expect(fx.projectile({ x: 0, y: 0 }, { x: 1, y: 1 }, 'glace')).resolves.toBeUndefined()
  })

  it('planche ?fx : un bouton par élément, par gerbe, par altération, par son et par ambiance', () => {
    const out = renderToStaticMarkup(createElement(FxPreview))
    const buttons = out.split('<button').length - 1
    // 6 + 6 éléments, 9 variantes, 8 + 6 gerbes, 8 chiffres, 10 + 1 altérations, 5 scène, 25 sons, 6 ambiances, 5 réglages
    expect(buttons).toBeGreaterThanOrEqual(6 + 6 + 9 + 8 + 6 + 8 + 11 + 5 + 25 + 6 + 5)
    expect(out).toContain('Projectile puis impact')
    expect(out).toContain('aria-label="Son"')
  })
})
