// Armes : lames, haches, arcs, hampes, boucliers et pièges.
import type { ArtComponent } from '../index'
import { Dots, Eye, Halo, Ink, Specks, WASH } from './kit'
import { C, drop, r1, shards } from './paths'

/** Pointes triangulaires autour d'un centre (masse, piège…). */
function spikes(cx: number, cy: number, r0: number, r: number, w: number, angles: number[]) {
  return angles
    .map((deg) => {
      const a = (deg * Math.PI) / 180
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const bx = cx + ca * r0
      const by = cy + sa * r0
      return `M${r1(bx - sa * w)} ${r1(by + ca * w)}L${r1(cx + ca * r)} ${r1(cy + sa * r)}L${r1(bx + sa * w)} ${r1(by - ca * w)}Z`
    })
    .join('')
}

/** Dague verticale, pointe en haut (100, 26), pommeau en (100, 148). */
export function Dagger() {
  return (
    <g>
      <path d="M100 26C105 40 109 50 107 60C105 69 110 77 110 87C110 97 106 103 109 112L91 112C94 103 90 97 90 87C90 77 95 69 93 60C91 50 95 40 100 26Z" fill={C.ink} />
      <path d="M100 26C96 40 92 50 93 60C95 69 90 77 90 87C90 97 94 103 91 112L98.5 112L99.2 60Z" fill={C.light} />
      <path d="M98.6 36C96.4 44 94.6 52 95.2 60" fill="none" stroke={C.hi} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M75 115C79 109 90 112 100 112C110 112 121 109 125 115C126 119 121 120 117 118C111 117 104 118 100 119C96 118 89 117 83 118C79 120 74 119 75 115Z" fill={C.ink} />
      <path d="M95.5 118L104.5 118L103.5 141L96.5 141Z" fill={C.ink} />
      <path d="M96 124L104 122.4M96.2 130L103.8 128.4M96.4 136L103.6 134.4" stroke={C.light} strokeWidth="1.5" />
      <circle cx="100" cy="147" r="5.2" fill="none" stroke={C.ink} strokeWidth="3.6" />
    </g>
  )
}

export const Epee: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={96} rx={80} ry={78} />
      <path d="M22 178C26 156 50 148 68 154C74 138 94 132 104 144C114 132 136 136 140 152C158 146 178 156 178 178C140 188 62 188 22 178Z" fill={C.pale} />
    </Ink>
    <Ink>
      <g transform="rotate(-9 100 110)">
        <path d="M100 14C104 28 110 44 111 62L112 80L107 84L112 90L113 124L87 124L88 66C89 46 96 28 100 14Z" fill={C.ink} />
        <path d="M100 14C96 28 89 46 88 66L87 124L95 124L96.5 66C97 46 99 28 100 14Z" fill={C.light} />
        <path d="M99 20C96.5 32 91 48 90.5 66L90 116" fill="none" stroke={C.hi} strokeWidth="1.3" strokeLinecap="round" />
        <path d="M100 34L101.8 62L101.5 112L98.5 112L98.2 62Z" fill={C.mid} />
        <path d="M60 129C64 120 76 125 86 123L114 123C124 125 136 120 140 129C142 134 137 137 133 134C128 131 122 132 114 133L86 133C78 132 72 131 67 134C63 137 58 134 60 129Z" fill={C.ink} />
        <path d="M93 133L107 133L106 161L94 161Z" fill={C.ink} />
        <path d="M93.5 140L106.5 137.5M93.8 147L106.3 144.5M94 154L106 151.5" stroke={C.light} strokeWidth="1.8" />
        <path d="M100 158C108 158 111 164 110.5 169C110 175 105 178 100 178C95 178 90 175 89.5 169C89 164 92 158 100 158Z" fill={C.ink} />
        <Eye x={100} y={128} w={9} open={0.55} iris={0.5} lid={false} />
      </g>
      <path d={shards([[64, 50, -60, 9, 1.6], [138, 44, 60, 11, 1.8], [148, 68, 20, 7, 1.4], [56, 78, -20, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[40, 140, 70, 5], [164, 120, -60, 6], [30, 110, 40, 5]])} fill={C.ink} />
    </Ink>
    <Ink f={WASH}>
      <path d="M18 196C14 180 28 168 44 172C46 156 66 150 76 162C82 150 98 150 102 162C110 150 128 152 130 166C140 158 160 162 162 176C174 174 186 184 184 196Z" fill={C.mid} opacity="0.92" />
      <path d="M30 176C36 168 46 168 50 174M70 160C76 156 84 158 86 164M106 160C112 156 122 158 124 166M142 168C150 166 156 170 158 176" fill="none" stroke={C.light} strokeWidth="3" strokeLinecap="round" />
    </Ink>
    <Specks turn={1} opacity={0.5} />
  </g>
)

export const Dague: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={96} rx={78} ry={76} />
      <path d="M150 30C164 40 170 56 166 70C156 56 146 46 130 40Z M30 120C40 138 56 150 74 154C54 156 38 146 30 120Z" fill={C.pale} />
      <ellipse cx="84" cy="186" rx="44" ry="8" fill={C.light} opacity="0.7" />
    </Ink>
    <Ink>
      <g transform="rotate(196 100 92)">
        <Dagger />
      </g>
      <path d={drop(82, 160, 17)} fill={C.accent} />
      <path d="M58 188C66 182 76 181 84 183C94 181 104 182 110 188C96 191 72 191 58 188Z" fill={C.ink} />
      <path d={shards([[60, 180, -40, 6, 1.6], [106, 179, 40, 6, 1.6], [83, 176, 90, 5, 1.4]])} fill={C.ink} />
      <path d={shards([[136, 40, 30, 10, 1.6], [62, 70, -70, 8, 1.4], [150, 96, 10, 7, 1.3]])} fill={C.hi} />
    </Ink>
    <Specks turn={2} opacity={0.5} />
  </g>
)

export const Dagues: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <ellipse cx="100" cy="98" rx="76" ry="72" fill={C.wash} />
      <circle cx="100" cy="100" r="30" fill={C.hi} opacity="0.7" />
      <path d="M30 170C60 160 140 160 172 172C140 184 60 184 30 170Z" fill={C.pale} />
    </Ink>
    <Dots d="M100 40A60 60 0 1 1 99.9 40Z" fill={C.light} opacity={0.45} />
    <Ink>
      <g transform="rotate(-30 100 104)">
        <Dagger />
      </g>
      <g transform="rotate(30 100 104)">
        <Dagger />
      </g>
      <path d="M100 82C101.6 94 104 96.5 116 98C104 99.6 101.6 102 100 114C98.4 102 96 99.6 84 98C96 96.5 98.4 94 100 82Z" fill={C.accent} />
      <path d={shards([[80, 80, -135, 9, 1.4], [122, 78, -45, 10, 1.4], [76, 112, 140, 7, 1.2], [126, 114, 40, 8, 1.2]])} fill={C.hi} />
      <path d={shards([[44, 172, -10, 8], [154, 176, 15, 9], [100, 188, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} flip opacity={0.5} />
  </g>
)

export const Hache: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <path d="M26 176C22 146 40 126 36 98C50 110 54 124 52 136C58 116 56 88 70 60C76 84 88 98 86 120C94 102 98 80 94 50C116 70 124 98 118 124C126 114 130 100 128 86C146 106 150 134 140 152C152 142 160 128 160 112C178 134 178 162 168 176Z" fill={C.pale} />
      <path d="M44 176C42 158 54 148 52 132C62 144 64 156 62 164C70 150 70 132 80 116C86 136 94 146 92 162C100 148 104 132 100 110C114 126 118 146 112 164C122 154 126 142 124 130C138 146 140 164 132 176Z" fill={C.light} opacity="0.65" />
      <ellipse cx="100" cy="182" rx="70" ry="10" fill={C.wash} />
    </Ink>
    <Ink>
      <path d="M40 182C36 166 46 158 44 144C54 152 56 162 54 170C60 160 62 150 60 138C72 150 72 168 68 182Z M160 182C164 166 154 158 156 144C146 152 144 162 146 170C140 160 138 150 140 138C128 150 128 168 132 182Z" fill={C.mid} />
      <path d="M56 150C56 164 54 176 50 186L150 186C146 176 144 164 144 150Z" fill={C.ink} />
      <path d="M62 162C64 170 62 178 60 184M80 160C81 168 80 176 79 184M122 160C121 170 122 178 124 184M138 160C139 168 138 176 140 184" stroke={C.light} strokeWidth="1.3" fill="none" />
      <path d="M56 150C56 140 144 140 144 150C144 160 56 160 56 150Z" fill={C.mid} />
      <ellipse cx="100" cy="150" rx="30" ry="6" fill="none" stroke={C.light} strokeWidth="1.2" />
      <ellipse cx="100" cy="150" rx="15" ry="3" fill="none" stroke={C.light} strokeWidth="1" />
      <path d="M84 106C70 86 56 64 38 40C35 35 40 31 44 34C62 58 80 82 96 102Z" fill={C.ink} />
      <path d="M82 98C70 80 58 64 44 44" fill="none" stroke={C.light} strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="40" cy="36" rx="6" ry="5" fill={C.ink} transform="rotate(-50 40 36)" />
      <path d="M82 100L98 95C110 97 124 92 138 83C151 104 151 128 143 151L114 151C108 137 102 127 96 123L82 120Z" fill={C.ink} />
      <path d="M134 87C145 106 145 128 139 148L143 151C151 128 151 104 138 83Z" fill={C.light} />
      <path d="M139.5 90C147 108 147 128 142 146" fill="none" stroke={C.hi} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M84 98L96 95" stroke={C.hi} strokeWidth="1.3" strokeLinecap="round" />
      <Eye x={116} y={116} w={9} open={0.55} lid={false} />
      <path d={shards([[112, 150, -30, 7, 1.6], [146, 150, 30, 7, 1.6]])} fill={C.ink} />
      <path d={shards([[60, 40, -70, 8, 1.4], [170, 70, 60, 9, 1.4], [30, 80, -50, 6, 1.2], [120, 30, -80, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[48, 60, -60, 6], [178, 110, 50, 6], [84, 34, -85, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} flip opacity={0.5} />
  </g>
)

export const Arc: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <ellipse cx="96" cy="104" rx="76" ry="70" fill={C.wash} />
      <path d="M120 40C140 30 166 34 178 48C164 46 150 50 138 58Z" fill={C.pale} />
      <path d="M22 160C50 148 80 156 100 170C70 178 40 176 22 160Z" fill={C.pale} />
    </Ink>
    <Ink>
      <g transform="rotate(45 100 100)">
        <path d="M32 130C36 122 42 112 52 104C66 92 84 88 100 88C116 88 134 92 148 104C158 112 164 122 168 130C162 126 158 120 150 114C136 102 118 98 100 99C82 98 64 102 50 114C42 120 38 126 32 130Z" fill={C.ink} />
        <path d="M50 108C64 96 82 92 100 92" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M91 85L109 85L110 104L90 104Z" fill={C.ink} />
        <path d="M91 90L109 89M91 95L109 94M91 100L109 99" stroke={C.light} strokeWidth="1.2" />
        <path d="M33 129L100 152L167 129" fill="none" stroke={C.ink} strokeWidth="1.3" />
        <path d="M99 152L99 40L101 40L101 152Z" fill={C.ink} />
        <path d="M100 136C94 140 89 148 91 160L100 150Z M100 136C106 140 111 148 109 160L100 150Z" fill={C.light} />
        <path d="M100 138L100 152" stroke={C.ink} strokeWidth="2.4" />
        <path d="M100 22C104 30 107 37 106 44L100 41L94 44C93 37 96 30 100 22Z" fill={C.accent} />
      </g>
      <path d="M170 28L182 18M160 22L168 12M176 44L190 38" stroke={C.ink} strokeWidth="2" strokeLinecap="round" />
      <path d={shards([[150, 70, -45, 10, 1.4], [132, 36, -45, 8, 1.2], [176, 58, -45, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[40, 40, 30, 7], [30, 70, 60, 5], [60, 176, -20, 6]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} flip opacity={0.5} />
  </g>
)

export const Fleche: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <path d="M20 190C40 150 90 108 150 60C170 44 186 40 190 46C180 70 130 120 70 176C50 190 30 196 20 190Z" fill={C.wash} />
      <path d="M10 160C30 140 50 130 70 128C50 144 30 156 10 160Z M120 186C130 166 146 152 166 146C150 162 136 176 120 186Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M22 162L46 138M40 178L62 156M12 142L30 124M58 192L76 174" stroke={C.light} strokeWidth="1.8" strokeLinecap="round" />
      <g transform="rotate(45 100 100)">
        <path d="M98.4 38L101.6 38L101.8 172L98.2 172Z" fill={C.ink} />
        <path d="M100 146C92 150 86 160 88 178L100 168Z" fill={C.mid} />
        <path d="M100 146C108 150 114 160 112 178L100 168Z" fill={C.light} />
        <path d="M100 150L100 176" stroke={C.ink} strokeWidth="2.6" />
        <path d="M100 8C105 20 111 30 111 40C107 38 104 38 102 40L98 40C96 38 93 38 89 40C89 30 95 20 100 8Z" fill={C.accent} />
        <path d="M100 8C101 22 101 32 100 40" stroke={C.ink} strokeWidth="1" />
      </g>
      <path d={shards([[176, 30, -45, 9, 1.4], [184, 52, -30, 6, 1.2], [156, 22, -60, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[38, 52, 20, 7], [150, 150, -30, 6], [170, 120, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} flip opacity={0.5} />
  </g>
)

export const Lance: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <ellipse cx="104" cy="96" rx="74" ry="72" fill={C.wash} />
      <path d="M24 150C40 136 60 134 80 140C60 150 42 156 24 150Z M130 176C146 166 166 164 182 170C166 180 148 182 130 176Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M119 68C104 58 88 72 72 64C60 58 50 60 36 52C44 62 50 70 62 74C78 80 92 72 104 78C110 80 116 76 120 74Z" fill={C.accent} />
      <path d="M120 74C108 84 96 90 82 92C74 94 66 100 58 108C70 106 80 102 90 102C102 100 112 90 121 78Z" fill={C.accent} />
      <g transform="rotate(32 100 100)">
        <path d="M97.4 70L102.6 70L103 196L97 196Z" fill={C.ink} />
        <path d="M100 196L100 76" stroke={C.light} strokeWidth="0.9" />
        <path d="M100 14C106 26 110 38 108 50C106 56 103 58 100 60C97 58 94 56 92 50C90 38 94 26 100 14Z" fill={C.ink} />
        <path d="M100 14C96 26 92 38 92 50C94 56 97 58 100 60Z" fill={C.light} />
        <path d="M100 20L100 56" stroke={C.hi} strokeWidth="1" />
        <path d="M96 58L104 58L103.4 72L96.6 72Z" fill={C.ink} />
        <path d="M96 62L104 61M96 66L104 65" stroke={C.light} strokeWidth="1.2" />
      </g>
      <path d={shards([[160, 22, -60, 9, 1.4], [178, 46, -20, 7, 1.2], [140, 14, -80, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 110, 30, 6], [60, 130, -10, 5], [150, 140, 50, 6], [170, 100, 20, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} opacity={0.5} />
  </g>
)

export const Baton: ArtComponent = () => (
  <g transform="translate(0 9)">
    <Ink f={WASH}>
      <circle cx="104" cy="50" r="46" fill={C.hi} opacity="0.85" />
      <ellipse cx="100" cy="110" rx="70" ry="76" fill={C.wash} opacity="0.85" />
      <path d="M40 184C60 172 140 172 162 184C140 192 60 192 40 184Z" fill={C.pale} />
    </Ink>
    <Dots d="M104 8A42 42 0 1 1 103.9 8ZM104 22A28 28 0 1 0 104.1 22Z" fill={C.light} opacity={0.7} />
    <Ink>
      <path d="M100 76C104 90 100 104 103 118C106 134 100 150 102 166C103 176 100 186 98 194L90 194C92 184 92 174 92 166C90 150 96 134 94 118C92 104 96 90 96 76Z" fill={C.ink} />
      <path d="M95 84C93 98 96 110 93 122M92 140C91 152 93 166 91 180" stroke={C.light} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M103 116C107 114 110 118 107 122Z M92 150C88 148 86 153 91 156Z" fill={C.ink} />
      <path d="M97 112L101 108M96 128L100 124M95 144L99 140" stroke={C.hi} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M98 80C86 70 80 56 86 40C90 30 98 24 103 26C96 32 91 40 91 50C91 62 97 70 104 76Z" fill={C.ink} />
      <path d="M106 80C120 72 128 56 122 40C118 30 111 25 105 25C112 32 117 40 117 50C117 62 111 70 103 76Z" fill={C.ink} />
      <path d="M104 22L115 44L104 70L93 44Z" fill={C.accent} />
      <path d="M104 22L104 70M93 44L104 50L115 44" stroke={C.ink} strokeWidth="0.9" fill="none" opacity="0.6" />
      <path d="M100 30L96 44" stroke={C.hi} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M92 64C98 70 110 70 116 64L115 70C108 76 100 76 93 70Z" fill={C.ink} />
      <path d={shards([[70, 30, -45, 9, 1.4], [140, 26, 45, 9, 1.4], [150, 64, 10, 7, 1.2], [58, 62, -10, 7, 1.2], [104, 6, 90, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[60, 180, 10, 7], [140, 186, -10, 7], [40, 120, 60, 5], [164, 130, -60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} opacity={0.45} />
  </g>
)

export const Bouclier: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <ellipse cx="100" cy="100" rx="82" ry="76" fill={C.wash} />
      <path d="M20 60C30 40 50 30 66 30C50 44 40 56 34 72Z M180 140C176 160 160 176 140 182C156 168 166 156 172 136Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M64 66L26 42M28 38L22 50L30 46M24 42L36 36L32 44" stroke={C.ink} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M134 124L176 150" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M172 144L184 150L176 160L172 152Z" fill={C.light} />
      <path d="M100 28C120 36 142 38 162 32C166 84 156 130 100 174C44 130 34 84 38 32C58 38 80 36 100 28Z" fill={C.ink} />
      <path d="M100 38C118 45 138 47 153 43C155 86 146 122 100 161C54 122 45 86 47 43C62 47 82 45 100 38Z" fill={C.light} />
      <path d="M100 38C118 45 138 47 153 43C155 86 146 122 100 161Z" fill={C.mid} />
      <path d="M100 58L104 72L118 66L110 78L126 82L110 86L118 98L104 92L100 106L96 92L82 98L90 86L74 82L90 78L82 66L96 72Z" fill={C.ink} />
      <Eye x={100} y={84} w={20} open={0.58} lid />
      <path d="M100 112L100 154" stroke={C.ink} strokeWidth="2" />
      <path d="M60 60L72 52M136 120L146 104M66 120L74 132" stroke={C.hi} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M44 40C62 44 82 42 100 34" fill="none" stroke={C.hi} strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="52" cy="48" r="1.8" fill={C.hi} />
      <circle cx="148" cy="48" r="1.8" fill={C.hi} />
      <circle cx="100" cy="150" r="1.8" fill={C.hi} />
      <path d={shards([[30, 100, 80, 8, 1.4], [172, 92, -80, 8, 1.4], [150, 20, 30, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[46, 170, 20, 7], [156, 176, -20, 7], [20, 132, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} opacity={0.5} />
  </g>
)

export const Masse: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <circle cx="122" cy="80" r="62" fill={C.wash} />
      <path d="M24 120C40 96 60 82 84 76C66 96 52 116 44 140Z" fill={C.pale} />
      <ellipse cx="80" cy="184" rx="60" ry="9" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M111 58Q78 43 42 47Q78 51 108 64Z" fill={C.light} />
      <path d="M100 73Q77 63 52 64Q77 68 98 78Z" fill={C.light} opacity="0.8" />
      <path d="M115 97L125 103L66 186L56 180Z" fill={C.ink} />
      <path d="M68 164L76 170M62 172L70 178M74 156L82 162" stroke={C.light} strokeWidth="1.6" />
      <ellipse cx="59" cy="184" rx="7" ry="6" fill={C.ink} />
      <path d={spikes(122, 78, 22, 42, 6, [-150, -105, -60, -15, 30, 75, 165, 210])} fill={C.ink} />
      <circle cx="122" cy="78" r="27" fill={C.ink} />
      <path d="M100 70C104 58 114 52 124 52C112 58 106 66 104 80Z" fill={C.light} />
      <circle cx="110" cy="64" r="2.4" fill={C.hi} />
      <path d="M108 98C114 104 124 106 132 102L128 110C120 112 112 110 106 104Z" fill={C.mid} />
      <path d={drop(150, 30, 15)} fill={C.accent} transform="rotate(35 150 38)" />
      <path d={shards([[170, 46, -30, 8, 1.4], [174, 112, 30, 8, 1.4], [86, 36, -120, 7, 1.2]])} fill={C.hi} />
      <circle cx="162" cy="24" r="1.6" fill={C.ink} />
      <circle cx="170" cy="34" r="1.1" fill={C.ink} />
      <path d={shards([[30, 172, 10, 7], [100, 186, -10, 6], [150, 160, 50, 6]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} flip opacity={0.5} />
  </g>
)

/** Bande de dents en zigzag le long d'un arc d'ellipse (angles en degrés), pointes vers le haut. */
function teeth(cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number, len: number) {
  const tips: string[] = []
  const base: string[] = []
  for (let i = 0; i <= n * 2; i++) {
    const a = ((from + ((to - from) * i) / (n * 2)) * Math.PI) / 180
    const x = cx + Math.cos(a) * rx
    const y = cy + Math.sin(a) * ry
    const up = i % 2 === 1 ? len * (0.75 + 0.25 * Math.sin(i * 2.3)) : 0
    tips.push(`${r1(x)} ${r1(y - up)}`)
    if (i % 2 === 0) base.unshift(`${r1(x)} ${r1(y + 2.5)}`)
  }
  return `M${tips.join('L')}L${base.join('L')}Z`
}

export const Piege: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <ellipse cx="100" cy="112" rx="84" ry="62" fill={C.wash} />
      <ellipse cx="100" cy="150" rx="86" ry="22" fill={C.light} opacity="0.55" />
    </Ink>
    <Ink>
      <ellipse cx="177" cy="146" rx="3.5" ry="6" fill="none" stroke={C.ink} strokeWidth="2.6" />
      <ellipse cx="182" cy="157" rx="6" ry="3.5" fill="none" stroke={C.ink} strokeWidth="2.6" transform="rotate(40 182 157)" />
      <ellipse cx="189" cy="167" rx="3.5" ry="6" fill="none" stroke={C.ink} strokeWidth="2.6" transform="rotate(-30 189 167)" />
      <ellipse cx="197" cy="177" rx="6" ry="3.5" fill="none" stroke={C.ink} strokeWidth="2.6" transform="rotate(40 197 177)" />
      <path d="M12 128L38 124M162 124L188 128" stroke={C.ink} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="12" cy="128" rx="6" ry="10" fill="none" stroke={C.ink} strokeWidth="3" />
      <ellipse cx="188" cy="128" rx="6" ry="10" fill="none" stroke={C.ink} strokeWidth="3" />
      <path d={teeth(100, 122, 64, 32, 190, 350, 7, 17)} fill={C.ink} />
      <ellipse cx="100" cy="122" rx="64" ry="32" fill="none" stroke={C.ink} strokeWidth="6" />
      <path d="M42 116C60 102 140 102 158 116" fill="none" stroke={C.light} strokeWidth="1.2" />
      <ellipse cx="100" cy="126" rx="24" ry="11" fill={C.mid} />
      <ellipse cx="100" cy="126" rx="24" ry="11" fill="none" stroke={C.ink} strokeWidth="2" />
      <path d="M89 124C93 119 105 119 111 124C113 129 105 132 98 131C91 131 87 128 89 124Z" fill={C.accent} />
      <path d={teeth(100, 122, 64, 32, 10, 170, 8, 22)} fill={C.ink} />
      <path d="M40 136C60 156 140 156 160 136" fill="none" stroke={C.light} strokeWidth="1.2" />
      <path d={shards([[30, 60, -60, 8, 1.4], [170, 66, 60, 8, 1.4], [100, 40, 90, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[40, 176, 10, 7], [130, 182, -10, 7], [70, 188, 30, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} opacity={0.5} />
  </g>
)
