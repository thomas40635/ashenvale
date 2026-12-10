// Éléments : flamme, flocon, éclair, orbe, fumée et goutte.
import type { ArtComponent } from '../index'
import { Dots, Halo, Ink, Specks, WASH } from './kit'
import { C, drop, shards } from './paths'

export const Flamme: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={110} rx={80} ry={78} />
      <path d="M60 40C50 24 64 8 82 14C90 0 114 2 118 18C134 16 142 34 130 44C116 52 76 54 60 40Z" fill={C.light} opacity="0.6" />
      <ellipse cx="100" cy="184" rx="70" ry="10" fill={C.light} opacity="0.6" />
    </Ink>
    <Ink>
      <path d="M100 178C64 178 44 154 48 124C51 102 66 92 64 68C78 78 82 92 80 106C88 88 84 62 104 22C108 50 126 62 128 86C134 76 134 66 130 54C150 72 158 100 152 128C146 158 130 178 100 178Z" fill={C.ink} />
      <path d="M100 172C74 172 60 154 62 132C64 116 74 108 74 92C84 102 86 112 84 122C92 108 94 88 104 64C108 84 120 94 120 112C126 106 128 98 126 90C138 104 142 124 138 140C134 160 120 172 100 172Z" fill={C.mid} />
      <path d="M100 168C84 168 74 156 76 140C78 128 86 122 86 110C94 118 94 128 92 136C98 126 100 114 104 100C108 116 116 124 116 136C120 132 122 128 122 122C130 134 130 148 124 156C118 164 110 168 100 168Z" fill={C.light} />
      <path d="M100 166C90 166 85 158 87 150C89 142 96 138 100 126C104 138 112 142 112 152C112 160 108 166 100 166Z" fill={C.hi} />
      <path d={drop(100, 141, 21)} fill={C.accent} />
      <path d="M76 54C80 46 78 38 82 28C88 38 88 48 82 56Z M128 40C130 32 128 26 132 18C137 26 135 36 130 42Z M146 66C150 60 150 54 154 48C157 56 154 64 150 68Z" fill={C.ink} />
      <path d={shards([[60, 92, -70, 7, 1.6], [150, 40, 60, 7, 1.6], [42, 60, -40, 5, 1.4], [164, 96, 80, 6, 1.4], [110, 12, 90, 5, 1.2]])} fill={C.hi} />
      <path d={shards([[34, 120, 70, 6, 1.6], [168, 140, -70, 6, 1.6], [56, 28, -50, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} opacity={0.5} />
  </g>
)

const ARM =
  'M97.6 100L97.6 34L100 26L102.4 34L102.4 100Z' +
  'M98 77L78 61L80.4 57L98 69Z M102 77L122 61L119.6 57L102 69Z' +
  'M98 55L86 45L88.2 42L98 48Z M102 55L114 45L111.8 42L102 48Z' +
  'M100 18L104.5 27L100 36L95.5 27Z'
const TWIG = 'M98.4 100L98.4 66L100 60L101.6 66L101.6 100Z M98.6 80L90 72L91.4 70L98.6 75Z M101.4 80L110 72L108.6 70L101.4 75Z'

export const Flocon: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={86} ry={84} />
      <circle cx="100" cy="100" r="40" fill={C.hi} opacity="0.7" />
    </Ink>
    <Dots d="M100 26A74 74 0 1 1 99.9 26ZM100 52A48 48 0 1 0 100.1 52Z" fill={C.pale} opacity={0.8} />
    <Ink>
      {[30, 90, 150, 210, 270, 330].map((a) => (
        <path key={a} d={TWIG} fill={C.mid} transform={`rotate(${a} 100 100)`} />
      ))}
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`rotate(${a} 100 100)`}>
          <path d={ARM} fill={C.ink} />
          <path d="M100 94L100 40" stroke={C.hi} strokeWidth="0.8" />
        </g>
      ))}
      <path d="M112.1 107L100 114L87.9 107L87.9 93L100 86L112.1 93Z" fill={C.ink} />
      <path d="M106.9 104L100 108L93.1 104L93.1 96L100 92L106.9 96Z" fill={C.hi} />
      <path d="M100 94.5L104 100L100 105.5L96 100Z" fill={C.accent} />
      <path d={shards([[30, 40, -45, 9, 1.6], [170, 40, 45, 9, 1.6], [24, 150, 45, 8, 1.4], [176, 160, -45, 8, 1.4], [100, 190, 90, 7, 1.4], [180, 100, 0, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[16, 100, 0, 7], [150, 186, 60, 6], [50, 186, -60, 6], [100, 8, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} opacity={0.45} />
  </g>
)

const BOLT = 'M106 50L86 94L102 92L78 140L96 136L74 186L122 118L104 122L126 80L110 84L124 50Z'
const FORK = 'M90 112L66 124L72 126L48 148L76 128L70 126L92 117Z'

export const Eclair: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={110} rx={82} ry={80} />
      <path d="M30 90L18 120M150 90L138 120M166 120L154 150M44 140L32 170M140 150L128 180" stroke={C.light} strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
      <ellipse cx="80" cy="184" rx="40" ry="14" fill={C.hi} opacity="0.7" />
    </Ink>
    <Ink>
      <path d={`${BOLT}${FORK}`} fill={C.ink} stroke={C.ink} strokeWidth="7" strokeLinejoin="round" />
      <path d={`${BOLT}${FORK}`} fill={C.hi} />
      <path d="M28 52C22 36 40 24 56 30C62 14 88 10 100 22C112 10 140 14 144 30C160 26 178 40 172 56C168 66 152 66 142 62C128 70 110 68 100 62C88 70 66 70 56 62C42 68 30 64 28 52Z" fill={C.ink} />
      <path d="M40 58C52 64 66 64 74 58M106 60C118 66 132 66 142 60M62 34C70 28 80 28 86 32M118 30C126 26 134 28 138 34" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 194C36 186 58 190 74 186C90 190 122 186 192 194L192 204L8 204Z" fill={C.ink} />
      <path d="M74 170C76 180 79 182 88 184C79 186 76 188 74 198C72 188 69 186 60 184C69 182 72 180 74 170Z" fill={C.accent} />
      <path d={shards([[52, 170, -150, 12, 1.8], [98, 170, -30, 12, 1.8], [60, 156, -120, 8, 1.4], [92, 158, -60, 8, 1.4]])} fill={C.hi} />
      <path d={shards([[40, 182, -160, 8], [110, 182, -20, 8], [130, 176, -40, 5], [26, 176, -140, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} opacity={0.5} />
  </g>
)

export const Orbe: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={86} ry={84} />
      <circle cx="100" cy="100" r="64" fill={C.hi} opacity="0.55" />
    </Ink>
    <Ink>
      <g transform="rotate(-18 100 100)">
        <path d="M24 100A76 18 0 0 1 176 100" fill="none" stroke={C.ink} strokeWidth="2.4" opacity="0.7" />
      </g>
      <path d="M80 176C64 170 56 158 54 144C54 138 59 137 61 142C64 154 72 162 86 166Z M120 176C136 170 144 158 146 144C146 138 141 137 139 142C136 154 128 162 114 166Z" fill={C.ink} />
      <circle cx="100" cy="100" r="50" fill={C.ink} />
      <Dots d="M100 52A48 48 0 1 1 99.9 52Z" fade fill={C.light} opacity={0.8} />
      <path d="M66 82C72 64 88 54 106 54C90 60 76 70 72 88Z" fill={C.hi} />
      <circle cx="100" cy="100" r="19" fill={C.mid} />
      <circle cx="100" cy="100" r="16" fill={C.accent} />
      <path d="M100 85C105 93 105 107 100 115C95 107 95 93 100 85Z" fill={C.ink} />
      <circle cx="94" cy="93" r="2.2" fill={C.hi} />
      <g transform="rotate(-18 100 100)">
        <path d="M176 100A76 18 0 0 1 24 100" fill="none" stroke={C.ink} strokeWidth="3.4" />
        <circle cx="52" cy="112" r="6" fill={C.ink} />
        <circle cx="50.5" cy="110.5" r="1.8" fill={C.hi} />
      </g>
      <path d="M92 176C92 166 96 158 100 150C104 158 108 166 108 176Z" fill={C.ink} />
      <path d="M74 176L126 176L132 190L68 190Z" fill={C.ink} />
      <path d="M78 182L122 182" stroke={C.light} strokeWidth="1.2" />
      <path d={shards([[30, 50, -45, 9, 1.6], [168, 40, 45, 9, 1.6], [170, 150, -30, 7, 1.4], [26, 140, 30, 7, 1.4], [100, 18, 90, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[40, 186, 10, 7], [164, 186, -10, 7], [180, 90, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} flip opacity={0.45} />
  </g>
)

export const Fumee: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={104} cy={112} rx={86} ry={80} />
      <path d="M24 84C12 70 24 50 42 54C46 38 68 34 78 46C90 36 110 42 110 58C94 68 44 96 24 84Z" fill={C.light} opacity="0.5" />
      <path d="M140 36C150 24 170 26 176 40C188 42 192 58 182 66C170 70 150 56 140 36Z" fill={C.pale} />
    </Ink>
    <Ink>
      <g transform="translate(0 -8)">
      <path d="M102 116C94 102 98 86 112 82C122 80 128 90 122 96C118 100 112 96 116 92C118 96 122 92 120 88C116 84 108 88 108 96C108 104 112 110 112 116Z" fill={C.ink} />
      <path d="M150 112C154 98 166 94 174 100C180 106 176 116 168 114C164 112 166 106 170 108C170 104 164 104 162 108C160 112 158 116 156 118Z" fill={C.ink} />
      <ellipse cx="64" cy="98" rx="8" ry="5.5" fill={C.mid} />
      <circle cx="52" cy="112" r="3.6" fill={C.mid} />
      <circle cx="182" cy="128" r="3" fill={C.mid} />
      <path d="M30 186C24 170 36 156 52 160C50 144 64 132 80 138C80 120 96 108 112 114C118 98 140 96 148 110C164 108 176 122 170 136C184 142 186 162 172 170C176 182 166 192 152 192L40 194Z" fill={C.ink} />
      <path d="M78 140C72 132 76 124 84 124C90 124 92 132 86 134C84 130 80 132 82 136Z M170 138C178 134 184 140 182 148C180 154 172 154 172 148C176 150 178 146 176 143Z M52 162C46 158 46 150 52 148C58 146 62 152 58 156C56 152 52 154 54 158Z" fill={C.mid} />
      <path d="M90 124C96 116 104 114 110 118M118 106C124 100 134 100 140 104M150 116C158 116 164 122 166 128M60 154C64 148 70 146 76 148" fill="none" stroke={C.light} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M95 151C99 146 107 146 111 150C107 154 99 155 95 151Z" fill={C.accent} />
      <path d="M123 149C127 144 135 145 139 150C135 154 127 154 123 149Z" fill={C.accent} />
      <path d="M103 147.5L103 154M131 145.5L131 152.5" stroke={C.ink} strokeWidth="1.4" />
      <path d={shards([[36, 130, -70, 7, 1.4], [184, 96, 70, 7, 1.4], [70, 40, -50, 6, 1.2], [126, 30, 50, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[22, 110, 30, 6], [96, 50, 90, 5], [160, 60, -30, 5]])} fill={C.ink} />
      </g>
    </Ink>
    <Ink f={WASH}>
      <path d="M0 200C0 184 14 174 30 178C36 166 56 164 64 176C74 166 92 168 96 180C106 170 126 172 130 184C140 176 160 176 166 188C176 182 196 186 200 200Z" fill={C.mid} opacity="0.9" />
      <path d="M20 184C26 178 34 178 38 182M70 174C76 170 84 172 86 178M108 178C114 174 122 176 124 182M148 182C154 180 160 182 162 186" fill="none" stroke={C.light} strokeWidth="3" strokeLinecap="round" />
    </Ink>
    <Specks turn={1} flip opacity={0.5} />
  </g>
)

export const Goutte: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={96} rx={80} ry={78} />
      <ellipse cx="100" cy="174" rx="84" ry="16" fill={C.light} opacity="0.6" />
    </Ink>
    <Ink>
      <ellipse cx="100" cy="174" rx="78" ry="12" fill="none" stroke={C.ink} strokeWidth="1.4" opacity="0.6" />
      <ellipse cx="100" cy="172" rx="56" ry="8" fill="none" stroke={C.ink} strokeWidth="2" />
      <ellipse cx="100" cy="170" rx="44" ry="5.5" fill={C.ink} />
      <path d="M54 170C60 162 64 152 62 142C68 150 70 158 72 162C76 152 78 142 76 132C84 142 86 154 86 160C92 152 96 144 98 134C102 144 106 152 112 160C114 152 118 142 124 134C124 144 126 154 128 162C132 156 136 148 140 142C140 152 142 162 146 170C120 176 80 176 54 170Z" fill={C.ink} />
      <circle cx="62" cy="128" r="3" fill={C.ink} />
      <circle cx="140" cy="126" r="2.6" fill={C.ink} />
      <circle cx="78" cy="118" r="2" fill={C.ink} />
      <circle cx="124" cy="114" r="2.2" fill={C.ink} />
      <path d={drop(100, 14, 102)} fill={C.ink} />
      <path d={drop(100, 21, 93)} fill={C.accent} />
      <path d="M77 80C78 68 84 58 92 50C88 62 86 72 86 84Z" fill={C.hi} />
      <circle cx="84" cy="94" r="2.6" fill={C.hi} />
      <path d={shards([[36, 60, -60, 8, 1.4], [166, 56, 60, 8, 1.4], [30, 110, -80, 6, 1.2], [172, 104, 80, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 150, 20, 6], [172, 150, -20, 6], [150, 30, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} flip opacity={0.5} />
  </g>
)
