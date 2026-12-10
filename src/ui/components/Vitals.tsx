import type { Statuses } from '../../game/types'
import { gaugeLabelChars } from './effectLook'
import { Gauge } from './Gauge'
import type { GaugeSize } from './Gauge'
import type { EffectBadgeSize } from './EffectBadge'
import { StatusRow } from './StatusRow'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './Vitals.module.css'

/**
 * Aperçu d'un geste sur ce combattant : PV et armure après lui (absents : inchangés), mort certaine, altérations qui
 * changent (valeur après le geste, 0 : elle part).
 */
export interface VitalsForecast {
  hp?: number
  block?: number
  dies?: boolean
  statuses?: Statuses
}

export interface VitalsProps {
  hp: number
  maxHp: number
  block: number
  statuses: Statuses
  /** Taille des jauges (défaut 'md'). */
  size?: GaugeSize
  /** Taille des pastilles d'altérations (défaut 'sm') ; 'lg' en combat, comme celles du héros. */
  badgeSize?: EffectBadgeSize
  /** Aperçu de la carte ou du pouvoir survolé (Gauge.forecast). */
  forecast?: VitalsForecast | null
  className?: string
}

/** Barre d'armure, plus fine que celle des PV, par taille de jauge (jetons --enemy-armor-h, --hero-armor-h). */
const ARMOR_BAR: Record<GaugeSize, CssVars> = {
  sm: { '--g-h': 'var(--gauge-h-sm)' },
  md: { '--g-h': 'var(--enemy-armor-h)' },
  lg: { '--g-h': 'var(--hero-armor-h)' },
}

/**
 * Ce qui entoure un portrait, et rien d'autre : la jauge d'armure (fine, toujours là, éteinte à 0) au-dessus de celle
 * des PV, puis les altérations en pastilles. Les deux jauges réservent la même largeur au chiffre et ont chacune une
 * icône : leurs barres s'alignent, et rien ne bouge quand l'armure apparaît.
 */
export function Vitals({ hp, maxHp, block, statuses, size = 'md', badgeSize = 'sm', forecast, className }: VitalsProps) {
  const hpLabel = `${Math.max(0, hp)}/${maxHp}`
  const nextHp = forecast?.hp
  const chars = gaugeLabelChars(hpLabel, maxHp)
  return (
    <div className={cx(styles.vitals, className)}>
      <Gauge
        tone="armor"
        value={block}
        max={maxHp}
        label={String(Math.max(0, block))}
        labelChars={chars}
        size={size}
        icon="effect-armure"
        style={ARMOR_BAR[size]}
        forecast={forecast?.block}
      />
      <Gauge
        tone="hp"
        value={hp}
        max={maxHp}
        label={hpLabel}
        labelChars={chars}
        size={size}
        icon="coeur"
        forecast={nextHp}
        forecastLabel={nextHp === undefined ? undefined : `${Math.max(0, nextHp)}/${maxHp}`}
        lethal={Boolean(forecast?.dies)}
      />
      <StatusRow statuses={statuses} forecast={forecast?.statuses} size={badgeSize} className={styles.statuses} />
    </div>
  )
}
