import type { HTMLAttributes, Ref } from 'react'
import { BrandEye } from '../art/BrandEye'
import { cardSizeVars } from './cardLook'
import type { CardSize } from './cardLook'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './CardBack.module.css'

export interface CardBackProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  size?: CardSize
  ref?: Ref<HTMLDivElement>
}

/** Dos de carte : anthracite, cadre au trait, l'œil du logo au centre (amande rouge, rayons en éventail au-dessus). */
export function CardBack({ size = 'md', className, style, ref, ...rest }: CardBackProps) {
  const vars: CssVars = { ...cardSizeVars(size), ...style }
  return (
    <div {...rest} ref={ref} className={cx(styles.back, className)} style={vars} aria-hidden={rest['aria-label'] ? undefined : true}>
      <svg className={styles.eye} viewBox="0 0 100 140" focusable="false" aria-hidden="true">
        <rect className={styles.frame} x="7" y="7" width="86" height="126" rx="4" />
        <rect className={styles.frameInner} x="11" y="11" width="78" height="118" rx="2.5" />
        {/* Amande un peu sous le centre : avec ses rayons, le motif est centré sur la carte. */}
        <BrandEye x={50} y={83} w={26} rays detail />
      </svg>
    </div>
  )
}
