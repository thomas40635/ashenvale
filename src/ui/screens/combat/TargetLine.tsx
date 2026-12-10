// Trait d'encre du ciblage : de la carte levée jusqu'au pointeur, ou jusqu'à l'ennemi visé.
// Il suit le pointeur seul (son propre état) : la table n'est pas redessinée à chaque mouvement.
import { useEffect, useState } from 'react'
import { STAGE } from '../../stage'
import { UI_STAMP } from '../../components'
import type { Point } from './layout'
import styles from './CombatScreen.module.css'

export interface TargetLineProps {
  from: Point
  /** Ennemi visé : le trait s'y accroche. Sinon il suit le pointeur. */
  to: Point | null
  /** Dernière position connue du pointeur (scène logique), lue au premier rendu. */
  pointer: () => Point
  toLocal: (clientX: number, clientY: number) => Point
}

export function TargetLine({ from, to, pointer, toLocal }: TargetLineProps) {
  const [p, setP] = useState(pointer)
  useEffect(() => {
    if (to) return
    const onMove = (e: PointerEvent) => setP(toLocal(e.clientX, e.clientY))
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [to, toLocal])

  const end = to ?? p
  const dx = end.x - from.x
  const lift = Math.min(160, 40 + Math.abs(dx) * 0.25 + Math.max(0, from.y - end.y) * 0.2)
  const c = { x: from.x + dx * 0.5, y: Math.min(from.y, end.y) - lift }
  const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)} Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`
  return (
    <svg className={styles.line} viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} aria-hidden="true">
      <g style={{ filter: `url(#${UI_STAMP})` }}>
        <path className={styles.lineInk} d={d} />
        <path className={styles.lineTrail} d={d} />
        <circle className={styles.lineRing} cx={end.x} cy={end.y} r={to ? 18 : 11} />
        <circle className={styles.lineEye} cx={end.x} cy={end.y} r={to ? 6 : 4} />
      </g>
    </svg>
  )
}
