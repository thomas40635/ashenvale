// Accès au DOM de la table : registre d'éléments par clé, conversions entre la fenêtre et la scène logique.
import { useCallback, useRef } from 'react'
import { STAGE } from '../../stage'
import type { FxPoint } from '../../fx'
import type { Point } from './layout'

export type Binder = (key: string) => (el: HTMLElement | null) => () => void

/** Registre des éléments animés (portraits, cartes, piles…) ; une fonction de ref stable par clé. */
export function useRegistry(): { bind: Binder; get: (key: string) => HTMLElement | null } {
  const map = useRef(new Map<string, HTMLElement>())
  const refs = useRef(new Map<string, (el: HTMLElement | null) => () => void>())
  const bind = useCallback<Binder>((key) => {
    let fn = refs.current.get(key)
    if (!fn) {
      fn = (el) => {
        if (el) map.current.set(key, el)
        return () => {
          if (el && map.current.get(key) === el) map.current.delete(key)
        }
      }
      refs.current.set(key, fn)
    }
    return fn
  }, [])
  const get = useCallback((key: string) => map.current.get(key) ?? null, [])
  return { bind, get }
}

/** Échelle de la scène (taille affichée / taille logique), d'après la racine de l'écran. */
export function stageScale(root: HTMLElement | null): number {
  if (!root) return 1
  const w = root.getBoundingClientRect().width
  return w > 0 ? w / STAGE.width : 1
}

/** Point de la fenêtre → point de la scène logique. */
export function toLocal(root: HTMLElement | null, clientX: number, clientY: number): Point {
  if (!root) return { x: clientX, y: clientY }
  const r = root.getBoundingClientRect()
  const k = r.width > 0 ? r.width / STAGE.width : 1
  return { x: (clientX - r.left) / k, y: (clientY - r.top) / k }
}

/** Point de la scène logique → point de la fenêtre (les effets visuels en couche fixe). */
export function toClient(root: HTMLElement | null, p: Point): FxPoint {
  if (!root) return { x: p.x, y: p.y }
  const r = root.getBoundingClientRect()
  const k = r.width > 0 ? r.width / STAGE.width : 1
  return { x: r.left + p.x * k, y: r.top + p.y * k }
}

/** Centre d'un élément en coordonnées de la fenêtre (les effets visuels en couche fixe). */
export function clientCenter(el: Element): FxPoint {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

/** Centre d'un élément en coordonnées de la scène logique. */
export function localCenter(root: HTMLElement | null, el: Element): Point {
  const c = clientCenter(el)
  return toLocal(root, c.x, c.y)
}

/** Une fenêtre modale d'un autre écran (barre globale, réglages) est-elle ouverte ? Le clavier lui revient alors. */
export function foreignModalOpen(root: HTMLElement | null): boolean {
  if (typeof document === 'undefined') return false
  for (const el of document.querySelectorAll('[aria-modal="true"]')) {
    if (!root || !root.contains(el)) return true
  }
  return false
}

/**
 * Le clavier n'est pas pour la table : une fenêtre modale d'un autre écran est ouverte, ou la scène est inerte
 * (invite à tourner l'appareil). Les écouteurs posés sur la fenêtre reçoivent les touches même sous une scène inerte.
 */
export function keysBlocked(root: HTMLElement | null): boolean {
  return foreignModalOpen(root) || Boolean(root?.closest('[inert]'))
}

/** La touche vise un champ ou un bouton qui la gère lui-même (Entrée, Espace). */
export function ownsKey(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return true
  if (key !== 'Enter' && key !== ' ') return false
  return target.tagName === 'BUTTON' || target.getAttribute('role') === 'button'
}
