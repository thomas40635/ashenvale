import { manaPips } from './heroLook'
import { Tooltip } from './Tooltip'
import { useBump } from './useBump'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './EnergyPips.module.css'

export interface EnergyPipsProps {
  current: number
  max: number
  /** 'lg' : grand chiffre lisible de loin. */
  size?: 'md' | 'lg'
  /**
   * 'column' : chiffre au-dessus des losanges. 'row' (table de combat, sous la main) : chiffre à gauche, losanges à
   * droite ; la rangée a la largeur des losanges du max, un losange en plus (mana bonus, manque d'une carte trop
   * chère) déborde à droite sans rien déplacer.
   */
  orientation?: 'column' | 'row'
  /** Coût de la carte survolée ou choisie : losanges qu'elle dépenserait, et ceux qui manquent pour la payer. */
  spend?: number
  className?: string
}

/** Mana : grand chiffre et losanges rouges, pleins pour le mana disponible. */
export function EnergyPips({ current, max, size = 'md', orientation = 'column', spend = 0, className }: EnergyPipsProps) {
  const bump = useBump(current)
  const pips = manaPips(current, max, spend)
  return (
    <Tooltip content="Mana" focusable className={className}>
      <span
        className={cx(styles.energy, size === 'lg' && styles.lg, orientation === 'row' && styles.row)}
        style={{ '--pip-cap': Math.max(0, Math.floor(max)) } as CssVars}
        role="img"
        aria-label={`Mana ${current} sur ${max}`}
        data-preview={spend > 0 || undefined}
      >
        <span key={bump.tick} className={cx(styles.num, bump.dir && styles[bump.dir], current === 0 && styles.spent)}>
          {current}
        </span>
        <span className={styles.pips} aria-hidden="true">
          {pips.map((p, i) => (
            <svg key={i} viewBox="0 0 10 14" className={cx(styles.pip, styles[p.state], p.extra && styles.extra)} data-pip={p.state}>
              <path d="M5 1.2 L8.8 7 L5 12.8 L1.2 7 Z" />
            </svg>
          ))}
        </span>
      </span>
    </Tooltip>
  )
}
