import { cx } from './util'
import type { CssVars } from './util'
import { useBump } from './useBump'
import styles from './HpBar.module.css'

export interface HpBarProps {
  hp: number
  max: number
  /** Héros : cyan ; ennemi : corail. */
  tone?: 'hero' | 'enemy'
  /** Liseré d'armure sur la barre. */
  shielded?: boolean
  className?: string
  style?: CssVars
}

/** Barre de PV fine et chiffre ; la perte laisse une traîne claire qui rattrape la barre. */
export function HpBar({ hp, max, tone = 'enemy', shielded = false, className, style }: HpBarProps) {
  const safeMax = Math.max(1, max)
  const value = Math.max(0, Math.min(hp, safeMax))
  const bump = useBump(value)
  const vars: CssVars = { '--p': value / safeMax, ...style }
  return (
    <div
      className={cx(styles.hp, styles[tone], shielded && styles.shielded, className)}
      style={vars}
      role="meter"
      aria-label="PV"
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={value}
      aria-valuetext={`${value} sur ${safeMax}`}
    >
      <span className={styles.nums} aria-hidden="true">
        <span key={bump.tick} className={cx(styles.num, bump.dir && styles[bump.dir])}>
          {value}
        </span>
        <span className={styles.max}>{safeMax}</span>
      </span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.lag} />
        <span className={styles.fill} />
      </span>
    </div>
  )
}
