// Définitions SVG globales des illustrations : filtres d'encre et trames (masques de points blancs).
// À monter une seule fois dans la page. Tout est en coordonnées utilisateur 0..200, celles des illustrations.
import type { INK } from './index'

const ID: typeof INK = {
  rough: 'ink-rough',
  wash: 'ink-wash',
  grain: 'ink-grain',
  halftone: 'halftone',
  halftoneFade: 'halftone-fade',
  speckle: 'speckle',
}

// Zone couverte par les filtres et les masques : un peu plus que le viewBox, pour les bords déplacés.
const AREA = { x: -20, y: -20, width: 240, height: 240 } as const

// Trame dégradée : bandes de deux rangées de points (grille en quinconce de 6), rayon croissant vers le bas.
const FADE_CELL = 12
const FADE_BANDS = Array.from({ length: 19 }, (_, i) => {
  const y = i * FADE_CELL - 12
  const t = Math.min(1, Math.max(0, (y + 6 - 26) / 168))
  return { y, r: Math.round(Math.pow(t, 1.15) * 2.9 * 100) / 100 }
}).filter((b) => b.r > 0.18)

// Mouchetures : positions pseudo-aléatoires figées (graine fixe) pour un rendu identique partout.
function makeSpeckles() {
  let s = 0x2f6b1d
  const rnd = () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0
    return (s >>> 8) / 0x1000000
  }
  const dots: { x: number; y: number; r: number }[] = []
  const flecks: string[] = []
  for (let i = 0; i < 110; i++) {
    const x = Math.round(rnd() * 2000) / 10
    const y = Math.round(rnd() * 2000) / 10
    const k = rnd()
    const r = k < 0.75 ? 0.3 + rnd() * 0.5 : k < 0.95 ? 0.8 + rnd() * 0.6 : 1.4 + rnd() * 0.7
    dots.push({ x, y, r: Math.round(r * 100) / 100 })
  }
  for (let i = 0; i < 16; i++) {
    const x = rnd() * 200
    const y = rnd() * 200
    const a = rnd() * Math.PI
    const l = 2.5 + rnd() * 5
    const w = 0.5 + rnd() * 0.9
    const dx = Math.cos(a) * l
    const dy = Math.sin(a) * l
    const nx = -Math.sin(a) * w
    const ny = Math.cos(a) * w
    const f = (n: number) => Math.round(n * 10) / 10
    flecks.push(
      `M${f(x - dx)} ${f(y - dy)}Q${f(x + nx)} ${f(y + ny)} ${f(x + dx)} ${f(y + dy)}Q${f(x - nx * 0.4)} ${f(y - ny * 0.4)} ${f(x - dx)} ${f(y - dy)}Z`,
    )
  }
  return { dots, flecks: flecks.join('') }
}
const SPECKLES = makeSpeckles()

/** Les <defs> seules, à placer dans n'importe quel <svg> (rendu statique, planches de contrôle). */
export function InkDefsContent() {
  return (
    <defs>
      <filter id={ID.rough} filterUnits="userSpaceOnUse" {...AREA} colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves={2} seed={3} result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale={2.6} xChannelSelector="R" yChannelSelector="G" result="bent" />
        <feTurbulence type="fractalNoise" baseFrequency="0.26" numOctaves={1} seed={8} result="bristle" />
        <feDisplacementMap in="bent" in2="bristle" scale={0.9} xChannelSelector="G" yChannelSelector="R" />
      </filter>

      <filter id={ID.wash} filterUnits="userSpaceOnUse" {...AREA} colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves={3} seed={5} result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale={22} xChannelSelector="R" yChannelSelector="G" result="bent" />
        <feGaussianBlur in="bent" stdDeviation={4} result="soft" />
        <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves={2} seed={13} result="mottle" />
        <feColorMatrix in="mottle" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.3 0 0 0 0.15" result="pool" />
        <feComposite in="soft" in2="pool" operator="in" />
      </filter>

      <filter id={ID.grain} filterUnits="userSpaceOnUse" {...AREA} colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves={2} seed={21} result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale={3} xChannelSelector="R" yChannelSelector="G" result="bent" />
        <feTurbulence type="fractalNoise" baseFrequency="0.45" numOctaves={2} seed={34} result="fine" />
        <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -14 0 0 0 10.6" result="holes" />
        <feComposite in="bent" in2="holes" operator="in" />
      </filter>

      <pattern id="ink-dots" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
        <circle cx="2.5" cy="2.5" r="1.35" fill="#fff" />
      </pattern>
      <mask id={ID.halftone} maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" {...AREA}>
        <rect {...AREA} fill="url(#ink-dots)" />
      </mask>

      {FADE_BANDS.map((b) => (
        <pattern key={b.y} id={`ink-fade-${b.y}`} patternUnits="userSpaceOnUse" width="6" height={FADE_CELL}>
          <circle cx="3" cy="3" r={b.r} fill="#fff" />
          <circle cx="0" cy="9" r={b.r} fill="#fff" />
          <circle cx="6" cy="9" r={b.r} fill="#fff" />
        </pattern>
      ))}
      <mask id={ID.halftoneFade} maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" {...AREA}>
        {FADE_BANDS.map((b) => (
          <rect key={b.y} x={AREA.x} y={b.y} width={AREA.width} height={FADE_CELL} fill={`url(#ink-fade-${b.y})`} />
        ))}
      </mask>

      <mask id={ID.speckle} maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" {...AREA}>
        <g fill="#fff">
          {SPECKLES.dots.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} />
          ))}
          <path d={SPECKLES.flecks} />
        </g>
      </mask>
    </defs>
  )
}

/** Monte les définitions une fois dans la page : un <svg> invisible qui ne prend aucune place. */
export default function InkDefs() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      <InkDefsContent />
    </svg>
  )
}
