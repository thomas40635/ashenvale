import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { placeLook } from '../../backdrop/looks'
import { GAME_TITLE } from '../../brand'
import { SplashScreen } from './SplashScreen'
import { SPLASH, SPLASH_DECOR, SPLASH_TOKENS_DEFAULT, splashFit, splashMs } from './splashLook'

describe('écran titre', () => {
  it('le logo se tient en grand au milieu du ciel, et se réduit à la largeur de celui de l’accueil', () => {
    const fit = splashFit(1600, 900)
    expect(fit.width).toBe(960)
    // Milieu du logo (960 × 320) à 40 % de 900, sous le haut commun de 48 px.
    expect(fit.restY).toBeCloseTo(360 - 160.08 - 48, 1)
    expect(fit.width * fit.homeScale).toBeCloseTo(576)
  })

  it('les deux largeurs sont plafonnées dans une fenêtre très large', () => {
    const fit = splashFit(4000, 900)
    expect(fit.width).toBe(SPLASH_TOKENS_DEFAULT.splashMax)
    expect(fit.width * fit.homeScale).toBeCloseTo(SPLASH_TOKENS_DEFAULT.homeMax)
  })

  it('le logo ne monte jamais au-dessus du haut commun', () => {
    expect(splashFit(1600, 300).restY).toBe(0)
  })

  it('son décor existe, et ses temps suivent la vitesse du réglage', () => {
    expect(placeLook(SPLASH_DECOR)).not.toBeNull()
    expect(splashMs(SPLASH.ctaDelay, 2)).toBe(SPLASH.ctaDelay / 2)
    expect(SPLASH.boltAt).toBeGreaterThan(SPLASH.logoDelay)
    expect(SPLASH.ctaDelay).toBeGreaterThan(SPLASH.logoDelay)
  })

  it('le logo est le titre de la page, et « Continuer » est un bouton', () => {
    const out = renderToStaticMarkup(createElement(SplashScreen, { leaving: false, speed: 1, reduced: true, onContinue: () => {} }))
    const h1 = /<h1[^>]*>(.*?)<\/h1>/.exec(out)?.[1] ?? ''
    expect(h1).toContain(`alt="${GAME_TITLE}"`)
    expect(out).toMatch(/<button[^>]*>.*Continuer.*<\/button>/)
  })
})
