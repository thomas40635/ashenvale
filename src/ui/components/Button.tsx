import type { ButtonHTMLAttributes, Ref } from 'react'
import { Icon } from '../icons/Icon'
import type { IconName } from '../icons/Icon'
import { cx } from './util'
import styles from './Button.module.css'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 'primary' : pastille crème ; 'ghost' : au trait ; 'danger' : corail. */
  variant?: 'primary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  /** Icône avant le texte ; sans texte, bouton rond (aria-label obligatoire). */
  icon?: IconName
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'primary', size = 'md', icon, className, children, type, ref, ...rest }: ButtonProps) {
  const iconOnly = icon != null && (children == null || children === false)
  return (
    <button
      {...rest}
      ref={ref}
      type={type ?? 'button'}
      className={cx(styles.button, styles[variant], styles[size], iconOnly && styles.round, className)}
    >
      {icon ? <Icon name={icon} className={styles.icon} /> : null}
      {iconOnly ? null : <span className={styles.label}>{children}</span>}
    </button>
  )
}
