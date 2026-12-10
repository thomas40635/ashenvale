// Mouvements du fond de lieu (purs, testés) : caméra au repos, arrivée et départ du combat, réactions aux coups.
// La caméra est décrite par un décalage (pan, en coordonnées de l'image) et un travelling (dolly : positif, on avance).
// Le shader applique les deux selon la profondeur : le premier plan bouge plus que le fond (parallaxe).
import type { Element } from '../../game/types'

/** Réaction du lieu à un moment du combat. `uid` : le combattant d'où part la réaction (son point sur l'écran). */
export type BackdropImpulse =
  /** Un ennemi est touché : onde depuis lui, rafale de vent, teinte de l'élément. power de 0 à 1. */
  | { kind: 'hit'; uid: string; element: Element; power: number }
  /** Le héros perd des PV : le lieu tremble, l'encre se décale, une teinte rouge monte du coin du héros. */
  | { kind: 'hurt'; power: number }
  /** Un ennemi meurt : grande onde, la lumière s'avive, les particules s'envolent. */
  | { kind: 'kill'; uid: string }
  /** Un ennemi est invoqué : onde depuis lui, teinte du lieu. */
  | { kind: 'summon'; uid: string }
  /** Un effet du lieu se déclenche : sa lumière s'avive. */
  | { kind: 'flare' }
  /** Un boss change de phase : le lieu tremble et rougit. */
  | { kind: 'rage' }
  /** Éclair d'orage (accueil) : tout s'illumine un instant, puis une seconde lueur plus faible. power de 0 à 1. */
  | { kind: 'bolt'; power: number }

export interface Camera {
  panX: number
  panY: number
  dolly: number
  /** Luminosité (0 : noir, 1 : normal). */
  bright: number
  /** Brume en plus (arrivée), 0 au repos. */
  haze: number
  /** Désaturation (défaite). */
  desat: number
  /** Teinte rouge (défaite). */
  red: number
}

export const REST: Camera = { panX: 0, panY: 0, dolly: 0, bright: 1, haze: 0, desat: 0, red: 0 }

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const easeOutCubic = (x: number) => 1 - (1 - clamp01(x)) ** 3
/**
 * Marche d'arrivée : la courbe de la brume qui se lève (mistEase), lente au départ, pleine allure à mi-chemin, puis on
 * ralentit jusqu'à l'arrêt. On sort de la brume en avançant encore : le rapprochement se voit.
 */
export const arriveEase = (x: number) => -(Math.cos(Math.PI * clamp01(x)) - 1) / 2
export const easeInCubic = (x: number) => clamp01(x) ** 3
export const easeInOutSine = (x: number) => -(Math.cos(Math.PI * clamp01(x)) - 1) / 2

/** Respiration du lieu au repos : la caméra dérive très lentement (périodes de 70 à 140 s, sans boucle visible). */
export function idleCamera(t: number): Pick<Camera, 'panX' | 'panY' | 'dolly'> {
  return {
    panX: Math.sin(t * 0.071) * 0.005 + Math.sin(t * 0.043 + 1.7) * 0.003,
    panY: Math.sin(t * 0.053 + 0.6) * 0.0025,
    dolly: Math.sin(t * 0.089 + 2.1) * 0.008,
  }
}

/** Pas de la marche : le balancement vertical d'une foulée, qui s'éteint avec le mouvement. */
const STEPS = 3

/**
 * Arrivée dans le lieu (p de 0 à 1) : on entre en marchant, face au lieu, sans dérive de côté (le travelling est centré
 * sur l'écran, shader.ts). Le travelling avant suit la brume qui se lève (arriveEase) et ralentit jusqu'à l'arrêt ; le
 * noir et le voile se lèvent.
 */
export function enterCamera(p: number): Camera {
  const w = 1 - arriveEase(p)
  const step = Math.abs(Math.sin(clamp01(p) * STEPS * Math.PI))
  return {
    panX: 0,
    panY: 0.006 * step * w,
    dolly: -0.12 * w,
    bright: easeOutCubic(clamp01(p / 0.55)),
    haze: w,
    desat: 0,
    red: 0,
  }
}

/**
 * Départ (p de 0 à 1). Victoire : on repart en avançant dans le lieu, qui s'assombrit (l'écran suivant prend le relais).
 * Défaite : la caméra s'affaisse, le lieu perd ses couleurs, rougit et s'éteint.
 */
export function leaveCamera(p: number, outcome: 'won' | 'lost'): Camera {
  if (outcome === 'won') {
    const e = easeInCubic(p)
    const step = Math.abs(Math.sin(clamp01(p) * STEPS * Math.PI))
    return { panX: 0, panY: 0.005 * step * clamp01(p * 2), dolly: 0.16 * e, bright: 1 - 0.55 * e, haze: 0.4 * e, desat: 0, red: 0 }
  }
  const e = easeInOutSine(p)
  return { panX: 0, panY: 0.035 * e, dolly: -0.03 * e, bright: 1 - 0.6 * e, haze: 0.6 * e, desat: 0.85 * e, red: 0.5 * e }
}

/** Valeur qui s'éteint : divisée par deux toutes les `half` secondes. */
export function decay(value: number, dt: number, half: number): number {
  if (value <= 1e-4) return 0
  return value * 0.5 ** (dt / half)
}

/** Ondes en cours : au plus ce nombre à la fois (la plus ancienne cède sa place). */
export const MAX_RIPPLES = 4
/** Durée de vie d'une onde (s, à vitesse ×1). */
export const RIPPLE_LIFE = 1.1

export interface Ripple {
  x: number
  y: number
  age: number
  power: number
}

/** Ajoute une onde ; la plus ancienne disparaît s'il n'y a plus de place. */
export function addRipple(ripples: readonly Ripple[], r: Ripple): Ripple[] {
  const live = ripples.filter((q) => q.age < RIPPLE_LIFE)
  if (live.length >= MAX_RIPPLES) live.sort((a, b) => b.age - a.age).shift()
  return [...live, r]
}

/** Fait vieillir les ondes et retire les éteintes. */
export function ageRipples(ripples: readonly Ripple[], dt: number): Ripple[] {
  return ripples.map((r) => ({ ...r, age: r.age + dt })).filter((r) => r.age < RIPPLE_LIFE)
}

/** Point de l'écran → coordonnées de l'image, la caméra au repos (zoom de base autour du point de fuite). */
export function toImage(
  local: { x: number; y: number },
  frame: { width: number; imageHeight: number; top: number },
  vanish: readonly [number, number],
  zoom: number,
): { x: number; y: number } {
  const u = local.x / frame.width
  const v = (local.y - frame.top) / frame.imageHeight
  return { x: vanish[0] + (u - vanish[0]) / zoom, y: vanish[1] + (v - vanish[1]) / zoom }
}
