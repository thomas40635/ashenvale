// Accès à l'arbre depuis les autres écrans : la pastille des points à dépenser et le bouton « Arbre ».
import type { Ref } from 'react'
import { Button } from '../../components/Button'
import type { ButtonProps } from '../../components/Button'
import { cx } from '../../components/util'
import { pointsText, treeAccessLabel } from './treeLook'
import styles from './TreeAccess.module.css'

/** Petite pastille cyan des points à dépenser, posée au coin haut droit de son bouton. Rien sans point. */
export function PointsBadge({ points, className }: { points: number; className?: string }) {
  if (points <= 0) return null
  return (
    <span className={cx(styles.badge, className)} aria-hidden="true" data-points={points}>
      {points}
    </span>
  )
}

export interface TreeButtonProps extends Omit<ButtonProps, 'children'> {
  points: number
  /** Texte du bouton. Défaut : « Arbre ». */
  text?: string
  ref?: Ref<HTMLButtonElement>
}

/** Bouton « Arbre » (écran titre, montée de niveau, fin de run), avec la pastille des points à dépenser. */
export function TreeButton({ points, text = 'Arbre', className, ref, ...rest }: TreeButtonProps) {
  const label = text === 'Arbre' ? treeAccessLabel(points) : points > 0 ? `${text}, ${pointsText(points)} à dépenser` : text
  return (
    <Button aria-label={label} {...rest} ref={ref} className={cx(styles.button, className)}>
      {text}
      <PointsBadge points={points} />
    </Button>
  )
}
