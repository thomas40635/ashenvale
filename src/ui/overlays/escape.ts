// Touche Échap : une pile de gestionnaires, seul le plus récent (la couche du dessus) répond.
import { useEffect, useRef } from 'react'

export interface EscapeStack {
  push: (handler: () => void) => () => void
  /** Appelle le gestionnaire du dessus ; faux si la pile est vide. */
  fire: () => boolean
  size: () => number
}

export function createEscapeStack(): EscapeStack {
  const stack: { handler: () => void }[] = []
  return {
    push(handler) {
      const entry = { handler }
      stack.push(entry)
      return () => {
        const i = stack.lastIndexOf(entry)
        if (i >= 0) stack.splice(i, 1)
      }
    },
    fire() {
      const top = stack[stack.length - 1]
      if (!top) return false
      top.handler()
      return true
    },
    size: () => stack.length,
  }
}

const escapes = createEscapeStack()
let listening = false

/** Écoute en capture : la couche du dessus passe avant tout autre gestionnaire d'Échap (écran de combat compris). */
function listen() {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      // Scène inerte (invite à tourner l'appareil) : les couches dessous ne répondent pas. Seule la scène compte :
      // le combat garde des couches inertes en permanence (vols de cartes, faces des piles).
      if (document.querySelector('[data-stage-viewport][inert]')) return
      if (escapes.fire()) {
        e.preventDefault()
        e.stopPropagation()
      }
    },
    true,
  )
}

/** Échap appelle handler tant que active est vrai et qu'aucune couche plus récente n'écoute. */
export function useEscape(handler: () => void, active = true): void {
  const ref = useRef(handler)
  useEffect(() => {
    ref.current = handler
  })
  useEffect(() => {
    if (!active) return
    listen()
    return escapes.push(() => ref.current())
  }, [active])
}

/** Garde le focus clavier dans un conteneur (fenêtre modale). */
export function trapTab(e: { key: string; shiftKey: boolean; preventDefault: () => void }, container: HTMLElement | null): void {
  if (e.key !== 'Tab' || !container) return
  // Hors de l'ordre de tabulation (tabindex -1 : jetons d'une grille à focus mobile) : ni premier ni dernier.
  const items = [...container.querySelectorAll<HTMLElement>('button, [href], [tabindex]:not([tabindex="-1"])')].filter(
    (el) => !el.hasAttribute('disabled') && el.tabIndex >= 0,
  )
  if (!items.length) return
  const first = items[0]
  const last = items[items.length - 1]
  const current = document.activeElement
  if (e.shiftKey && (current === first || !container.contains(current))) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && current === last) {
    e.preventDefault()
    first.focus()
  }
}
