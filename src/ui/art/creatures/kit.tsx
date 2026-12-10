// Outils partagés des illustrations de créatures, lieux et événements.
// Les identifiants reprennent INK (src/ui/art/index.tsx) ; l'import est de type seulement (aucun cycle à
// l'exécution) et le typage refuse tout écart avec INK.
import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { INK } from '../index'

type InkUrls = { readonly [K in keyof typeof INK]: `url(#${(typeof INK)[K]})` }

export const FX: InkUrls = {
  rough: 'url(#ink-rough)',
  wash: 'url(#ink-wash)',
  grain: 'url(#ink-grain)',
  halftone: 'url(#halftone)',
  halftoneFade: 'url(#halftone-fade)',
  speckle: 'url(#speckle)',
}

export const C = {
  ink: 'var(--art-ink)',
  mid: 'var(--art-mid)',
  light: 'var(--art-light)',
  pale: 'var(--art-pale)',
  wash: 'var(--art-wash)',
  accent: 'var(--art-accent)',
  hi: 'var(--art-hi)',
  bg: 'var(--art-bg)',
} as const

const FULL = 'M0 0H200V200H0Z'
const GROUND = 'M0 118C40 106 160 106 200 118V200H0Z'

/**
 * Silhouette détourée (les héros debout de l'accueil) : la plaque ne dessine que le sujet et ses yeux, sans brume,
 * trame ni éclats autour.
 */
export const PlateCutout = createContext(false)

/**
 * Composition en trois plans : brume (lavis), sujet (encre aux bords irréguliers), premier plan net.
 * Deux groupes filtrés seulement (lavis et bords). `screen` (trame entre la brume et le sujet ; par défaut
 * la trame dégradée du sol, null pour aucune) et `top` (yeux, mouchetures, éclats) ne sont pas filtrés :
 * le lavis flouterait les points et les bords irréguliers mangeraient les petits yeux.
 */
export function Plate({
  back,
  screen,
  children,
  eye,
  top,
}: {
  back?: ReactNode
  screen?: ReactNode
  children: ReactNode
  /** Yeux du sujet, sous `top` ; une silhouette détourée (PlateCutout) les garde. */
  eye?: ReactNode
  top?: ReactNode
}) {
  if (useContext(PlateCutout)) {
    return (
      <g>
        <g filter={FX.rough}>{children}</g>
        {eye}
      </g>
    )
  }
  return (
    <g>
      {back ? <g filter={FX.wash}>{back}</g> : null}
      {screen === undefined ? <Dots d={GROUND} fill={C.pale} fade /> : screen}
      <g filter={FX.rough}>{children}</g>
      {eye}
      {top}
    </g>
  )
}

/** Œil fendu : amande d'accent, pupille verticale d'encre, léger halo. */
export function Eye({
  x,
  y,
  r = 5,
  a = 0,
  slit = true,
  glow = true,
}: {
  x: number
  y: number
  r?: number
  a?: number
  slit?: boolean
  glow?: boolean
}) {
  const h = r * 0.62
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      {glow ? <ellipse rx={r * 1.9} ry={r * 1.2} fill={C.accent} opacity={0.22} /> : null}
      <path d={`M${-r} 0Q${-r * 0.2} ${-h * 1.3} ${r} ${-h * 0.15}Q${r * 0.1} ${h * 1.2} ${-r} 0Z`} fill={C.accent} />
      {slit ? (
        <path
          d={`M${r * 0.05} ${-h * 0.95}Q${r * 0.3} 0 ${r * 0.02} ${h * 0.9}Q${-r * 0.22} 0 ${r * 0.05} ${-h * 0.95}Z`}
          fill={C.ink}
        />
      ) : null}
    </g>
  )
}

/** Petit point lumineux rond (œil de bête dans le noir). */
export function Glint({ x, y, r = 2.4, fill = C.accent }: { x: number; y: number; r?: number; fill?: string }) {
  return <ellipse cx={x} cy={y} rx={r} ry={r * 0.7} fill={fill} />
}

/** Trame de points appliquée à une forme (coordonnées 0..200, ne pas placer sous un transform). */
export function Dots({ d = FULL, fill = C.mid, fade = false }: { d?: string; fill?: string; fade?: boolean }) {
  return <path d={d} fill={fill} mask={fade ? FX.halftoneFade : FX.halftone} />
}

/** Mouchetures appliquées à une forme. */
export function Specks({ d = FULL, fill = C.ink }: { d?: string; fill?: string }) {
  return <path d={d} fill={fill} mask={FX.speckle} />
}

/** Générateur pseudo-aléatoire figé : même dessin à chaque rendu. */
export function lcg(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Éclats : petits triangles irréguliers répartis dans un anneau autour de (cx, cy). */
export function shards(seed: number, n: number, cx: number, cy: number, r0: number, r1: number, size = 4): string {
  const rnd = lcg(seed)
  let d = ''
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2
    const r = r0 + rnd() * (r1 - r0)
    const x = cx + Math.cos(a) * r
    const y = cy + Math.sin(a) * r
    const s = size * (0.4 + rnd() * 0.9)
    const t = a + (rnd() - 0.5) * 1.2
    const x1 = x + Math.cos(t) * s * 1.6
    const y1 = y + Math.sin(t) * s * 1.6
    const x2 = x + Math.cos(t + 2.2) * s * 0.5
    const y2 = y + Math.sin(t + 2.2) * s * 0.5
    const x3 = x + Math.cos(t - 2.2) * s * 0.5
    const y3 = y + Math.sin(t - 2.2) * s * 0.5
    d += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${x3.toFixed(1)} ${y3.toFixed(1)}Z`
  }
  return d
}

/** Gouttes et taches rondes réparties dans une boîte. */
export function blots(seed: number, n: number, x: number, y: number, w: number, h: number, size = 2.5): string {
  const rnd = lcg(seed)
  let d = ''
  for (let i = 0; i < n; i++) {
    const px = x + rnd() * w
    const py = y + rnd() * h
    const r = size * (0.3 + rnd() * rnd() * 1.4)
    d += `M${(px - r).toFixed(1)} ${py.toFixed(1)}a${r.toFixed(1)} ${(r * 0.85).toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${(r * 0.85).toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0Z`
  }
  return d
}

/** Langue de flamme : fond arrondi posé sur (x, y), largeur w, hauteur h, pointe décalée de lean. */
export function flame(x: number, y: number, w: number, h: number, lean = 0): string {
  const l = x - w / 2
  const r = x + w / 2
  const b = y - h * 0.2
  const tx = x + lean
  const ty = y - h
  const f = (n: number) => n.toFixed(1)
  return (
    `M${f(l)} ${f(b)}C${f(l)} ${f(y + h * 0.06)} ${f(r)} ${f(y + h * 0.06)} ${f(r)} ${f(b)}` +
    `C${f(r + w * 0.08)} ${f(y - h * 0.42)} ${f(x + w * 0.05 + lean * 0.4)} ${f(y - h * 0.5)} ${f(x + w * 0.18 + lean * 0.6)} ${f(y - h * 0.68)}` +
    `C${f(x + w * 0.28 + lean * 0.8)} ${f(y - h * 0.8)} ${f(tx + w * 0.1)} ${f(y - h * 0.9)} ${f(tx)} ${f(ty)}` +
    `C${f(tx - w * 0.12)} ${f(y - h * 0.82)} ${f(x - w * 0.1 + lean * 0.5)} ${f(y - h * 0.72)} ${f(x - w * 0.12 + lean * 0.3)} ${f(y - h * 0.56)}` +
    `C${f(x - w * 0.3)} ${f(y - h * 0.6)} ${f(l - w * 0.08)} ${f(y - h * 0.46)} ${f(l)} ${f(b)}Z`
  )
}

/** Brasier : plusieurs langues de flamme sur une ligne de base. */
export function blaze(x0: number, x1: number, y: number, h: number, n: number, seed: number): string {
  const rnd = lcg(seed)
  const step = (x1 - x0) / n
  let d = ''
  for (let i = 0; i < n; i++) {
    const cx = x0 + step * (i + 0.5)
    const hh = h * (0.5 + rnd() * 0.6)
    d += flame(cx, y, step * (1.5 + rnd() * 0.5), hh, (rnd() - 0.5) * step * 1.6)
  }
  return d
}

/** Halo de brume derrière un sujet : nuage irrégulier centré. */
export function Halo({ cx = 100, cy = 95, r = 70, fill = C.wash }: { cx?: number; cy?: number; r?: number; fill?: string }) {
  const k = r * 0.55
  return (
    <path
      d={`M${cx - r} ${cy + r * 0.1}C${cx - r} ${cy - k} ${cx - k * 1.2} ${cy - r * 1.05} ${cx - r * 0.1} ${cy - r * 0.95}` +
        `C${cx + k * 0.6} ${cy - r * 1.1} ${cx + r * 1.05} ${cy - k} ${cx + r * 0.95} ${cy + r * 0.05}` +
        `C${cx + r * 1.1} ${cy + k * 1.1} ${cx + k * 0.9} ${cy + r} ${cx + r * 0.05} ${cy + r * 0.92}` +
        `C${cx - k} ${cy + r * 1.05} ${cx - r * 1.1} ${cy + k} ${cx - r} ${cy + r * 0.1}Z`}
      fill={fill}
    />
  )
}

/** Fond commun des portraits : brume et halo pâle derrière la tête. */
export function Backdrop({
  cx = 100,
  cy = 90,
  r = 76,
  fx = 100,
  fy = 64,
  fr = 38,
}: {
  cx?: number
  cy?: number
  r?: number
  fx?: number
  fy?: number
  fr?: number
}) {
  return (
    <>
      <Halo cx={cx} cy={cy} r={r} />
      <Halo cx={fx} cy={fy} r={fr} fill={C.pale} />
    </>
  )
}

/** Premier plan commun : mouchetures claires en bas et éclats d'encre autour du sujet. */
export function Debris({ seed, cx = 100, cy = 96, r0 = 80, r1 = 100, n = 10 }: { seed: number; cx?: number; cy?: number; r0?: number; r1?: number; n?: number }) {
  return (
    <>
      <Specks d="M0 120H200V200H0Z" fill={C.pale} />
      <path d={shards(seed, n, cx, cy, r0, r1, 4)} fill={C.ink} />
    </>
  )
}
