// Outils communs des illustrations d'objets : références aux défs d'encre, trames et éclats.
import type { ReactNode } from 'react'
import type { INK } from '../index'
import { C, r1, type Tint } from './paths'

const ID: typeof INK = {
  rough: 'ink-rough',
  wash: 'ink-wash',
  grain: 'ink-grain',
  halftone: 'halftone',
  halftoneFade: 'halftone-fade',
  speckle: 'speckle',
}

export const ROUGH = `url(#${ID.rough})`
export const WASH = `url(#${ID.wash})`
export const GRAIN = `url(#${ID.grain})`
export const HALFTONE = `url(#${ID.halftone})`
export const HALFTONE_FADE = `url(#${ID.halftoneFade})`
export const SPECKLE = `url(#${ID.speckle})`



/** Orientation d'un masque global (les masques sont identiques partout : on les tourne pour varier). */
function orient(turn: number, flip: boolean) {
  const t = [`rotate(${turn * 90} 100 100)`]
  if (flip) t.push('translate(200 0) scale(-1 1)')
  return t.join(' ')
}

function unorient(turn: number, flip: boolean) {
  const t: string[] = []
  if (flip) t.push('translate(200 0) scale(-1 1)')
  t.push(`rotate(${-turn * 90} 100 100)`)
  return t.join(' ')
}

/** Mouchetures d'impression sur toute l'image (ou dans la forme `d`). */
export function Specks({
  turn = 0,
  flip = false,
  fill = C.ink,
  opacity = 0.6,
  d,
}: {
  turn?: number
  flip?: boolean
  fill?: Tint
  opacity?: number
  d?: string
}) {
  return (
    <g transform={orient(turn, flip)} opacity={opacity}>
      <g mask={SPECKLE}>
        {d ? <path d={d} fill={fill} transform={unorient(turn, flip)} /> : <rect x="-20" y="-20" width="240" height="240" fill={fill} />}
      </g>
    </g>
  )
}

/** Trame de points dans une forme : régulière, ou dégradée (dense du côté `turn` : 0 bas, 1 gauche, 2 haut, 3 droite). */
export function Dots({
  d,
  fade = false,
  turn = 0,
  fill = C.light,
  opacity = 1,
}: {
  d?: string
  fade?: boolean
  turn?: number
  fill?: Tint
  opacity?: number
}) {
  const mask = fade ? HALFTONE_FADE : HALFTONE
  return (
    <g transform={turn ? `rotate(${turn * 90} 100 100)` : undefined} opacity={opacity}>
      <g mask={mask}>
        {d ? (
          <path d={d} fill={fill} transform={turn ? `rotate(${-turn * 90} 100 100)` : undefined} />
        ) : (
          <rect x="-20" y="-20" width="240" height="240" fill={fill} />
        )}
      </g>
    </g>
  )
}

/** Œil en amande centré en (x, y), de demi-largeur `w` : iris d'accent, pupille fendue. */
export function Eye({ x, y, w, open = 0.62, iris = 0.5, lid = true }: { x: number; y: number; w: number; open?: number; iris?: number; lid?: boolean }) {
  const h = w * open
  const almond = `M${r1(x - w)} ${r1(y)}C${r1(x - w * 0.55)} ${r1(y - h)} ${r1(x + w * 0.55)} ${r1(y - h)} ${r1(x + w)} ${r1(y)}C${r1(x + w * 0.55)} ${r1(y + h)} ${r1(x - w * 0.55)} ${r1(y + h)} ${r1(x - w)} ${r1(y)}Z`
  const ir = w * iris
  const s = ir * 0.95
  return (
    <g>
      {lid ? <path d={almond} fill={C.ink} transform={`translate(${x} ${y}) scale(1.16 1.24) translate(${-x} ${-y})`} /> : null}
      <path d={almond} fill={C.hi} />
      <circle cx={x} cy={y} r={ir * 1.14} fill={C.ink} />
      <circle cx={x} cy={y} r={ir} fill={C.accent} />
      <path
        d={`M${r1(x)} ${r1(y - s)}C${r1(x + s * 0.32)} ${r1(y - s * 0.4)} ${r1(x + s * 0.32)} ${r1(y + s * 0.4)} ${r1(x)} ${r1(y + s)}C${r1(x - s * 0.32)} ${r1(y + s * 0.4)} ${r1(x - s * 0.32)} ${r1(y - s * 0.4)} ${r1(x)} ${r1(y - s)}Z`}
        fill={C.ink}
      />
      <circle cx={r1(x - ir * 0.42)} cy={r1(y - ir * 0.42)} r={r1(Math.max(0.8, ir * 0.17))} fill={C.hi} />
    </g>
  )
}

/** Brume en halo : trois nappes superposées pour un fondu progressif (à placer dans un groupe WASH). */
export function Halo({ cx = 100, cy = 100, rx = 76, ry = 72, fill = C.wash }: { cx?: number; cy?: number; rx?: number; ry?: number; fill?: Tint }) {
  return (
    <g fill={fill}>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} opacity="0.45" />
      <ellipse cx={cx} cy={cy} rx={rx * 0.78} ry={ry * 0.78} opacity="0.6" />
      <ellipse cx={cx} cy={cy} rx={rx * 0.52} ry={ry * 0.52} />
    </g>
  )
}

/** Groupe filtré : un seul filtre pour toutes les formes enfants. */
export function Ink({ children, f = ROUGH, opacity }: { children: ReactNode; f?: string; opacity?: number }) {
  return (
    <g filter={f} opacity={opacity}>
      {children}
    </g>
  )
}
