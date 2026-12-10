// Jeton d'un nœud de l'arbre : le rond des pastilles d'effet (EffectDisc), un glyphe. Acheté : plein, couleur de la
// branche. Achetable : cerclé, coût en petit dessous. Trop cher : cerclé, un peu éteint, coût en ton 'down'.
// Verrouillé : estompé.
// Côté non pris d'une fourche : estompé, petite flèche d'échange au survol ou au focus.
import type { FocusEvent, KeyboardEvent, PointerEvent, Ref } from 'react'
import type { NodeState } from '../../../game/run'
import type { CardPalette } from '../../../game/types'
import { EffectDisc } from '../../components/EffectBadge'
import { cx } from '../../components/util'
import { Icon } from '../../icons/Icon'
import type { IconName } from '../../icons/Icon'
import { PALETTE_TONES } from './treeLook'
import styles from './TreeScreen.module.css'

export interface TreeNodeTokenProps {
  icon: IconName
  state: NodeState
  cost: number
  palette: CardPalette
  /** Nom accessible (nom, effet, ligne d'état). */
  label: string
  /** Lecture seule (combat en cours) : le jeton se lit, le clic ne fait rien. */
  readOnly?: boolean
  /** Roving tabindex : seul le jeton courant est dans l'ordre de tabulation. */
  tabIndex?: number
  /** Change à chaque achat de ce nœud : rejoue l'éclat (aucun en animations réduites). */
  flash?: number
  describedBy?: string
  onActivate?: () => void
  onFocus?: (e: FocusEvent<HTMLButtonElement>) => void
  onBlur?: () => void
  onPointerEnter?: (e: PointerEvent<HTMLButtonElement>) => void
  onPointerLeave?: () => void
  onKeyDown?: (e: KeyboardEvent<HTMLButtonElement>) => void
  className?: string
  ref?: Ref<HTMLButtonElement>
}

export function TreeNodeToken({
  icon,
  state,
  cost,
  palette,
  label,
  readOnly = false,
  tabIndex,
  flash = 0,
  describedBy,
  onActivate,
  onFocus,
  onBlur,
  onPointerEnter,
  onPointerLeave,
  onKeyDown,
  className,
  ref,
}: TreeNodeTokenProps) {
  const showCost = state === 'available' || state === 'expensive' || state === 'locked'
  return (
    <button
      ref={ref}
      type="button"
      className={cx(styles.node, styles[state], styles[`palette-${palette}`], readOnly && styles.readOnly, className)}
      aria-label={label}
      aria-describedby={describedBy}
      aria-disabled={readOnly || state === 'owned' || state === 'locked' || state === 'expensive' || undefined}
      tabIndex={tabIndex}
      data-state={state}
      onClick={onActivate}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onKeyDown={onKeyDown}
    >
      <EffectDisc icon={icon} tone={PALETTE_TONES[palette]} size="xl" fill={state === 'owned'} className={styles.disc} />
      {showCost ? (
        <span className={styles.cost} aria-hidden="true">
          {cost}
        </span>
      ) : null}
      {state === 'swap' ? (
        <span className={styles.swapMark} aria-hidden="true">
          <Icon name="echange" />
        </span>
      ) : null}
      {flash > 0 ? <span key={flash} className={styles.flash} aria-hidden="true" /> : null}
    </button>
  )
}
