// Règles pures de la mise en scène : taille et échelle de la scène, ambiance de table et nappe sonore selon l'écran.
import { getContent } from '../game/content'
import type { RunState, Screen } from '../game/types'
import type { AmbienceName } from './audio/sfx'
import { ambianceFor } from './components/ambiance'
import type { Ambiance } from './components/ambiance'
import { STAGE } from './stage'
import type { StageRect, StageSize } from './stage'

/** Facteur qui fait tenir la zone sûre (1600 × 900) entière dans la fenêtre. */
export function stageScale(viewportWidth: number, viewportHeight: number): number {
  const s = Math.min(viewportWidth / STAGE.width, viewportHeight / STAGE.height)
  return Number.isFinite(s) && s > 0 ? s : 1
}

/** Arrondi au centième supérieur, sans compter le bruit des flottants : la surface couvre toujours la fenêtre. */
function ceil2(n: number): number {
  return Math.ceil(n * 100 - 1e-6) / 100
}

/** Zone sûre : la boîte 1600 × 900 centrée dans une surface de cette taille logique. */
export function safeArea(width: number, height: number): StageRect {
  return {
    left: Math.max(0, (width - STAGE.width) / 2),
    top: Math.max(0, (height - STAGE.height) / 2),
    width: STAGE.width,
    height: STAGE.height,
  }
}

/**
 * Surface logique qui remplit la fenêtre, sans bande vide : même échelle que stageScale, et la dimension en trop
 * (largeur d'une fenêtre plus large que 16:9, hauteur d'une fenêtre plus haute) agrandit la surface autour de la zone sûre.
 */
export function stageSize(viewportWidth: number, viewportHeight: number): StageSize {
  const scale = stageScale(viewportWidth, viewportHeight)
  const fit = (px: number, min: number) => (Number.isFinite(px) && px > 0 ? Math.max(min, ceil2(px / scale)) : min)
  const width = fit(viewportWidth, STAGE.width)
  const height = fit(viewportHeight, STAGE.height)
  return { width, height, scale, safe: safeArea(width, height) }
}

/** Clé de l'écran affiché (sert aux transitions) : l'écran de la run, sinon l'accueil. */
export function screenKey(run: RunState | null): Screen | 'title' {
  return run ? run.screen : 'title'
}

/** Ambiance du lieu du nœud courant (combat, élite, boss), sinon 'neutre'. */
function currentPlace(run: RunState): Ambiance {
  const placeId = run.combat?.placeId ?? run.map.nodes.find((n) => n.id === run.nodeId)?.placeId
  const place = placeId ? getContent().places[placeId] : undefined
  return ambianceFor(place?.art)
}

/** Teinte de la table : le lieu en combat, une lueur de braise au repos, l'or chez le marchand. */
export function tableAmbiance(run: RunState | null): Ambiance {
  if (!run) return 'neutre'
  switch (run.screen) {
    case 'combat':
    case 'reward':
      return currentPlace(run)
    case 'rest':
      return 'volcan'
    case 'cardSelect':
      return run.cardSelect?.cancelTo === 'rest' ? 'volcan' : run.cardSelect?.returnTo === 'shop' ? 'bibliotheque' : 'neutre'
    case 'shop':
    case 'treasure':
      return 'bibliotheque'
    case 'defeat':
      return 'citadelle'
    default:
      return 'neutre'
  }
}

/**
 * Le thème principal joue hors des étapes de la carte : accueil (et son arbre), carte du monde, fin d'acte, victoire et
 * défaite. Une étape (combat et sa récompense, montée de niveau, événement, repos, trésor, marchand, choix de cartes)
 * garde sa nappe d'ambiance.
 */
export function themeFor(run: RunState | null): boolean {
  if (!run) return true
  return run.screen === 'map' || run.screen === 'actComplete' || run.screen === 'victory' || run.screen === 'defeat'
}

/** Nappe d'ambiance sonore de l'écran. */
export function ambienceFor(run: RunState | null): AmbienceName {
  if (!run) return 'titre'
  switch (run.screen) {
    case 'combat':
      return run.combat?.kind === 'boss' ? 'boss' : 'combat'
    case 'rest':
      return 'repos'
    case 'cardSelect':
      return run.cardSelect?.cancelTo === 'rest' ? 'repos' : 'carte'
    case 'victory':
    case 'defeat':
      return 'titre'
    default:
      return 'carte'
  }
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']

export function roman(n: number): string {
  return ROMAN[n] ?? String(n)
}
