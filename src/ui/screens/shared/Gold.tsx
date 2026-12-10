import { Icon } from '../../icons/Icon'
import { cx } from '../../components/util'
import styles from './Gold.module.css'

export interface GoldProps {
  amount: number
  /** Prix trop élevé : chiffre grisé. */
  short?: boolean
  /** Gain : « +12 ». */
  gain?: boolean
  /** Prix réduit (bonne affaire d'un coup de chance, Marchandage) : chiffre en ton 'up'. */
  deal?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
  id?: string
}

/** Or : pièce et chiffre, sans unité. */
export function Gold({ amount, short = false, gain = false, deal = false, size = 'md', className, id }: GoldProps) {
  return (
    <span id={id} className={cx(styles.gold, styles[size], deal && styles.deal, short && styles.short, className)}>
      <Icon name="or" className={styles.coin} />
      <span className={styles.n}>{gain ? `+${amount}` : amount}</span>
      <span className="sr-only">
        {' or'}
        {deal ? ', prix réduit' : ''}
        {short ? ', trop cher' : ''}
      </span>
    </span>
  )
}
