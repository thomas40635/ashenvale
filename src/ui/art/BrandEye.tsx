// Œil de la marque, repris du logo Ashenvale : amande rouge à pointes, pupille en losange vertical, rayons fins en
// éventail au-dessus. Motif récurrent de l'interface (position sur la carte, dos de carte, icône de l'onglet) ; les
// illustrations des cartes et des créatures gardent leurs propres yeux.
// Couleurs : jetons --brand-eye-* (tokens.css), qu'un contexte peut redéfinir. Tracés : eyePaths.ts.
import { almondPath, glintPath, pupilPath, raysPath, sidesPath } from './eyePaths'

export interface BrandEyeProps {
  /** Centre de l'amande. */
  x: number
  y: number
  /** Demi-largeur de l'amande. */
  w: number
  /** Rayons en éventail au-dessus (grandes tailles seulement : ils s'effacent sous 20 px de large). */
  rays?: boolean
  /** Étincelles de part et d'autre de la pupille et reflet rouge au centre (grandes tailles seulement). */
  detail?: boolean
  className?: string
}

/** Fragment SVG (<g>) de l'œil de la marque, à poser dans un <svg> du contexte. */
export function BrandEye({ x, y, w, rays = false, detail = false, className }: BrandEyeProps) {
  return (
    <g className={className}>
      {rays ? <path d={raysPath(x, y, w)} fill="var(--brand-eye-ray)" /> : null}
      <path d={almondPath(x, y, w)} fill="var(--brand-eye-red)" />
      <path d={detail ? `${pupilPath(x, y, w)}${sidesPath(x, y, w)}` : pupilPath(x, y, w)} fill="var(--brand-eye-ink)" />
      {detail ? <path d={glintPath(x, y, w)} fill="var(--brand-eye-red)" /> : null}
    </g>
  )
}
