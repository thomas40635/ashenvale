// Départ d'une rencontre : on avance dans le décor (son départ « victoire », celui de la fin d'un combat) pendant que la
// brume s'y installe (mist/mistState.ts), l'écran s'efface, puis l'action part. En animations réduites, l'action part
// tout de suite.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PlaceBackdropHandle } from '../../backdrop/PlaceBackdrop'
import { parseDuration } from '../../fx/tokens'
import { MIST_MS, mistDuration, mistIn } from '../../mist/mistState'
import { isReducedMotion } from './motion'

/** Part du départ du décor jouée avant de changer d'écran : la fin se fond dans la transition d'écran. */
const BEFORE_SWITCH = 0.75

function leaveMs(): number {
  if (typeof document === 'undefined') return 1100
  return parseDuration(getComputedStyle(document.documentElement).getPropertyValue('--place-leave')) ?? 1100
}

export function useEncounterExit(speed = 1) {
  const backdrop = useRef<PlaceBackdropHandle>(null)
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number | null>(null)
  const busy = useRef(false)

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  /** Lance le départ puis `go` ; un seul départ par écran (les clics suivants sont ignorés). */
  const exit = useCallback(
    (go: () => void) => {
      if (busy.current) return
      busy.current = true
      if (isReducedMotion()) {
        go()
        return
      }
      setLeaving(true)
      backdrop.current?.leave('won')
      const raw = getComputedStyle(document.documentElement).getPropertyValue('--mist-in')
      mistIn(mistDuration(parseDuration(raw) ?? MIST_MS.in, speed, false))
      timer.current = window.setTimeout(go, (leaveMs() * BEFORE_SWITCH) / (speed > 0 ? speed : 1))
    },
    [speed],
  )

  return { backdrop, leaving, exit }
}
