import { Children, isValidElement, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { fanLayout } from './fanLayout'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './Fan.module.css'

export interface FanProps {
  /** Une carte par enfant (avec une key stable). */
  children: ReactNode
  /** Largeur d'une carte en px (celle passée à CardView). */
  cardWidth: number
  /** Largeur maximale ; la main se resserre aussi pour tenir dans son conteneur. */
  maxWidth?: number
  /** Inclinaison 3D de la main vers l'arrière. */
  tilt?: boolean
  className?: string
}

/** Main en éventail : cartes en arc ; la carte survolée ou focalisée se redresse et passe devant. */
export function Fan({ children, cardWidth, maxWidth = 760, tilt = true, className }: FanProps) {
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState<number | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => setRoom(Math.floor(entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const items = Children.toArray(children).filter(isValidElement)
  const limit = Math.max(cardWidth, room == null ? maxWidth : Math.min(maxWidth, room))
  const { slots, width } = fanLayout(items.length, { cardWidth, maxWidth: limit })
  const vars: CssVars = { '--fan-w': `${width}px`, '--cw': `${cardWidth}px` }

  return (
    <div ref={box} className={cx(styles.box, className)}>
      <div className={cx(styles.fan, tilt && styles.tilt)} style={vars}>
        {items.map((child, i) => {
          const s = slots[i]
          const slot: CssVars = { '--fx': `${s.x}px`, '--fy': `${s.y}px`, '--frot': `${s.rot}deg`, zIndex: i + 1 }
          return (
            <div key={child.key ?? i} className={styles.slot} style={slot}>
              {child}
            </div>
          )
        })}
      </div>
    </div>
  )
}
