import type { ReactNode, Ref } from 'react'
import type { EffectGlyph } from '../../game/types'
import { Icon } from '../icons/Icon'
import type { IconName } from '../icons/Icon'
import { glyphLabel } from './effectLook'
import type { EffectTone } from './effectLook'
import { TipBody, Tooltip } from './Tooltip'
import { cx } from './util'
import styles from './EffectBadge.module.css'

export type EffectBadgeSize = 'sm' | 'md' | 'lg' | 'xl'

/** Aperçu d'un geste (carte survolée) : la pastille apparaîtra, partira, ou sa valeur montera ou baissera. */
export type BadgeForecast = 'new' | 'gone' | 'up' | 'down'

export interface EffectBadgeProps {
  glyph: EffectGlyph
  /** Cumuls (3) ou compteur (« 1/3 »), en petite pastille centrée sous le rond. Rien si absent. */
  value?: number | string
  /** Défaut 'neutral'. glyphTone(glyph) donne le ton d'une altération ou d'un élément. */
  tone?: EffectTone
  size?: EffectBadgeSize
  /** Titre de l'infobulle (« Saignement 3 », nom d'un passif ou d'un lieu). */
  title?: ReactNode
  /** Texte de l'infobulle (définition, texte du passif). Sans titre ni texte, pas d'infobulle. */
  text?: ReactNode
  /** Nom accessible. Défaut : le titre s'il est un texte, sinon le nom du glyphe, suivi de la valeur. */
  label?: string
  /** Le rond prend le focus clavier pour ouvrir son infobulle (à laisser false dans un élément déjà focalisable). */
  focusable?: boolean
  /** Double liseré, comme un sceau : un Pouvoir posé, qui dure tout le combat (une altération n'en a pas). */
  seal?: boolean
  placement?: 'top' | 'bottom'
  className?: string
  /** Élément de la pastille (rond et valeur) : point d'un flash ou d'un effet visuel. */
  ref?: Ref<HTMLSpanElement>
  /**
   * Aperçu : 'new', la pastille à venir bat ; 'gone', celle qui partira bat, éteinte ; 'up' / 'down', la valeur (déjà
   * la valeur à venir) bat.
   */
  forecast?: BadgeForecast
}

/** « Saignement 3 », « Élan 1/3 » : la valeur n'est pas répétée si le titre la porte déjà. */
function defaultLabel(glyph: EffectGlyph, title: ReactNode, shown: string | null): string {
  const base = typeof title === 'string' && title ? title : glyphLabel(glyph)
  return shown && !base.endsWith(` ${shown}`) ? `${base} ${shown}` : base
}

/**
 * Pastille d'effet : un rond façon jeton sérigraphié (aplat d'encre, liseré et icône de la couleur du ton, trame de
 * points), cumuls ou compteur centrés dessous ; nom et définition en infobulle. Altérations, compteur de passif, Pouvoirs
 * posés (double liseré), lieu.
 */
export function EffectBadge({
  glyph,
  value,
  tone = 'neutral',
  size = 'md',
  title,
  text,
  label,
  focusable = false,
  seal = false,
  placement,
  className,
  ref,
  forecast,
}: EffectBadgeProps) {
  const shown = value === undefined || value === '' ? null : String(value)
  // La valeur suit le rond dans le flux, centrée sous lui, et ne mord que sur le bas du liseré (l'icône reste
  // dégagée) : l'encombrement de la pastille la compte, deux pastilles voisines ne se chevauchent jamais.
  const badge = (
    <span
      ref={ref}
      className={cx(styles.badge, styles[size], styles[tone], seal && styles.seal, forecast && styles[forecast])}
      role="img"
      aria-label={label ?? defaultLabel(glyph, title, shown)}
      data-glyph={glyph}
      data-tone={tone}
      data-size={size}
      data-seal={seal || undefined}
      data-forecast={forecast}
    >
      <span className={styles.disc}>
        <Icon name={`effect-${glyph}`} className={styles.icon} />
      </span>
      {shown ? (
        // Clé = valeur : la valeur rejoue son apparition quand les cumuls changent.
        <span key={shown} className={styles.value} aria-hidden="true">
          {shown}
        </span>
      ) : null}
    </span>
  )
  if (title == null && text == null) return <span className={cx(styles.anchor, className)}>{badge}</span>
  return (
    <Tooltip
      content={<TipBody title={title}>{text}</TipBody>}
      focusable={focusable}
      placement={placement}
      className={cx(styles.anchor, className)}
    >
      {badge}
    </Tooltip>
  )
}

export interface EffectDiscProps {
  /** Icône dessinée dans le rond (n'importe quel nom d'icône : glyphe d'un nœud de l'arbre, d'un pouvoir). */
  icon: IconName
  /** Défaut 'neutral'. */
  tone?: EffectTone
  size?: EffectBadgeSize
  /** Aplat : le rond prend la couleur du ton (--eb-fill) et l'icône l'encre (nœud acheté de l'arbre). */
  fill?: boolean
  className?: string
  ref?: Ref<HTMLSpanElement>
}

/**
 * Le rond seul de la pastille d'effet, décoratif (aria-hidden) : le même jeton sérigraphié, pour un élément qui porte
 * déjà son nom (bouton d'un nœud de l'arbre, en-tête d'une branche). Cerclé par défaut, plein avec `fill`.
 */
export function EffectDisc({ icon, tone = 'neutral', size = 'md', fill = false, className, ref }: EffectDiscProps) {
  return (
    <span
      ref={ref}
      className={cx(styles.badge, styles[size], styles[tone], fill && styles.fill, className)}
      aria-hidden="true"
      data-tone={tone}
      data-size={size}
      data-fill={fill || undefined}
    >
      <span className={styles.disc}>
        <Icon name={icon} className={styles.icon} />
      </span>
    </span>
  )
}
