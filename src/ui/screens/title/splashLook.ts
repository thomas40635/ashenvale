// Écran titre (SplashScreen.tsx) : règles pures, testées. Le logo s'y tient en grand, au milieu du ciel ; en partant, il
// monte se poser à sa place sur l'accueil (TitleScreen.module.css : même haut, même largeur), où celui de l'accueil le
// relaie sans qu'on voie la couture.
import { LOGO_SIZE } from '../../brand'

/** Temps de l'arrivée, ms à vitesse ×1 : le logo sort de la brume, l'éclair le salue, puis « Continuer » paraît. */
export const SPLASH = {
  logoDelay: 700,
  logoMs: 1500,
  /** Premier éclair, quand le logo se pose, et sa force (les suivants : ceux du menu, discrets). */
  boltAt: 1900,
  boltPower: 0.7,
  ctaDelay: 2100,
  /** Départ : le logo monte se poser à sa place sur l'accueil, puis l'accueil prend le relais. */
  flightMs: 900,
  /** Le logo arrive de plus bas, un peu plus grand, flou comme dans la brume. */
  logoRise: 28,
  logoGrow: 1.05,
  logoBlur: 14,
} as const

/** Jetons de mise en page (tokens.css) : largeurs du logo (part de la surface, plafond) sur les deux écrans. */
export interface SplashTokens {
  /** Haut commun aux deux logos (px). */
  top: number
  splashShare: number
  splashMax: number
  /** Milieu du logo de l'écran titre, en part de la hauteur de la surface. */
  splashAt: number
  homeShare: number
  homeMax: number
}

export const SPLASH_TOKENS_DEFAULT: SplashTokens = {
  top: 48,
  splashShare: 0.6,
  splashMax: 1040,
  splashAt: 0.4,
  homeShare: 0.36,
  homeMax: 660,
}

/** Où se tient le logo : `restY`, sa descente depuis le haut commun (px) ; `homeScale`, son échelle sur l'accueil. */
export interface SplashFit {
  width: number
  restY: number
  homeScale: number
}

/** Place du logo pour une surface de `width` × `height` px logiques. */
export function splashFit(width: number, height: number, t: SplashTokens = SPLASH_TOKENS_DEFAULT): SplashFit {
  const big = Math.min(width * t.splashShare, t.splashMax)
  const home = Math.min(width * t.homeShare, t.homeMax)
  const tall = (big * LOGO_SIZE.height) / LOGO_SIZE.width
  return {
    width: big,
    restY: Math.max(0, height * t.splashAt - tall / 2 - t.top),
    homeScale: big > 0 ? home / big : 1,
  }
}

/** Lit les jetons sur la racine (repli : les valeurs par défaut). */
export function readSplashTokens(): SplashTokens {
  if (typeof document === 'undefined') return SPLASH_TOKENS_DEFAULT
  const style = getComputedStyle(document.documentElement)
  const num = (name: string, fallback: number) => {
    const n = Number.parseFloat(style.getPropertyValue(name))
    return Number.isFinite(n) ? n : fallback
  }
  const d = SPLASH_TOKENS_DEFAULT
  return {
    top: num('--sp-7', d.top),
    splashShare: num('--splash-logo-share', d.splashShare),
    splashMax: num('--splash-logo-max', d.splashMax),
    splashAt: num('--splash-logo-at', d.splashAt),
    homeShare: num('--title-logo-share', d.homeShare),
    homeMax: num('--title-logo-max', d.homeMax),
  }
}

/** Délai d'arrivée à la vitesse du réglage (ms). */
export function splashMs(ms: number, speed: number): number {
  return ms / (speed > 0 ? speed : 1)
}
