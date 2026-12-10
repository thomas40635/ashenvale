import type { HTMLAttributes, ReactNode } from 'react'
import type { Ambiance } from './ambiance'
import { UiDefs } from './UiDefs'
import { cx } from './util'
import styles from './Table.module.css'

export type { Ambiance } from './ambiance'

export interface TableProps extends HTMLAttributes<HTMLDivElement> {
  ambiance?: Ambiance
  children?: ReactNode
}

/** Fond de table plein écran : anthracite, grain, vignettage, teinte d'ambiance du lieu. Monte aussi <UiDefs />. */
export function Table({ ambiance = 'neutre', className, children, ...rest }: TableProps) {
  return (
    <div {...rest} className={cx(styles.table, styles[ambiance], className)} data-ambiance={ambiance}>
      <span className={styles.base} aria-hidden="true" />
      <span className={styles.tint} aria-hidden="true" />
      <span className={styles.grain} aria-hidden="true" />
      <UiDefs />
      <div className={styles.content}>{children}</div>
    </div>
  )
}
