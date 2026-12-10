import type { IntentPreview } from '../../game/types'
import { Icon } from '../icons/Icon'
import { intentDetails, intentItems } from './combatLook'
import { TipBody, Tooltip } from './Tooltip'
import { cx } from './util'
import styles from './IntentChip.module.css'

export interface IntentChipProps {
  intent: IntentPreview | null
  /** Qui agit (nom de l'ennemi, rang) : titre de l'infobulle, le coup passe alors dans le texte. */
  owner?: string
  className?: string
}

/**
 * Intention d'un ennemi : icône(s) et chiffre ; nom du coup et détail en infobulle, posée au-dessus de la pastille
 * (l'intention elle-même n'est jamais couverte).
 */
export function IntentChip({ intent, owner, className }: IntentChipProps) {
  if (!intent) return null
  const items = intentItems(intent)
  const details = intentDetails(intent)
  const tip = owner ? (
    <TipBody title={owner}>{`${intent.name} : ${details.join(' · ')}`}</TipBody>
  ) : (
    <TipBody title={intent.name}>{details.join(' · ')}</TipBody>
  )
  return (
    <Tooltip content={tip} focusable placement="top" className={className}>
      <span className={styles.chip} role="img" aria-label={`Intention : ${intent.name}, ${details.join(', ')}`} key={intent.moveId}>
        {items.map((it) => (
          <span key={it.icon} className={cx(styles.item, styles[it.icon])}>
            <Icon name={`intent-${it.icon}`} className={styles.icon} />
            {it.value ? <span className={styles.value}>{it.value}</span> : null}
          </span>
        ))}
      </span>
    </Tooltip>
  )
}
