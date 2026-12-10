// Corps et gestes : main, poing, crocs, griffes, plume, aile, cri et méditation.
import type { ArtComponent } from '../index'
import { Dots, Eye, Halo, Ink, Specks, WASH } from './kit'
import { C, drop, r1, shards } from './paths'

/** Éclat d'impact en étoile irrégulière autour de (cx, cy). */
function burst(cx: number, cy: number, r0: number, r: number, n: number) {
  const pts: string[] = []
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2
    const k = i % 2 === 0 ? r * (0.82 + 0.18 * Math.sin(i * 1.7)) : r0
    pts.push(`${r1(cx + Math.cos(a) * k)} ${r1(cy + Math.sin(a) * k)}`)
  }
  return `M${pts.join('L')}Z`
}

export const Main: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={98} cy={94} rx={82} ry={80} />
      <ellipse cx="100" cy="186" rx="84" ry="18" fill={C.light} opacity="0.7" />
    </Ink>
    <Dots d="M10 150C50 136 150 136 190 150L190 200L10 200Z" fade fill={C.mid} opacity={0.55} />
    <Ink>
      <path d="M46 116C40 112 36 106 36 98C40 104 44 108 50 110Z M61 70C58 62 58 54 62 46C63 54 66 60 70 66Z M86 44C86 36 88 28 93 22C94 30 96 38 96 44Z M112 46C114 38 118 32 124 28C124 36 122 42 121 48Z M134 68C138 62 144 58 150 56C148 62 144 68 141 74Z" fill={C.ink} />
      <path d="M78 198C80 178 78 164 72 150C66 138 56 130 46 118C42 112 46 106 52 110C62 118 70 124 76 126C74 110 66 92 62 74C60 66 68 62 72 70C78 84 82 96 86 108C86 90 84 66 86 46C86 38 96 38 96 46C98 66 98 86 100 104C102 86 106 64 110 50C112 42 122 44 120 52C116 70 112 90 112 108C118 96 124 84 130 74C134 66 142 70 138 78C130 96 124 114 122 132C120 150 116 172 118 198Z" fill={C.ink} />
      <path d="M40 102C42 107 45 110 49 112M61 56C61 62 63 66 66 69M90 30C89 36 89 40 90 45M120 34C118 39 117 43 117 48M146 60C142 64 140 67 138 71" fill="none" stroke={C.hi} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M66 84C69 86 72 86 75 84M88 64C91 66 94 66 96 64M106 66C109 68 112 68 114 66M124 88C127 90 130 90 132 88M56 122C59 125 62 126 65 125" fill="none" stroke={C.light} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M84 168C88 160 90 152 90 146M110 168C108 160 108 154 110 148" fill="none" stroke={C.mid} strokeWidth="2" strokeLinecap="round" />
      <Eye x={100} y={136} w={14} open={0.56} lid={false} />
      <path d="M20 196C40 186 70 186 100 190C130 186 160 186 182 196C150 202 50 202 20 196Z" fill={C.ink} />
      <path d="M56 196C52 184 58 176 54 166C62 174 64 184 62 196Z M144 196C148 184 142 176 146 166C138 174 136 184 138 196Z M36 196C32 188 36 182 32 176C40 182 42 188 40 196Z" fill={C.ink} />
      <path d={shards([[30, 60, -50, 9, 1.6], [168, 40, 50, 9, 1.6], [170, 110, 70, 7, 1.4], [28, 140, -70, 7, 1.4]])} fill={C.hi} />
      <path d={shards([[50, 30, -30, 6], [150, 140, 40, 6], [176, 160, -20, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} opacity={0.5} />
  </g>
)

export const Poing: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={86} ry={84} />
    </Ink>
    <Ink>
      <path d={burst(100, 104, 52, 92, 13)} fill={C.pale} />
      <path d="M100 18L100 6M160 40L170 30M184 104L196 104M164 168L174 178M36 168L26 178M16 104L4 104M40 40L30 30" stroke={C.ink} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M58 92C58 76 70 70 80 74C84 64 98 62 104 70C110 62 124 64 126 74C134 70 146 76 144 90C150 94 150 108 146 118C142 136 128 148 112 152L112 180L84 180L84 152C70 146 60 134 58 120C54 112 54 100 58 92Z" fill={C.ink} />
      <path d="M81 76C80 88 82 98 84 106M104 70C103 84 104 96 106 106M126 74C126 86 126 96 124 106" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M62 106C80 100 122 100 144 106" fill="none" stroke={C.light} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M64 84C66 78 72 76 76 78M86 70C90 66 96 66 100 70M108 70C112 66 118 66 122 70M130 78C134 76 140 78 141 84" fill="none" stroke={C.hi} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M58 118C72 108 98 108 116 116C122 119 121 126 114 126C98 124 78 126 62 134Z" fill={C.mid} />
      <path d="M62 116C76 110 96 110 112 116" fill="none" stroke={C.hi} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M84 160L112 158M84 168L112 166M84 176L112 174" stroke={C.light} strokeWidth="1.8" />
      <path d={drop(152, 34, 15)} fill={C.accent} transform="rotate(30 152 42)" />
      <path d={shards([[30, 70, -30, 10, 1.6], [170, 70, 30, 10, 1.6], [36, 140, 30, 8, 1.4], [168, 140, -30, 8, 1.4], [100, 196, 90, 6, 1.2]])} fill={C.hi} />
      <circle cx="166" cy="24" r="1.8" fill={C.ink} />
      <circle cx="172" cy="34" r="1.2" fill={C.ink} />
    </Ink>
    <Specks turn={3} opacity={0.5} />
  </g>
)

/** Rangée de dents triangulaires le long du segment (x0, y0) à (x1, y1), pointes décalées verticalement de `len`. */
function zig(x0: number, y0: number, x1: number, y1: number, n: number, len: number) {
  const pts: string[] = [`${x0} ${y0}`]
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const t2 = (i + 1) / n
    pts.push(`${r1(x0 + (x1 - x0) * t)} ${r1(y0 + (y1 - y0) * t + len)}`)
    pts.push(`${r1(x0 + (x1 - x0) * t2)} ${r1(y0 + (y1 - y0) * t2)}`)
  }
  return `M${pts.join('L')}Z`
}

const MAW =
  'M214 10C176 6 140 16 108 28C84 38 58 46 38 54C28 58 26 72 34 77C60 84 110 92 168 110C120 124 90 132 64 140C50 144 46 152 54 158C80 166 130 164 214 180Z'

export const Croc: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={88} ry={82} />
      <path d="M8 92C20 82 34 82 44 90C32 98 18 100 8 92Z M10 172C40 164 80 168 110 180C70 188 34 186 10 172Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M34 78L168 110L54 150Z" fill={C.mid} />
      <path d="M66 144C90 132 128 120 158 114C130 128 100 140 72 150Z" fill={C.light} opacity="0.8" />
      <path d={MAW} fill={C.ink} />
      <path d="M168 16L184 -4L198 22Z" fill={C.ink} />
      <path d="M176 14L184 4L190 18Z" fill={C.mid} />
      <path d="M46 80L54 112L58 82.9Z" fill={C.hi} />
      <path d="M104 94.2L110 122L115 97Z" fill={C.hi} />
      <path d={zig(60, 83.4, 102, 93.7, 6, 7)} fill={C.hi} />
      <path d={zig(117, 97.4, 160, 108, 5, 6)} fill={C.hi} />
      <path d="M66 139.4L73 114L78 136Z" fill={C.hi} />
      <path d="M124 122.7L130 106L134 119.8Z" fill={C.hi} />
      <path d={zig(80, 135.4, 122, 123.3, 6, -7)} fill={C.hi} />
      <path d={zig(136, 119.2, 162, 111.7, 3, -5)} fill={C.hi} />
      <path d="M54 82L54 110M110 98L110 120M73 136L73 117" stroke={C.light} strokeWidth="1.2" />
      <path d="M56 112C58 122 61 132 64 140" fill="none" stroke={C.hi} strokeWidth="0.9" opacity="0.8" />
      <Eye x={146} y={46} w={10} open={0.5} lid={false} />
      <path d="M132 34C140 28 152 28 162 34" fill="none" stroke={C.light} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M38 62C42 59 47 60 50 63" fill="none" stroke={C.hi} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M64 46C70 50 74 56 76 62M80 40C86 44 90 50 92 56M98 34C104 38 108 44 110 50" fill="none" stroke={C.light} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M86 156C110 158 140 160 170 166M120 152C140 154 160 156 180 162" fill="none" stroke={C.mid} strokeWidth="1.6" strokeLinecap="round" />
      <path d={shards([[22, 110, -70, 8, 1.4], [30, 30, -40, 7, 1.2], [110, 16, 20, 7, 1.2], [40, 184, 20, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[16, 140, 30, 6], [96, 190, -20, 6], [20, 60, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} opacity={0.5} />
  </g>
)

const SLASH = 'M160 28Q96 76 42 148Q108 90 164 36Z'

export const Griffe: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={102} cy={92} rx={86} ry={82} />
      <path d="M150 20C170 18 186 30 190 46C176 40 160 36 148 34Z M14 150C20 166 34 178 52 182C38 172 28 162 22 148Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d={SLASH} fill={C.ink} transform="translate(-20 -19)" />
      <path d={SLASH} fill={C.ink} />
      <path d={SLASH} fill={C.ink} transform="translate(20 19)" />
      <path d="M150 40Q100 80 60 134M170 58Q120 100 80 152M130 22Q80 60 40 116" fill="none" stroke={C.hi} strokeWidth="1" strokeLinecap="round" opacity="0.8" />
      <path d="M172 16C162 16 154 20 148 28C156 24 164 24 170 26Z M190 34C180 34 172 38 166 46C174 42 182 42 188 44Z M152 0C144 2 138 8 134 14C140 10 146 10 152 12Z" fill={C.ink} />
      <path d={drop(36, 154, 15)} fill={C.accent} transform="rotate(25 36 162)" />
      <circle cx="28" cy="176" r="2" fill={C.ink} />
      <circle cx="48" cy="178" r="1.4" fill={C.ink} />
      <circle cx="64" cy="168" r="1.8" fill={C.ink} />
      <path d={shards([[30, 96, -50, 9, 1.6], [140, 120, -50, 9, 1.6], [164, 92, -40, 7, 1.4], [70, 40, -40, 7, 1.4]])} fill={C.hi} />
      <path d={shards([[110, 166, -40, 7], [176, 130, -50, 6], [20, 70, -30, 6], [96, 20, -40, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} flip opacity={0.5} />
  </g>
)

export const Plume: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={110} cy={92} rx={82} ry={80} />
      <path d="M30 60C46 50 66 50 80 58C64 62 46 64 30 60Z M120 170C136 162 156 162 170 170C154 176 136 176 120 170Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M150 140C160 132 172 132 180 138M156 152C164 146 172 146 178 150M28 98C34 92 42 92 48 96" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
      <g transform="rotate(28 100 100)">
        <path d="M99 18C86 28 76 48 75 68L84 70L74 80C74 100 82 118 99 140Z" fill={C.mid} />
        <path d="M101 18C116 30 126 52 125 74C125 90 120 104 112 116L104 112L110 124C107 130 104 136 101 142Z" fill={C.ink} />
        <path d="M101 40L118 30M101 56L122 46M101 72L124 64M101 90L120 84M101 106L114 102M101 124L108 122" stroke={C.light} strokeWidth="0.9" />
        <path d="M99 40L84 30M99 56L78 48M99 74L77 66M99 92L76 88M99 110L80 110M99 126L88 128" stroke={C.ink} strokeWidth="0.9" opacity="0.6" />
        <path d="M99.2 16L100.8 16L101.6 142L98.4 142Z" fill={C.hi} />
        <path d="M98.4 142L101.6 142L100.9 170L99.1 170Z" fill={C.light} />
        <path d="M99 142C94 146 90 146 86 150M101 142C106 146 110 148 114 150M99 148C96 152 92 154 90 158" fill="none" stroke={C.mid} strokeWidth="1.4" strokeLinecap="round" />
        <path d="M98.9 168L101.1 168L100 179Z" fill={C.accent} />
      </g>
      <path d={drop(63.6, 172, 13)} fill={C.accent} />
      <path d="M40 194C52 189 68 188 80 192C70 196 50 197 40 194Z" fill={C.ink} />
      <circle cx="36" cy="186" r="1.6" fill={C.ink} />
      <circle cx="88" cy="186" r="1.2" fill={C.ink} />
      <path d={shards([[160, 30, 30, 8, 1.4], [176, 80, 60, 7, 1.2], [40, 130, -40, 7, 1.2], [70, 30, -60, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[150, 186, -10, 6], [180, 120, 50, 5], [24, 40, -30, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} flip opacity={0.5} />
  </g>
)

/** Penne effilée de (x, y) vers l'angle `deg`, longueur `len`, largeur `w`. */
function feather(x: number, y: number, deg: number, len: number, w: number) {
  const a = (deg * Math.PI) / 180
  const tx = x + Math.cos(a) * len
  const ty = y + Math.sin(a) * len
  const mx = x + Math.cos(a) * len * 0.45
  const my = y + Math.sin(a) * len * 0.45
  const nx = -Math.sin(a) * w
  const ny = Math.cos(a) * w
  return {
    d: `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx * 0.6)} ${r1(my - ny * 0.6)} ${r1(x)} ${r1(y)}Z`,
    shaft: `M${r1(x)} ${r1(y)}L${r1(x + (tx - x) * 0.85)} ${r1(y + (ty - y) * 0.85)}`,
  }
}

// Aile vue de profil : bord d'attaque en arc, pennes qui pendent vers l'arrière (de la pointe vers l'épaule).
const PENNES = (
  [
    [140, 34, 14, 46],
    [125, 37, 26, 66],
    [111, 41, 38, 82],
    [98, 46, 50, 86],
    [86, 53, 60, 80],
    [74, 62, 70, 74],
    [64, 71, 78, 68],
    [55, 82, 86, 60],
    [47, 95, 92, 52],
    [40, 109, 98, 42],
  ] as const
).map(([x, y, d, l]) => feather(x, y, d, l, 22))

export const Aile: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={106} cy={96} rx={86} ry={80} />
      <path d="M16 178C36 166 66 168 86 178C66 188 36 190 16 178Z" fill={C.pale} />
    </Ink>
    <Ink>
      <g transform="translate(0 12)">
      {PENNES.map((f, i) => (
        <g key={i}>
          <path d={f.d} fill={i < 4 ? C.ink : C.mid} stroke={C.light} strokeWidth="0.9" />
          <path d={f.shaft} stroke={C.light} strokeWidth="1.1" />
        </g>
      ))}
      <path d="M34 128Q60 50 142 36L150 44C138 54 130 62 120 66C114 74 106 78 98 78C92 88 84 92 76 92C70 104 62 110 54 110C50 120 44 126 34 128Z" fill={C.ink} />
      <path d="M120 66C124 60 132 52 142 46M98 78C102 72 108 68 114 66M76 92C80 86 86 82 92 80M54 110C58 104 62 98 68 96" fill="none" stroke={C.mid} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M100 66C104 62 108 60 112 60M80 80C84 76 88 74 92 72M60 98C64 94 68 88 72 86" fill="none" stroke={C.light} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M37 118Q63 46 138 36" fill="none" stroke={C.hi} strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <g transform="translate(128 166) rotate(70)">
        <path d="M0 -17C6 -11 7 -1 4 9L0 17L-4 9C-7 -1 -6 -11 0 -17Z" fill={C.accent} />
        <path d="M0 -15L0 20" stroke={C.ink} strokeWidth="1" />
      </g>
      <g transform="translate(160 150) rotate(30)">
        <path d="M0 -10C3.4 -7 4.2 0 2.6 5L0 10L-2.6 5C-4.2 0 -3.4 -7 0 -10Z" fill={C.ink} />
      </g>
      <path d={shards([[30, 50, -50, 9, 1.6], [176, 30, 50, 8, 1.4], [70, 20, -70, 7, 1.2], [184, 140, 30, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[20, 150, 60, 6], [100, 186, -20, 6], [184, 176, 40, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} flip opacity={0.5} />
  </g>
)

export const Cri: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={96} cy={96} rx={86} ry={84} />
      <path d={burst(64, 108, 16, 60, 9)} fill={C.hi} opacity="0.7" />
    </Ink>
    <Dots d="M0 130C60 120 140 120 200 130L200 200L0 200Z" fade fill={C.light} opacity={0.6} />
    <Ink>
      <path d="M47.1 122.1L38.6 117.2L42 108L38.6 98.8L47.1 93.9L50.5 84.6" fill="none" stroke={C.ink} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M34.9 132.4L24.1 126.6L26.6 114.6L20.2 104.2L28.3 95L28 82.7L39.6 78.9L45.4 68.1" fill="none" stroke={C.ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17.2 135L6 123.5L10 108L6 92.5L17.2 81L21.6 65.6L37 61.2" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M112 46C130 30 160 30 182 44C166 42 154 46 146 54C160 52 176 58 188 72C172 66 158 66 148 70C158 74 168 84 172 96C160 88 150 84 146 84Z" fill={C.ink} />
      <path d="M40 198C52 182 72 176 90 170C92 160 92 152 90 146C84 142 80 138 78 134C72 132 68 128 70 122C74 118 80 114 86 112C80 108 72 104 64 100C64 96 66 94 68 92C64 90 62 86 66 82C68 80 70 76 72 72C74 66 78 60 84 56C92 48 104 44 116 46C132 48 146 60 148 78C150 96 142 112 136 124C134 136 136 146 140 156C150 170 164 180 176 198Z" fill={C.ink} />
      <path d="M72 106C76 108 80 110 84 112C80 114 76 116 72 118Z" fill={C.mid} />
      <path d="M76 64C80 60 86 60 90 64" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M78 72C80 69 86 69 89 72C86 75 81 75 78 72Z" fill={C.accent} />
      <path d="M102 150C104 158 110 166 118 172M112 138C116 146 122 152 130 156" fill="none" stroke={C.light} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M120 52C134 46 150 46 164 52" fill="none" stroke={C.light} strokeWidth="1.2" strokeLinecap="round" />
      <path d={shards([[30, 40, -60, 9, 1.6], [16, 160, 60, 8, 1.4], [56, 150, 40, 7, 1.2], [60, 40, -40, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[8, 54, -40, 6], [24, 178, 40, 6], [180, 120, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} opacity={0.5} />
  </g>
)

export const Meditation: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={92} rx={86} ry={82} />
      <circle cx="100" cy="88" r="46" fill={C.hi} opacity="0.75" />
      <ellipse cx="100" cy="186" rx="64" ry="9" fill={C.light} opacity="0.6" />
    </Ink>
    <Dots d="M100 18A74 74 0 1 1 99.9 18ZM100 44A48 48 0 1 0 100.1 44Z" fill={C.light} opacity={0.6} />
    <Ink>
      <circle cx="100" cy="92" r="62" fill="none" stroke={C.ink} strokeWidth="2.2" />
      <circle cx="100" cy="92" r="68" fill="none" stroke={C.ink} strokeWidth="1" opacity="0.6" strokeDasharray="3 5" />
      <path d="M100 38C111 38 118 47 117 58C116 67 111 73 107 76L108 82C119 84 128 86 133 92C138 100 140 114 142 126C146 134 152 140 156 146C162 150 166 156 162 162C150 168 126 168 100 166C74 168 50 168 38 162C34 156 38 150 44 146C48 140 54 134 58 126C60 114 62 100 67 92C72 86 81 84 92 82L93 76C89 73 84 67 83 58C82 47 89 38 100 38Z" fill={C.ink} />
      <path d="M72 96C70 110 70 122 64 140M128 96C130 110 130 122 136 140" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M48 156C68 148 88 150 100 157C112 150 132 148 152 156" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M58 146C62 142 68 142 72 146M128 146C132 142 138 142 142 146" fill="none" stroke={C.hi} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M91 62C93 64 96 64 97 62M103 62C104 64 107 64 109 62" fill="none" stroke={C.light} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M100 45C103.6 48 103.6 54 100 57C96.4 54 96.4 48 100 45Z" fill={C.accent} />
      <path d="M100 47.5L100 54.5" stroke={C.ink} strokeWidth="1" />
      <path d="M30 66C34 60 42 60 44 66C40 70 34 70 30 66Z M160 56C164 50 172 52 172 58C168 62 162 62 160 56Z M24 128C28 122 36 124 36 130C32 134 26 134 24 128Z M166 122C170 116 178 118 178 124C174 128 168 128 166 122Z" fill={C.ink} />
      <path d="M32 63C35 61 39 61 41 63M162 54C165 52 168 53 170 55" fill="none" stroke={C.hi} strokeWidth="1" strokeLinecap="round" />
      <ellipse cx="100" cy="186" rx="44" ry="4.5" fill={C.ink} opacity="0.55" />
      <path d={shards([[100, 12, 90, 7, 1.4], [44, 34, -45, 7, 1.2], [156, 30, 45, 7, 1.2], [20, 96, 0, 6, 1.2], [180, 92, 0, 6, 1.2]])} fill={C.hi} />
    </Ink>
    <Specks turn={2} opacity={0.45} />
  </g>
)
