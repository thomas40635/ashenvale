import type { Ref } from 'react'
import { Icon } from '../icons/Icon'
import type { IconName } from '../icons/Icon'
import { gaugeLabelChars, gaugeRatio } from './effectLook'
import { useBump } from './useBump'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './Gauge.module.css'

export type GaugeTone = 'hp' | 'armor' | 'xp'
export type GaugeSize = 'sm' | 'md' | 'lg'

export interface GaugeProps {
  value: number
  max: number
  /** PV (corail, comme le cœur, pour le héros comme pour un ennemi), armure (brume), expérience (cyan). */
  tone: GaugeTone
  /** Chiffre (« 70/80 ») en chiffres tabulaires, dans une largeur réservée : après la barre (PV, armure), devant (XP). */
  label?: string
  /** Largeur réservée au chiffre, en caractères. Défaut : celle de « max/max », ou du libellé s'il est plus long. */
  labelChars?: number
  size?: GaugeSize
  /** Icône devant le chiffre (écu de l'armure, étoile de l'XP), dans une case de taille fixe. */
  icon?: IconName
  /** Nom accessible du compteur. Défaut : « PV », « Armure » ou « Expérience ». */
  name?: string
  className?: string
  style?: CssVars
  /** Élément de la jauge : cible d'un effet visuel (étincelles d'XP qui filent vers la barre). */
  ref?: Ref<HTMLDivElement>
  /**
   * Aperçu d'un geste (carte ou pouvoir survolé) : la valeur après lui. Le bout de barre gagné apparaît en hachures qui
   * battent, le bout perdu bat entre plein et vide ; le chiffre montre la valeur à venir, teinté.
   */
  forecast?: number
  /** Chiffre de l'aperçu (« 62/80 ») ; défaut : la valeur à venir. */
  forecastLabel?: string
  /** L'aperçu tue : l'icône devient un crâne. */
  lethal?: boolean
}

const NAMES: Record<GaugeTone, string> = { hp: 'PV', armor: 'Armure', xp: 'Expérience' }

/**
 * Jauge horizontale à place fixe : ni sa position ni sa largeur ne changent avec la valeur (le chiffre a sa largeur
 * réservée, une barre vide garde sa place). La perte laisse une traîne claire qui rattrape la barre.
 */
export function Gauge({
  value,
  max,
  tone,
  label,
  labelChars,
  size = 'md',
  icon,
  name,
  className,
  style,
  ref,
  forecast,
  forecastLabel,
  lethal = false,
}: GaugeProps) {
  const bump = useBump(value)
  const ratio = gaugeRatio(value, max)
  const top = Math.max(0, max)
  const now = Math.max(0, Math.min(value, top))
  const hasLabel = label !== undefined || labelChars !== undefined
  const next = forecast === undefined ? null : gaugeRatio(forecast, max)
  const trend = forecast === undefined || forecast === value ? null : forecast > value ? 'gain' : 'loss'
  const shown = trend ? (forecastLabel ?? String(Math.max(0, forecast ?? 0))) : label
  // PV et armure : le chiffre après la barre ; l'expérience le garde devant.
  const labelAfter = tone !== 'xp'
  const vars: CssVars = { '--p': ratio, '--gauge-chars': labelChars ?? gaugeLabelChars(label, max), ...style }
  const labelEl = hasLabel ? (
    <span className={cx(styles.label, labelAfter && styles.labelAfter)} aria-hidden="true">
      <span key={bump.tick} className={cx(styles.num, bump.dir && styles[bump.dir], trend && styles[`${trend}Num`])}>
        {shown}
      </span>
    </span>
  ) : null
  return (
    <div
      ref={ref}
      className={cx(styles.gauge, styles[size], styles[tone], ratio === 0 && !trend && styles.empty, className)}
      style={vars}
      role="meter"
      aria-label={name ?? NAMES[tone]}
      aria-valuemin={0}
      aria-valuemax={top}
      aria-valuenow={now}
      aria-valuetext={tone === 'armor' ? String(Math.max(0, value)) : `${Math.max(0, value)} sur ${top}`}
      data-tone={tone}
      data-size={size}
      data-empty={ratio === 0 || undefined}
      data-forecast={trend ?? undefined}
    >
      {icon ? <Icon name={lethal ? 'crane' : icon} className={cx(styles.icon, lethal && styles.lethal)} /> : null}
      {labelAfter ? null : labelEl}
      <span className={styles.track} aria-hidden="true">
        <span className={styles.lag} />
        <span className={styles.fill} />
        {trend && next !== null ? (
          <span
            className={cx(styles.ghost, styles[trend])}
            style={{ left: `${Math.min(ratio, next) * 100}%`, width: `${Math.abs(next - ratio) * 100}%` }}
          />
        ) : null}
      </span>
      {labelAfter ? labelEl : null}
    </div>
  )
}
