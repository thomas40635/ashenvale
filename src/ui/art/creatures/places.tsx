// Lieux : paysages en vignette, horizon bas, brume, trois plans de profondeur.
import type { ArtComponent } from '../index'
import { C, Dots, Eye, Glint, Plate, Specks, blots, flame, lcg, shards } from './kit'

const f = (n: number) => n.toFixed(1)

/** Sapin en étages dentelés, pied en (x, base). */
function pine(x: number, base: number, h: number, w: number): string {
  const p = (dx: number, dy: number) => `${f(x + dx * w)} ${f(base - dy * h)}`
  return (
    `M${p(0, 1)}L${p(0.18, 0.74)}L${p(0.08, 0.75)}L${p(0.34, 0.46)}L${p(0.14, 0.47)}L${p(0.5, 0.12)}L${p(0.06, 0.13)}` +
    `L${p(0.06, 0)}L${p(-0.06, 0)}L${p(-0.06, 0.13)}L${p(-0.5, 0.12)}L${p(-0.14, 0.47)}L${p(-0.34, 0.46)}L${p(-0.08, 0.75)}L${p(-0.18, 0.74)}Z`
  )
}

function pines(seed: number, n: number, x0: number, x1: number, base: number, h: number, w: number): string {
  const rnd = lcg(seed)
  let d = ''
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + rnd() * 0.8)) / n
    const k = 0.6 + rnd() * 0.6
    d += pine(x, base + rnd() * 6, h * k, w * k)
  }
  return d
}

/** Stèle arrondie, pied en (x, base), légèrement penchée. */
function stele(x: number, base: number, w: number, h: number, tilt = 0): string {
  const l = x - w / 2 + tilt
  const r = x + w / 2 + tilt
  return `M${f(x - w / 2)} ${f(base)}L${f(l)} ${f(base - h + w / 2)}C${f(l)} ${f(base - h - w * 0.1)} ${f(r)} ${f(base - h - w * 0.1)} ${f(r)} ${f(base - h + w / 2)}L${f(x + w / 2)} ${f(base)}Z`
}

function cross(x: number, base: number, h: number, t = 0): string {
  const w = h * 0.16
  return `M${f(x - w / 2)} ${f(base)}L${f(x - w / 2 + t)} ${f(base - h)}H${f(x + w / 2 + t)}L${f(x + w / 2)} ${f(base)}Z` +
    `M${f(x - h * 0.32 + t * 0.8)} ${f(base - h * 0.72)}H${f(x + h * 0.32 + t * 0.8)}V${f(base - h * 0.72 + w)}H${f(x - h * 0.32 + t * 0.8)}Z`
}

const SKY_MIST = 'M-10 96C30 84 60 92 96 82C130 72 164 86 210 76V140H-10Z'

const Foret: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d={SKY_MIST} fill={C.wash} />
        <path d={pines(301, 12, -10, 210, 140, 46, 22)} fill={C.pale} />
        <path d="M-10 130C40 120 80 134 120 126C150 120 180 128 210 122V160H-10Z" fill={C.wash} />
      </>
    }
    top={
      <>
        <Glint x={95} y={156} r={2.6} />
        <Glint x={105} y={156} r={2.6} />
        <Specks d="M0 150H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    <path d={pines(302, 7, 10, 190, 166, 70, 32)} fill={C.light} />
    <path d="M-10 160C30 150 70 162 110 154C150 148 180 158 210 152V176H-10Z" fill={C.pale} opacity={0.6} />
    {/* grands sapins du premier plan */}
    <path d={pine(14, 206, 196, 70) + pine(186, 206, 180, 64) + pine(52, 200, 120, 46)} fill={C.ink} />
    <path d="M-10 186C30 176 70 184 100 178C130 174 170 182 210 176V210H-10Z" fill={C.ink} />
    <path d="M70 182L74 172L78 182M120 180L122 170L126 180M150 182L154 174L156 182" stroke={C.ink} strokeWidth={2} fill="none" />
  </Plate>
)

const Ruines: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d={SKY_MIST} fill={C.wash} />
        <path d="M14 140V96H22V140ZM34 140V104H42V140ZM14 96C14 80 42 80 42 96L38 96C38 86 18 86 18 96Z" fill={C.pale} />
        <path d="M156 140V90H164V140ZM176 140V100H184V140Z" fill={C.pale} />
        <path d="M-10 132C40 124 80 136 120 128C150 122 180 130 210 124V160H-10Z" fill={C.wash} />
      </>
    }
    screen={<Dots d="M0 0H200V90C150 80 50 80 0 90Z" fill={C.pale} />}
    top={
      <>
        <Specks d="M0 150H200V200H0Z" fill={C.pale} />
        <path d={shards(311, 10, 100, 170, 40, 90, 3)} fill={C.ink} />
      </>
    }
  >
    {/* soleil bas */}
    <path d="M100 118C100 96 140 96 140 118C140 130 100 130 100 118Z" fill={C.accent} />
    <path d="M86 122C110 116 136 124 160 118V128H86Z" fill={C.wash} />
    {/* arche brisée */}
    <path d="M60 180V92C60 58 84 40 110 40C126 40 140 46 150 58L142 66L148 74L140 80L144 92V180H128V96C128 80 120 72 106 72C90 72 78 82 78 98V180Z" fill={C.ink} />
    <path d="M60 92C60 60 82 44 106 42" stroke={C.light} strokeWidth={2} fill="none" strokeLinecap="round" />
    <path d="M64 110H76M64 134H76M64 158H76M130 116H142M130 142H142" stroke={C.mid} strokeWidth={2} />
    {/* colonnes */}
    <path d="M20 180V126L18 120H40L38 126V180Z" fill={C.mid} />
    <path d="M22 126V180M30 126V180" stroke={C.light} strokeWidth={1.4} />
    <path d="M162 180V140L166 132L172 138L178 130L182 140V180Z" fill={C.mid} />
    {/* éboulis */}
    <path d="M-6 206C20 184 50 178 80 182C110 178 150 182 180 176C192 174 200 178 206 182V206Z" fill={C.ink} />
    <path d="M40 180L52 168L66 172L62 184ZM118 178L128 166L142 170L138 180ZM150 178L160 172L170 176L166 184Z" fill={C.ink} />
    <path d="M44 176L52 170M124 174L130 168" stroke={C.light} strokeWidth={1.4} strokeLinecap="round" />
  </Plate>
)

/** Dos de livres sur cinq rayonnages, côté gauche (x croissant depuis le bord) ou droit (miroir). */
function books(right: boolean): string {
  let d = ''
  for (let row = 0; row < 5; row++) {
    const y = 30 + row * 34
    for (let i = 0; i < 6; i++) {
      const x0 = 4 + i * 8 + (row % 2) * 2
      const x = right ? 200 - x0 - 6 : x0
      const h = 18 + ((i * 7 + row * 3) % 9)
      d += `M${x} ${y + 26}V${y + 26 - h}H${x + 6}V${y + 26}Z`
    }
  }
  return d
}

const Bibliotheque: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d="M70 160V70C70 46 84 32 100 32C116 32 130 46 130 70V160Z" fill={C.wash} />
        <path d="M80 150V74C80 56 90 44 100 44C110 44 120 56 120 74V150Z" fill={C.pale} />
        <path d="M100 44V150M80 96H120" stroke={C.wash} strokeWidth={3} />
      </>
    }
    screen={<Dots d="M0 160H200V200H0Z" fill={C.light} fade />}
    top={
      <>
        <Eye x={112} y={110} r={5.2} />
        <Specks d="M40 60H160V160H40Z" fill={C.pale} />
      </>
    }
  >
    {/* étagères */}
    <path d="M-4 -4H58L64 0V200H-4Z" fill={C.ink} />
    <path d="M204 -4H142L136 0V200H204Z" fill={C.ink} />
    <path d={books(false) + books(true)} fill={C.mid} />
    <path d="M0 56H58M0 90H58M0 124H58M0 158H58M142 56H200M142 90H200M142 124H200M142 158H200" stroke={C.light} strokeWidth={2.2} />
    {/* sol */}
    <path d="M-4 176L64 160H136L204 176V204H-4Z" fill={C.ink} />
    <path d="M100 160V204M80 160L60 204M120 160L140 204" stroke={C.mid} strokeWidth={1.4} />
    {/* vrilles */}
    <path d="M78 116C66 108 62 96 70 88C76 84 82 90 78 96M122 118C136 110 140 96 132 86C126 82 120 88 124 94M92 130C86 142 76 148 66 146M110 130C116 144 128 150 138 148" stroke={C.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
    {/* livre ouvert qui flotte */}
    <path d="M70 108C82 100 94 100 100 106C106 100 118 100 130 108L130 132C118 126 106 126 100 132C94 126 82 126 70 132Z" fill={C.ink} />
    <path d="M74 109C84 103 94 104 98 108L98 128C92 124 82 124 74 128Z" fill={C.hi} />
    <path d="M102 108C106 104 116 103 126 109L126 128C118 124 108 124 102 128Z" fill={C.hi} />
    <path d="M78 112C84 110 90 110 94 112M78 117C84 115 90 115 94 117M78 122C84 120 90 120 94 122" stroke={C.light} strokeWidth={1.2} fill="none" />
    {/* bougies */}
    <path d="M32 160V146H38V160ZM164 160V140H170V160Z" fill={C.pale} />
    <path d={flame(35, 145, 5, 9) + flame(167, 139, 5, 9)} fill={C.hi} />
  </Plate>
)

const Volcan: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d="M100 86C84 72 72 56 78 40C82 28 96 24 104 30C108 16 124 10 136 18C150 10 168 18 168 34C182 36 190 50 182 62C176 72 160 74 150 68C140 80 120 84 108 82Z" fill={C.light} />
        <path d="M60 50C50 40 54 26 66 24C72 14 86 14 92 24C90 34 82 42 72 44C68 50 64 52 60 50Z" fill={C.pale} />
        <path d="M-10 150L30 116L54 132L80 112L100 130H-10Z" fill={C.pale} />
        <path d="M120 140L150 110L176 124L200 106L210 140Z" fill={C.pale} />
      </>
    }
    top={
      <>
        <path d={shards(321, 16, 100, 70, 20, 70, 2.6)} fill={C.ink} />
        <path d={blots(322, 14, 30, 10, 140, 60, 1.6)} fill={C.ink} />
        <Specks d="M0 140H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* cône */}
    <path d="M-6 200L64 98C74 88 84 84 92 86L100 92L108 86C116 84 126 88 136 98L206 200Z" fill={C.ink} />
    <path d="M70 104L44 160M130 104L160 166M84 96L74 140M118 96L130 136" stroke={C.mid} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <path d="M64 100C72 92 80 88 88 88" stroke={C.light} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* coulée */}
    <path d="M96 90C98 104 92 116 96 128C100 140 92 152 96 166C98 176 94 186 96 196L100 196C100 186 104 176 102 166C100 152 108 140 104 128C100 116 106 104 104 90Z" fill={C.accent} />
    <path d="M90 92C94 88 106 88 110 92C106 96 94 96 90 92Z" fill={C.accent} />
    {/* roches du premier plan */}
    <path d="M-6 206V180C10 172 26 176 40 184C56 176 70 180 80 190C90 186 110 186 120 190C132 180 150 176 164 184C178 176 194 176 206 182V206Z" fill={C.ink} />
  </Plate>
)

const Caverne: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d="M-10 160C30 150 70 162 110 154C150 148 180 158 210 152V210H-10Z" fill={C.wash} />
      </>
    }
    screen={null}
    top={
      <>
        <Eye x={92} y={118} r={4.6} a={10} />
        <Eye x={110} y={118} r={4.6} a={-10} />
        <Specks d="M0 150H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* paroi rocheuse */}
    <path d="M-6 -6H206V206H150C152 170 150 140 144 116C136 82 120 62 100 62C80 62 64 82 56 116C50 140 48 170 50 206H-6Z" fill={C.mid} />
    <path d="M20 30C40 22 60 26 76 20M120 22C140 28 160 20 184 28M10 80C24 72 34 76 44 70M160 76C172 70 184 74 196 68M14 130C24 124 32 128 40 122M166 128C176 124 184 128 194 122" stroke={C.light} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <path d="M30 50L40 44L50 52M150 52L160 44L172 50M24 104L34 98M168 102L178 96" stroke={C.ink} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* bouche d'ombre */}
    <path d="M50 206C48 170 50 140 56 116C64 82 80 62 100 62C120 62 136 82 144 116C150 140 152 170 150 206Z" fill={C.ink} />
    <path d="M56 160C56 136 60 116 66 100C72 84 84 72 98 70" stroke={C.light} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    {/* stalactites */}
    <path d="M62 100L70 132L78 92ZM82 76L90 110L98 68ZM102 68L110 116L118 74ZM122 82L128 118L138 100Z" fill={C.mid} />
    {/* sol et pierres */}
    <path d="M-6 196C30 186 60 192 100 188C140 184 170 190 206 186V206H-6Z" fill={C.ink} />
    <path d="M20 190C24 182 36 182 40 190ZM156 188C160 180 172 180 176 188Z" fill={C.light} />
  </Plate>
)

/** Arbre mort aux branches tordues, en traits d'épaisseur décroissante. */
const DEAD_TRUNK = 'M36 204C38 170 32 140 40 110C44 94 40 80 34 66'
const DEAD_BRANCHES = 'M40 112C54 100 70 96 84 84M38 90C26 80 18 70 14 54M36 74C44 60 56 52 62 36M60 100C66 86 64 74 70 62'
const DEAD_TWIGS = 'M84 84C92 80 98 72 100 62M84 84L96 88M14 54C10 46 12 38 6 30M14 54L4 58M62 36C60 26 66 18 64 8M62 36L72 30M70 62L78 54M34 66C30 54 34 44 30 34'

const Marais: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d={SKY_MIST} fill={C.wash} />
        <path d="M150 140C150 120 146 104 152 90M152 108C160 100 166 96 172 88M150 118C142 110 136 106 130 98" stroke={C.pale} strokeWidth={3} fill="none" strokeLinecap="round" />
        <path d="M-10 136C40 128 80 140 120 132C150 126 180 134 210 128V160H-10Z" fill={C.wash} />
      </>
    }
    screen={null}
    top={
      <>
        <path d={flame(128, 128, 7, 14, 1)} fill={C.accent} />
        <ellipse cx={128} cy={127} rx={8} ry={6} fill={C.accent} opacity={0.22} />
        <path d="M124 168H132M125 172H131" stroke={C.accent} strokeWidth={1.4} opacity={0.6} strokeLinecap="round" />
        <Specks d="M0 140H200V200H0Z" fill={C.hi} />
      </>
    }
  >
    {/* eau */}
    <path d="M-6 150C40 146 160 146 206 150V206H-6Z" fill={C.light} />
    <path d="M10 160H60M90 164H150M30 174H80M120 178H190M6 188H54M100 192H160" stroke={C.pale} strokeWidth={1.6} strokeLinecap="round" />
    <path d="M40 152C42 166 36 180 40 196" stroke={C.mid} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.6} />
    {/* arbre mort */}
    <path d={DEAD_TRUNK} stroke={C.ink} strokeWidth={10} fill="none" strokeLinecap="round" />
    <path d={DEAD_BRANCHES} stroke={C.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
    <path d={DEAD_TWIGS} stroke={C.ink} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    <path d="M24 150C30 144 44 144 52 152" stroke={C.ink} strokeWidth={6} fill="none" strokeLinecap="round" />
    {/* roseaux */}
    <path d="M150 200C148 180 152 160 148 140M160 200C160 184 164 170 162 152M172 200C174 186 170 172 176 158M184 200C182 190 186 178 184 166M100 200C98 188 102 176 98 166M110 200C112 190 108 180 112 170" stroke={C.ink} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M146 140C146 132 150 130 150 138V150H146ZM160 152C160 144 164 142 164 150V162H160ZM174 158C174 150 178 148 178 156V168H174ZM96 166C96 160 100 158 100 164V174H96Z" fill={C.ink} />
    <path d="M-6 196C40 190 70 198 110 194C150 190 180 196 206 192V206H-6Z" fill={C.ink} />
  </Plate>
)

const Cimetiere: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d="M136 52C136 34 150 20 168 20C186 20 200 34 200 52C200 70 186 84 168 84C150 84 136 70 136 52Z" fill={C.pale} />
        <path d="M120 62C140 54 160 60 180 54C190 52 200 54 210 52V64C190 68 170 64 150 70C140 72 130 70 120 72Z" fill={C.wash} />
        <path d="M-10 120C30 110 70 120 110 112C150 106 180 114 210 108V160H-10Z" fill={C.wash} />
        <path d={stele(30, 128, 12, 18) + cross(60, 126, 18) + stele(132, 124, 10, 14)} fill={C.pale} />
      </>
    }
    top={
      <>
        <Eye x={73} y={98} r={3} glow={false} />
        <Specks d="M0 140H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* arbre mort à droite */}
    <path d="M176 204C174 170 180 140 170 114C166 100 170 86 178 74" stroke={C.ink} strokeWidth={9} fill="none" strokeLinecap="round" />
    <path d="M170 116C156 104 140 100 128 88M174 92C186 82 192 72 196 56M178 76C172 62 162 54 156 40" stroke={C.ink} strokeWidth={4.4} fill="none" strokeLinecap="round" />
    <path d="M128 88C120 84 114 76 112 66M128 88L116 92M156 40C158 30 152 22 154 12M156 40L146 34M196 56L204 50" stroke={C.ink} strokeWidth={2} fill="none" strokeLinecap="round" />
    {/* tombes */}
    <path d={stele(46, 166, 18, 26, -2) + cross(110, 160, 30, 2) + stele(146, 164, 16, 20, 2)} fill={C.light} />
    <path d={stele(80, 184, 34, 64, -3)} fill={C.ink} />
    <path d="M70 140H90M72 150H88" stroke={C.mid} strokeWidth={2} strokeLinecap="round" />
    {/* corbeau sur la stèle */}
    <path d="M66 104C66 96 72 91 78 91C84 91 88 95 88 100C96 102 104 108 116 121C104 118 96 118 90 118C84 120 76 120 70 116C66 112 66 108 66 104Z" fill={C.ink} />
    <path d="M67 97L53 101L67 104Z" fill={C.ink} />
    <path d="M78 104C88 104 98 110 108 119C96 116 86 114 80 112Z" fill={C.mid} />
    <path d="M78 117L76 124M84 117L85 124" stroke={C.ink} strokeWidth={2} strokeLinecap="round" />
    {/* sol et grille */}
    <path d="M-6 184C30 176 70 186 110 180C150 176 180 182 206 178V206H-6Z" fill={C.ink} />
    <path d="M8 200V160M22 200V160M36 200V160M164 200V164M178 200V164M192 200V164M2 172H42M158 176H198" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />
    <path d="M8 160L5 166H11ZM22 160L19 166H25ZM36 160L33 166H39ZM164 164L161 170H167ZM178 164L175 170H181ZM192 164L189 170H195Z" fill={C.ink} />
  </Plate>
)

const Citadelle: ArtComponent = () => (
  <Plate
    back={
      <>
        <path d="M-10 130L30 96L60 116L90 90L120 110L150 86L180 108L210 96V150H-10Z" fill={C.pale} />
        <path d="M-10 140C40 130 80 142 120 134C150 128 180 136 210 130V170H-10Z" fill={C.wash} />
      </>
    }
    screen={<Dots d="M0 0H200V80C150 70 50 70 0 80Z" fill={C.pale} />}
    top={
      <>
        <path d="M95 90H101V100H95Z" fill={C.accent} />
        <ellipse cx={98} cy={95} rx={8} ry={8} fill={C.accent} opacity={0.22} />
        <path d={blots(331, 6, 30, 20, 140, 40, 1.4)} fill={C.ink} />
        <Specks d="M0 150H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* piton rocheux */}
    <path d="M40 206C46 180 54 160 64 146C70 136 74 128 80 124H124C132 132 136 140 142 150C152 166 158 186 162 206Z" fill={C.ink} />
    <path d="M70 150L60 180M90 140L84 170M126 142L138 178M112 150L116 180" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {/* château */}
    <path d="M66 128V96H74V88H80V96H86V128Z" fill={C.ink} />
    <path d="M114 128V100H120V92H126V100H132V128Z" fill={C.ink} />
    <path d="M84 128V70H112V128Z" fill={C.ink} />
    <path d="M88 70L98 18L108 70Z" fill={C.ink} />
    <path d="M64 96L70 72L76 96ZM112 100L123 74L134 100Z" fill={C.ink} />
    <path d="M84 70H88V64H92V70H96V64H100V70H104V64H108V70H112V74H84Z" fill={C.ink} />
    <path d="M98 22V68" stroke={C.light} strokeWidth={1.4} />
    <path d="M70 108H74V114H70ZM120 110H124V116H120ZM104 110H108V118H104Z" fill={C.mid} />
    {/* sentier */}
    <path d="M100 206C110 194 92 184 104 172C112 164 100 156 106 146" stroke={C.light} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeDasharray="5 4" />
    <path d="M-6 196C30 188 60 194 100 190C140 186 170 192 206 188V206H-6Z" fill={C.ink} />
  </Plate>
)

export const PLACE_ART = {
  foret: Foret,
  ruines: Ruines,
  bibliotheque: Bibliotheque,
  volcan: Volcan,
  caverne: Caverne,
  marais: Marais,
  cimetiere: Cimetiere,
  citadelle: Citadelle,
} as const
