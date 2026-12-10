// Symboles : œil, cible, spirale, lune, étoile, cœur, crâne, trèfle et dé.
import type { ArtComponent } from '../index'
import { Dots, Halo, Ink, Specks, WASH } from './kit'
import { C, drop, r1, shards } from './paths'

/** Petite étincelle à quatre branches concaves. */
function sparkle(x: number, y: number, r: number) {
  return `M${x} ${r1(y - r)}Q${x} ${y} ${r1(x + r)} ${y}Q${x} ${y} ${x} ${r1(y + r)}Q${x} ${y} ${r1(x - r)} ${y}Q${x} ${y} ${x} ${r1(y - r)}Z`
}

export const Oeil: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={90} ry={80} />
      <ellipse cx="100" cy="100" rx="70" ry="44" fill={C.hi} opacity="0.6" />
    </Ink>
    <Dots d="M100 14A86 86 0 1 1 99.9 14ZM100 40A60 60 0 1 0 100.1 40Z" fill={C.pale} opacity={0.85} />
    <Ink>
      <path d="M42 81Q30 74 16 70Q30 69 50 76Z M67 71Q58 58 52 46Q64 54 76 67Z M95 66Q96 52 100 38Q104 52 105 66Z M124 67Q136 54 148 46Q142 58 133 71Z M150 76Q170 69 184 70Q170 74 158 81Z" fill={C.ink} />
      <path d="M70 130Q64 140 60 148Q68 142 77 132Z M97 135Q99 144 100 152Q101 144 103 135Z M130 130Q136 140 140 148Q132 142 123 132Z" fill={C.ink} />
      <path d="M24 100C14 104 8 112 12 120C14 126 22 124 20 118C18 122 14 120 15 116C16 110 22 106 30 104Z M176 100C186 96 192 88 188 80C186 74 178 76 180 82C182 78 186 80 185 84C184 90 178 94 170 96Z" fill={C.ink} />
      <path d="M22 100C50 54 150 54 178 100C150 146 50 146 22 100Z" fill={C.ink} />
      <path d="M38 100C62 70 138 70 162 100C138 130 62 130 38 100Z" fill={C.hi} />
      <path d="M44 104C66 124 134 124 156 104C134 128 66 128 44 104Z" fill={C.pale} />
      <circle cx="100" cy="100" r="27" fill={C.ink} />
      <circle cx="100" cy="100" r="23" fill={C.accent} />
      <path d="M100 79L100 86M115 85L110 90M121 100L114 100M115 115L110 110M100 121L100 114M85 115L90 110M79 100L86 100M85 85L90 90" stroke={C.ink} strokeWidth="1.2" opacity="0.5" />
      <path d="M100 77C107 90 107 110 100 123C93 110 93 90 100 77Z" fill={C.ink} />
      <circle cx="90" cy="89" r="4" fill={C.hi} />
      <circle cx="110" cy="110" r="1.6" fill={C.hi} />
      <path d={shards([[30, 40, -45, 8, 1.4], [170, 40, 45, 8, 1.4], [34, 162, 45, 7, 1.2], [166, 162, -45, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[100, 14, 90, 6], [100, 188, 90, 6], [14, 140, 30, 5], [186, 60, 30, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} opacity={0.45} />
  </g>
)

export const Cible: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={98} cy={102} rx={82} ry={80} />
      <ellipse cx="100" cy="190" rx="70" ry="8" fill={C.light} opacity="0.6" />
    </Ink>
    <Ink>
      <path d="M62 160L46 196M132 160L148 196" stroke={C.ink} strokeWidth="6" strokeLinecap="round" />
      <circle cx="96" cy="104" r="66" fill={C.ink} />
      <circle cx="96" cy="104" r="57" fill={C.light} />
      <circle cx="96" cy="104" r="47" fill={C.ink} />
      <circle cx="96" cy="104" r="38" fill={C.light} />
      <circle cx="96" cy="104" r="28" fill={C.ink} />
      <circle cx="96" cy="104" r="19" fill={C.light} />
      <circle cx="96" cy="104" r="10" fill={C.accent} />
      <path d="M50 70C58 58 72 50 86 47M46 104C46 90 50 80 56 72" fill="none" stroke={C.hi} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M84 92L76 84M108 116L116 126M82 116L74 124M110 92L118 86" stroke={C.hi} strokeWidth="1.2" strokeLinecap="round" />
      <g transform="rotate(44 96 104)">
        <path d="M94.4 104L97.6 104L97.6 30L94.4 30Z" fill={C.ink} />
        <path d="M96 34L87 26L87 46L96 54Z" fill={C.pale} />
        <path d="M96 34L105 26L105 46L96 54Z" fill={C.mid} />
        <path d="M96 30L96 56" stroke={C.ink} strokeWidth="2.4" />
      </g>
      <path d="M58 146L40 166L38 162L36 168L42 168L40 166" fill="none" stroke={C.ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d={shards([[160, 30, 45, 9, 1.4], [176, 52, 30, 7, 1.2], [24, 50, -45, 7, 1.2], [176, 140, -30, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 180, 15, 7], [170, 182, -15, 7], [20, 110, 70, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} flip opacity={0.5} />
  </g>
)

// Spirale d'Archimède effilée : large à l'extérieur, fine au centre.
const SPIRAL = (() => {
  const t0 = 0.6 * Math.PI
  const t1 = 6.6 * Math.PI
  const n = 84
  const b = 80 / t1
  const outer: string[] = []
  const inner: string[] = []
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n
    const k = i / n
    const r = b * t
    const w = 0.8 + 13 * Math.pow(k, 1.3)
    const ca = Math.cos(t)
    const sa = Math.sin(t)
    outer.push(`${r1(100 + ca * (r + w / 2))} ${r1(100 + sa * (r + w / 2))}`)
    inner.unshift(`${r1(100 + ca * (r - w / 2))} ${r1(100 + sa * (r - w / 2))}`)
  }
  return `M${outer.join('L')}L${inner.join('L')}Z`
})()

export const Spirale: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={88} ry={86} />
      <circle cx="100" cy="100" r="34" fill={C.hi} opacity="0.7" />
    </Ink>
    <Dots d="M100 18A82 82 0 1 1 99.9 18ZM100 44A56 56 0 1 0 100.1 44Z" fade turn={2} fill={C.light} opacity={0.6} />
    <Ink>
      <path d={SPIRAL} fill={C.ink} transform="rotate(-20 100 100)" />
      <circle cx="100" cy="100" r="7" fill={C.ink} />
      <circle cx="100" cy="100" r="4.6" fill={C.accent} />
      <path d={shards([[40, 50, 40, 10, 1.6], [164, 64, 130, 9, 1.6], [150, 160, -130, 10, 1.6], [42, 150, -40, 9, 1.6], [100, 30, 0, 7, 1.2], [176, 110, 90, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[24, 96, 90, 8], [116, 182, 0, 7], [178, 40, 140, 6], [60, 20, 20, 5], [20, 170, -50, 6]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} flip opacity={0.5} />
  </g>
)

const CRESCENT = 'M96.3 38A58 58 0 1 0 146.6 124.3A50 50 0 1 1 96.3 38Z'

export const Lune: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <circle cx="100" cy="98" r="84" fill={C.wash} opacity="0.6" />
      <circle cx="100" cy="98" r="70" fill={C.light} opacity="0.55" />
      <path d="M120 150C130 136 150 136 160 146C172 140 188 148 186 162C160 170 130 168 120 150Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d={CRESCENT} fill={C.ink} stroke={C.ink} strokeWidth="5" strokeLinejoin="round" />
      <path d={CRESCENT} fill={C.hi} />
      <path d="M44 96C44 120 58 142 80 150C64 138 54 118 54 96C54 74 64 56 80 46C58 56 44 74 44 96Z" fill={C.pale} />
      <circle cx="52" cy="88" r="5.5" fill={C.pale} />
      <circle cx="61" cy="116" r="3.6" fill={C.pale} />
      <circle cx="50" cy="70" r="2.6" fill={C.light} />
      <circle cx="68" cy="138" r="3.4" fill={C.light} />
      <path d={drop(147.5, 128, 16)} fill={C.accent} />
      <path d={`${sparkle(150, 40, 7)}${sparkle(170, 76, 4.5)}${sparkle(30, 30, 4)}${sparkle(132, 18, 3.5)}`} fill={C.hi} />
      <path d={shards([[176, 120, 60, 6, 1.2], [24, 120, -60, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 180, 15, 7], [160, 184, -15, 7], [90, 186, 80, 5]])} fill={C.ink} />
    </Ink>
    <Ink f={WASH}>
      <path d="M2 162C6 148 20 142 32 148C38 134 56 130 66 140C74 130 92 130 98 142C106 136 120 138 124 148C134 144 150 148 152 160C130 170 30 174 2 162Z" fill={C.mid} opacity="0.92" />
      <path d="M30 178C60 170 110 174 150 168C130 180 60 184 30 178Z" fill={C.mid} opacity="0.7" />
      <path d="M20 152C26 146 32 146 36 150M54 140C60 136 68 138 70 144M88 140C94 138 100 140 102 144" fill="none" stroke={C.light} strokeWidth="3" strokeLinecap="round" />
    </Ink>
    <Specks turn={3} opacity={0.5} />
  </g>
)

export const Etoile: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={86} ry={86} />
      <circle cx="100" cy="100" r="40" fill={C.hi} opacity="0.75" />
    </Ink>
    <Dots d="M100 22A78 78 0 1 1 99.9 22ZM100 50A50 50 0 1 0 100.1 50Z" fill={C.light} opacity={0.55} />
    <Ink>
      <path d="M131 69L107 100L131 131L100 107L69 131L93 100L69 69L100 93Z" fill={C.mid} />
      <path d="M100 16L112 88L172 100L112 112L100 184L88 112L28 100L88 88Z" fill={C.ink} stroke={C.ink} strokeWidth="4" strokeLinejoin="round" />
      <path d="M100 16L88 88L100 100Z M172 100L112 88L100 100Z M100 184L88 112L100 100Z M28 100L88 88L100 100Z" fill={C.light} />
      <path d="M100 22L91 86" stroke={C.hi} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M100 92L106 100L100 108L94 100Z" fill={C.accent} />
      <path d={`${sparkle(44, 44, 9)}${sparkle(158, 154, 8)}${sparkle(160, 40, 5)}${sparkle(40, 160, 5)}`} fill={C.ink} />
      <path d={`${sparkle(150, 56, 3.5)}${sparkle(52, 142, 3.5)}${sparkle(176, 128, 3)}`} fill={C.hi} />
    </Ink>
    <Specks turn={1} opacity={0.45} />
  </g>
)

export const Coeur: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={84} ry={80} />
      <ellipse cx="100" cy="184" rx="50" ry="8" fill={C.light} opacity="0.6" />
    </Ink>
    <Ink>
      <path d="M100 64C92 42 66 36 52 50C36 66 42 96 60 116C74 132 90 144 100 162C110 144 126 132 140 116C158 96 164 66 148 50C134 36 108 42 100 64Z" fill={C.ink} />
      <path d="M58 62C64 52 76 50 86 56C74 56 66 62 62 74Z" fill={C.light} />
      <path d="M52 86C54 102 64 114 76 124C66 118 56 106 52 86Z" fill={C.mid} />
      <circle cx="70" cy="58" r="2.4" fill={C.hi} />
      <path d="M128 60C138 62 144 72 142 84" fill="none" stroke={C.mid} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M22 126C52 98 84 122 112 98C134 80 156 88 180 64" fill="none" stroke={C.pale} strokeWidth="3.4" strokeLinecap="round" />
      <path d={shards([[40, 113, -70, 9, 2.4], [62, 106, 60, 9, 2.4], [88, 112, -60, 9, 2.4], [112, 95, 50, 9, 2.4], [134, 82, -50, 9, 2.4], [158, 82, 60, 9, 2.4], [170, 70, -40, 8, 2]])} fill={C.pale} />
      <path d={drop(100, 168, 17)} fill={C.accent} />
      <path d={shards([[30, 50, -45, 8, 1.4], [170, 140, 45, 8, 1.4], [176, 36, 60, 6, 1.2], [26, 160, -60, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[60, 180, 15, 7], [146, 182, -15, 7], [100, 20, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} flip opacity={0.5} />
  </g>
)

const SKULL =
  'M100 32C138 32 160 58 158 90C157 106 150 116 144 122L142 138C142 146 134 150 126 148L124 158C118 164 82 164 76 158L74 148C66 150 58 146 58 138L56 122C50 116 43 106 42 90C40 58 62 32 100 32Z'

export const Crane: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={98} rx={82} ry={80} />
      <path d="M20 178C40 164 70 168 100 176C130 168 160 164 182 178C150 190 50 190 20 178Z" fill={C.light} opacity="0.65" />
    </Ink>
    <Ink>
      <path d={SKULL} fill={C.ink} stroke={C.ink} strokeWidth="6" strokeLinejoin="round" />
      <path d={SKULL} fill={C.pale} />
      <path d="M128 40C148 52 160 72 158 92C157 106 150 116 144 122L142 138C142 146 134 150 126 148C134 130 140 110 140 90C140 68 136 52 128 40Z" fill={C.light} />
      <path d="M56 62C62 48 76 40 90 38C78 46 66 54 60 70Z" fill={C.hi} />
      <path d="M62 94C62 80 76 74 88 80C95 84 96 98 90 106C82 114 64 110 62 94Z" fill={C.ink} />
      <path d="M110 80C122 74 138 80 138 94C136 110 118 114 110 106C104 98 103 84 110 80Z" fill={C.ink} />
      <path d="M115 95C118.5 90 129.5 90 133 95C129.5 100 118.5 100 115 95Z" fill={C.accent} />
      <path d="M124 90.6L124 99.4" stroke={C.ink} strokeWidth="1.6" />
      <path d="M100 110C104 118 108 126 104 130L100 126L96 130C92 126 96 118 100 110Z" fill={C.ink} />
      <path d="M70 116C74 120 80 121 85 118M115 118C120 121 126 120 130 116" fill="none" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M80 138C90 135.5 110 135.5 120 138" fill="none" stroke={C.ink} strokeWidth="1.8" />
      <path d="M78 148L122 148" stroke={C.ink} strokeWidth="2.8" />
      <path d="M85 138L85 158M93 137L93 158M100 136.5L100 159M107 137L107 158M115 138L115 158" stroke={C.ink} strokeWidth="1.6" />
      <path d="M98 34L93 46L100 54L95 64" fill="none" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={shards([[34, 50, -50, 8, 1.4], [168, 50, 50, 8, 1.4], [26, 110, -80, 6, 1.2], [176, 104, 80, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 186, 15, 7], [170, 188, -15, 7], [100, 14, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} flip opacity={0.5} />
  </g>
)


// Trèfle à quatre feuilles : quatre feuilles en cœur en croix de Saint-André, pointes au centre, tige vers le bas (le
// même dessin que le glyphe de la Chance, à l'encre). Une goutte de rosée porte l'accent.
const CLOVER = { x: 100, y: 90 }
const LEAF = 'M100 88C92 81 67 66 67 43C67 30 76 21 87 21C94 21 98 25 100 31C102 25 106 21 113 21C124 21 133 30 133 43C133 66 108 81 100 88Z'

export const Trefle: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={CLOVER.x} cy={CLOVER.y} rx={86} ry={84} />
      <ellipse cx="108" cy="186" rx="52" ry="8" fill={C.light} opacity="0.6" />
    </Ink>
    <Dots d="M100 12A78 78 0 1 1 99.9 12ZM100 40A50 50 0 1 0 100.1 40Z" fade turn={3} fill={C.light} opacity={0.55} />
    <Ink>
      <path d="M101 94C103 126 112 154 134 180" fill="none" stroke={C.ink} strokeWidth="7" strokeLinecap="round" />
      <path d="M126 168C134 162 142 162 148 168" fill="none" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
      {[45, 135, 225, 315].map((deg, i) => (
        <g key={deg} transform={`rotate(${deg} ${CLOVER.x} ${CLOVER.y})`}>
          <path d={LEAF} fill={C.ink} stroke={C.ink} strokeWidth="4" strokeLinejoin="round" />
          <path d={LEAF} fill={i % 2 ? C.mid : C.light} transform="translate(100 46) scale(0.74) translate(-100 -46)" />
          <path d="M100 84L100 30" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M100 64L88 52M100 56L112 44" stroke={C.ink} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M80 30C76 34 75 40 77 46" fill="none" stroke={C.hi} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
      <circle cx={CLOVER.x} cy={CLOVER.y} r="6" fill={C.ink} />
      <circle cx={CLOVER.x} cy={CLOVER.y} r="2.4" fill={C.pale} />
      <path d={drop(62, 52, 15)} fill={C.accent} />
      <circle cx="60" cy="61" r="1.4" fill={C.hi} />
      <path d={shards([[30, 40, -45, 8, 1.4], [172, 36, 45, 8, 1.4], [178, 120, 70, 6, 1.2], [22, 130, -70, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[40, 182, 15, 7], [176, 160, -40, 6], [100, 8, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} opacity={0.45} />
  </g>
)

// Dé en perspective : trois faces (le dessus éclairé), le 1 du dessus en accent, comme sur les dés anciens.
const CUBE = 'M100 40L156 72L156 136L100 168L44 136L44 72Z'
/** Faces rentrées vers leur centre : l'encre du cube fait les arêtes. */
const CUBE_FACES = {
  top: 'M100 44.5L148.2 72L100 99.5L51.8 72Z',
  left: 'M47.9 78.7L96.1 106.2L96.1 161.3L47.9 133.8Z',
  right: 'M103.9 106.2L152.1 78.7L152.1 133.8L103.9 161.3Z',
}
/** Repère de chaque face (matrice SVG) : un point (s, t) de [0, 1]² y est un point de la face, un rond un ovale. */
const CUBE_BASIS = {
  top: 'matrix(56 -32 56 32 44 72)',
  left: 'matrix(56 32 0 64 44 72)',
  right: 'matrix(56 -32 0 64 100 104)',
}

export const De: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={102} rx={86} ry={84} />
      <ellipse cx="104" cy="182" rx="64" ry="9" fill={C.light} opacity="0.6" />
    </Ink>
    <Dots d="M100 16A84 84 0 1 1 99.9 16ZM100 44A56 56 0 1 0 100.1 44Z" fade fill={C.light} opacity={0.55} />
    <Ink>
      <path d={CUBE} fill={C.ink} stroke={C.ink} strokeWidth="9" strokeLinejoin="round" />
      <path d={CUBE_FACES.top} fill={C.hi} stroke={C.hi} strokeWidth="3" strokeLinejoin="round" />
      <path d={CUBE_FACES.left} fill={C.light} stroke={C.light} strokeWidth="3" strokeLinejoin="round" />
      <path d={CUBE_FACES.right} fill={C.mid} stroke={C.mid} strokeWidth="3" strokeLinejoin="round" />
      <path d="M52.5 126L52.5 88" stroke={C.pale} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M148.5 90L148.5 118" stroke={C.light} strokeWidth="1.4" strokeLinecap="round" />
      <g transform={CUBE_BASIS.top}>
        <circle cx="0.5" cy="0.5" r="0.17" fill={C.ink} />
        <circle cx="0.5" cy="0.5" r="0.13" fill={C.accent} />
      </g>
      <g transform={CUBE_BASIS.left} fill={C.ink}>
        <circle cx="0.28" cy="0.28" r="0.1" />
        <circle cx="0.72" cy="0.72" r="0.1" />
      </g>
      <g transform={CUBE_BASIS.right} fill={C.ink}>
        <circle cx="0.25" cy="0.25" r="0.1" />
        <circle cx="0.5" cy="0.5" r="0.1" />
        <circle cx="0.75" cy="0.75" r="0.1" />
      </g>
      <path d="M58 70L96 48" stroke={C.hi} strokeWidth="2" strokeLinecap="round" opacity="0.9" />
      <path d={shards([[30, 46, -45, 9, 1.4], [174, 44, 45, 9, 1.4], [178, 150, 60, 6, 1.2], [22, 150, -60, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[36, 186, 15, 7], [170, 190, -15, 7], [100, 14, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} flip opacity={0.45} />
  </g>
)
