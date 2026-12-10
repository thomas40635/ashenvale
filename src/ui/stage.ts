// Scène de jeu : une surface logique qui remplit la fenêtre, mise à l'échelle. Les écrans sont conçus pour la zone
// sûre de 1600 × 900 (en px logiques), centrée dans la surface ; les éléments ancrés aux bords suivent la surface.
import { createContext, useContext } from 'react'

export const STAGE = { width: 1600, height: 900 } as const

/**
 * Zone réservée à la barre globale (réglages, deck) au coin haut droit de la surface, sur tous les écrans sauf le
 * titre. Rapportée à la zone sûre, elle reste une borne prudente : hors 16:9, la barre sort de la zone sûre.
 */
export const TOPBAR_ZONE = { width: 260, height: 64 } as const

/**
 * Invite « Tournez l'appareil » : écran tactile sans survol (téléphone), étroit et tenu verticalement.
 * Un ordinateur dans une fenêtre haute et étroite garde la scène, mise à l'échelle.
 */
export const ROTATE_QUERY = '(orientation: portrait) and (max-width: 760px) and (pointer: coarse) and (hover: none)'

/** Rectangle en px logiques, dans le repère de la surface. */
export interface StageRect {
  left: number
  top: number
  width: number
  height: number
}

/** Surface logique de la scène (scene.ts : stageSize). */
export interface StageSize {
  /** Largeur logique de la surface : la fenêtre divisée par l'échelle, au moins 1600. */
  width: number
  /** Hauteur logique de la surface, au moins 900. */
  height: number
  /** Px de la fenêtre par px logique. */
  scale: number
  /** Zone sûre : la boîte 1600 × 900 centrée dans la surface, où se pose le contenu central. */
  safe: StageRect
}

/** Fenêtre 16:9 à l'échelle 1 : la surface est la zone sûre (rendu sans navigateur, tests). */
export const STAGE_16_9: StageSize = {
  width: STAGE.width,
  height: STAGE.height,
  scale: 1,
  safe: { left: 0, top: 0, width: STAGE.width, height: STAGE.height },
}

/** Fourni par <Stage> (Stage.tsx). */
export const StageSizeContext = createContext<StageSize>(STAGE_16_9)

/** Taille logique de la surface, échelle et zone sûre ; mis à jour quand la fenêtre change de taille. */
export function useStageSize(): StageSize {
  return useContext(StageSizeContext)
}
