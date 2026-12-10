import { getContent } from '../../../game/content'
import { Illustration } from '../../art'
import { TipBody, Tooltip } from '../../components/Tooltip'
import { relicKind } from '../../components/relicLook'
import { cx } from '../../components/util'
import type { CssVars } from '../../components/util'
import styles from './RelicBadge.module.css'

export interface RelicBadgeProps {
  relicId: string
  /** Côté en px. */
  size?: number
  className?: string
}

/**
 * Relique en petit, hors combat (liste du HUD de la run) : un carré illustré, comme une carte de relique en miniature ;
 * nom, rang et effet en infobulle. En combat, les reliques sont des pastilles rondes (TopLeft).
 */
export function RelicBadge({ relicId, size = 34, className }: RelicBadgeProps) {
  const relic = getContent().relics[relicId]
  if (!relic) return null
  const vars: CssVars = { '--rb': `${size}px` }
  return (
    <Tooltip content={<TipBody title={relic.name}>{`${relicKind(relic)}. ${relic.text}`}</TipBody>} focusable>
      <span className={cx(styles.static, className)} role="img" aria-label={`${relic.name} : ${relic.text}`}>
        <span className={cx(styles.tile, relic.rarity === 'boss' && styles.boss, relic.rarity === 'rare' && styles.rare)} style={vars}>
          <Illustration art={relic.art} tone={relic.rarity === 'boss' ? 'cyan' : 'creme'} className={styles.art} />
        </span>
      </span>
    </Tooltip>
  )
}
