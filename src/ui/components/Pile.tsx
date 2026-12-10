import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { CardBack } from './CardBack'
import { Tooltip } from './Tooltip'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './Pile.module.css'

export interface PileProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  count: number
  /** Nom de la pile (« Pioche », « Défausse »…) : infobulle et nom accessible. */
  label: string
  /** Largeur d'une carte de la pile, en px. */
  width?: number
  /** Côté du compteur. */
  side?: 'left' | 'right'
  /**
   * Pile face visible (défausse, éphémères) : la face de la dernière carte arrivée, en petit (une CardView de la
   * largeur de la pile). Purement visuelle : rien dedans ne prend le focus ni le pointeur. Sans elle : des dos.
   */
  face?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

/** Pile de cartes avec un compteur ; cliquable pour consulter son contenu. Vide : un emplacement en pointillé. */
export function Pile({ count, label, width = 68, side = 'right', face, className, style, ref, type, ...rest }: PileProps) {
  const layers = Math.min(3, Math.max(0, count))
  const vars: CssVars = { '--pw': `${width}px`, ...style }
  const faceUp = face != null && count > 0
  return (
    <Tooltip content={label}>
      <button
        {...rest}
        ref={ref}
        type={type ?? 'button'}
        className={cx(styles.pile, side === 'left' && styles.left, count === 0 && styles.empty, className)}
        style={vars}
        aria-label={`${label} : ${count} carte${count > 1 ? 's' : ''}`}
      >
        <span className={styles.stack}>
          {layers === 0 ? <span className={styles.slot} /> : null}
          {faceUp ? (
            <>
              {/* Épaisseur de la pile sous la face : des tranches de carton, décalées comme les dos */}
              {Array.from({ length: layers - 1 }, (_, i) => (
                <span key={i} className={cx(styles.layer, styles.sheet)} style={{ '--i': layers - 1 - i } as CssVars} />
              ))}
              <span className={cx(styles.layer, styles.face)} style={{ '--i': 0 } as CssVars} aria-hidden="true" inert>
                {face}
              </span>
            </>
          ) : (
            Array.from({ length: layers }, (_, i) => (
              <CardBack key={i} size={width} className={styles.layer} style={{ '--i': layers - 1 - i } as CssVars} />
            ))
          )}
        </span>
        <span className={styles.count} aria-hidden="true">
          {count}
        </span>
      </button>
    </Tooltip>
  )
}
