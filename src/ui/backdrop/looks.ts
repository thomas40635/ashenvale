// Lieux en fond de combat, et décors des écrans hors combat (marchand, trésor, repos, événements) : l'illustration de
// chaque lieu et ce qui l'anime (lumière, brume, vent, particules).
// Positions en coordonnées de l'image (0 à 1, origine en haut à gauche), relevées sur chaque illustration.
// Les couleurs sont des noms de jetons (tokens.css), lus à l'exécution : aucune valeur de couleur ici.
import type { ArtKey } from '../../game/types'
import bibliotheque from '../assets/places/bibliotheque.jpg'
import campement from '../assets/places/campement.jpg'
import caverne from '../assets/places/caverne.jpg'
import chapelle from '../assets/places/chapelle.jpg'
import cimetiere from '../assets/places/cimetiere.jpg'
import citadelle from '../assets/places/citadelle.jpg'
import foret from '../assets/places/foret.webp'
import marais from '../assets/places/marais.jpg'
import marchand from '../assets/places/marchand.jpg'
import route from '../assets/places/route.jpg'
import ruines from '../assets/places/ruines.jpg'
import tresor from '../assets/places/tresor.jpg'
import village from '../assets/places/village.jpg'
import volcan from '../assets/places/volcan.jpg'

export type Vec2 = readonly [number, number]

/** Source de lumière de l'illustration : un halo qui respire (lune, fenêtre) ou vacille (braises, cratère). */
export interface PlaceLight {
  at: Vec2
  /** Rayon du halo, en hauteur d'image. */
  radius: number
  strength: number
  color: string
  flicker: boolean
}

/** Particules qui flottent dans le lieu : lucioles, poussière, neige, braises, spores, feux follets, cendre. */
export interface PlaceParticles {
  color: string
  /** Part des cases de la grille qui portent une particule (0 à 1). */
  density: number
  /** Rayon, en part d'une case. */
  size: number
  /** Dérive (x, y) : y positif descend (neige), négatif monte (braises). */
  drift: Vec2
  /** Errance autour de la trajectoire (lucioles, feux follets). */
  wander: number
  /** Scintillement (0 : fixe, 1 : s'allume et s'éteint). */
  twinkle: number
  brightness: number
  /** Visibles surtout dans la lumière (poussière d'un rayon). */
  lit: boolean
}

export interface PlaceLook {
  image: string
  /** Point de fuite : ce qui est le plus loin (centre du chemin, horizon), en coordonnées de l'image. */
  vanish: Vec2
  lights: readonly PlaceLight[]
  /** Nappe de brume : épaisseur (0 à 1), hauteur de son milieu, vitesse. */
  fog: { density: number; y: number; speed: number }
  /** Balancement des feuillages et des étoffes (0 : rien ne bouge, en intérieur). */
  wind: number
  particles: PlaceParticles
  /** Orage : un éclair de temps en temps. */
  storm: boolean
  /** Intensité propre de l'illustration (1 : telle quelle), multipliée par --place-exposure. */
  exposure: number
  /**
   * Dérive de la caméra au repos (motion.ts : idleCamera) : amplitude et cadence, 1 par défaut (une respiration à
   * peine visible). Le décor du menu (écran titre, accueil) la pousse pour vivre en boucle, sans bord visible (ZOOM).
   */
  sway?: { amp: number; rate: number }
}

const MOON = '--c-creme'

export const PLACE_LOOKS: Record<string, PlaceLook> = {
  foret: {
    image: foret,
    vanish: [0.55, 0.42],
    lights: [{ at: [0.29, 0.17], radius: 0.16, strength: 0.55, color: MOON, flicker: false }],
    fog: { density: 0.6, y: 0.56, speed: 1 },
    wind: 1,
    particles: {
      color: '--c-poison-2',
      density: 0.14,
      size: 0.1,
      drift: [0.03, -0.05],
      wander: 0.32,
      twinkle: 1,
      brightness: 0.6,
      lit: false,
    },
    storm: false,
    exposure: 1,
  },
  ruines: {
    image: ruines,
    vanish: [0.5, 0.45],
    lights: [{ at: [0.815, 0.11], radius: 0.15, strength: 0.55, color: MOON, flicker: false }],
    fog: { density: 0.7, y: 0.52, speed: 0.8 },
    wind: 0.6,
    particles: {
      color: '--c-creme',
      density: 0.14,
      size: 0.064,
      drift: [0.12, 0.02],
      wander: 0.12,
      twinkle: 0.4,
      brightness: 0.32,
      lit: false,
    },
    storm: false,
    exposure: 0.95,
  },
  bibliotheque: {
    image: bibliotheque,
    vanish: [0.42, 0.42],
    lights: [
      { at: [0.9, 0.19], radius: 0.2, strength: 0.5, color: MOON, flicker: false },
      { at: [0.95, 0.42], radius: 0.1, strength: 0.45, color: '--c-or', flicker: true },
    ],
    fog: { density: 0.3, y: 0.42, speed: 0.4 },
    wind: 0,
    particles: {
      color: '--c-or',
      density: 0.22,
      size: 0.056,
      drift: [-0.04, 0.05],
      wander: 0.15,
      twinkle: 0.5,
      brightness: 0.5,
      lit: true,
    },
    storm: false,
    exposure: 0.78,
  },
  marais: {
    image: marais,
    vanish: [0.52, 0.5],
    lights: [{ at: [0.26, 0.1], radius: 0.17, strength: 0.5, color: '--c-poison', flicker: false }],
    fog: { density: 1, y: 0.55, speed: 0.7 },
    wind: 0.35,
    particles: {
      color: '--c-poison',
      density: 0.08,
      size: 0.08,
      drift: [0, -0.18],
      wander: 0.2,
      twinkle: 0.6,
      brightness: 0.42,
      lit: false,
    },
    storm: false,
    exposure: 0.85,
  },
  caverne: {
    image: caverne,
    vanish: [0.45, 0.5],
    lights: [{ at: [0.93, 0.07], radius: 0.22, strength: 0.5, color: '--c-glace', flicker: false }],
    fog: { density: 0.35, y: 0.7, speed: 0.5 },
    wind: 0,
    particles: {
      color: '--c-glace-2',
      density: 0.16,
      size: 0.072,
      drift: [0.08, 0.5],
      wander: 0.15,
      twinkle: 0.2,
      brightness: 0.42,
      lit: false,
    },
    storm: false,
    exposure: 0.95,
  },
  cimetiere: {
    image: cimetiere,
    vanish: [0.5, 0.52],
    lights: [{ at: [0.19, 0.12], radius: 0.17, strength: 0.55, color: MOON, flicker: false }],
    fog: { density: 1, y: 0.63, speed: 0.6 },
    wind: 0.5,
    particles: {
      color: '--amb-cimetiere',
      density: 0.05,
      size: 0.12,
      drift: [0.05, -0.06],
      wander: 0.4,
      twinkle: 1,
      brightness: 0.5,
      lit: false,
    },
    storm: false,
    exposure: 0.9,
  },
  volcan: {
    image: volcan,
    vanish: [0.45, 0.5],
    lights: [
      { at: [0.84, 0.41], radius: 0.18, strength: 0.75, color: '--c-feu', flicker: true },
      { at: [0.9, 0.72], radius: 0.12, strength: 0.5, color: '--c-feu', flicker: true },
    ],
    fog: { density: 0.6, y: 0.33, speed: 1.5 },
    wind: 0.3,
    particles: {
      color: '--c-feu',
      density: 0.12,
      size: 0.064,
      drift: [0.12, -0.45],
      wander: 0.25,
      twinkle: 0.8,
      brightness: 0.75,
      lit: false,
    },
    storm: false,
    exposure: 0.92,
  },
  citadelle: {
    image: citadelle,
    vanish: [0.5, 0.48],
    lights: [
      { at: [0.62, 0.3], radius: 0.25, strength: 0.3, color: '--c-rouge-2', flicker: false },
      { at: [0.91, 0.36], radius: 0.07, strength: 0.5, color: '--c-feu', flicker: true },
    ],
    fog: { density: 0.5, y: 0.6, speed: 0.9 },
    wind: 0.6,
    particles: {
      color: '--c-gris-3',
      density: 0.1,
      size: 0.056,
      drift: [0.25, 0.35],
      wander: 0.1,
      twinkle: 0,
      brightness: 0.28,
      lit: false,
    },
    storm: true,
    exposure: 0.82,
  },
}

/**
 * Décors des écrans hors combat (encounter.ts) : même recette d'image que les lieux (Figma, « Ashenvale · Lieux »),
 * mêmes réglages. Le sujet de l'écran (marchand, coffre, feu, personnage) est sur sa carte, pas dans le décor.
 */
export const DECOR_LOOKS: Record<string, PlaceLook> = {
  marchand: {
    image: marchand,
    vanish: [0.5, 0.45],
    lights: [
      { at: [0.778, 0.4], radius: 0.11, strength: 0.55, color: '--c-or', flicker: true },
      { at: [0.42, 0.08], radius: 0.2, strength: 0.32, color: '--c-or', flicker: true },
    ],
    fog: { density: 0.4, y: 0.62, speed: 0.6 },
    wind: 0.5,
    particles: {
      color: '--c-or',
      density: 0.1,
      size: 0.06,
      drift: [0.02, -0.04],
      wander: 0.3,
      twinkle: 0.8,
      brightness: 0.45,
      lit: false,
    },
    storm: false,
    exposure: 0.95,
  },
  tresor: {
    image: tresor,
    vanish: [0.5, 0.45],
    lights: [
      { at: [0.655, 0.04], radius: 0.25, strength: 0.55, color: MOON, flicker: false },
      { at: [0.955, 0.47], radius: 0.08, strength: 0.5, color: '--c-or', flicker: true },
    ],
    fog: { density: 0.3, y: 0.62, speed: 0.4 },
    wind: 0,
    particles: {
      color: '--c-creme',
      density: 0.2,
      size: 0.056,
      drift: [-0.02, 0.04],
      wander: 0.15,
      twinkle: 0.4,
      brightness: 0.45,
      lit: true,
    },
    storm: false,
    exposure: 0.9,
  },
  campement: {
    image: campement,
    vanish: [0.5, 0.5],
    lights: [
      { at: [0.5, 0.72], radius: 0.22, strength: 0.75, color: '--c-feu', flicker: true },
      { at: [0.375, 0.11], radius: 0.12, strength: 0.45, color: MOON, flicker: false },
    ],
    fog: { density: 0.35, y: 0.6, speed: 0.6 },
    wind: 0.6,
    particles: {
      color: '--c-feu',
      density: 0.1,
      size: 0.06,
      drift: [0.04, -0.4],
      wander: 0.25,
      twinkle: 0.8,
      brightness: 0.7,
      lit: false,
    },
    storm: false,
    exposure: 0.95,
  },
  chapelle: {
    image: chapelle,
    vanish: [0.47, 0.45],
    lights: [
      { at: [0.125, 0.21], radius: 0.17, strength: 0.55, color: MOON, flicker: false },
      { at: [0.94, 0.52], radius: 0.09, strength: 0.5, color: '--c-or', flicker: true },
    ],
    fog: { density: 0.4, y: 0.65, speed: 0.4 },
    wind: 0.2,
    particles: {
      color: '--c-creme',
      density: 0.16,
      size: 0.056,
      drift: [0.03, 0.04],
      wander: 0.15,
      twinkle: 0.4,
      brightness: 0.42,
      lit: true,
    },
    storm: false,
    exposure: 0.9,
  },
  village: {
    image: village,
    vanish: [0.5, 0.5],
    lights: [{ at: [0.715, 0.09], radius: 0.15, strength: 0.55, color: MOON, flicker: false }],
    fog: { density: 0.8, y: 0.6, speed: 0.7 },
    wind: 0.6,
    particles: {
      color: '--c-creme',
      density: 0.08,
      size: 0.06,
      drift: [0.15, 0.04],
      wander: 0.2,
      twinkle: 0.3,
      brightness: 0.3,
      lit: false,
    },
    storm: false,
    exposure: 0.92,
  },
  route: {
    image: route,
    vanish: [0.5, 0.55],
    lights: [
      { at: [0.26, 0.09], radius: 0.12, strength: 0.5, color: MOON, flicker: false },
      { at: [0.18, 0.21], radius: 0.06, strength: 0.5, color: '--c-or', flicker: true },
    ],
    fog: { density: 0.8, y: 0.5, speed: 0.8 },
    wind: 0.8,
    particles: {
      color: '--c-gris-3',
      density: 0.12,
      size: 0.05,
      drift: [0.15, 0.6],
      wander: 0.05,
      twinkle: 0,
      brightness: 0.3,
      lit: false,
    },
    storm: false,
    exposure: 0.92,
    sway: { amp: 1.6, rate: 2 },
  },
}

/**
 * Fond d'un lieu d'après son illustration (PlaceDef.art), ou d'un décor hors combat (DECOR_LOOKS) ; aucun pour une
 * clé qui n'est ni l'un ni l'autre.
 */
export function placeLook(art: ArtKey | string | undefined): PlaceLook | null {
  return art ? (PLACE_LOOKS[art] ?? DECOR_LOOKS[art] ?? null) : null
}
