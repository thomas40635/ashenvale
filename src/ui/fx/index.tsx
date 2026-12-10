// Effets visuels de combat : couche plein écran au-dessus de la scène.
// L'API (FxApi, FxProvider, useFx, setShakeTarget) est figée ; l'implémentation vit dans engine.ts et FxLayer.tsx.
// Les points sont en coordonnées de la fenêtre (getBoundingClientRect), la couche étant en position fixe.
import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import type { Element, HitKind, StatusId } from '../../game/types'
import { createFxEngine } from './engine'
import { FxLayer } from './FxLayer'
import { setShakeElement } from './shake'

export interface FxPoint {
  x: number
  y: number
}

/** 'refus' : mot bref et petit posé au-dessus d'un bouton refusé (« PAS PRÊT », « AUCUN EFFET »). */
export type FxNumberTone = 'damage' | 'crit' | 'block' | 'heal' | 'status' | 'xp' | 'dodge' | 'gold' | 'refus'

/** 'power' : un pouvoir du héros part de son bouton ; 'lucky' : un coup de chance (trèfle, éclats cyan). */
export type FxBurstKind = 'block' | 'heal' | 'xp' | 'death' | 'summon' | 'buff' | 'debuff' | 'energy' | 'power' | 'lucky' | Element

export interface FxApi {
  /** Impact d'un coup : éclaboussure de l'élément et chiffre (PV perdus, armure absorbée en petit). */
  impact(at: FxPoint, hit: { element: Element; amount: number; blocked: number; crit: boolean; dodged: boolean; kind: HitKind }): void
  /** Chiffre ou mot flottant. */
  number(at: FxPoint, text: string, tone: FxNumberTone): void
  /** Traînée de l'élément d'un point à un autre ; se résout à l'arrivée. */
  projectile(from: FxPoint, to: FxPoint, element: Element): Promise<void>
  /** Gerbe ponctuelle (armure, soin, XP, mort, invocation, renfort, malédiction, énergie, pouvoir, chance, élément). */
  burst(at: FxPoint, kind: FxBurstKind): void
  /** Petite icône d'altération qui apparaît sur la cible. */
  status(at: FxPoint, status: StatusId, delta: number): void
  /** Secousse de la scène (cible enregistrée par setShakeTarget). */
  shake(strength: 'light' | 'heavy'): void
  /** Voile coloré bref sur tout l'écran. */
  flash(tone: 'hit' | 'heal' | 'level'): void
}

const noop: FxApi = {
  impact() {},
  number() {},
  projectile: () => Promise.resolve(),
  burst() {},
  status() {},
  shake() {},
  flash() {},
}

const FxContext = createContext<FxApi>(noop)

export function useFx(): FxApi {
  return useContext(FxContext)
}

/**
 * Élément secoué par fx.shake (la scène). Plusieurs écrans peuvent s'enregistrer : le plus récent encore
 * affiché est secoué ; null retire le plus récent (on retombe sur le précédent, par exemple la scène).
 */
export function setShakeTarget(el: HTMLElement | null): void {
  setShakeElement(el)
}

/**
 * Monte la couche d'effets et fournit l'API aux descendants.
 * reduced : pas de particules, de secousses ni de voiles ; seuls les chiffres restent (brefs).
 * speed : multiplicateur de vitesse (1, 1.5, 2).
 */
export function FxProvider({ reduced, speed, children }: { reduced: boolean; speed: number; children: ReactNode }) {
  const [engine] = useState(() => createFxEngine({ reduced, speed }))
  // Réglage appliqué dès le rendu : les effets des descendants (qui passent avant ceux du parent) le voient déjà.
  engine.configure({ reduced, speed })
  return (
    <FxContext.Provider value={engine.api}>
      {children}
      <FxLayer engine={engine} />
    </FxContext.Provider>
  )
}
