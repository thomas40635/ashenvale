import type { ReactNode, Ref } from 'react'
import type { ArtKey, CardPalette } from '../../../game/types'
import { Illustration } from '../../art'
import { BrandEye } from '../../art/BrandEye'
import { cx, keepUnits } from '../../components/util'
import type { CssVars } from '../../components/util'
import styles from './ChoiceCard.module.css'

export interface ChoiceCardProps {
  palette: CardPalette
  /** Illustration ; absente, l'œil de la marque au centre (carte « Partir »). */
  art?: ArtKey
  /** Teinte du cadre d'illustration, si elle diffère de la carte (coffre à l'encre sur un verso sombre). */
  artTone?: CardPalette
  /** Titre en haut de la carte ; absent : l'illustration seule (carte d'un personnage rencontré). */
  title?: string
  /** Carte ronde (personnage d'une rencontre) : la même face imprimée, l'illustration dans un cadre rond. */
  round?: boolean
  /** Carte carrée (le coffre d'un trésor, qui se retourne sur une relique, carrée elle aussi). */
  square?: boolean
  /**
   * Verso : le dos des cartes (anthracite en dégradé, double filet), qui porte le choix à faire. Un clic la retourne
   * sur son recto (FlipCard).
   */
  verso?: boolean
  /** Texte court sous l'illustration. */
  children?: ReactNode
  /** Largeur en px (proportion des cartes ; diamètre d'une carte ronde). */
  width?: number
  /** Trame de points et filet d'accent (rareté épique). */
  special?: boolean
  onClick?: () => void
  disabled?: boolean
  onPointerEnter?: () => void
  onFocus?: () => void
  className?: string
  /** Nom accessible du bouton (défaut : le texte de la carte). */
  label?: string
  ref?: Ref<HTMLButtonElement>
}

/** Carte au gabarit des cartes à jouer (amélioration, repos, forge, événement) : un vrai bouton si onClick. */
export function ChoiceCard({
  palette,
  art,
  artTone,
  title,
  round = false,
  square = false,
  verso = false,
  children,
  width = 204,
  special = false,
  onClick,
  disabled = false,
  onPointerEnter,
  onFocus,
  className,
  label,
  ref,
}: ChoiceCardProps) {
  const vars: CssVars = { '--cw': `${width}px`, '--k': Math.round((width / 150) * 1000) / 1000 }
  const shape = cx(styles[palette], round && styles.round, square && styles.square, verso && styles.verso)
  const face = (
    <span className={styles.face}>
      {verso ? <span className={styles.versoFrame} aria-hidden="true" /> : null}
      {special ? <span className={styles.dots} aria-hidden="true" /> : null}
      {title ? <span className={styles.title}>{title}</span> : null}
      {art ? (
        <span className={cx(styles.frame, `tone-${artTone ?? palette}`)} aria-hidden="true">
          <Illustration art={art} tone={artTone ?? palette} className={styles.art} />
        </span>
      ) : (
        <svg className={styles.emblem} viewBox="0 0 100 100" focusable="false" aria-hidden="true">
          <BrandEye x={50} y={60} w={34} rays detail />
        </svg>
      )}
      {children != null ? <span className={styles.text}>{typeof children === 'string' ? keepUnits(children) : children}</span> : null}
      {special ? <span className={styles.accent} aria-hidden="true" /> : null}
    </span>
  )
  if (!onClick) {
    return (
      <div className={cx(styles.card, shape, className)} style={vars} lang="fr">
        {face}
      </div>
    )
  }
  return (
    <button
      ref={ref}
      type="button"
      className={cx(styles.card, styles.interactive, shape, disabled && styles.disabled, className)}
      style={vars}
      aria-disabled={disabled || undefined}
      aria-label={label}
      onClick={() => {
        if (!disabled) onClick()
      }}
      onPointerEnter={onPointerEnter}
      onFocus={onFocus}
      lang="fr"
    >
      {face}
    </button>
  )
}
