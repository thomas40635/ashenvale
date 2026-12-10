// Visuel peint (paintedArt.ts) rendu comme une illustration (repère 200 × 200) : la silhouette détourée sur l'accueil
// (PlateCutout) quand il y en a une, sinon le cadrage serré de la carte s'il est donné, sinon son haut en carré. La
// grande carte (Portrait) pose la carte entière elle-même.
import { useContext } from 'react'
import type { ArtKey } from '../../../game/types'
import type { ArtComponent } from '../index'
import { CARD_RATIO, PAINTED_ART } from '../paintedArt'
import { PlateCutout } from './kit'

function PaintedPicture({ art }: { art: ArtKey }) {
  const cutout = useContext(PlateCutout)
  const picture = PAINTED_ART[art]
  if (!picture) return <g />
  if (cutout && picture.cutout) {
    return (
      <g>
        <image href={picture.cutout} width={200} height={200} preserveAspectRatio="xMidYMax meet" />
      </g>
    )
  }
  const { focus } = picture
  if (focus) {
    // La carte agrandie, posée pour que le point visé tombe au centre du carré
    const w = 200 * focus.zoom
    const h = w / CARD_RATIO
    return (
      <g>
        <image href={picture.card} x={100 - focus.x * w} y={100 - focus.y * h} width={w} height={h} />
      </g>
    )
  }
  return (
    <g>
      <image href={picture.card} width={200} height={200} preserveAspectRatio="xMidYMin slice" />
    </g>
  )
}

/** Illustration tirée du visuel peint de cette clé. */
export const painted =
  (art: ArtKey): ArtComponent =>
  () => <PaintedPicture art={art} />
