// Événements et nœuds de carte : objets de décor posés dans la brume, un accent rouge chacun.
import type { ArtComponent } from '../index'
import { C, Dots, Eye, Halo, Plate, Specks, blots, flame, shards } from './kit'

const f = (n: number) => n.toFixed(1)

/** Goutte : pointe en haut, ventre en (x, y). */
function drop(x: number, y: number, r: number): string {
  return `M${f(x)} ${f(y - r * 2.4)}C${f(x + r * 0.4)} ${f(y - r * 1.4)} ${f(x + r)} ${f(y - r * 0.8)} ${f(x + r)} ${f(y)}C${f(x + r)} ${f(y + r * 0.6)} ${f(x + r * 0.55)} ${f(y + r)} ${f(x)} ${f(y + r)}C${f(x - r * 0.55)} ${f(y + r)} ${f(x - r)} ${f(y + r * 0.6)} ${f(x - r)} ${f(y)}C${f(x - r)} ${f(y - r * 0.8)} ${f(x - r * 0.4)} ${f(y - r * 1.4)} ${f(x)} ${f(y - r * 2.4)}Z`
}

/** Spirale d'Archimède centrée en (cx, cy). */
function spiral(cx: number, cy: number, r: number, turns: number): string {
  const steps = Math.round(turns * 16)
  let d = `M${f(cx)} ${f(cy)}`
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const a = t * turns * Math.PI * 2
    const rr = r * t
    d += `L${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr * 1.12)}`
  }
  return d
}

const GROUND = 'M-6 188C30 180 70 186 100 183C130 180 170 186 206 182V206H-6Z'
const MIST = 'M-10 150C30 140 60 150 96 142C130 134 164 146 210 138V210H-10Z'

const Autel: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d="M46 130V70C46 38 72 18 100 18C128 18 154 38 154 70V130Z" fill={C.wash} />
        <path d={MIST} fill={C.wash} />
        <path d="M70 112C64 96 74 86 68 72C66 64 60 60 58 52C66 56 72 64 74 74C76 86 68 98 76 110Z" fill={C.pale} />
      </>
    }
    screen={<Dots d="M100 30A56 56 0 1 1 99.9 30Z" fill={C.pale} />}
    top={
      <>
        <path d={drop(100, 92, 5.4)} fill={C.accent} />
        <Specks d="M0 140H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* dalle et bloc */}
    <path d="M46 132H154V188H46Z" fill={C.ink} />
    <path d="M36 122H164L160 136H40Z" fill={C.mid} />
    <path d="M40 124H160" stroke={C.light} strokeWidth={2} />
    <path d="M60 146L70 156L60 166M140 146L130 156L140 166M100 144V176M88 160H112" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    {/* nappe */}
    <path d="M78 134H122L126 170L120 166L116 172L110 166L104 172L98 166L92 172L86 166L80 172L74 170Z" fill={C.pale} />
    {/* calice */}
    <path d="M86 102C86 114 92 118 100 118C108 118 114 114 114 102Z" fill={C.ink} />
    <path d="M97 118H103V124H97ZM90 124H110V128H90Z" fill={C.ink} />
    <path d="M89 104C90 110 94 114 99 115" stroke={C.light} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    {/* cierges */}
    <path d="M50 122V92H58V122ZM64 122V102H71V122ZM142 122V88H150V122ZM129 122V104H136V122Z" fill={C.pale} />
    <path d="M52 94V104M144 90V98" stroke={C.hi} strokeWidth={1.4} strokeLinecap="round" />
    <path d={flame(54, 91, 6, 11) + flame(67.5, 101, 5, 9) + flame(146, 87, 6, 12) + flame(132.5, 103, 5, 9)} fill={C.hi} />
    <path d={GROUND} fill={C.ink} />
  </Plate>
)

const Fontaine: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={100} r={74} />
        <path d={MIST} fill={C.pale} />
      </>
    }
    top={
      <>
        <path d={drop(100, 76, 3.6)} fill={C.accent} />
        <path d={shards(401, 12, 100, 100, 40, 70, 2.4)} fill={C.hi} />
        <Specks d="M0 120H200V200H0Z" fill={C.hi} />
      </>
    }
  >
    {/* jets et chutes d'eau */}
    <path d="M60 104C46 116 40 136 38 158L46 158C46 138 52 120 64 108ZM140 104C154 116 160 136 162 158L154 158C154 138 148 120 136 108Z" fill={C.pale} />
    <path d="M70 110C64 124 62 140 62 156M130 110C136 124 138 140 138 156" stroke={C.hi} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    {/* vasque haute et fût */}
    <path d="M90 164V112H110V164Z" fill={C.ink} />
    <path d="M86 130H114V136H86ZM86 150H114V156H86Z" fill={C.mid} />
    <path d="M58 102C58 94 142 94 142 102C138 118 62 118 58 102Z" fill={C.ink} />
    <path d="M62 100C80 96 120 96 138 100" stroke={C.light} strokeWidth={2} fill="none" strokeLinecap="round" />
    <path d="M95 96C95 84 105 84 105 96Z" fill={C.ink} />
    {/* bassin */}
    <path d="M16 160C16 148 184 148 184 160L176 190C140 198 60 198 24 190Z" fill={C.ink} />
    <path d="M24 158C24 152 176 152 176 158C176 164 24 164 24 158Z" fill={C.mid} />
    <path d="M44 158C54 156 64 156 72 158M120 157C132 155 144 155 154 158M86 160C94 159 104 159 112 160" stroke={C.hi} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    <path d="M24 166C60 174 140 174 176 166" stroke={C.light} strokeWidth={1.8} fill="none" />
    <path d="M40 176V188M70 180V192M130 180V192M160 176V188" stroke={C.mid} strokeWidth={2} />
  </Plate>
)

const Statue: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={90} r={70} />
        <Halo cx={100} cy={60} r={36} fill={C.pale} />
        <path d={MIST} fill={C.wash} />
      </>
    }
    top={
      <>
        <Eye x={106} y={62} r={4} />
        <Specks d="M0 130H200V200H0Z" fill={C.pale} />
        <path d={blots(411, 10, 40, 140, 120, 50, 1.6)} fill={C.ink} />
      </>
    }
  >
    {/* ailes repliées */}
    <path d="M86 84C64 70 54 46 58 14C72 32 80 52 90 70Z" fill={C.pale} />
    <path d="M114 84C136 70 146 46 142 14C128 32 120 52 110 70Z" fill={C.light} />
    <path d="M62 24C68 40 76 54 86 66M70 20C74 34 80 46 88 58" stroke={C.mid} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    {/* robe de pierre */}
    <path d="M68 154C70 122 76 98 86 82H114C124 98 130 122 132 154Z" fill={C.pale} />
    <path d="M104 84C114 100 120 124 122 154H132C130 122 124 98 114 82Z" fill={C.light} />
    <path d="M82 110C80 124 78 140 78 154M94 100C92 118 92 136 92 154M110 104C112 120 112 138 112 154" stroke={C.light} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    {/* capuche et visage dans l'ombre */}
    <path d="M84 84C80 62 88 42 100 40C112 42 120 62 116 84C110 92 90 92 84 84Z" fill={C.pale} />
    <path d="M90 76C90 62 94 54 100 54C106 54 110 62 110 76C106 82 94 82 90 76Z" fill={C.ink} />
    <path d="M108 46C114 56 118 70 116 84L110 86C112 72 112 58 108 46Z" fill={C.light} />
    {/* épée tenue pointe en bas */}
    <path d="M96 104H104L102 148H98Z" fill={C.hi} />
    <path d="M86 102H114V107H86Z" fill={C.ink} />
    <path d="M90 94C94 90 106 90 110 94C110 100 90 100 90 94Z" fill={C.light} />
    {/* fissures */}
    <path d="M118 120L112 130L116 140M76 132L82 140" stroke={C.ink} strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    {/* socle */}
    <path d="M50 152H150V162H50Z" fill={C.mid} />
    <path d="M56 162H144V192H56Z" fill={C.ink} />
    <path d="M64 172H136M64 182H136" stroke={C.mid} strokeWidth={1.6} />
    <path d={GROUND} fill={C.ink} />
  </Plate>
)

const Coffre: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={110} r={70} />
        <Halo cx={100} cy={112} r={34} fill={C.pale} />
        <path d={MIST} fill={C.wash} />
      </>
    }
    top={
      <>
        <Eye x={100} y={110} r={5.4} />
        <Specks d="M0 130H200V200H0Z" fill={C.pale} />
        <path d={shards(421, 10, 100, 110, 76, 96, 3.6)} fill={C.ink} />
      </>
    }
  >
    {/* couvercle entrouvert */}
    <path d="M34 100C36 64 164 60 166 96L164 104L36 108Z" fill={C.ink} />
    <path d="M56 104C56 78 58 70 62 66M144 100C144 76 142 68 138 64" stroke={C.light} strokeWidth={4} fill="none" />
    <path d="M46 84C70 72 130 70 154 80" stroke={C.mid} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* gueule du coffre */}
    <path d="M38 106L162 102L160 124L40 124Z" fill={C.ink} />
    <path d="M44 107L50 114L56 106L62 114L68 106L74 113L80 106M120 105L126 112L132 105L138 112L144 104L150 111L156 104" stroke={C.hi} strokeWidth={2} fill="none" strokeLinejoin="round" />
    <path d="M44 124L50 117L56 124L62 117L68 124M132 124L138 117L144 124L150 117L156 124" stroke={C.hi} strokeWidth={2} fill="none" strokeLinejoin="round" />
    {/* caisse */}
    <path d="M38 122H162V180C162 186 158 190 152 190H48C42 190 38 186 38 180Z" fill={C.ink} />
    <path d="M40 140H160M40 160H160" stroke={C.mid} strokeWidth={2} />
    <path d="M56 122V190M144 122V190" stroke={C.light} strokeWidth={5} />
    <path d="M90 128H110V150H90Z" fill={C.light} />
    <path d="M98 136H102V144H98Z" fill={C.ink} />
    {/* pièces répandues */}
    <path d="M20 192C20 188 32 188 32 192C32 196 20 196 20 192ZM30 186C30 182 42 182 42 186C42 190 30 190 30 186ZM164 190C164 186 176 186 176 190C176 194 164 194 164 190ZM172 196C172 192 184 192 184 196C184 200 172 200 172 196Z" fill={C.pale} />
    <path d="M-6 194C30 188 60 196 100 192C140 190 170 196 206 192V206H-6Z" fill={C.ink} />
  </Plate>
)

const Portail: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={100} r={78} />
        <path d={MIST} fill={C.wash} />
      </>
    }
    top={
      <>
        <Dots d="M66 196V94C66 70 82 54 100 54C118 54 134 70 134 94V196Z" fill={C.pale} />
        <Eye x={100} y={122} r={6.4} />
        <path d={shards(431, 16, 100, 122, 48, 86, 3)} fill={C.ink} />
        <Specks d="M0 140H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* vortex */}
    <path d="M64 196V92C64 68 80 52 100 52C120 52 136 68 136 92V196Z" fill={C.mid} />
    <path d={spiral(100, 122, 40, 4.2)} stroke={C.light} strokeWidth={3} fill="none" strokeLinecap="round" />
    {/* arche de pierres */}
    <path d="M38 198V90C38 50 66 24 100 24C134 24 162 50 162 90V198H136V92C136 68 120 52 100 52C80 52 64 68 64 92V198Z" fill={C.ink} />
    <path d="M38 110H64M38 140H64M38 170H64M136 110H162M136 140H162M136 170H162M46 62L68 76M154 62L132 76M86 26L90 52M114 26L110 52" stroke={C.mid} strokeWidth={2.2} />
    <path d="M42 90C42 54 68 30 100 28" stroke={C.light} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* menhirs */}
    <path d="M8 198L12 142L22 136L30 144L28 198ZM172 198L170 150L180 140L190 148L194 198Z" fill={C.light} />
    <path d={GROUND} fill={C.ink} />
  </Plate>
)

const BRICKS = [0, 1, 2]
  .map((row) => {
    const y = 152 + row * 12
    let d = `M50 ${y}C80 ${y + 6} 120 ${y + 6} 150 ${y}`
    for (let i = 0; i < 5; i++) {
      const x = 60 + i * 20 + (row % 2) * 10
      d += `M${x} ${y + 4}V${y + 12}`
    }
    return d
  })
  .join('')

const Puits: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={96} r={74} />
        <path d={MIST} fill={C.wash} />
      </>
    }
    top={
      <>
        <Eye x={100} y={141} r={4} />
        <Specks d="M0 130H200V200H0Z" fill={C.pale} />
        <path d={blots(441, 8, 30, 20, 140, 30, 1.4)} fill={C.ink} />
      </>
    }
  >
    {/* toit et montants */}
    <path d="M58 142V62M142 142V62" stroke={C.ink} strokeWidth={7} strokeLinecap="round" />
    <path d="M40 68L100 28L160 68L150 72L100 40L50 72Z" fill={C.ink} />
    <path d="M60 60L100 34L140 60L140 66L100 42L60 66Z" fill={C.mid} />
    <path d="M70 56L76 62M86 46L92 52M110 46L116 52M126 56L132 62" stroke={C.light} strokeWidth={1.6} strokeLinecap="round" />
    {/* treuil, corde, seau */}
    <path d="M56 80H146" stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
    <path d="M146 80L156 92L150 98" stroke={C.ink} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M100 82V104" stroke={C.ink} strokeWidth={1.6} />
    <path d="M90 104H110L106 124H94Z" fill={C.ink} />
    <path d="M91 110H109" stroke={C.light} strokeWidth={2} />
    {/* margelle */}
    <path d="M48 142C48 130 152 130 152 142V184C152 194 48 194 48 184Z" fill={C.ink} />
    <path d={BRICKS} stroke={C.mid} strokeWidth={1.8} fill="none" />
    <path d="M50 142C50 134 150 134 150 142C150 150 50 150 50 142Z" fill={C.light} />
    <path d="M58 142C58 137 142 137 142 142C142 147 58 147 58 142Z" fill={C.ink} />
    <path d={GROUND} fill={C.ink} />
  </Plate>
)

const Miroir: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={92} r={76} />
        <path d={MIST} fill={C.wash} />
      </>
    }
    screen={null}
    top={
      <>
        <Eye x={106} y={88} r={4.4} />
        <path d="M66 70L88 42M64 90L100 46M120 150L138 128" stroke={C.hi} strokeWidth={2.4} strokeLinecap="round" opacity={0.85} />
        <Specks d="M0 150H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* cadre ouvragé */}
    <path d="M100 12C140 12 160 50 160 96C160 142 140 174 100 174C60 174 40 142 40 96C40 50 60 12 100 12Z" fill={C.ink} />
    <path d="M84 14C84 4 92 0 100 0C108 0 116 4 116 14ZM38 80C28 80 26 92 34 96C26 100 28 112 38 112ZM162 80C172 80 174 92 166 96C174 100 172 112 162 112Z" fill={C.ink} />
    <path d="M100 18C134 18 152 52 152 96" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* glace */}
    <path d="M100 26C130 26 146 56 146 96C146 136 130 162 100 162C70 162 54 136 54 96C54 56 70 26 100 26Z" fill={C.pale} />
    {/* reflet : une silhouette absente du monde */}
    <path d="M70 160C72 134 80 116 90 108C84 94 86 76 100 70C114 76 116 94 110 108C120 116 128 134 130 160C120 164 80 164 70 160Z" fill={C.light} />
    <path d="M92 96C92 86 96 80 100 80C104 80 110 86 110 96C108 102 94 102 92 96Z" fill={C.ink} />
    {/* pied */}
    <path d="M88 172L74 198M112 172L126 198M100 174V198" stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
    <path d="M-6 196C30 190 60 198 100 194C140 192 170 198 206 194V206H-6Z" fill={C.ink} />
  </Plate>
)

const STONES = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  .map((i) => {
    const a = Math.PI * (0.05 + (i / 8) * 0.9)
    const x = 100 - Math.cos(a) * 66
    const y = 184 + Math.sin(a) * 8
    return `M${f(x - 9)} ${f(y)}C${f(x - 9)} ${f(y - 9)} ${f(x + 9)} ${f(y - 9)} ${f(x + 9)} ${f(y)}C${f(x + 9)} ${f(y + 5)} ${f(x - 9)} ${f(y + 5)} ${f(x - 9)} ${f(y)}Z`
  })
  .join('')

const FeuDeCamp: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={110} r={72} />
        <Halo cx={100} cy={120} r={44} fill={C.pale} />
        <path d="M100 70C90 56 96 42 90 28C88 20 82 14 82 6C90 12 96 22 98 32C100 44 96 56 104 68Z" fill={C.light} />
      </>
    }
    top={
      <>
        <path d={shards(451, 18, 100, 60, 10, 50, 2.6)} fill={C.pale} />
        <path d={blots(452, 10, 60, 20, 80, 60, 1.6)} fill={C.hi} />
        <Specks d="M0 150H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    <path d={GROUND} fill={C.ink} />
    {/* flammes */}
    <path d={flame(76, 172, 26, 56, -8) + flame(124, 172, 24, 52, 8)} fill={C.mid} />
    <path d={flame(100, 174, 56, 108, -4)} fill={C.light} />
    <path d={flame(100, 172, 36, 76, 4)} fill={C.pale} />
    <path d={flame(100, 170, 18, 40, -2)} fill={C.hi} />
    {/* braises */}
    <path d="M78 172C80 164 120 164 122 172C120 178 80 178 78 172Z" fill={C.accent} />
    {/* bûches croisées */}
    <path d="M48 166L152 182L148 192L44 176Z" fill={C.ink} />
    <path d="M52 186L150 164L154 174L56 196Z" fill={C.ink} />
    <path d="M44 171C44 166 50 166 50 171C50 176 44 176 44 171ZM150 169C150 164 156 164 156 169C156 174 150 174 150 169Z" fill={C.light} />
    {/* cercle de pierres */}
    <path d={STONES} fill={C.mid} />
  </Plate>
)

const Marchand: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={100} r={72} />
        <Halo cx={100} cy={90} r={36} fill={C.pale} />
      </>
    }
    top={
      <>
        <Eye x={92} y={92} r={4.2} a={12} />
        <Eye x={108} y={92} r={4.2} a={-12} />
        <Specks d="M0 150H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* poteaux */}
    <path d="M16 40V204M184 40V204" stroke={C.ink} strokeWidth={6} strokeLinecap="round" />
    {/* marchand encapuchonné */}
    <path d="M52 154C54 122 72 104 100 100C128 104 146 122 148 154Z" fill={C.ink} />
    <path d="M74 104C70 80 82 62 100 60C118 62 130 80 126 104C120 114 80 114 74 104Z" fill={C.ink} />
    <path d="M82 94C82 80 90 72 100 72C110 72 118 80 118 94C116 104 84 104 82 94Z" fill={C.mid} />
    <path d="M86 95C86 84 92 78 100 78C108 78 114 84 114 95C112 102 88 102 86 95Z" fill={C.ink} />
    <path d="M100 60C108 52 118 48 128 50C120 54 114 58 112 64Z" fill={C.ink} />
    {/* auvent festonné */}
    <path d="M6 30H194V58C188 66 178 66 172 58C166 66 156 66 150 58C144 66 134 66 128 58C122 66 112 66 106 58C100 66 90 66 84 58C78 66 68 66 62 58C56 66 46 66 40 58C34 66 24 66 18 58C14 62 10 62 6 58Z" fill={C.ink} />
    <path d="M28 30V60M50 30V60M72 30V60M94 30V60M116 30V60M138 30V60M160 30V60M182 30V60" stroke={C.mid} strokeWidth={8} />
    {/* lanterne */}
    <path d="M150 62V72" stroke={C.ink} strokeWidth={1.6} />
    <path d="M142 74H158L156 96H144Z" fill={C.ink} />
    <path d="M146 78H154L153 92H147Z" fill={C.hi} />
    {/* étal */}
    <path d="M10 150H190V204H10Z" fill={C.ink} />
    <path d="M10 150H190V156H10Z" fill={C.light} />
    <path d="M10 172H190M10 188H190" stroke={C.mid} strokeWidth={1.8} />
    {/* mains posées */}
    <path d="M86 150C86 144 96 144 96 150ZM104 150C104 144 114 144 114 150Z" fill={C.pale} />
    {/* marchandises */}
    <path d="M30 150V134C26 130 26 124 32 122V114H38V122C44 124 44 130 40 134V150Z" fill={C.light} />
    <path d="M48 150C44 142 46 132 56 130L60 124L66 130C74 134 74 144 70 150Z" fill={C.mid} />
    <path d="M140 150C138 142 142 136 148 134V126H154V134C160 136 164 142 162 150Z" fill={C.pale} />
    <path d="M168 150V138H180V150ZM170 138V132H178V138Z" fill={C.light} />
    <path d="M30 128H40M150 140H160" stroke={C.ink} strokeWidth={1.4} />
  </Plate>
)

export const EVENT_ART = {
  autel: Autel,
  fontaine: Fontaine,
  statue: Statue,
  coffre: Coffre,
  portail: Portail,
  puits: Puits,
  miroir: Miroir,
  'feu-de-camp': FeuDeCamp,
  marchand: Marchand,
} as const
