// Objets : fioles, livres, parchemins, chaînes, couronne, sablier, clé et lanterne.
import type { ArtComponent } from '../index'
import { Dots, Eye, Halo, Ink, Specks, WASH } from './kit'
import { C, drop, shards } from './paths'

export const Potion: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={112} rx={80} ry={76} />
      <path d="M78 34C70 22 78 10 90 12C96 4 110 6 112 16C124 14 130 26 122 34C112 40 88 40 78 34Z" fill={C.pale} />
      <ellipse cx="100" cy="182" rx="64" ry="9" fill={C.light} opacity="0.6" />
    </Ink>
    <Ink>
      <path d="M90 56L110 56L110 82C130 88 146 104 146 126C146 152 126 172 100 172C74 172 54 152 54 126C54 104 70 88 90 82Z" fill={C.ink} />
      <path d="M95 61L105 61L105 86C124 91 140 106 140 126C140 148 122 166 100 166C78 166 60 148 60 126C60 106 76 91 95 86Z" fill={C.wash} />
      <path d="M61.5 118C72 113 84 122 100 118C116 114 128 122 138.5 118C140 122 140 124 140 126C140 148 122 166 100 166C78 166 60 148 60 126C60 123 60.5 120 61.5 118Z" fill={C.mid} />
      <path d="M62 118C72 113 84 122 100 118C116 114 128 122 138 118" fill="none" stroke={C.light} strokeWidth="1.6" />
      <path d="M68 112C70 100 80 92 92 90C82 96 74 104 72 116Z" fill={C.hi} />
      <path d="M126 140C124 150 118 156 110 160" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
      <path d={drop(100, 126, 28)} fill={C.accent} />
      <circle cx="80" cy="142" r="2.6" fill={C.hi} />
      <circle cx="122" cy="132" r="1.8" fill={C.hi} />
      <circle cx="88" cy="128" r="1.4" fill={C.hi} />
      <circle cx="112" cy="104" r="2.2" fill={C.light} />
      <circle cx="96" cy="96" r="1.4" fill={C.light} />
      <path d="M85 52C85 49 115 49 115 52L115 60C115 63 85 63 85 60Z" fill={C.ink} />
      <path d="M91 52L91 38C91 34 109 34 109 38L109 52Z" fill={C.light} />
      <path d="M91 44L109 42M95 36L95 52M103 35L103 52" stroke={C.ink} strokeWidth="1" opacity="0.6" />
      <path d={shards([[44, 70, -50, 8, 1.4], [158, 78, 50, 9, 1.4], [150, 40, 70, 6, 1.2], [36, 120, 80, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[42, 172, 15, 7], [160, 178, -15, 7], [30, 96, 60, 5], [172, 120, -60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} flip opacity={0.5} />
  </g>
)

export const Fiole: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={118} rx={74} ry={72} />
      <path d="M70 46C56 30 66 8 86 12C92 0 116 2 120 16C136 14 146 32 134 44C120 54 84 56 70 46Z" fill={C.light} opacity="0.75" />
      <path d="M86 30C82 22 90 16 98 20C104 14 114 18 112 26C108 32 92 34 86 30Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M98 40C92 32 98 26 94 18C92 12 96 6 102 8C98 12 100 16 102 20C106 28 102 34 104 40Z" fill={C.mid} />
      <path d="M108 30C114 24 112 16 118 12C116 18 120 22 116 28Z" fill={C.mid} />
      <g transform="rotate(-10 100 110)">
        <path d="M91 40L109 40L109 48L106 52L106 76C118 82 124 96 124 112L124 150C124 164 114 172 100 172C86 172 76 164 76 150L76 112C76 96 82 82 94 76L94 52L91 48Z" fill={C.ink} />
        <path d="M97.5 46L102.5 46L102 80C112 84 119 98 119 112L119 150C119 160 112 167 100 167C88 167 81 160 81 150L81 112C81 98 88 84 98 80Z" fill={C.wash} />
        <path d="M81 122C90 117 98 126 108 120C113 118 116 119 119 121L119 150C119 160 112 167 100 167C88 167 81 160 81 150Z" fill={C.ink} />
        <path d="M86 98C88 90 92 86 96 84L95 90C91 94 89 100 88 112Z" fill={C.hi} />
        <circle cx="92" cy="140" r="2.4" fill={C.light} />
        <circle cx="106" cy="132" r="1.6" fill={C.light} />
        <circle cx="100" cy="152" r="1.4" fill={C.light} />
        <circle cx="104" cy="108" r="1.8" fill={C.mid} />
        <path d="M89 38L111 38L111 44L89 44Z" fill={C.ink} />
        <path d="M108.6 42C110.4 50 109.4 60 109.6 70L107.6 70C107.8 60 107 50 106.4 43Z" fill={C.accent} />
        <path d={drop(108.6, 64, 15)} fill={C.accent} />
      </g>
      <path d={shards([[50, 80, -50, 8, 1.4], [152, 70, 50, 8, 1.4], [44, 140, 70, 6, 1.2], [160, 130, -70, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[54, 180, 15, 7], [146, 184, -15, 7], [36, 106, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} opacity={0.5} />
  </g>
)

export const Livre: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={104} rx={84} ry={74} />
      <ellipse cx="100" cy="174" rx="80" ry="12" fill={C.light} opacity="0.7" />
    </Ink>
    <Ink>
      <path d="M97 102C93 88 104 78 100 64C97 54 90 52 88 58C87 62 90 64 92 62C89 66 84 62 85 57C87 48 98 48 103 58C108 70 99 82 103 102Z" fill={C.ink} />
      <path d="M66 98C58 86 44 86 38 74C34 66 38 58 44 60C48 62 47 67 43 66C46 70 50 66 49 61C47 54 36 54 33 64C30 76 46 88 56 94C60 96 62 98 63 100Z" fill={C.ink} />
      <path d="M134 98C142 86 156 86 162 74C166 66 162 58 156 60C152 62 153 67 157 66C154 70 150 66 151 61C153 54 164 54 167 64C170 76 154 88 144 94C140 96 138 98 137 100Z" fill={C.ink} />
      <path d="M20 152L28 94L34 96L28 146C54 138 80 140 100 152C120 140 146 138 172 146L166 96L172 94L180 152C150 146 124 148 100 162C76 148 50 146 20 152Z" fill={C.ink} />
      <path d="M100 100C84 90 58 88 34 96L28 146C54 138 80 140 100 152Z" fill={C.hi} />
      <path d="M100 100C116 90 142 88 166 96L172 146C146 138 120 140 100 152Z" fill={C.hi} />
      <path d="M100 100L100 152C94 146 92 120 94 102Z" fill={C.pale} />
      <path d="M100 100L100 152C106 146 108 120 106 102Z" fill={C.pale} />
      <path d="M100 100L100 152" stroke={C.ink} strokeWidth="1.6" />
      <path d="M42 108C56 104 70 104 86 108M41 117C56 113 72 113 86 117M40 126C54 122 70 122 86 126M39 135C52 131 66 131 78 134" stroke={C.light} strokeWidth="2.2" strokeDasharray="9 3 5 3" fill="none" />
      <path d="M118 136C130 132 146 132 160 136" stroke={C.light} strokeWidth="2.2" strokeDasharray="7 3 9 3" fill="none" />
      <path d="M118 102C132 98 148 98 160 102" stroke={C.light} strokeWidth="2.2" strokeDasharray="6 3 8 3" fill="none" />
      <Eye x={137} y={119} w={15} open={0.58} lid />
      <path d="M24 152C50 146 76 148 100 162C124 148 150 146 176 152" fill="none" stroke={C.light} strokeWidth="1.2" />
      <path d={shards([[30, 40, -60, 8, 1.4], [176, 34, 60, 8, 1.4], [120, 30, 80, 6, 1.2], [70, 40, -80, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[20, 176, 10, 7], [180, 176, -10, 7], [100, 186, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} opacity={0.5} />
  </g>
)

export const Parchemin: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={82} ry={76} />
      <path d="M20 120C30 110 40 108 52 112C40 120 30 124 20 120Z M150 70C160 62 172 62 182 68C172 74 160 76 150 70Z" fill={C.pale} />
    </Ink>
    <Ink>
      <g transform="rotate(-6 100 100)">
        <path d="M52 50C80 44 120 56 150 48L150 150C120 158 84 146 52 152Z" fill={C.hi} />
        <path d="M52 50C80 44 120 56 150 48L150 62C120 68 82 58 52 64Z" fill={C.pale} opacity="0.8" />
        <path d="M62 76C76 73 92 77 108 74C118 72 128 74 138 72M62 90C80 87 96 91 112 88C122 86 130 88 138 86M62 104C78 101 92 105 106 102C116 100 128 102 138 100M62 118C74 116 86 119 98 117" stroke={C.ink} strokeWidth="2.2" strokeDasharray="10 3 6 3 4 3" fill="none" opacity="0.75" />
        <path d="M44 40C70 34 128 46 156 38C164 38 166 52 158 55C128 62 72 52 46 58C38 58 37 42 44 40Z" fill={C.ink} />
        <ellipse cx="44" cy="49" rx="5" ry="9" fill={C.light} />
        <path d="M44 44C46 46 46 52 44 54" fill="none" stroke={C.ink} strokeWidth="1.4" />
        <path d="M50 44C76 40 126 50 152 44" fill="none" stroke={C.light} strokeWidth="1.2" />
        <path d="M44 146C72 140 124 152 156 144C164 144 166 158 158 161C126 168 74 158 46 164C38 164 37 148 44 146Z" fill={C.ink} />
        <ellipse cx="157" cy="153" rx="5" ry="9" fill={C.light} />
        <path d="M157 148C155 150 155 156 157 158" fill="none" stroke={C.ink} strokeWidth="1.4" />
        <path d="M112 142L104 176L110 172L114 178L118 142Z" fill={C.ink} />
        <path d="M120 142L124 174L128 168L134 172L126 140Z" fill={C.ink} />
        <path d="M118 124C126 122 132 128 132 134C134 142 126 148 118 147C110 148 104 142 105 134C104 128 110 122 118 124Z" fill={C.accent} />
        <circle cx="118" cy="135" r="5" fill="none" stroke={C.ink} strokeWidth="1.2" opacity="0.5" />
      </g>
      <path d={shards([[30, 80, -60, 8, 1.4], [174, 110, 60, 8, 1.4], [100, 22, 90, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 176, 10, 7], [176, 184, -10, 7], [24, 140, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} flip opacity={0.5} />
  </g>
)

/** Maillon de chaîne vu de face (anneau) ou de profil (barre), centré en (x, y), orienté selon `deg`. */
function Link({ x, y, deg, face }: { x: number; y: number; deg: number; face: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${deg})`}>
      {face ? (
        <>
          <path
            d="M-16 0C-16 -9 -10 -10 0 -10C10 -10 16 -9 16 0C16 9 10 10 0 10C-10 10 -16 9 -16 0ZM-9 0C-9 4 -5 4.5 0 4.5C5 4.5 9 4 9 0C9 -4 5 -4.5 0 -4.5C-5 -4.5 -9 -4 -9 0Z"
            fill={C.ink}
            fillRule="evenodd"
          />
          <path d="M-12 -5C-10 -8 -4 -8.6 2 -8.4" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M-16 -3.4L16 -3.4C19.5 -3.4 19.5 3.4 16 3.4L-16 3.4C-19.5 3.4 -19.5 -3.4 -16 -3.4Z" fill={C.ink} />
          <path d="M-13 -1.4L12 -1.4" stroke={C.light} strokeWidth="1.1" strokeLinecap="round" />
        </>
      )}
    </g>
  )
}

export const Chaine: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={110} cy={104} rx={80} ry={76} />
      <circle cx="116" cy="120" r="26" fill={C.hi} opacity="0.75" />
    </Ink>
    <Ink>
      <g transform="translate(116 118) scale(1.28) translate(-116 -118)">
      <Link x={30} y={20} deg={58} face />
      <Link x={42} y={39} deg={56} face={false} />
      <Link x={54} y={58} deg={52} face />
      <Link x={68} y={75} deg={46} face={false} />
      <Link x={84} y={89} deg={38} face />
      <path d="M96 96C102 98 106 100 108 104L104 107C100 103 97 101 93 100Z" fill={C.ink} />
      <Link x={174} y={178} deg={42} face />
      <Link x={158} y={164} deg={44} face={false} />
      <Link x={142} y={150} deg={46} face />
      <path d="M128 132C134 136 136 140 135 144L131 143C130 140 128 138 125 136Z" fill={C.ink} />
      </g>
      <path d="M116 98L119.5 113L134 109L122 118L134 127L119.5 123L116 138L112.5 123L98 127L110 118L98 109L112.5 113Z" fill={C.hi} />
      <path d={shards([[116, 118, -40, 13, 3.4], [109, 109, 10, 8, 2.6], [124, 128, 60, 8, 2.6]])} fill={C.accent} />
      <path d={shards([[92, 104, 30, 10, 1.6], [140, 132, 30, 10, 1.6], [104, 140, -60, 9, 1.4], [130, 94, -60, 9, 1.4], [96, 124, -10, 7, 1.2], [138, 110, -10, 7, 1.2]])} fill={C.ink} />
      <path d={shards([[96, 128, 160, 14, 1.6], [138, 106, -20, 14, 1.6], [116, 92, -80, 12, 1.4], [120, 150, 100, 10, 1.4], [100, 104, -140, 8, 1.2], [140, 126, 20, 9, 1.2]])} fill={C.hi} />
      <path d={shards([[80, 150, 130, 7], [156, 92, -40, 7], [60, 120, 160, 5], [170, 132, 10, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} opacity={0.5} />
  </g>
)

export const Couronne: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={80} ry={72} />
      <ellipse cx="100" cy="176" rx="70" ry="10" fill={C.light} opacity="0.6" />
    </Ink>
    <Ink>
      <g transform="rotate(-6 100 110)">
        <path d="M44 128L34 70L64 104L76 50L94 96L100 34L106 96L124 50L136 104L166 70L156 128C130 136 70 136 44 128Z" fill={C.ink} />
        <path d="M44 128L34 70L64 104Z M76 50L94 96L84 100Z M100 34L106 96L100 98Z M124 50L136 104L126 102Z" fill={C.light} opacity="0.9" />
        <circle cx="34" cy="68" r="5" fill={C.ink} />
        <circle cx="76" cy="48" r="5" fill={C.ink} />
        <circle cx="100" cy="32" r="5.5" fill={C.ink} />
        <circle cx="124" cy="48" r="5" fill={C.ink} />
        <circle cx="166" cy="68" r="5" fill={C.ink} />
        <path d="M44 128C70 136 130 136 156 128L152 152C128 160 72 160 48 152Z" fill={C.ink} />
        <path d="M50 136C74 143 126 143 150 136L149 141C126 148 74 148 51 141Z" fill={C.light} />
        <circle cx="66" cy="146" r="3" fill={C.pale} />
        <circle cx="134" cy="146" r="3" fill={C.pale} />
        <path d="M100 136L109 146L100 156L91 146Z" fill={C.accent} />
        <path d="M100 139L95 146" stroke={C.hi} strokeWidth="1.2" strokeLinecap="round" />
        <path d="M52 156C76 164 124 164 148 156C130 166 70 166 52 156Z" fill={C.mid} />
        <path d="M36 66C36 63 38 61 40 61M98 30C98 27 100 25 102 25" fill="none" stroke={C.hi} strokeWidth="1.2" strokeLinecap="round" />
      </g>
      <path d={shards([[26, 40, -60, 9, 1.4], [176, 44, 60, 9, 1.4], [150, 20, 80, 6, 1.2], [56, 20, -80, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[36, 180, 10, 7], [170, 180, -10, 7], [180, 110, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} flip opacity={0.5} />
  </g>
)

export const Sablier: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={76} ry={80} />
      <path d="M16 150C36 140 56 142 70 150C52 158 32 158 16 150Z M134 54C148 46 166 46 184 54C166 62 148 62 134 54Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M70 46C70 80 96 92 97 100C96 108 70 120 70 156L130 156C130 120 104 108 103 100C104 92 130 80 130 46Z" fill={C.wash} />
      <path d="M74 62C86 68 114 68 126 62C122 82 104 92 101 99L99 99C96 92 78 82 74 62Z" fill={C.light} />
      <path d="M72 154C80 136 92 128 100 126C108 128 120 136 128 154Z" fill={C.light} />
      <path d="M100 99L100 128" stroke={C.light} strokeWidth="1.6" />
      <path d={drop(100, 104, 13)} fill={C.accent} />
      <path d="M70 46C70 80 96 92 97 100C96 108 70 120 70 156L130 156C130 120 104 108 103 100C104 92 130 80 130 46Z" fill="none" stroke={C.ink} strokeWidth="2.6" />
      <path d="M78 54C78 74 88 84 94 90M78 150C78 130 86 120 92 114" fill="none" stroke={C.hi} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M56 44L63 44L63 158L56 158Z M137 44L144 44L144 158L137 158Z" fill={C.ink} />
      <path d="M57 54L62 60M57 70L62 76M57 86L62 92M57 102L62 108M57 118L62 124M57 134L62 140M138 54L143 60M138 70L143 76M138 86L143 92M138 102L143 108M138 118L143 124M138 134L143 140" stroke={C.light} strokeWidth="1.2" />
      <path d="M46 34C46 28 154 28 154 34L154 42C154 48 46 48 46 42Z" fill={C.ink} />
      <path d="M46 160C46 154 154 154 154 160L154 168C154 174 46 174 46 168Z" fill={C.ink} />
      <path d="M52 34C80 31 120 31 148 34M52 160C80 157 120 157 148 160" fill="none" stroke={C.light} strokeWidth="1.2" />
      <path d={shards([[30, 80, -60, 8, 1.4], [172, 110, 60, 8, 1.4], [170, 20, 70, 6, 1.2], [26, 24, -70, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 186, 10, 7], [170, 188, -10, 7], [100, 192, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} flip opacity={0.5} />
  </g>
)

export const Cle: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={80} ry={76} />
      <path d="M100 30C122 30 136 46 136 66C136 80 128 90 118 96L132 170L68 170L82 96C72 90 64 80 64 66C64 46 78 30 100 30Z" fill={C.pale} opacity="0.9" />
    </Ink>
    <Ink>
      <g transform="rotate(-38 100 104)">
        <circle cx="100" cy="22" r="7" fill="none" stroke={C.ink} strokeWidth="3" />
        <path d="M68 54C78 34 122 34 132 54C122 74 78 74 68 54Z" fill={C.ink} />
        <path d="M66 46C60 40 60 32 66 30C64 36 68 40 72 42Z M134 46C140 40 140 32 134 30C136 36 132 40 128 42Z" fill={C.ink} />
        <Eye x={100} y={54} w={22} open={0.5} lid={false} />
        <path d="M95 72L105 72L106 80L94 80Z" fill={C.ink} />
        <path d="M92 80L108 80L108 86L92 86Z M92 90L108 90L108 95L92 95Z" fill={C.ink} />
        <path d="M96 86L104 86L104 172L96 172Z" fill={C.ink} />
        <path d="M98 96L98 166" stroke={C.light} strokeWidth="1.3" />
        <path d="M104 144L124 144L124 151L117 151L117 157L124 157L124 172L104 172Z" fill={C.ink} />
        <path d="M106 146L121 146" stroke={C.hi} strokeWidth="1.1" />
      </g>
      <path d={shards([[40, 40, -60, 8, 1.4], [170, 60, 60, 8, 1.4], [160, 150, 30, 7, 1.2], [30, 120, -70, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[40, 180, 10, 7], [176, 176, -10, 7], [140, 30, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} opacity={0.5} />
  </g>
)

export const Lanterne: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <circle cx="100" cy="98" r="80" fill={C.wash} opacity="0.6" />
      <circle cx="100" cy="98" r="54" fill={C.hi} opacity="0.85" />
      <ellipse cx="100" cy="184" rx="56" ry="8" fill={C.light} opacity="0.6" />
    </Ink>
    <Dots d="M100 14A84 84 0 1 1 99.9 14ZM100 42A56 56 0 1 0 100.1 42Z" fill={C.light} opacity={0.55} />
    <Ink>
      <path d="M100 4L100 18" stroke={C.ink} strokeWidth="3" />
      <circle cx="100" cy="22" r="5" fill="none" stroke={C.ink} strokeWidth="3" />
      <path d="M78 52C78 36 122 36 122 52" fill="none" stroke={C.ink} strokeWidth="3" />
      <path d="M76 54L124 54L114 38L86 38Z" fill={C.ink} />
      <path d="M84 46L116 46" stroke={C.light} strokeWidth="1.2" />
      <path d="M79 56L121 56L126 140L74 140Z" fill={C.hi} />
      <path d="M77 98L88 98M112 98L123 98" stroke={C.ink} strokeWidth="2.4" />
      <path d="M100 76C110 88 114 100 112 112C110 124 104 130 100 130C96 130 90 124 88 112C86 100 90 88 100 76Z" fill={C.ink} />
      <path d="M100 92C106 100 108 108 106 116C105 122 102 126 100 126C98 126 95 122 94 116C92 108 94 100 100 92Z" fill={C.mid} />
      <path d={drop(100, 104, 20)} fill={C.accent} />
      <path d="M79 56L74 140M121 56L126 140" stroke={C.ink} strokeWidth="3.4" />
      <path d="M84 62L82 92" stroke={C.light} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M68 140L132 140L124 156L76 156Z" fill={C.ink} />
      <path d="M74 146L126 146" stroke={C.light} strokeWidth="1.2" />
      <path d={shards([[40, 60, -45, 9, 1.4], [160, 60, 45, 9, 1.4], [34, 120, 0, 9, 1.4], [166, 120, 0, 9, 1.4], [56, 168, 45, 7, 1.2], [144, 168, -45, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 180, 10, 7], [172, 182, -10, 7], [24, 90, 60, 5], [178, 30, -60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} flip opacity={0.45} />
  </g>
)
