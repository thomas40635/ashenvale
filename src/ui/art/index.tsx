// Illustrations à l'encre. Chaque clé d'ArtKey a un composant qui dessine dans un viewBox 0 0 200 200,
// en n'utilisant que les variables --art-* du ton courant et les filtres définis par <InkDefs />.
import { memo } from 'react'
import type { ReactElement } from 'react'
import type { ArtKey, CardPalette } from '../../game/types'
import { OBJECT_ART } from './objects'
import { CREATURE_ART } from './creatures'

export type ArtTone = CardPalette

export interface ArtProps {
  tone: ArtTone
}

/** Renvoie un fragment SVG (pas de balise <svg>) pour le viewBox 0 0 200 200. */
export type ArtComponent = (props: ArtProps) => ReactElement

export const ART: Partial<Record<ArtKey, ArtComponent>> = { ...OBJECT_ART, ...CREATURE_ART }

/**
 * Identifiants des définitions SVG globales montées une seule fois par <InkDefs /> (src/ui/art/InkDefs.tsx).
 * Les filtres ne dépendent pas de la couleur : filter="url(#ink-rough)".
 * Les trames sont des MASQUES (points blancs) pour que la couleur reste celle du ton courant :
 *   <rect width="200" height="200" fill="var(--art-mid)" mask="url(#halftone)" />
 * (un motif <pattern> global ne verrait pas les variables du ton, d'où les masques).
 */
export const INK = {
  /** Filtre : bords irréguliers façon pinceau (déplacement par bruit, faible amplitude). */
  rough: 'ink-rough',
  /** Filtre : bords très irréguliers et légèrement flous, pour les lavis et la brume. */
  wash: 'ink-wash',
  /** Filtre : érosion d'impression (grain qui mange un peu la couleur). */
  grain: 'ink-grain',
  /** Masque : trame de points régulière (sérigraphie). */
  halftone: 'halftone',
  /** Masque : trame de points dégradée, dense en bas, rare en haut. */
  halftoneFade: 'halftone-fade',
  /** Masque : mouchetures et étincelles éparses. */
  speckle: 'speckle',
} as const

/**
 * Illustration à l'encre. Mémorisée : ses props sont simples (clé, ton, classe), et la table se re-rend à chaque
 * événement animé du combat ; les dessins (filtres d'encre compris) ne sont redessinés que s'ils changent.
 */
export const Illustration = memo(function Illustration({ art, tone, className }: { art: ArtKey; tone: ArtTone; className?: string }) {
  const Comp = ART[art] ?? ART.oeil
  return (
    <svg viewBox="0 0 200 200" className={`tone-${tone}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {Comp ? <Comp tone={tone} /> : null}
    </svg>
  )
})
