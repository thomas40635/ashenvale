// Ennemis (deuxième partie) : bêtes, hydres, démon, golem, bourreau, sorcière et le souverain.
import type { ArtComponent } from '../index'
import { Backdrop, C, Debris, Dots, Eye, Glint, Plate, Specks, blaze, shards } from './kit'

/** Petite chauve-souris en vol, ailes ouvertes. */
function bat(x: number, y: number, s: number): string {
  const p = (dx: number, dy: number) => `${(x + dx * s).toFixed(1)} ${(y + dy * s).toFixed(1)}`
  return (
    `M${p(0, -2)}C${p(-4, -6)} ${p(-9, -5)} ${p(-12, -8)}C${p(-11, -4)} ${p(-10, -1)} ${p(-8, 2)}` +
    `C${p(-6, 0)} ${p(-4, 1)} ${p(-3, 3)}C${p(-2, 1)} ${p(-1, 2)} ${p(0, 4)}C${p(1, 2)} ${p(2, 1)} ${p(3, 3)}` +
    `C${p(4, 1)} ${p(6, 0)} ${p(8, 2)}C${p(10, -1)} ${p(11, -4)} ${p(12, -8)}C${p(9, -5)} ${p(4, -6)} ${p(0, -2)}Z`
  )
}

const Vampire: ArtComponent = () => (
  <Plate
    back={<Backdrop fy={64} fr={40} />}
    top={
      <>
        <Eye x={91} y={64} r={4.6} a={14} />
        <Eye x={109} y={64} r={4.6} a={-14} />
        <path d={bat(30, 28, 1.2) + bat(170, 22, 1) + bat(150, 44, 0.7)} fill={C.ink} />
        <Debris seed={201} />
      </>
    }
  >
    {/* cape en ailes de chauve-souris */}
    <path d="M100 96C70 90 40 70 4 40C14 60 12 80 4 96C18 94 26 102 24 116C36 112 44 120 42 134C54 130 62 136 62 150V205H138V150C138 136 146 130 158 134C156 120 164 112 176 116C174 102 182 94 196 96C188 80 186 60 196 40C160 70 130 90 100 96Z" fill={C.ink} />
    <path d="M100 98L24 114M100 98L42 132M100 98L176 114M100 98L158 132" stroke={C.mid} strokeWidth={1.8} strokeLinecap="round" />
    {/* col dressé */}
    <path d="M72 104C60 84 56 62 60 38C72 54 80 72 88 92Z" fill={C.ink} />
    <path d="M128 104C140 84 144 62 140 38C128 54 120 72 112 92Z" fill={C.ink} />
    <path d="M68 92C64 78 63 64 64 50C70 62 76 74 82 88ZM132 92C136 78 137 64 136 50C130 62 124 74 118 88Z" fill={C.mid} />
    {/* buste */}
    <path d="M70 106C82 100 118 100 130 106L138 205H62Z" fill={C.ink} />
    <path d="M88 100L100 150L112 100Z" fill={C.hi} />
    <path d="M100 112L94 124L100 136L106 124Z" fill={C.ink} />
    {/* visage */}
    <path d="M82 62C82 44 90 34 100 34C110 34 118 44 118 62C118 80 110 94 100 98C90 94 82 80 82 62Z" fill={C.pale} />
    <path d="M110 40C116 48 118 58 117 70C115 82 110 90 104 95C110 84 112 72 112 60Z" fill={C.light} />
    <path d="M86 74C88 80 90 84 94 86M114 74C112 80 110 84 106 86" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* cheveux en pointe */}
    <path d="M79 64C76 40 87 24 100 24C113 24 124 40 121 64C119 52 115 45 109 43L100 56L91 43C85 45 81 52 79 64Z" fill={C.ink} />
    <path d="M84 58L97 62M116 58L103 62" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />
    <path d="M98 66L96 76L100 78" stroke={C.light} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    {/* bouche et crocs */}
    <path d="M90 84C96 87 104 87 110 84" stroke={C.ink} strokeWidth={2} fill="none" strokeLinecap="round" />
    <path d="M93 85L95 92L97 86ZM103 86L105 92L107 85Z" fill={C.hi} />
  </Plate>
)

const Loup: ArtComponent = () => (
  <Plate
    back={<Backdrop cx={110} fx={84} fy={80} fr={40} />}
    top={
      <>
        <Eye x={74} y={80} r={5.6} a={-18} />
        <Glint x={22} y={95} r={1.6} fill={C.hi} />
        <Debris seed={211} />
      </>
    }
  >
    {/* tête et collerette */}
    <path d="M18 96C22 88 34 82 48 80L68 70C74 56 78 42 76 24L96 48C104 46 112 46 120 48L138 18C142 36 142 52 138 64C152 74 162 88 168 104L186 110L174 120L194 132L176 138L196 154L174 156L190 176L166 170L178 194L152 182L150 205H94C94 180 90 160 82 148C74 140 64 134 54 132L52 128C42 130 30 128 22 122L18 112Z" fill={C.ink} />
    {/* oreilles */}
    <path d="M80 34L92 50L82 56Z" fill={C.mid} />
    <path d="M134 30C136 42 134 52 130 60L122 52Z" fill={C.mid} />
    {/* gueule ouverte */}
    <path d="M20 106C36 109 54 110 74 108L78 118C62 126 42 128 28 122Z" fill={C.mid} />
    <path d="M26 107L29 116L32 108ZM38 108L41 118L44 109ZM52 109L55 117L58 109ZM36 124L38 116L41 124ZM52 125L54 117L57 124Z" fill={C.hi} />
    {/* truffe */}
    <path d="M14 96C14 90 20 88 26 90C28 94 26 98 20 100C16 100 14 98 14 96Z" fill={C.ink} />
    {/* rides du museau, arcade */}
    <path d="M34 88C40 86 46 86 50 88M38 94C44 92 52 92 56 94M58 74C66 70 76 70 86 74" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* poils */}
    <path d="M98 70C110 72 124 80 132 92M96 90C110 94 124 104 132 118M100 112C112 118 122 130 126 144M110 150C120 156 128 166 132 178" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    <path d="M104 64C116 66 128 72 136 82" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
  </Plate>
)

/** Tête de serpent tournée vers la droite, posée en (0, 0). */
const SNAKE_HEAD =
  'M-12 -4C-10 -12 0 -15 12 -12L26 -7C32 -5 34 -2 32 1L20 3L30 6C28 9 20 10 12 9C0 10 -8 8 -12 2Z' +
  'M-8 -11L-18 -20L-2 -14ZM0 -13L-4 -24L6 -14Z'

function SnakeHead({ x, y, flip = false, s = 1, a = 0 }: { x: number; y: number; flip?: boolean; s?: number; a?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${flip ? -s : s} ${s})`}>
      <path d={SNAKE_HEAD} fill={C.ink} />
      <path d="M2 -9C8 -10 14 -9 20 -7" stroke={C.light} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <path d="M22 3L24 8L26 3Z" fill={C.hi} />
      <ellipse cx={8} cy={-5} rx={2.4} ry={1.6} fill={C.pale} />
    </g>
  )
}

const NECKS = [
  'M52 172C24 150 40 120 22 96',
  'M74 162C56 130 80 104 62 70',
  'M126 162C144 130 120 104 138 70',
  'M148 172C176 150 160 120 178 96',
  'M100 160C110 130 90 104 100 76',
]

const Hydre: ArtComponent = () => (
  <Plate
    back={<Backdrop cy={96} fy={64} fr={44} />}
    top={
      <>
        <Eye x={92} y={62} r={4.4} a={14} />
        <Eye x={108} y={62} r={4.4} a={-14} />
        <Debris seed={221} cy={100} />
      </>
    }
  >
    {/* cous */}
    <path d={NECKS.join('')} stroke={C.ink} strokeWidth={16} fill="none" strokeLinecap="round" />
    <path d={NECKS.join('')} stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeDasharray="3 4" />
    {/* corps */}
    <path d="M14 205C24 170 58 148 100 146C142 148 176 170 186 205Z" fill={C.ink} />
    <path d="M40 180C60 166 80 160 100 160C120 160 140 166 160 180" stroke={C.mid} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <path d="M58 194C74 184 88 180 100 180C112 180 126 184 142 194" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* têtes de côté */}
    <SnakeHead x={24} y={90} flip a={14} s={1.35} />
    <SnakeHead x={60} y={64} flip a={-16} s={1.3} />
    <SnakeHead x={140} y={64} a={16} s={1.3} />
    <SnakeHead x={176} y={90} a={-14} s={1.35} />
    {/* tête centrale, de face */}
    <path d="M84 60C84 46 92 38 100 38C108 38 116 46 116 60C116 72 110 82 100 88C90 82 84 72 84 60Z" fill={C.ink} />
    <path d="M86 48L76 30L92 42ZM114 48L124 30L108 42Z" fill={C.ink} />
    <path d="M94 76L96 84L98 78ZM102 78L104 84L106 76Z" fill={C.hi} />
  </Plate>
)

const SCALES = [0, 1, 2, 3, 4]
  .map((i) => {
    const x = 132 + i * 11
    const y = 150 + i * 8
    return `M${x} ${y}c4 -5 10 -5 14 0M${x - 8} ${y + 14}c4 -5 10 -5 14 0`
  })
  .join('')

const TeteHydre: ArtComponent = () => (
  <Plate
    back={
      <>
        <Backdrop cx={110} fx={90} fy={80} fr={44} />
        <path d="M14 82C6 74 8 64 2 56C10 60 16 66 18 76ZM24 80C22 70 28 64 26 54C32 62 32 72 28 80Z" fill={C.pale} />
      </>
    }
    top={
      <>
        <Eye x={92} y={76} r={6.2} a={-10} />
        <Debris seed={231} />
      </>
    }
  >
    {/* crête dorsale */}
    <path d="M108 54L114 30L126 52L140 28L144 56L160 40L160 68L178 60L170 86L190 84L178 104L198 108L182 124Z" fill={C.ink} />
    {/* cornes */}
    <path d="M110 58C120 40 136 26 158 18C146 32 136 46 128 62Z" fill={C.ink} />
    <path d="M118 50C128 38 140 30 152 24" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    {/* tête et cou */}
    <path d="M16 92C20 80 36 72 56 70C72 60 92 52 114 52C136 52 152 62 160 78C170 94 176 112 184 130L202 140V205H128C126 180 118 158 102 142C90 132 76 128 62 126L60 120C46 124 30 122 18 116C12 110 12 100 16 92Z" fill={C.ink} />
    {/* gueule */}
    <path d="M18 104C34 106 52 106 72 103L78 114C62 124 42 126 26 120Z" fill={C.mid} />
    <path d="M24 105L27 113L30 105ZM36 105L39 115L42 105ZM50 105L53 114L56 104ZM64 104L66 111L69 104ZM34 121L36 114L39 121ZM48 122L51 114L54 121Z" fill={C.hi} />
    {/* arcade, narine, écailles */}
    <path d="M76 66C86 62 98 62 108 68" stroke={C.light} strokeWidth={2.6} fill="none" strokeLinecap="round" />
    <path d="M22 88C24 86 28 86 30 88" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M110 90C122 96 132 108 136 122M120 80C134 86 146 100 150 116" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    <path d={SCALES} stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
  </Plate>
)

const Demon: ArtComponent = () => (
  <Plate
    back={<Backdrop cy={96} fy={84} fr={46} />}
    screen={<Dots d="M100 14C146 14 184 52 184 98C184 144 146 182 100 182C54 182 16 144 16 98C16 52 54 14 100 14Z" fill={C.mid} />}
    top={
      <>
        <Eye x={100} y={84} r={8} />
        <path d={shards(241, 18, 100, 120, 70, 96, 3.6)} fill={C.pale} />
        <Debris seed={242} n={8} />
      </>
    }
  >
    {/* flammes */}
    <path d={blaze(-6, 206, 206, 150, 7, 243)} fill={C.light} />
    <path d={blaze(4, 196, 206, 110, 7, 244)} fill={C.pale} />
    {/* épaules massives */}
    <path d="M8 205C12 160 30 126 64 112C80 106 120 106 136 112C170 126 188 160 192 205Z" fill={C.ink} />
    <path d="M40 150C50 134 62 124 78 118M160 150C150 134 138 124 122 118M100 140V200M70 160C80 156 90 156 98 160M130 160C120 156 110 156 102 160" stroke={C.mid} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    {/* cornes */}
    <path d="M78 72C56 66 36 52 30 28C28 16 34 8 42 6C38 18 40 30 50 40C60 48 72 52 86 58Z" fill={C.ink} />
    <path d="M122 72C144 66 164 52 170 28C172 16 166 8 158 6C162 18 160 30 150 40C140 48 128 52 114 58Z" fill={C.ink} />
    <path d="M38 24L46 22M38 34L48 32M44 44L54 40M162 24L154 22M162 34L152 32M156 44L146 40" stroke={C.light} strokeWidth={1.8} strokeLinecap="round" />
    {/* tête */}
    <path d="M70 92C68 70 82 52 100 52C118 52 132 70 130 92C128 110 116 124 100 128C84 124 72 110 70 92Z" fill={C.ink} />
    <path d="M80 76L100 86L120 76" stroke={C.mid} strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    {/* rictus */}
    <path d="M80 104C90 112 110 112 120 104C116 118 84 118 80 104Z" fill={C.mid} />
    <path d="M82 105L86 112L89 107L93 114L97 108L100 115L103 108L107 114L111 107L114 112L118 105C108 110 92 110 82 105Z" fill={C.hi} />
  </Plate>
)

const Golem: ArtComponent = () => (
  <Plate
    back={<Backdrop cy={100} fy={70} fr={36} />}
    top={
      <>
        <Eye x={100} y={70} r={5.6} />
        <path d={shards(251, 12, 100, 196, 10, 60, 3)} fill={C.ink} />
        <Debris seed={252} n={8} />
      </>
    }
  >
    {/* bras de rochers */}
    <path d="M14 118C6 136 6 156 12 170C8 184 14 196 28 198C42 198 50 188 48 176C54 160 52 140 44 124Z" fill={C.ink} />
    <path d="M186 118C194 136 194 156 188 170C192 184 186 196 172 198C158 198 150 188 152 176C146 160 148 140 156 124Z" fill={C.ink} />
    <path d="M14 172C22 168 36 168 46 174M186 172C178 168 164 168 154 174" stroke={C.light} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* torse */}
    <path d="M40 124C40 92 66 76 100 76C134 76 160 92 160 124C160 152 150 178 140 205H60C50 178 40 152 40 124Z" fill={C.ink} />
    <path d="M58 100C70 90 84 86 98 86M104 86C118 86 132 92 142 102" stroke={C.light} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    <path d="M100 96L94 112L104 124L96 140L106 156L100 176M72 130L84 140L80 156M128 126L118 138L124 152" stroke={C.pale} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M60 160C74 150 90 150 100 160C110 150 126 150 140 160" stroke={C.mid} strokeWidth={3} fill="none" strokeLinecap="round" />
    {/* épaules */}
    <path d="M8 108C6 84 24 68 48 70C66 72 76 86 74 104C72 120 58 130 40 130C22 130 10 122 8 108Z" fill={C.ink} />
    <path d="M16 94C22 82 34 76 48 77" stroke={C.light} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <path d="M192 108C194 84 176 68 152 70C134 72 124 86 126 104C128 120 142 130 160 130C178 130 190 122 192 108Z" fill={C.ink} />
    <path d="M184 94C178 82 166 76 152 77" stroke={C.light} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <path d="M30 104L40 112L36 122M170 102L160 112L166 120" stroke={C.pale} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    <path d="M70 118C62 126 50 132 38 132M130 118C138 126 150 132 162 132" stroke={C.bg} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    {/* tête enfoncée */}
    <path d="M78 76C78 56 88 44 100 44C114 44 124 56 122 76C120 88 112 94 100 94C88 94 80 88 78 76Z" fill={C.ink} />
    <path d="M84 62C88 52 94 48 102 47" stroke={C.light} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    <path d="M84 70C92 66 108 66 116 70L116 74C108 72 92 72 84 74Z" fill={C.mid} />
  </Plate>
)

const Bourreau: ArtComponent = () => (
  <Plate
    back={<Backdrop fx={96} fy={64} fr={38} />}
    top={
      <>
        <Eye x={112} y={70} r={4.6} a={-8} />
        <Debris seed={261} />
      </>
    }
  >
    {/* torse nu */}
    <path d="M24 205C24 160 36 124 62 112H138C164 124 176 160 176 205Z" fill={C.mid} />
    <path d="M62 132C72 126 88 126 98 134C92 146 74 148 62 140ZM138 132C128 126 112 126 102 134C108 146 126 148 138 140Z" fill={C.light} />
    <path d="M100 136V170M74 168C84 174 116 174 126 168" stroke={C.ink} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M40 140C36 160 34 180 34 200M160 140C164 160 166 180 166 200" stroke={C.ink} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* ceinture et sangle */}
    <path d="M30 180C60 188 140 188 170 180L172 194C140 202 60 202 28 194Z" fill={C.ink} />
    {/* cagoule */}
    <path d="M56 118C66 104 134 104 144 118C134 128 66 128 56 118Z" fill={C.ink} />
    <path d="M70 100C66 70 72 40 100 30C128 40 134 70 130 100C130 108 124 114 116 116H84C76 114 70 108 70 100Z" fill={C.ink} />
    <path d="M100 30C110 22 118 18 126 20C118 24 112 30 110 38Z" fill={C.ink} />
    <path d="M80 70C82 64 92 62 98 68C94 76 84 76 80 70Z" fill={C.pale} />
    <path d="M83 70C85 67 91 66 94 69C91 73 86 73 83 70Z" fill={C.ink} />
    <path d="M102 68C108 62 118 64 120 70C116 76 106 76 102 68Z" fill={C.pale} />
    <path d="M104 69C108 66 114 67 117 70C114 73 108 73 104 69Z" fill={C.ink} />
    <path d="M84 104C92 100 108 100 116 104" stroke={C.mid} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* hache sur l'épaule */}
    <path d="M53 29L174 195L164 201L45 37Z" fill={C.ink} />
    <path d="M60 44L166 190" stroke={C.light} strokeWidth={1.4} strokeLinecap="round" />
    <path d="M58 26C46 14 36 8 26 4C12 22 10 50 18 74C30 66 44 58 64 48Z" fill={C.ink} />
    <path d="M26 6C14 24 12 50 19 72L24 70C18 50 19 28 29 10Z" fill={C.hi} />
    <path d="M36 30C40 36 44 42 48 48" stroke={C.mid} strokeWidth={1.6} strokeLinecap="round" />
    {/* main sur le manche */}
    <path d="M140 156C146 150 156 150 160 156C164 164 158 172 150 172C142 170 138 164 140 156Z" fill={C.mid} />
    <path d="M144 158C148 156 154 156 157 159" stroke={C.ink} strokeWidth={1.4} fill="none" strokeLinecap="round" />
  </Plate>
)

const Sorciere: ArtComponent = () => (
  <Plate
    back={
      <>
        <Backdrop cx={100} cy={96} fx={110} fy={80} fr={40} />
        <path d="M84 132C76 116 88 104 82 90C78 80 70 76 68 66C78 72 88 80 90 92C94 106 84 118 92 130Z" fill={C.pale} />
        <path d="M120 132C130 118 120 106 128 94C132 86 140 82 142 72C146 84 138 94 136 102C134 114 140 124 128 136Z" fill={C.pale} />
      </>
    }
    top={
      <>
        <Eye x={98} y={74} r={4.8} a={-4} />
        <path d={shards(271, 14, 100, 170, 50, 80, 3)} fill={C.pale} />
        <Specks d="M0 120H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* cape voûtée */}
    <path d="M60 64C40 84 26 120 18 160C14 180 12 194 12 205H92C88 176 86 150 92 126C100 110 116 100 130 98L120 80Z" fill={C.ink} />
    {/* cheveux */}
    <path d="M62 68C52 90 48 116 50 144L56 120L58 146L64 118L68 140L70 112C68 98 70 84 76 72Z" fill={C.ink} />
    {/* visage de profil */}
    <path d="M80 70C86 64 98 64 106 68L118 80L132 92L120 92C116 96 114 100 110 104C104 108 96 108 90 102C82 94 78 82 80 70Z" fill={C.light} />
    <path d="M78 72C82 86 88 98 96 104L90 104C82 96 78 86 78 72Z" fill={C.mid} />
    <path d="M106 98C110 98 114 96 116 94" stroke={C.ink} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    {/* chapeau pointu */}
    <path d="M28 70C50 58 120 54 154 62C134 74 62 78 28 70Z" fill={C.ink} />
    <path d="M60 64C68 42 76 22 96 6C104 4 108 8 104 12C96 20 100 42 112 62Z" fill={C.ink} />
    <path d="M70 52C76 38 82 26 92 16" stroke={C.mid} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M62 60C82 56 104 56 112 58L112 62C96 60 80 60 62 64Z" fill={C.mid} />
    {/* mains au-dessus du chaudron */}
    <path d="M96 116C108 108 122 108 130 114L126 122C118 118 108 120 100 124Z" fill={C.ink} />
    <path d="M128 110C136 106 144 108 146 114C146 120 140 124 134 122Z" fill={C.light} />
    <path d="M140 120L142 132M134 122L134 134M146 116L150 126" stroke={C.light} strokeWidth={2.2} strokeLinecap="round" />
    {/* flammes */}
    <path d={blaze(40, 170, 204, 40, 7, 272)} fill={C.light} />
    <path d={blaze(48, 162, 204, 26, 6, 273)} fill={C.pale} />
    {/* chaudron */}
    <path d="M52 150C52 136 158 136 158 150C158 178 138 196 105 196C72 196 52 178 52 150Z" fill={C.ink} />
    <path d="M48 146C48 136 162 136 162 146C162 156 48 156 48 146Z" fill={C.ink} />
    <path d="M58 146C58 140 152 140 152 146C152 152 58 152 58 146Z" fill={C.mid} />
    <path d="M78 146C80 143 86 143 88 146M110 145C112 142 118 142 120 145M132 147C133 145 137 145 138 147" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    <path d="M64 162C68 176 80 186 96 190" stroke={C.light} strokeWidth={2} fill="none" strokeLinecap="round" />
  </Plate>
)

const CROWN = 'M68 46L62 12L78 34L86 0L96 30L100 -4L104 30L114 0L122 34L138 12L132 46Z'

const Souverain: ArtComponent = () => (
  <Plate
    back={<Backdrop cy={92} fy={58} fr={48} />}
    screen={<Dots d="M100 6C150 6 190 46 190 96C190 146 150 186 100 186C50 186 10 146 10 96C10 46 50 6 100 6Z" fill={C.light} />}
    top={
      <>
        <Eye x={91} y={64} r={4.8} a={12} />
        <Eye x={109} y={64} r={4.8} a={-12} />
        <path d={shards(281, 16, 100, 40, 50, 80, 3.4)} fill={C.ink} />
        <Specks d="M0 120H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* manteau royal */}
    <path d="M100 82C60 86 30 112 10 150C4 166 0 186 -2 205H202C200 186 196 166 190 150C170 112 140 86 100 82Z" fill={C.ink} />
    <path d="M40 140C32 160 26 182 24 204M160 140C168 160 174 182 176 204M76 140C72 162 70 184 70 204M124 140C128 162 130 184 130 204" stroke={C.mid} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    {/* voile spectral */}
    <path d="M74 48C62 70 58 96 62 120L68 104L70 126L76 106L80 120L82 96C80 80 80 64 84 50Z" fill={C.ink} />
    <path d="M126 48C138 70 142 96 138 120L132 104L130 126L124 106L120 120L118 96C120 80 120 64 116 50Z" fill={C.ink} />
    {/* col d'hermine */}
    <path d="M52 106C78 94 122 94 148 106C154 114 154 122 150 128C122 118 78 118 50 128C46 122 46 114 52 106Z" fill={C.pale} />
    <path d="M62 112v6M76 108v6M90 106v6M110 106v6M124 108v6M138 112v6M69 120v5M100 112v5M131 120v5" stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" />
    {/* visage-crâne */}
    <path d="M80 62C80 44 90 34 100 34C110 34 120 44 120 62C120 76 114 88 106 94L104 102H96L94 94C86 88 80 76 80 62Z" fill={C.pale} />
    <path d="M112 40C118 48 120 58 119 68C117 80 112 88 106 93C110 82 112 70 112 58Z" fill={C.light} />
    <path d="M83 60C86 54 94 54 97 61C96 68 88 70 84 66ZM103 61C106 54 114 54 117 60C116 66 112 70 104 68Z" fill={C.ink} />
    <path d="M100 70L97 78H103Z" fill={C.ink} />
    <path d="M92 86H108M95 84V92M100 84V93M105 84V92" stroke={C.ink} strokeWidth={1.4} />
    {/* barbe de brume */}
    <path d="M92 100C90 112 92 124 98 134C100 124 104 116 102 104ZM104 100C108 110 110 120 106 130C112 122 114 112 110 102Z" fill={C.light} />
    {/* couronne */}
    <path d={CROWN} fill={C.ink} />
    <path d="M66 40C86 36 114 36 134 40L134 50C114 46 86 46 66 50Z" fill={C.ink} />
    <path d="M70 44C88 40 112 40 130 44" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    <path d="M84 8L88 28M100 2V28M116 8L112 28" stroke={C.light} strokeWidth={1.4} strokeLinecap="round" />
    <ellipse cx={84} cy={45} rx={2.6} ry={2.2} fill={C.hi} />
    <ellipse cx={100} cy={44} rx={3} ry={2.6} fill={C.hi} />
    <ellipse cx={116} cy={45} rx={2.6} ry={2.2} fill={C.hi} />
    {/* sceptre */}
    <path d="M160 205L164 70H170L168 205Z" fill={C.ink} />
    <path d="M154 70C154 60 160 54 167 54C174 54 180 60 180 70C180 78 174 82 167 82C160 82 154 78 154 70Z" fill={C.ink} />
    <path d="M164 54L167 36L170 54ZM158 46L176 46L176 50L158 50Z" fill={C.ink} />
    <path d="M159 66C160 61 163 58 167 58" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M156 122C160 116 170 116 174 122C176 130 170 136 164 136C158 134 154 130 156 122Z" fill={C.pale} />
  </Plate>
)

export const ENEMY_ART_B = {
  vampire: Vampire,
  loup: Loup,
  hydre: Hydre,
  'tete-hydre': TeteHydre,
  demon: Demon,
  golem: Golem,
  bourreau: Bourreau,
  sorciere: Sorciere,
  souverain: Souverain,
} as const
