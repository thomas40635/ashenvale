// Glyphes propres à la barre globale, absents du jeu d'icônes commun (même grille 24×24, currentColor).
import { cx } from '../components/util'
import styles from './glyphs.module.css'

/** Drapeau d'abandon. */
export function FlagGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx(styles.glyph, className)} aria-hidden="true" focusable="false" fill="currentColor">
      <path d="M5 2.5 H7 V21.5 H5 Z" />
      <path d="M7.5 4 C10.5 2.6 13 5.6 16 4.6 C17.6 4.1 18.8 3.4 19.5 3 V12.4 C18.8 12.8 17.6 13.5 16 14 C13 15 10.5 12 7.5 13.4 Z" />
    </svg>
  )
}
