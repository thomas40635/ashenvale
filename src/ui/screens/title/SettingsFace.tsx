// Recto de la carte « Paramètres » de l'accueil : une carte imprimée sombre qui porte les réglages (son, animations,
// vitesse), un réglage par ligne (son nom, sa valeur dessous) ; un clic change la valeur. Mêmes réglages que la barre
// globale d'une partie.
import { useId } from 'react'
import type { Ref } from 'react'
import { Icon } from '../../icons/Icon'
import { nextSpeed, speedLabel } from '../../overlays/speed'
import { effectiveReduced } from '../../settings'
import type { Settings } from '../../settings'
import styles from './SettingsFace.module.css'

export interface SettingsFaceProps {
  settings: Settings
  /** Le système demande des animations réduites : elles le restent quel que soit le réglage. */
  systemReduced: boolean
  onSettings: (patch: Partial<Settings>) => void
  onClose: () => void
  /** Premier réglage : il prend le focus quand la carte se retourne. */
  firstRef?: Ref<HTMLButtonElement>
}

export function SettingsFace({ settings, systemReduced, onSettings, onClose, firstRef }: SettingsFaceProps) {
  const titleId = useId()
  const full = !effectiveReduced(settings, systemReduced)
  const motion = full ? 'Pleines' : 'Réduites'
  return (
    <div className={styles.face} role="group" aria-labelledby={titleId} lang="fr">
      <div className={styles.head}>
        <span id={titleId} className={styles.title}>
          Paramètres
        </span>
        <button type="button" className={styles.close} aria-label="Fermer les paramètres" onClick={onClose}>
          <Icon name="fermer" />
        </button>
      </div>
      <button
        ref={firstRef}
        type="button"
        className={styles.row}
        aria-pressed={settings.sound}
        aria-label={`Son : ${settings.sound ? 'activé' : 'coupé'}`}
        onClick={() => onSettings({ sound: !settings.sound })}
      >
        <Icon name={settings.sound ? 'son-on' : 'son-off'} className={styles.icon} />
        <span className={styles.texts}>
          <span className={styles.label}>Son</span>
          <span className={styles.value}>{settings.sound ? 'Activé' : 'Coupé'}</span>
        </span>
      </button>
      <button
        type="button"
        className={styles.row}
        aria-pressed={full}
        aria-label={`Animations : ${motion.toLowerCase()}${systemReduced ? ' par le système' : ''}`}
        onClick={() => onSettings({ animations: settings.animations === 'full' ? 'reduced' : 'full' })}
      >
        <Icon name="animations" className={styles.icon} />
        <span className={styles.texts}>
          <span className={styles.label}>Animations</span>
          <span className={styles.value}>{motion}</span>
        </span>
      </button>
      <button
        type="button"
        className={styles.row}
        aria-label={`Vitesse ${speedLabel(settings.speed)}`}
        onClick={() => onSettings({ speed: nextSpeed(settings.speed) })}
      >
        <Icon name="sablier" className={styles.icon} />
        <span className={styles.texts}>
          <span className={styles.label}>Vitesse</span>
          <span className={styles.value}>{speedLabel(settings.speed)}</span>
        </span>
      </button>
    </div>
  )
}
