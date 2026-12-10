import { Icon } from '../icons/Icon'
import type { IconName } from '../icons/Icon'
import { gaugeRatio } from './effectLook'
import { useBump } from './useBump'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './VitalCircle.module.css'

export type VitalTone = 'hp' | 'armor'

export interface VitalCircleProps {
  /** PV (corail, comme le cœur) ou armure (brume). */
  tone: VitalTone
  value: number
  max: number
  /** Petite icône au-dessus du chiffre (cœur, écu) ; le crâne la remplace quand l'aperçu tue. */
  icon: IconName
  /** Nom accessible. Défaut : « PV » ou « Armure ». */
  name?: string
  /**
   * Aperçu d'un geste (carte ou pouvoir survolé) : la valeur après lui. La tranche gagnée apparaît en hachures qui
   * battent, la tranche perdue bat entre pleine et vide ; le chiffre montre la valeur à venir, teinté.
   */
  forecast?: number
  /** L'aperçu tue : l'icône devient un crâne. */
  lethal?: boolean
  className?: string
}

const NAMES: Record<VitalTone, string> = { hp: 'PV', armor: 'Armure' }

/**
 * Grand cercle de vie : il se remplit par le bas de la couleur de son ton, bord haut en trame de points (comme la
 * crème qui remonte sur une carte de pouvoir), et ne montre que la valeur actuelle au milieu, sans le total. Il garde
 * sa taille et sa place, vide compris (armure à 0, éteinte). La perte laisse une traîne claire qui rattrape le niveau.
 */
export function VitalCircle({ tone, value, max, icon, name, forecast, lethal = false, className }: VitalCircleProps) {
  const bump = useBump(value)
  const ratio = gaugeRatio(value, max)
  const top = Math.max(0, max)
  const now = Math.max(0, Math.min(value, top))
  const next = forecast === undefined ? null : gaugeRatio(forecast, max)
  const trend = forecast === undefined || forecast === value ? null : forecast > value ? 'gain' : 'loss'
  const shown = Math.max(0, trend ? (forecast ?? 0) : value)
  return (
    <div
      className={cx(styles.circle, styles[tone], ratio === 0 && !trend && styles.empty, className)}
      style={{ '--p': ratio } as CssVars}
      role="meter"
      aria-label={name ?? NAMES[tone]}
      aria-valuemin={0}
      aria-valuemax={top}
      aria-valuenow={now}
      aria-valuetext={tone === 'armor' ? String(Math.max(0, value)) : `${Math.max(0, value)} sur ${top}`}
      data-tone={tone}
      data-empty={ratio === 0 || undefined}
      data-forecast={trend ?? undefined}
    >
      <span className={styles.well} aria-hidden="true">
        <span className={styles.lag} />
        <span className={styles.fill} />
        {trend && next !== null ? (
          <span
            className={cx(styles.ghost, styles[trend])}
            style={{ bottom: `${Math.min(ratio, next) * 100}%`, height: `${Math.abs(next - ratio) * 100}%` }}
          />
        ) : null}
      </span>
      <span className={styles.face} aria-hidden="true">
        <Icon name={lethal ? 'crane' : icon} className={cx(styles.icon, lethal && styles.lethal)} />
        <span key={bump.tick} className={cx(styles.num, bump.dir && styles[bump.dir], trend && styles[`${trend}Num`])}>
          {shown}
        </span>
      </span>
    </div>
  )
}

/** Emplacement en pointillé d'un cercle à venir (mécanique pas encore là) : il garde sa place, sans rien dedans. */
export function VitalCircleSlot({ className }: { className?: string }) {
  return <div className={cx(styles.circle, styles.slot, className)} aria-hidden="true" data-slot="vital" />
}
