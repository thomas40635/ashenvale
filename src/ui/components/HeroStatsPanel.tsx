import type { CSSProperties, PointerEvent } from 'react'
import { Icon } from '../icons/Icon'
import { gaugeLabelChars } from './effectLook'
import { Gauge } from './Gauge'
import type { HeroStatRow } from './heroLook'
import { TipBody, Tooltip } from './Tooltip'
import { cx, keepUnits } from './util'
import styles from './HeroStatsPanel.module.css'

export interface HeroStatsPanelProps {
  /** Identifiant du panneau : la carte du héros le référence (aria-describedby). */
  id?: string
  level: number
  xp: number
  toNext: number
  /** Lignes de statistiques (heroStatRows), Chance comprise. */
  rows: readonly HeroStatRow[]
  passive?: { name: string; text: string }
  /** Pouvoirs du héros (powerRows), un par emplacement, après le passif. */
  powers?: readonly HeroStatRow[]
  /**
   * Ouvert au survol ou au focus de la carte du héros. Fermé, il reste dans le document, masqué : il décrit encore la
   * carte aux lecteurs d'écran.
   */
  open: boolean
  /** Survol du panneau (useStatsPanel : panel) : il reste ouvert tant que le pointeur est dessus. */
  onPointerEnter?: (e: PointerEvent<HTMLElement>) => void
  onPointerLeave?: (e: PointerEvent<HTMLElement>) => void
  className?: string
  style?: CSSProperties
}

/**
 * Lignes d'une liste : icône, nom, valeur. Un pouvoir donne, sur la même ligne, son coût (losange de mana) et son délai
 * (sablier) ; les lecteurs d'écran lisent la valeur en clair. Un détail au survol (Chance, pouvoir verrouillé) s'ouvre
 * dans une bulle sur le nom ; les lecteurs d'écran le lisent avec la ligne.
 */
function StatRows({ rows, className }: { rows: readonly HeroStatRow[]; className?: string }) {
  return (
    <dl className={cx(styles.rows, className)}>
      {rows.map((r) => (
        <div key={r.id} className={cx(styles.row, r.muted && styles.muted)} data-stat={r.id}>
          <dt className={styles.label}>
            <Icon name={r.icon} className={styles.icon} />
            {r.hint ? (
              <Tooltip
                content={
                  <TipBody title={r.label}>
                    {r.hint.map((line, i) => (
                      <span key={i} className={styles.hintLine}>
                        {keepUnits(line)}
                      </span>
                    ))}
                  </TipBody>
                }
                placement="right"
                className={styles.hint}
              >
                <span aria-hidden="true">{r.label}</span>
                <span className="sr-only">
                  {r.label} : {keepUnits(r.hint.join('. '))}
                </span>
              </Tooltip>
            ) : (
              r.label
            )}
          </dt>
          {r.power ? (
            <dd className={styles.power}>
              <span className={styles.powerCell} aria-hidden="true">
                <Icon name="effect-mana" className={styles.powerIcon} />
                {r.power.cost}
              </span>
              <span className={styles.powerCell} aria-hidden="true">
                <Icon name="sablier" className={styles.powerIcon} />
                {r.power.delay}
              </span>
              <span className="sr-only">{keepUnits(r.value)}</span>
            </dd>
          ) : (
            <dd className={styles.value}>{keepUnits(r.value)}</dd>
          )}
        </div>
      ))}
    </dl>
  )
}

/**
 * Panneau flottant des statistiques du héros, au style des infobulles : le niveau devant l'étoile et la jauge d'XP,
 * une ligne par statistique (icône, nom, valeur ; ce que donne la Chance au survol de son nom), le passif et les
 * pouvoirs. Il se pose au-dessus de son conteneur (la zone du héros, le HUD de run), à gauche, et se survole.
 */
export function HeroStatsPanel({
  id,
  level,
  xp,
  toNext,
  rows,
  passive,
  powers,
  open,
  onPointerEnter,
  onPointerLeave,
  className,
  style,
}: HeroStatsPanelProps) {
  const need = Math.max(1, toNext)
  const shown = Math.max(0, Math.min(xp, need))
  const xpLabel = `${shown}/${need}`
  return (
    <div
      id={id}
      role="tooltip"
      className={cx(styles.panel, className)}
      style={style}
      hidden={!open}
      data-tip-edge
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      {/* Niveau, étoile et barre d'XP, puis la valeur à droite comme celles des statistiques ; les lecteurs d'écran lisent
          la jauge (« Niveau 2, expérience », « 3 sur 12 ») */}
      <div className={styles.level}>
        <span className={styles.levelNum} aria-hidden="true">
          {level}
        </span>
        <Gauge tone="xp" value={shown} max={need} size="sm" icon="xp" name={`Niveau ${level}, expérience`} className={styles.xp} />
        <span className={styles.value} style={{ minWidth: `${gaugeLabelChars(xpLabel, need)}ch` }} aria-hidden="true">
          {xpLabel}
        </span>
      </div>
      <StatRows rows={rows} />
      {passive ? (
        <p className={styles.passive}>
          <span className={styles.passiveName}>{passive.name}</span>
          <span className={styles.passiveText}>{keepUnits(passive.text)}</span>
        </p>
      ) : null}
      {powers && powers.length > 0 ? <StatRows rows={powers} className={styles.powers} /> : null}
    </div>
  )
}
