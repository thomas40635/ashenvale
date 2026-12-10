// Accueil (pur, testé) : les héros debout dans la brume, une partie chacun, autour de l'arbre de compétences.
// Un héros en cours de partie se tient devant, l'œil allumé, son état au-dessus de la tête (acte, niveau, PV) ; un
// héros sans partie (jamais joué, mort ou vainqueur) attend en retrait dans la brume, l'œil éteint, et repart de zéro.
// Unités : px logiques, depuis le milieu du sol de la scène.
import { getContent } from '../../../game/content'
import type { HeroRuns } from '../../../game/run'
import type { ArtKey, HeroId } from '../../../game/types'

/** Où en est la partie d'un héros. */
export interface HeroProgress {
  act: number
  level: number
  hp: number
  maxHp: number
}

export interface HomeHero {
  id: HeroId
  name: string
  /** Spécialité du héros. */
  title: string
  art: ArtKey
  /** Partie en cours ; null : le héros repart de zéro (jamais joué, mort ou vainqueur). */
  progress: HeroProgress | null
}

export const HOME = {
  /** Côté d'une silhouette de héros debout (son dessin est carré), au premier plan. */
  heroSize: 320,
  /** Écart au milieu des héros les plus proches de l'arbre, puis des plus éloignés. */
  inner: 345,
  outer: 625,
  /** Héros sans partie : en retrait dans la brume (plus haut, plus petit). */
  backY: -28,
  backScale: 0.86,
  /** Arbre : largeur et hauteur de son visuel (TREE_VIEW, 791 × 1000). */
  treeW: 443,
  treeH: 560,
  /** Durée d'appui sur « Recommencer » pour effacer une partie, en ms. */
  holdMs: 1200,
} as const

/** Les héros du contenu, dans leur ordre, avec leur partie en cours s'ils en ont une. */
export function homeHeroes(saves: HeroRuns): HomeHero[] {
  return Object.values(getContent().heroes).map((hero) => {
    const run = saves[hero.id]
    return {
      id: hero.id,
      name: hero.name,
      title: hero.title,
      art: hero.art,
      progress: run ? { act: run.act, level: run.level, hp: Math.max(0, run.hp), maxHp: run.maxHp } : null,
    }
  })
}

/**
 * Abscisse de chaque héros : autant de chaque côté de l'arbre (le surplus à droite), les plus proches à `inner`, les
 * suivants jusqu'à `outer`, régulièrement.
 */
export function heroSpots(count: number): number[] {
  const left = Math.floor(count / 2)
  const right = count - left
  const side = (n: number) =>
    Array.from({ length: n }, (_, i) => (n <= 1 ? HOME.inner : HOME.inner + ((HOME.outer - HOME.inner) * i) / (n - 1)))
  return [...side(left).reverse().map((x) => -x), ...side(right)]
}

/**
 * Arrivée de l'accueil, en durées de --t-slow (nulles en animations réduites) : le sol de brume, puis l'arbre, puis les
 * héros du centre vers les bords, deux par deux, enfin les boutons du coin. Chacun sort de la brume : il monte un peu,
 * son flou se dissipe.
 */
export const HOME_ENTRY = {
  ground: { delay: 0, dur: 2.6 },
  tree: { delay: 0.2, dur: 3.4 },
  hero: { delay: 0.9, step: 0.6, dur: 3 },
  /** État au-dessus d'un héros en cours de partie : après lui. */
  status: 1.6,
  bar: { delay: 2.2, dur: 1.4 },
  /** Montée (px) et flou (px) de départ. */
  rise: 22,
  blur: 9,
} as const

/** Rang d'arrivée de chaque héros : les plus proches de l'arbre d'abord, deux par deux (un de chaque côté). */
export function heroEntryRanks(spots: readonly number[]): number[] {
  const order = spots.map((x, i) => ({ i, d: Math.abs(x) })).sort((a, b) => a.d - b.d || a.i - b.i)
  const ranks = new Array<number>(spots.length).fill(0)
  order.forEach((o, n) => {
    ranks[o.i] = Math.floor(n / 2)
  })
  return ranks
}

/** Ce que fait un clic sur le héros. */
export function heroActionText(hero: Pick<HomeHero, 'progress'>): string {
  return hero.progress ? 'Continuer' : 'Nouvelle partie'
}

/** État de la partie en une ligne : « Acte 2 · niveau 5 · 42/80 PV ». */
export function progressText(p: HeroProgress): string {
  return `Acte ${p.act} · niveau ${p.level} · ${p.hp}/${p.maxHp} PV`
}

/** Nom accessible du héros : son nom, ce que fait le clic, et l'état de sa partie. */
export function heroLabel(hero: HomeHero): string {
  return hero.progress
    ? `${hero.name} : continuer la partie, ${progressText(hero.progress).toLowerCase()}`
    : `${hero.name} : nouvelle partie`
}

/** Repère du visuel de l'arbre (HomeTree) : la taille de son image, en px. */
export const TREE_VIEW = { w: 791, h: 1000 } as const

/** Nœuds de l'arbre (HomeTree, repère TREE_VIEW), sur les touffes du feuillage, de gauche à droite. */
export const TREE_KNOTS: readonly { x: number; y: number }[] = [
  { x: 110, y: 380 },
  { x: 122, y: 504 },
  { x: 152, y: 230 },
  { x: 292, y: 289 },
  { x: 322, y: 165 },
  { x: 451, y: 95 },
  { x: 591, y: 215 },
  { x: 691, y: 499 },
  { x: 701, y: 359 },
]

/** Nombre de nœuds de l'arbre qui s'allument : un par point à dépenser, au plus tous. */
export function litKnots(points: number, total: number): number {
  return Math.max(0, Math.min(Math.floor(points), total))
}
