// Ouverture du panneau de statistiques du héros (HeroStatsPanel) : survol de la carte du héros, puis du panneau lui-même
// (le détail de la Chance s'y lit au survol de son nom), focus clavier, Échap.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FocusEvent, KeyboardEvent, PointerEvent } from 'react'

/** Délai d'ouverture au survol, en ms (le même que celui des infobulles). */
const HOVER_DELAY = 120
/** Délai de fermeture quand le pointeur quitte la carte, en ms : le temps de passer de la carte au panneau. */
const LEAVE_DELAY = 160

export interface StatsPanelAnchor {
  onPointerEnter: (e: PointerEvent<HTMLElement>) => void
  onPointerLeave: (e: PointerEvent<HTMLElement>) => void
  onPointerDown: (e: PointerEvent<HTMLElement>) => void
  onFocus: (e: FocusEvent<HTMLElement>) => void
  onBlur: () => void
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void
}

/** Gestionnaires du panneau : le survoler le garde ouvert, le quitter le ferme. */
export interface StatsPanelHover {
  onPointerEnter: (e: PointerEvent<HTMLElement>) => void
  onPointerLeave: (e: PointerEvent<HTMLElement>) => void
}

/**
 * État d'ouverture et gestionnaires à poser sur l'ancre (la carte du héros ou son conteneur) et sur le panneau. Quitter
 * la carte laisse le temps d'atteindre le panneau, qui reste ouvert tant qu'il est survolé. `quiet` : ne s'ouvre pas
 * (glisser d'une carte, ciblage) et se referme s'il était ouvert. Échap le ferme sans rien annuler d'autre.
 */
export function useStatsPanel(quiet = false): { open: boolean; anchor: StatsPanelAnchor; panel: StatsPanelHover } {
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const shown = open && !quiet

  const hide = useCallback(() => {
    window.clearTimeout(timer.current)
    setOpen(false)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const anchor: StatsPanelAnchor = {
    onPointerEnter: (e) => {
      if (e.pointerType === 'touch' || quiet) return
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setOpen(true), HOVER_DELAY)
    },
    // Au toucher, le pointeur quitte l'élément dès qu'il se lève : seul le survol referme ici, après un court délai.
    onPointerLeave: (e) => {
      if (e.pointerType === 'touch') return
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setOpen(false), LEAVE_DELAY)
    },
    // Au toucher (sans survol), un appui ouvre ou ferme le panneau ; toucher ailleurs le ferme (perte du focus).
    onPointerDown: (e) => {
      if (e.pointerType === 'touch' && !quiet) setOpen((o) => !o)
    },
    onFocus: (e) => {
      // Seulement au clavier : un clic ne laisse pas le panneau ouvert une fois le pointeur parti.
      if (!quiet && e.target instanceof Element && e.target.matches(':focus-visible')) setOpen(true)
    },
    onBlur: hide,
    onKeyDown: (e) => {
      if (e.key !== 'Escape' || !shown) return
      e.preventDefault()
      e.stopPropagation()
      hide()
    },
  }
  const panel: StatsPanelHover = {
    onPointerEnter: (e) => {
      if (e.pointerType !== 'touch') window.clearTimeout(timer.current)
    },
    onPointerLeave: (e) => {
      if (e.pointerType !== 'touch') hide()
    },
  }
  return { open: shown, anchor, panel }
}
