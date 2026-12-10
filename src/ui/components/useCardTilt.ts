import { useCallback } from 'react'
import type { PointerEvent } from 'react'
import { isReducedMotion } from './util'

const TILT_X = 14
const TILT_Y = 16

/**
 * Inclinaison d'une carte qui suit le pointeur (--rx, --ry) et reflet qui le suit (--gx, --gy), effacés à la sortie.
 * Rien au toucher ni en animations réduites. Les gestionnaires de l'appelant sont appelés d'abord.
 */
export function useCardTilt(
  enabled: boolean,
  onPointerMove?: (e: PointerEvent<HTMLDivElement>) => void,
  onPointerLeave?: (e: PointerEvent<HTMLDivElement>) => void,
) {
  const move = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      onPointerMove?.(e)
      if (!enabled || e.pointerType === 'touch' || isReducedMotion()) return
      const el = e.currentTarget
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return
      const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) - 0.5
      const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) - 0.5
      el.style.setProperty('--ry', `${(px * TILT_Y).toFixed(2)}deg`)
      el.style.setProperty('--rx', `${(-py * TILT_X).toFixed(2)}deg`)
      el.style.setProperty('--gx', `${((px + 0.5) * 100).toFixed(1)}%`)
      el.style.setProperty('--gy', `${((py + 0.5) * 100).toFixed(1)}%`)
    },
    [onPointerMove, enabled],
  )

  const leave = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(e)
      const s = e.currentTarget.style
      for (const p of ['--rx', '--ry', '--gx', '--gy']) s.removeProperty(p)
    },
    [onPointerLeave],
  )

  return { onPointerMove: move, onPointerLeave: leave }
}
