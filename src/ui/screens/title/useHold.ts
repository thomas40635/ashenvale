// Appui maintenu (« Recommencer » d'un héros de l'accueil) : tenir le bouton, au pointeur ou au clavier (Entrée,
// Espace), remplit une jauge en `ms` ; relâcher avant la fin la vide. La progression (0 à 1) est écrite en variable CSS
// --hold sur l'élément `target`, sans nouveau rendu à chaque image.
import { useEffect, useRef } from 'react'
import type { KeyboardEvent, PointerEvent, RefObject } from 'react'

/** Durée du retour à zéro quand on relâche trop tôt, en ms. */
const RELEASE_MS = 220

export interface HoldHandlers {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void
  onPointerUp: () => void
  onPointerLeave: () => void
  onPointerCancel: () => void
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void
  onKeyUp: (e: KeyboardEvent<HTMLElement>) => void
  onBlur: () => void
  onContextMenu: (e: { preventDefault: () => void }) => void
}

export function useHold(target: RefObject<HTMLElement | null>, ms: number, onDone: () => void): HoldHandlers {
  const frame = useRef<number | null>(null)
  const value = useRef(0)
  const holding = useRef(false)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  const write = (v: number) => {
    value.current = v
    target.current?.style.setProperty('--hold', v.toFixed(3))
    target.current?.setAttribute('data-holding', v > 0 ? 'true' : 'false')
  }
  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
  }
  useEffect(() => stop, [])

  /** Anime la jauge de sa valeur vers `to` (1 : appui, 0 : relâché) ; arrivée à 1, l'action part. */
  const run = (to: 0 | 1) => {
    stop()
    const from = value.current
    const span = to === 1 ? ms * (1 - from) : RELEASE_MS * from
    const start = performance.now()
    const tick = (now: number) => {
      const t = span <= 0 ? 1 : Math.min(1, (now - start) / span)
      write(from + (to - from) * t)
      if (t < 1) {
        frame.current = requestAnimationFrame(tick)
        return
      }
      frame.current = null
      if (to === 1) {
        holding.current = false
        done.current()
        // La jauge reste pleine le temps que l'écran suive (le héros repart de zéro), puis se vide.
        window.setTimeout(() => write(0), 400)
      }
    }
    frame.current = requestAnimationFrame(tick)
  }

  const press = () => {
    if (holding.current) return
    holding.current = true
    run(1)
  }
  const release = () => {
    if (!holding.current) return
    holding.current = false
    run(0)
  }

  return {
    onPointerDown: (e) => {
      if (e.button !== 0) return
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Pointeur déjà relâché ou inconnu : l'appui compte quand même.
      }
      press()
    },
    onPointerUp: release,
    onPointerLeave: release,
    onPointerCancel: release,
    onKeyDown: (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      if (!e.repeat) press()
    },
    onKeyUp: (e) => {
      if (e.key === 'Enter' || e.key === ' ') release()
    },
    onBlur: release,
    // Appui long au toucher : pas de menu contextuel.
    onContextMenu: (e) => e.preventDefault(),
  }
}
