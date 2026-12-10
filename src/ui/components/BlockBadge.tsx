import { KEYWORDS } from '../../game/keywords'
import { Icon } from '../icons/Icon'
import { TipBody, Tooltip } from './Tooltip'
import { useBump } from './useBump'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './BlockBadge.module.css'

export interface BlockBadgeProps {
  value: number
  /** Taille de l'écu en px. */
  size?: number
  className?: string
}

/** Armure : un chiffre dans un écu. Masqué à 0. */
export function BlockBadge({ value, size = 30, className }: BlockBadgeProps) {
  const bump = useBump(value)
  if (value <= 0) return null
  const vars: CssVars = { '--bs': `${size}px` }
  return (
    <Tooltip content={<TipBody title={KEYWORDS.armure.name}>{KEYWORDS.armure.text}</TipBody>} focusable className={className}>
      <span className={styles.badge} style={vars} role="img" aria-label={`Armure ${value}`}>
        <Icon name="intent-defense" size="100%" className={styles.shield} />
        <span key={bump.tick} className={cx(styles.num, bump.dir === 'up' && styles.gain, bump.dir === 'down' && styles.loss)}>
          {value}
        </span>
      </span>
    </Tooltip>
  )
}
