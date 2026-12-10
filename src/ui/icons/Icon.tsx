import type { CSSProperties } from 'react'
import { GLYPHS } from './glyphs'
import type { IconName } from './glyphs'
import styles from './Icon.module.css'

export type { EffectIconName, IconName, PowerIconName, UiIconName } from './glyphs'
export { EFFECT_GLYPHS, ICON_NAMES, POWER_GLYPH_IDS } from './glyphs'

export interface IconProps {
  name: IconName
  /** Taille en px ou toute longueur CSS. Défaut : 1em (suit la taille du texte). */
  size?: number | string
  /** Nom accessible. Sans lui, l'icône est décorative (aria-hidden). */
  label?: string
  className?: string
  style?: CSSProperties
}

export function Icon({ name, size = '1em', label, className, style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      className={className ? `${styles.icon} ${className}` : styles.icon}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {GLYPHS[name]}
    </svg>
  )
}
