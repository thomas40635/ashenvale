// Logo du jeu (src/ui/assets/ashenvale-logo.webp), détouré : partagé par l'écran titre et l'accueil, qui le posent à la
// même place au passage de l'un à l'autre (SplashScreen.tsx : le logo monte vers sa place sur l'accueil).
import { useId } from 'react'
import logo from '../../assets/ashenvale-logo.webp'
import { GAME_TITLE, LOGO_SIZE } from '../../brand'
import styles from './Logo.module.css'

/**
 * Détourage du logo : son fond noir et le grain sombre qu'il porte deviennent transparents, le crème et le rouge
 * restent opaques (l'opacité suit une luminosité qui pèse surtout le rouge ; la couleur reste celle de l'image).
 * Un mode de fusion (lighten, screen) ne suffirait pas : la scène est un groupe isolé, la table est peinte hors d'elle.
 */
function LogoKey({ id }: { id: string }) {
  return (
    <svg className={styles.defs} aria-hidden="true" focusable="false">
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  1.73 1.21 0.52 0 -0.38" />
      </filter>
    </svg>
  )
}

/** Le logo, nom accessible du jeu ; `className` lui donne sa largeur (la hauteur suit). */
export function Logo({ className }: { className?: string }) {
  const keyId = `logo-key-${useId().replace(/[^\w-]/g, '')}`
  return (
    <>
      <LogoKey id={keyId} />
      <img
        className={className}
        src={logo}
        alt={GAME_TITLE}
        width={LOGO_SIZE.width}
        height={LOGO_SIZE.height}
        draggable={false}
        style={{ filter: `url(#${keyId})` }}
      />
    </>
  )
}
