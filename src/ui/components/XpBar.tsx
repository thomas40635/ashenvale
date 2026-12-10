import { Icon } from '../icons/Icon'
import { TipBody, Tooltip } from './Tooltip'
import { useBump } from './useBump'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './XpBar.module.css'

export interface XpBarProps {
  level: number
  xp: number
  toNext: number
  className?: string
  style?: CssVars
}

/** Expérience : étoile et niveau, puis une ligne fine qui se remplit. */
export function XpBar({ level, xp, toNext, className, style }: XpBarProps) {
  const bump = useBump(level)
  const need = Math.max(1, toNext)
  const p = Math.max(0, Math.min(1, xp / need))
  const vars: CssVars = { '--p': p, ...style }
  return (
    <Tooltip content={<TipBody title={`Niveau ${level}`}>{`${xp} / ${need} XP`}</TipBody>} focusable className={cx(styles.anchor, className)}>
      <span
        className={styles.xp}
        style={vars}
        role="meter"
        aria-label={`Niveau ${level}, expérience`}
        aria-valuemin={0}
        aria-valuemax={need}
        aria-valuenow={Math.min(xp, need)}
        aria-valuetext={`${xp} sur ${need}`}
      >
        <span key={bump.tick} className={cx(styles.level, bump.dir === 'up' && styles.levelUp)} aria-hidden="true">
          <Icon name="xp" className={styles.star} />
          <span className={styles.n}>{level}</span>
        </span>
        <span className={styles.track} aria-hidden="true">
          <span className={styles.fill} />
        </span>
      </span>
    </Tooltip>
  )
}
