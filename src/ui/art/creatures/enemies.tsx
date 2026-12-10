// Ennemis (première partie) : créatures menaçantes, un œil rouge pour point focal.
import type { ArtComponent } from '../index'
import { Backdrop, C, Debris, Dots, Eye, Glint, Plate, blots } from './kit'
import { painted } from './painted'

const RIBS = [0, 1, 2, 3]
  .map((i) => {
    const y = 128 + i * 15
    const w = 30 - i * 3
    return `M102 ${y}C92 ${y - 5} ${102 - w} ${y - 1} ${100 - w} ${y + 11}M102 ${y}C112 ${y - 5} ${102 + w} ${y - 1} ${104 + w} ${y + 11}`
  })
  .join('')

// Anciens dessins à l'encre du Squelette et du Gobelin voleur, remplacés le 10/12 par leurs visuels peints
// (paintedArt.ts) ; gardés faute d'historique du projet (aucun écran ne les affiche plus).
export const SqueletteEncre: ArtComponent = () => (
  <Plate
    back={<Backdrop fy={58} />}
    top={
      <>
        <Eye x={115} y={60} r={5.4} />
        <Debris seed={101} />
      </>
    }
  >
    {/* haillons */}
    <path d="M24 205C28 160 42 122 64 106C80 97 122 97 138 106C160 122 172 160 178 205L168 196L160 205L150 194L140 205H64L54 194L44 205L34 196Z" fill={C.ink} />
    {/* colonne et côtes */}
    <path d="M102 112V205" stroke={C.pale} strokeWidth={6} strokeDasharray="7 2.5" />
    <path d={RIBS} stroke={C.pale} strokeWidth={4.2} fill="none" strokeLinecap="round" />
    {/* clavicules et épaules */}
    <path d="M102 114C90 110 74 108 58 112M102 114C114 110 130 108 146 112" stroke={C.pale} strokeWidth={5} fill="none" strokeLinecap="round" />
    <ellipse cx={56} cy={114} rx={9} ry={8} fill={C.pale} />
    <ellipse cx={148} cy={114} rx={9} ry={8} fill={C.pale} />
    {/* bras et épée ébréchée */}
    <path d="M150 118L160 152L124 172" stroke={C.pale} strokeWidth={5.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M52 120L44 156L70 178" stroke={C.pale} strokeWidth={5.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M124 172L30 100L24 82L42 88L46 95L55 96L58 104L67 106L70 114L79 116L82 124L91 126L138 160Z" fill={C.ink} />
    <path d="M122 166L36 99L32 88L42 92L46 99L54 100L57 107L65 109L68 116L77 118L80 125L89 128L132 160Z" fill={C.light} />
    <path d="M40 96L120 158" stroke={C.hi} strokeWidth={1.4} strokeLinecap="round" />
    <path d="M112 150L134 182L142 176L120 146Z" fill={C.ink} />
    <path d="M118 170C120 164 128 162 132 166C136 172 130 178 124 178C120 176 116 174 118 170Z" fill={C.pale} />
    {/* crâne */}
    <path d="M70 62C68 36 84 20 102 20C122 20 136 36 134 62C134 74 128 82 124 87L122 99H82L80 87C74 82 70 74 70 62Z" fill={C.pale} />
    <path d="M76 54C78 36 88 26 100 24C90 32 84 42 82 56Z" fill={C.hi} />
    <path d="M122 30C130 38 134 50 132 64C130 74 126 80 122 84L120 70Z" fill={C.light} />
    <path d="M79 57C83 49 93 49 97 57C98 65 92 70 86 70C80 68 77 63 79 57Z" fill={C.ink} />
    <path d="M106 57C110 49 120 49 124 57C126 63 122 70 116 70C110 70 105 65 106 57Z" fill={C.ink} />
    <path d="M101 70L96 81H106Z" fill={C.ink} />
    <path d="M84 87H120V91H84Z" fill={C.ink} />
    <path d="M90 85V93M96 85V93M102 85V93M108 85V93M114 85V93" stroke={C.ink} strokeWidth={1.6} />
    <path d="M114 26L110 38L116 44" stroke={C.ink} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    {/* mâchoire décrochée */}
    <path d="M84 100C90 108 114 108 120 100L119 112C111 120 93 120 85 112Z" fill={C.pale} />
    <path d="M88 102H116V105H88Z" fill={C.ink} />
    <path d="M94 101V107M100 101V107M106 101V107M112 101V107" stroke={C.ink} strokeWidth={1.5} />
  </Plate>
)

export const GobelinEncre: ArtComponent = () => (
  <Plate
    back={<Backdrop fy={78} fr={42} />}
    top={
      <>
        <Eye x={85} y={74} r={5.2} a={18} />
        <Eye x={115} y={74} r={5.2} a={-18} />
        <Debris seed={111} />
      </>
    }
  >
    {/* corps voûté */}
    <path d="M36 205C40 162 58 130 80 120H120C142 130 158 162 164 205Z" fill={C.ink} />
    <path d="M60 150C66 140 76 134 88 132M140 150C134 140 124 134 112 132" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {/* bras et coutelas */}
    <path d="M146 172C150 156 154 142 160 130L172 134C168 150 162 164 156 178Z" fill={C.ink} />
    <path d="M156 136C162 132 168 133 170 138" stroke={C.mid} strokeWidth={2} fill="none" strokeLinecap="round" />
    <path d="M154 124C152 116 158 110 166 110C174 110 180 116 178 124C176 132 168 134 160 132C156 130 154 128 154 124Z" fill={C.ink} />
    <path d="M160 112L150 62L158 66L160 56L166 70L172 64L174 78L176 112Z" fill={C.ink} />
    <path d="M162 108L155 70L160 74L162 66L165 76L170 74L171 108Z" fill={C.pale} />
    <path d="M156 116C162 112 170 112 176 116" stroke={C.mid} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    {/* oreilles */}
    <path d="M66 68C50 60 30 52 4 54C22 66 40 80 64 92Z" fill={C.ink} />
    <path d="M60 70C46 64 32 60 18 60C32 68 44 76 60 84Z" fill={C.mid} />
    <path d="M134 68C150 60 170 52 196 54C178 66 160 80 136 92Z" fill={C.ink} />
    <path d="M140 70C154 64 168 60 182 60C168 68 156 76 140 84Z" fill={C.mid} />
    <path d="M20 56L26 62M180 56L174 62" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
    {/* tête */}
    <path d="M60 80C58 56 76 40 100 40C124 40 142 56 140 80C140 96 130 110 116 117C108 121 92 121 84 117C70 110 60 96 60 80Z" fill={C.ink} />
    <path d="M70 64C72 54 80 48 90 46C82 52 76 58 74 66Z" fill={C.light} />
    <path d="M70 68C80 64 90 66 96 72M130 68C120 64 110 66 104 72" stroke={C.mid} strokeWidth={4} fill="none" strokeLinecap="round" />
    <path d="M88 54C94 52 106 52 112 54M92 60C96 58 104 58 108 60" stroke={C.mid} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    {/* nez crochu */}
    <path d="M97 74C104 82 110 92 106 99C101 100 96 98 94 93C96 88 96 82 97 74Z" fill={C.mid} />
    {/* rictus */}
    <path d="M72 98C86 112 114 112 128 98C120 118 80 118 72 98Z" fill={C.mid} />
    <path d="M76 100L82 108L86 102L91 110L96 103L102 110L107 103L112 109L117 102L121 106L125 100C112 110 88 110 76 100Z" fill={C.hi} />
  </Plate>
)

const Rat: ArtComponent = () => (
  <Plate
    back={<Backdrop cx={100} cy={100} fx={52} fy={118} fr={40} />}
    top={
      <>
        <Eye x={40} y={124} r={5} a={-10} />
        <path d="M14 136L-2 130M15 139L-2 140M16 142L0 150M22 134L32 128" stroke={C.ink} strokeWidth={0.9} fill="none" strokeLinecap="round" />
        <Debris seed={121} cy={110} />
      </>
    }
  >
    {/* ombre au sol */}
    <path d="M20 190C50 180 150 180 190 190C160 198 50 198 20 190Z" fill={C.mid} />
    {/* queue */}
    <path d="M168 174C192 166 202 138 190 112C182 94 164 88 152 96C162 94 174 100 180 114C188 134 180 154 164 162Z" fill={C.ink} />
    {/* corps à l'échine hérissée */}
    <path d="M32 168C30 130 56 98 98 92L104 84L110 92L118 82L122 93L132 84L134 96L146 90L146 102L158 100L154 112L168 114L162 124C176 136 184 156 180 172C176 186 164 190 150 190H60C42 190 32 182 32 168Z" fill={C.ink} />
    <path d="M70 120C86 108 104 104 122 106M64 140C80 126 104 120 128 124M120 140C134 142 148 150 156 162" stroke={C.mid} strokeWidth={2} fill="none" strokeLinecap="round" />
    <path d="M86 112C96 106 108 104 118 106" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    {/* tête et museau */}
    <path d="M70 116C56 108 36 112 18 124C10 130 6 136 10 141C20 146 36 147 50 151C62 154 74 146 76 136Z" fill={C.ink} />
    <path d="M10 136C8 130 12 126 16 127C18 130 16 136 10 136Z" fill={C.mid} />
    {/* oreille */}
    <path d="M56 112C50 94 60 82 74 86C84 90 84 106 74 116Z" fill={C.ink} />
    <path d="M60 108C57 96 63 89 72 91C78 94 78 104 72 110Z" fill={C.light} />
    {/* incisives */}
    <path d="M16 142H22L21 152H17ZM23 142H28L27 150H24Z" fill={C.hi} />
    {/* pattes griffues */}
    <path d="M44 176C40 168 46 160 56 162L66 176C60 184 50 184 44 176Z" fill={C.ink} />
    <path d="M40 182L36 190M46 184L44 192M52 184L52 192" stroke={C.pale} strokeWidth={1.8} strokeLinecap="round" />
    <path d="M128 176C126 166 136 160 146 164L152 180C144 188 134 186 128 176Z" fill={C.ink} />
    <path d="M128 184L124 192M134 186L132 194M140 186L141 194" stroke={C.pale} strokeWidth={1.8} strokeLinecap="round" />
  </Plate>
)

const Cultiste: ArtComponent = () => (
  <Plate
    back={
      <>
        <Backdrop fy={66} fr={34} />
        <path d="M100 18A74 74 0 1 1 99.9 18ZM100 30A62 62 0 1 0 100.1 30Z" fill={C.light} fillRule="evenodd" />
      </>
    }
    screen={<Dots d="M100 30A62 62 0 1 1 99.9 30Z" fill={C.light} />}
    top={
      <>
        <Eye x={107} y={66} r={4.6} />
        <Debris seed={131} />
      </>
    }
  >
    {/* robe */}
    <path d="M66 100C50 130 34 170 22 205H178C166 170 150 130 134 100Z" fill={C.ink} />
    <path d="M52 150C46 170 40 186 36 204M148 150C154 170 160 186 164 204" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {/* étole */}
    <path d="M90 140L110 140L116 205H84Z" fill={C.mid} />
    {/* capuche pointue */}
    <path d="M102 2C96 30 72 52 69 78C67 92 72 102 80 108H120C128 102 133 92 131 78C128 52 110 30 102 2Z" fill={C.ink} />
    <path d="M100 12C96 30 82 46 78 64" stroke={C.mid} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* masque */}
    <path d="M86 64C86 53 92 47 100 47C108 47 114 53 114 64C114 78 108 89 100 94C92 89 86 78 86 64Z" fill={C.pale} />
    <path d="M88 60C90 52 94 49 99 48C94 52 92 56 92 62Z" fill={C.hi} />
    <path d="M89 63C91 60 96 60 98 64C96 68 91 68 89 63ZM102 64C104 60 109 60 111 63C109 68 104 68 102 64Z" fill={C.ink} />
    <path d="M100 72V86M95 80L100 86L105 80" stroke={C.ink} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    {/* manches jointes */}
    <path d="M62 116C70 130 80 140 96 146L104 146C120 140 130 130 138 116L144 132C132 148 116 156 100 156C84 156 68 148 56 132Z" fill={C.ink} />
    <path d="M90 140C92 134 108 134 110 140C110 148 90 148 90 140Z" fill={C.light} />
    {/* dague rituelle, pointe en bas */}
    <path d="M94 150C98 160 92 170 98 180C94 186 98 192 100 200C102 192 106 186 102 180C108 170 102 160 106 150Z" fill={C.ink} />
    <path d="M97.5 152C100 160 95.5 170 100 180C98 186 99.5 190 100 194C101 190 103 186 100.5 180C104.5 170 100 160 102.5 152Z" fill={C.hi} />
    <path d="M84 146C92 144 108 144 116 146L118 152C108 150 92 150 82 152Z" fill={C.ink} />
    <path d="M96 128H104V146H96Z" fill={C.ink} />
  </Plate>
)

const Chevalier: ArtComponent = () => (
  <Plate
    back={<Backdrop fy={62} />}
    top={
      <>
        <Eye x={108} y={70} r={5.4} />
        <path d={blots(141, 10, 20, 150, 160, 40, 2)} fill={C.pale} />
        <Debris seed={141} />
      </>
    }
  >
    {/* cape en lambeaux */}
    <path d="M56 96C36 120 20 160 4 205H196C180 160 164 120 144 96Z" fill={C.ink} />
    <path d="M30 160C26 176 22 190 20 204M170 160C174 176 178 190 180 204" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {/* cornes */}
    <path d="M82 60C64 54 50 38 48 12C58 28 70 38 86 46Z" fill={C.ink} />
    <path d="M118 60C136 54 150 38 152 12C142 28 130 38 114 46Z" fill={C.ink} />
    <path d="M56 26C62 36 70 42 80 46M144 26C138 36 130 42 120 46" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    {/* armure */}
    <path d="M66 104C62 140 64 176 60 205H140C136 176 138 140 134 104C120 96 80 96 66 104Z" fill={C.ink} />
    <path d="M74 116C88 110 112 110 126 116L124 128C110 122 90 122 76 128Z" fill={C.mid} />
    <path d="M70 160C88 166 112 166 130 160L131 168C112 174 88 174 69 168Z" fill={C.mid} />
    {/* épaulières à pointes */}
    <path d="M40 122C38 100 54 88 76 92L84 114C70 124 52 128 40 122Z" fill={C.ink} />
    <path d="M46 104L38 80L56 98ZM58 96L56 72L68 94Z" fill={C.ink} />
    <path d="M46 116C48 104 58 98 72 98" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M160 122C162 100 146 88 124 92L116 114C130 124 148 128 160 122Z" fill={C.ink} />
    <path d="M154 104L162 80L144 98ZM142 96L144 72L132 94Z" fill={C.ink} />
    <path d="M154 116C152 104 142 98 128 98" stroke={C.mid} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* heaume */}
    <path d="M78 82C76 58 86 42 100 40C114 42 124 58 122 82C122 94 116 102 110 106H90C84 102 78 94 78 82Z" fill={C.ink} />
    <path d="M84 80C83 62 90 50 98 46C96 58 95 72 96 100H90C86 96 84 88 84 80Z" fill={C.light} />
    <path d="M80 67C92 64 108 64 120 67V73C108 70 92 70 80 73Z" fill={C.ink} />
    <path d="M98 74H102V100H98Z" fill={C.ink} />
    {/* espadon planté */}
    <path d="M89 126H111L103 205H97Z" fill={C.ink} />
    <path d="M93 130H107L101 202H99Z" fill={C.hi} />
    <path d="M99.4 132H100.6V196Z" fill={C.light} />
    <path d="M64 118C78 122 122 122 136 118L140 128C122 132 78 132 60 128Z" fill={C.ink} />
    <path d="M68 122C84 125 116 125 132 122" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    <path d="M96 104H104V120H96Z" fill={C.ink} />
    <ellipse cx={100} cy={102} rx={6} ry={5} fill={C.ink} />
    <path d="M84 108C90 102 110 102 116 108C118 116 110 120 100 120C90 120 82 116 84 108Z" fill={C.ink} />
    <path d="M88 108C94 105 106 105 112 108" stroke={C.light} strokeWidth={1.4} fill="none" strokeLinecap="round" />
  </Plate>
)

const Gargouille: ArtComponent = () => (
  <Plate
    back={<Backdrop fy={76} fr={36} />}
    top={
      <>
        <Eye x={90} y={80} r={4.6} a={16} />
        <Eye x={110} y={80} r={4.6} a={-16} />
        <Debris seed={151} cy={90} />
      </>
    }
  >
    {/* ailes de pierre */}
    <path d="M76 96C60 72 36 52 2 44C12 58 16 68 14 78C24 76 30 80 32 90C40 86 48 90 50 100C58 98 64 102 66 110Z" fill={C.ink} />
    <path d="M124 96C140 72 164 52 198 44C188 58 184 68 186 78C176 76 170 80 168 90C160 86 152 90 150 100C142 98 136 102 134 110Z" fill={C.ink} />
    <path d="M74 98L14 78M72 100L32 90M70 104L50 100M126 98L186 78M128 100L168 90M130 104L150 100" stroke={C.light} strokeWidth={1.8} strokeLinecap="round" />
    {/* queue */}
    <path d="M136 168C156 170 172 160 176 144C178 134 172 126 164 126C170 132 170 142 164 148C156 156 146 158 136 156Z" fill={C.ink} />
    <path d="M160 124L168 116L170 128Z" fill={C.ink} />
    {/* corps accroupi */}
    <path d="M68 100C56 122 54 152 60 178H140C146 152 144 122 132 100C118 92 82 92 68 100Z" fill={C.ink} />
    <path d="M72 106C64 122 62 140 64 156M128 106C136 122 138 140 136 156" stroke={C.light} strokeWidth={2} fill="none" strokeLinecap="round" />
    <path d="M86 116C94 112 106 112 114 116M86 128C94 124 106 124 114 128M88 140C95 136 105 136 112 140" stroke={C.mid} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <path d="M70 150C78 142 90 142 96 152M130 150C122 142 110 142 104 152" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* pattes agrippées */}
    <path d="M60 150C50 160 48 172 54 180H82C82 170 76 160 72 152Z" fill={C.ink} />
    <path d="M140 150C150 160 152 172 146 180H118C118 170 124 160 128 152Z" fill={C.ink} />
    <path d="M56 178L52 188M64 179L62 190M72 179L73 190M128 179L127 190M136 179L138 190M144 178L148 188" stroke={C.pale} strokeWidth={2.2} strokeLinecap="round" />
    {/* cornes */}
    <path d="M84 66C74 56 68 40 72 22C78 38 86 50 94 58Z" fill={C.ink} />
    <path d="M116 66C126 56 132 40 128 22C122 38 114 50 106 58Z" fill={C.ink} />
    <path d="M76 30C78 42 84 52 90 58" stroke={C.light} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    {/* tête */}
    <path d="M78 86C76 66 88 54 100 54C112 54 124 66 122 86C120 98 110 106 100 108C90 106 80 98 78 86Z" fill={C.ink} />
    <path d="M82 76C86 70 94 70 98 76M102 76C106 70 114 70 118 76" stroke={C.mid} strokeWidth={3.2} fill="none" strokeLinecap="round" />
    <path d="M88 96C94 100 106 100 112 96L110 106C104 110 96 110 90 106Z" fill={C.mid} />
    <path d="M90 98L92 106L95 99L100 108L105 99L108 106L110 98Z" fill={C.hi} />
    {/* corniche */}
    <path d="M0 176H200V200H0Z" fill={C.mid} />
    <path d="M0 176H200V182H0Z" fill={C.light} />
    <path d="M30 182L36 200M88 182L84 200M150 182L156 200" stroke={C.ink} strokeWidth={1.6} />
    <path d="M8 190C24 188 40 189 56 188M112 192C130 190 150 191 172 190" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
  </Plate>
)

// Ancien dessin à l'encre du Nécromancien, remplacé le 10/12 par son visuel peint (paintedArt.ts) ; gardé faute
// d'historique du projet.
export const NecromancienEncre: ArtComponent = () => (
  <Plate
    back={
      <>
        <Backdrop fy={66} fr={36} />
        <path d="M150 96C140 80 152 68 146 54C142 44 134 40 132 30C142 36 152 44 154 56C158 70 148 80 158 94Z" fill={C.light} />
        <path d="M166 96C176 82 168 70 176 58C180 50 188 46 190 38C192 50 186 58 184 66C182 78 188 88 176 100Z" fill={C.pale} />
      </>
    }
    top={
      <>
        <Eye x={108} y={68} r={4.4} />
        <Glint x={38} y={33} r={1.8} fill={C.ink} />
        <Glint x={50} y={33} r={1.8} fill={C.ink} />
        <Debris seed={161} />
      </>
    }
  >
    {/* bâton */}
    <path d="M42 205L46 44H52L48 205Z" fill={C.ink} />
    {/* robe */}
    <path d="M72 92C58 122 44 162 32 205H172C160 162 146 122 132 92C118 84 86 84 72 92Z" fill={C.ink} />
    <path d="M60 140C54 160 48 182 44 204M146 140C152 160 156 182 160 204" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    <path d="M92 110L112 110L118 205H86Z" fill={C.mid} />
    <path d="M102 130V142M96 136H108M102 160V172M96 166H108" stroke={C.light} strokeWidth={2} strokeLinecap="round" />
    {/* capuche */}
    <path d="M74 84C70 56 84 34 102 30C120 34 134 56 130 84C128 96 118 104 102 106C88 104 78 96 74 84Z" fill={C.ink} />
    <path d="M80 70C82 52 92 42 102 42C114 42 124 52 124 70C124 86 114 98 102 100C90 98 80 86 80 70Z" fill={C.mid} />
    {/* visage-crâne */}
    <path d="M88 70C88 58 94 52 102 52C110 52 116 58 116 70C116 80 112 86 108 88V96H96V88C92 86 88 80 88 70Z" fill={C.pale} />
    <path d="M91 66C93 62 98 62 99 67C98 72 92 72 91 66ZM104 67C105 62 111 62 113 66C112 72 105 72 104 67Z" fill={C.ink} />
    <path d="M102 74L99 80H105Z" fill={C.ink} />
    <path d="M97 90H107M99 88V96M102 88V96M105 88V96" stroke={C.ink} strokeWidth={1.2} />
    {/* main osseuse sur le bâton */}
    <path d="M42 118C46 112 54 112 58 118C58 126 52 130 46 130C42 128 40 124 42 118Z" fill={C.pale} />
    <path d="M60 116C66 112 72 110 78 112L76 120C70 120 64 122 60 124Z" fill={C.ink} />
    {/* crâne au sommet du bâton */}
    <path d="M30 36C30 22 38 14 48 14C58 14 66 22 66 36C66 44 62 48 58 50V56H38V50C34 48 30 44 30 36Z" fill={C.pale} />
    <path d="M34 30C36 22 42 18 48 17C42 22 38 26 38 34Z" fill={C.hi} />
    <path d="M42 50V56M48 50V56M54 50V56" stroke={C.ink} strokeWidth={1.2} />
    <path d="M28 54C34 60 62 60 68 54L64 62C58 66 38 66 32 62Z" fill={C.ink} />
    <path d="M26 30C20 24 18 16 22 8C24 16 28 22 32 26ZM70 30C76 24 78 16 74 8C72 16 68 22 64 26Z" fill={C.ink} />
    {/* main levée */}
    <path d="M130 96C138 104 144 108 150 108L152 98C146 96 140 92 134 86Z" fill={C.ink} />
    <path d="M148 104C146 96 150 92 156 92C160 94 160 100 158 104C156 108 150 108 148 104Z" fill={C.pale} />
    <path d="M152 94L150 84M156 93L157 82M159 96L164 87" stroke={C.pale} strokeWidth={2.2} strokeLinecap="round" />
  </Plate>
)

const TATTERS = 'M40 150L34 196L50 166L56 204L66 170L76 200L84 168L94 204L102 170L112 202L120 168L130 200L138 166L150 198L156 160L166 192L162 148Z'

// Ancien dessin à l'encre du Spectre, remplacé le 10/12 par son visuel peint (paintedArt.ts) ; gardé faute
// d'historique du projet (aucun écran ne l'affiche plus).
export const SpectreEncre: ArtComponent = () => (
  <Plate
    back={
      <>
        <Backdrop fy={64} fr={40} />
        <path d={TATTERS} fill={C.light} />
        <path d="M20 170C50 160 80 172 110 164C140 156 170 168 200 160V200H0V176Z" fill={C.pale} />
      </>
    }
    top={
      <>
        <Eye x={100} y={66} r={6.4} />
        <Debris seed={171} />
      </>
    }
  >
    {/* voile flottant */}
    <path d="M100 18C80 20 64 38 62 62C60 82 54 98 44 112C36 124 34 140 40 152L52 132L58 158L70 138L78 164L88 140L98 168L108 140L118 162L126 136L136 158L142 130L152 150L160 126C164 140 166 150 162 156C170 140 168 124 158 110C146 96 140 82 138 62C136 38 120 20 100 18Z" fill={C.ink} />
    <path d="M70 96C66 110 60 122 52 132M130 96C134 110 140 120 150 128M100 110V160" stroke={C.mid} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* ouverture du capuchon */}
    <path d="M76 66C76 46 88 34 100 34C112 34 124 46 124 66C124 84 114 96 100 100C86 96 76 84 76 66Z" fill={C.light} />
    <path d="M81 67C81 50 90 40 100 40C110 40 119 50 119 67C119 81 111 91 100 94C89 91 81 81 81 67Z" fill={C.ink} />
    {/* bras tendus et griffes */}
    <path d="M66 96C50 100 34 96 20 84L16 92C28 106 48 112 66 108Z" fill={C.ink} />
    <path d="M134 96C150 100 166 96 180 84L184 92C172 106 152 112 134 108Z" fill={C.ink} />
    <path d="M20 86L4 72M18 88L2 84M18 92L4 98M180 86L196 72M182 88L198 84M182 92L196 98" stroke={C.pale} strokeWidth={2.4} strokeLinecap="round" />
  </Plate>
)

const LEGS_L = [
  'M82 106L48 52L16 66',
  'M80 114L32 80L6 128',
  'M82 122L36 116L16 178',
  'M88 130L54 146L42 198',
]
const LEGS = [...LEGS_L, ...LEGS_L.map((d) => d.replace(/(\d+) (\d+)/g, (_, x: string, y: string) => `${200 - Number(x)} ${y}`))]

const Araignee: ArtComponent = () => (
  <Plate
    back={
      <>
        <Backdrop cy={96} fy={80} fr={44} />
        <path d="M100 0V200M0 30L200 170M0 170L200 30M0 100H200M34 84C60 70 80 76 100 60C120 76 140 70 166 84C150 106 152 126 166 150C140 140 120 146 100 164C80 146 60 140 34 150C48 126 50 106 34 84Z" stroke={C.pale} strokeWidth={1.4} fill="none" />
      </>
    }
    top={
      <>
        <Eye x={92} y={114} r={4.4} a={16} />
        <Eye x={108} y={114} r={4.4} a={-16} />
        <Glint x={86} y={105} r={1.8} fill={C.pale} />
        <Glint x={114} y={105} r={1.8} fill={C.pale} />
        <Glint x={95} y={103} r={1.4} fill={C.pale} />
        <Glint x={105} y={103} r={1.4} fill={C.pale} />
        <Debris seed={181} cy={110} />
      </>
    }
  >
    {/* pattes */}
    <path d={LEGS.join('')} stroke={C.ink} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d={LEGS.join('')} stroke={C.mid} strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="10 30" />
    {/* abdomen */}
    <path d="M58 70C58 40 78 24 100 24C122 24 142 40 142 70C142 92 124 104 100 104C76 104 58 92 58 70Z" fill={C.ink} />
    <path d="M92 44C96 50 104 50 108 44L104 60L108 76C104 70 96 70 92 76L96 60Z" fill={C.light} />
    <path d="M68 54C72 42 82 34 94 30" stroke={C.mid} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    {/* céphalothorax */}
    <path d="M74 118C74 102 86 94 100 94C114 94 126 102 126 118C126 132 114 142 100 142C86 142 74 132 74 118Z" fill={C.ink} />
    {/* chélicères */}
    <path d="M90 134C86 144 88 154 96 160C94 152 94 144 96 136Z" fill={C.pale} />
    <path d="M110 134C114 144 112 154 104 160C106 152 106 144 104 136Z" fill={C.pale} />
  </Plate>
)

const Goule: ArtComponent = () => (
  <Plate
    back={<Backdrop fy={96} fr={36} />}
    top={
      <>
        <Eye x={91} y={98} r={4.6} a={10} />
        <Debris seed={191} cy={104} />
      </>
    }
  >
    {/* dos voûté et vertèbres */}
    <path d="M24 160C22 116 50 72 100 66C150 72 178 116 176 160C160 150 140 146 124 148L76 148C60 146 40 150 24 160Z" fill={C.ink} />
    <path d="M60 80L64 70L70 78L76 68L82 74L90 64L96 70L104 62L110 70L118 64L124 74L130 68L136 78L142 72L144 84Z" fill={C.ink} />
    <path d="M44 110C56 96 74 88 92 84M156 110C144 96 126 88 108 84" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {/* bras décharnés, coudes écartés */}
    <path d="M44 116C30 128 18 142 14 156C18 166 24 176 28 184L40 182C36 172 32 164 30 156C36 146 46 136 56 130Z" fill={C.ink} />
    <path d="M156 116C170 128 182 142 186 156C182 166 176 176 172 184L160 182C164 172 168 164 170 156C164 146 154 136 144 130Z" fill={C.ink} />
    <path d="M18 154C24 144 34 134 46 124M182 154C176 144 166 134 154 124" stroke={C.mid} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M20 180C26 174 38 174 44 182L42 190C36 188 26 188 20 190Z" fill={C.ink} />
    <path d="M156 182C162 174 174 174 180 180L180 190C174 188 164 188 158 190Z" fill={C.ink} />
    <path d="M22 188L12 200M28 189L22 202M36 189L34 202M42 188L46 200M158 188L154 200M164 189L166 202M172 189L178 202M178 188L188 200" stroke={C.pale} strokeWidth={2.2} strokeLinecap="round" />
    {/* torse creusé */}
    <path d="M62 140C64 168 78 190 100 196C122 190 136 168 138 140C126 132 74 132 62 140Z" fill={C.ink} />
    <path d="M78 150C88 146 96 150 100 154C104 150 112 146 122 150M80 162C88 158 96 162 100 166C104 162 112 158 120 162M84 174C92 170 96 174 100 177C104 174 108 170 116 174" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {/* tête */}
    <path d="M78 104C76 84 86 72 100 72C114 72 124 84 122 104C120 122 112 136 100 140C88 136 80 122 78 104Z" fill={C.light} />
    <path d="M114 78C122 86 124 98 122 110C120 124 112 134 104 138C110 124 112 108 110 92Z" fill={C.mid} />
    <path d="M82 92C88 88 96 90 98 96L96 104C90 106 84 102 82 96Z" fill={C.ink} />
    <path d="M102 96C104 90 112 88 118 92L118 98C114 104 106 106 102 102Z" fill={C.ink} />
    <ellipse cx={110} cy={97} rx={3} ry={2.4} fill={C.pale} />
    {/* gueule béante */}
    <path d="M90 112C94 108 106 108 110 112C112 122 108 132 100 134C92 132 88 122 90 112Z" fill={C.ink} />
    <path d="M91 113L94 118L97 112L100 119L103 112L106 118L109 113C106 110 94 110 91 113ZM92 128L95 123L98 129L101 123L104 129L107 124L108 128C104 133 96 133 92 128Z" fill={C.hi} />
  </Plate>
)

export const ENEMY_ART_A = {
  squelette: painted('squelette'),
  'squelette-invoque': painted('squelette-invoque'),
  gobelin: painted('gobelin'),
  rat: Rat,
  cultiste: Cultiste,
  chevalier: Chevalier,
  gargouille: Gargouille,
  necromancien: painted('necromancien'),
  spectre: painted('spectre'),
  araignee: Araignee,
  goule: Goule,
} as const
