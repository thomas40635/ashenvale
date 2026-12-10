// Pouvoirs des héros : une illustration par pouvoir, dans le cadre de sa carte (PowerButton). Chacune reprend l'idée
// de son glyphe (power-<id>) au trait des cartes : deux gouttes qui bouillent, écu lancé, dague et son double, trois
// gouttes reliées, flèche qui revient, cible sur un crâne, orbe et ondes, losange dans un anneau.
import type { ArtComponent } from '../index'
import { Dagger } from './armes'
import { Dots, Halo, Ink, Specks, WASH } from './kit'
import { C, drop, r1, shards } from './paths'

/** Arc de cercle effilé (fin au départ, large à l'arrivée), sens horaire, angles en degrés. */
function taperedArc(cx: number, cy: number, r: number, from: number, to: number, w0: number, w1: number) {
  const n = 48
  const outer: string[] = []
  const inner: string[] = []
  for (let i = 0; i <= n; i++) {
    const k = i / n
    const a = ((from + (to - from) * k) * Math.PI) / 180
    const w = w0 + (w1 - w0) * k
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    outer.push(`${r1(cx + ca * (r + w / 2))} ${r1(cy + sa * (r + w / 2))}`)
    inner.unshift(`${r1(cx + ca * (r - w / 2))} ${r1(cy + sa * (r - w / 2))}`)
  }
  return `M${outer.join('L')}L${inner.join('L')}Z`
}

/** Point d'un cercle, angle en degrés. */
function onCircle(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180
  return [r1(cx + Math.cos(a) * r), r1(cy + Math.sin(a) * r)]
}

// Sang bouillant (Sentinelle) : la goutte de sang qui bout sur les flammes de la Rage, bulles et vapeur, et sa
// petite sœur au trait (le glyphe : deux gouttes, l'une pleine, l'autre au trait).
export const PouvoirSangBouillant: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={84} ry={80} />
      <path d="M30 186C34 160 52 150 50 128C62 140 66 152 64 164C72 148 74 132 70 112C86 128 92 146 88 166C96 150 100 136 98 116C114 132 118 150 112 168C120 156 124 144 122 128C136 144 140 164 134 186Z" fill={C.pale} opacity="0.7" />
    </Ink>
    <Ink>
      <path d="M44 186C48 174 46 164 52 154C56 164 58 170 62 174C64 162 68 152 76 144C78 156 80 164 84 170C88 160 92 152 98 142C104 152 108 160 112 170C116 164 118 156 120 144C128 152 132 162 134 174C138 170 140 164 144 154C150 164 148 174 152 186Z" fill={C.ink} />
      <path d="M66 182C68 176 70 170 74 166C76 172 78 176 80 180M118 182C120 176 124 172 128 168C128 174 130 178 132 182" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" />
      <path d={drop(100, 34, 120)} fill={C.ink} />
      <path d={drop(100, 44, 104)} fill={C.accent} />
      <path d="M74 112C74 92 82 76 92 62C88 80 86 94 86 114Z" fill={C.hi} opacity="0.85" />
      <circle cx="82" cy="126" r="2.6" fill={C.hi} />
      <circle cx="112" cy="104" r="5" fill="none" stroke={C.ink} strokeWidth="2.2" />
      <circle cx="98" cy="88" r="3.6" fill="none" stroke={C.ink} strokeWidth="2" />
      <circle cx="116" cy="130" r="3" fill="none" stroke={C.ink} strokeWidth="1.8" />
      <circle cx="104" cy="70" r="2.4" fill={C.ink} />
      <circle cx="88" cy="22" r="4" fill="none" stroke={C.ink} strokeWidth="2.2" />
      <circle cx="112" cy="14" r="2.6" fill={C.ink} />
      <path d="M68 52C60 42 70 34 64 22M134 58C142 48 132 40 138 28" fill="none" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
      <path d={drop(154, 60, 40)} fill="none" stroke={C.ink} strokeWidth="3.2" strokeLinejoin="round" />
      <path d={drop(154, 70, 26)} fill={C.mid} />
      <path d={shards([[30, 60, -60, 8, 1.4], [176, 112, 60, 7, 1.2], [36, 112, -80, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[170, 30, 45, 6], [24, 150, 20, 6], [180, 150, -20, 6]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} opacity={0.5} />
  </g>
)

// Charge (Sentinelle) : l'écu lancé à toute vitesse, traits de vitesse et poussière derrière lui, éclat d'impact
// devant (le glyphe : écu et traits de vitesse).
export const PouvoirCharge: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={110} cy={100} rx={84} ry={78} />
      <path d="M8 150C20 132 40 128 56 136C48 120 62 108 76 116C84 104 102 108 104 122C92 140 40 164 8 150Z" fill={C.pale} />
    </Ink>
    <Ink>
      <path d="M12 64H58M4 92H46M10 120H52M22 148H60" stroke={C.ink} strokeWidth="5.4" strokeLinecap="round" />
      <path d="M30 78H62M24 106H58M34 134H64" stroke={C.light} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M170 56L177 84L196 76L184 96L198 112L178 110L174 136L164 114L148 124L156 100L142 88L164 86Z" fill={C.ink} />
      <path d="M170 66L175 88L189 82L180 97L190 108L176 106L173 124L166 108L154 115L160 99L150 91L166 90Z" fill={C.accent} />
      <g transform="translate(112 102) rotate(12) scale(0.84) translate(-100 -100)">
        <path d="M100 28C120 36 142 38 162 32C166 84 156 130 100 174C44 130 34 84 38 32C58 38 80 36 100 28Z" fill={C.ink} />
        <path d="M100 40C118 47 138 49 152 45C154 86 145 122 100 160C55 122 46 86 48 45C62 49 82 47 100 40Z" fill={C.light} />
        <path d="M100 40C118 47 138 49 152 45C154 86 145 122 100 160Z" fill={C.mid} />
        <circle cx="100" cy="88" r="22" fill={C.ink} />
        <circle cx="100" cy="88" r="16" fill={C.pale} />
        <circle cx="100" cy="88" r="7" fill={C.ink} />
        <circle cx="96" cy="84" r="2" fill={C.hi} />
        <path d="M100 112L100 152M60 64L140 64" stroke={C.ink} strokeWidth="3" />
        <circle cx="58" cy="52" r="3" fill={C.ink} />
        <circle cx="142" cy="52" r="3" fill={C.ink} />
        <path d="M52 50C66 54 84 52 100 46" fill="none" stroke={C.hi} strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <path d={shards([[150, 30, 45, 8, 1.4], [186, 140, -45, 7, 1.2], [140, 176, 60, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[70, 186, 10, 7], [40, 40, -20, 6], [176, 186, -15, 6]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} flip opacity={0.5} />
  </g>
)

// Lame fantôme (Ombre) : la dague, et derrière elle son double spectral qui frappe aussi, en traînée de brume
// (le glyphe : la dague doublée).
const DAGGER_SHAPE =
  'M100 26C105 40 109 50 107 60C105 69 110 77 110 87C110 97 106 103 109 112L91 112C94 103 90 97 90 87C90 77 95 69 93 60C91 50 95 40 100 26Z' +
  'M75 115C79 109 90 112 100 112C110 112 121 109 125 115C126 119 121 120 117 118C111 117 104 118 100 119C96 118 89 117 83 118C79 120 74 119 75 115Z' +
  'M95.5 118L104.5 118L103.5 141L96.5 141Z M93 147A7 7 0 1 0 107 147A7 7 0 1 0 93 147Z'
const GHOST = 'translate(76 104) rotate(-10) scale(1.3) translate(-100 -88)'
const BLADE = 'translate(116 98) rotate(22) scale(1.3) translate(-100 -88)'

export const PouvoirLameFantome: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={84} ry={82} />
      <path d={DAGGER_SHAPE} fill={C.light} transform={GHOST} />
      <path d="M22 176C30 156 40 144 54 136C48 152 42 164 40 184Z M44 190C50 172 60 162 74 158C68 170 64 180 62 192Z" fill={C.pale} opacity="0.7" />
    </Ink>
    <Ink>
      <path d={DAGGER_SHAPE} fill="none" stroke={C.hi} strokeWidth="1.4" strokeDasharray="5 4" transform={GHOST} />
      <path d="M30 168C40 152 46 138 44 122M18 150C24 136 26 124 24 110M52 184C58 172 62 162 60 150" fill="none" stroke={C.pale} strokeWidth="2.4" strokeLinecap="round" />
      <g transform={BLADE}>
        <Dagger />
      </g>
      <path d="M150 128C153 116 156 114 168 112C156 110 153 108 150 96C147 108 144 110 132 112C144 114 147 116 150 128Z" fill={C.accent} />
      <path d={shards([[170, 40, 45, 9, 1.4], [164, 160, -45, 7, 1.2], [60, 24, -30, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[176, 186, -15, 7], [140, 190, 10, 6], [188, 84, 70, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} opacity={0.5} />
  </g>
)

// Contagion (Ombre) : trois gouttes de poison reliées par des veines, le mal qui passe de l'une aux autres, spores
// autour (le glyphe : trois gouttes reliées).
export const PouvoirContagion: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={104} rx={84} ry={80} />
      <ellipse cx="100" cy="182" rx="76" ry="10" fill={C.light} opacity="0.6" />
    </Ink>
    <Ink>
      <path d="M100 92C92 112 78 120 62 132M100 92C108 112 122 120 138 132M66 156C84 166 116 166 134 156" fill="none" stroke={C.ink} strokeWidth="5" strokeLinecap="round" />
      <path d="M82 116C76 112 72 114 68 110M118 116C124 112 128 114 132 110M100 162C100 170 104 174 102 180" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" />
      <path d={drop(100, 18, 82)} fill={C.ink} />
      <path d={drop(100, 27, 70)} fill={C.accent} />
      <path d="M86 70C86 58 90 48 96 40C94 52 92 62 92 72Z" fill={C.hi} />
      <path d={drop(56, 94, 76)} fill={C.ink} />
      <path d={drop(56, 103, 64)} fill={C.light} />
      <Dots d={drop(56, 103, 64)} fill={C.mid} />
      <path d={drop(144, 94, 76)} fill={C.ink} />
      <path d={drop(144, 103, 64)} fill={C.mid} />
      <Dots d={drop(144, 103, 64)} fade fill={C.light} />
      <circle cx="48" cy="140" r="2.4" fill={C.hi} />
      <circle cx="136" cy="140" r="2.4" fill={C.hi} />
      <circle cx="30" cy="70" r="5" fill="none" stroke={C.ink} strokeWidth="2.2" />
      <circle cx="170" cy="66" r="4" fill="none" stroke={C.ink} strokeWidth="2" />
      <circle cx="160" cy="36" r="2.6" fill={C.ink} />
      <circle cx="40" cy="40" r="2.2" fill={C.ink} />
      <circle cx="176" cy="160" r="3.4" fill="none" stroke={C.ink} strokeWidth="1.8" />
      <circle cx="22" cy="164" r="2.6" fill={C.ink} />
      <path d={shards([[62, 30, -45, 7, 1.2], [140, 26, 45, 7, 1.2], [100, 136, 90, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[30, 110, -70, 6], [172, 108, 70, 6], [100, 192, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} flip opacity={0.5} />
  </g>
)

// Récupération (Traqueuse) : la flèche qui décrit un grand arc et revient au carquois (le glyphe : la flèche qui
// revient en arc).
const ARC_END = 400
const RETURN_ARC = taperedArc(100, 102, 72, 130, ARC_END, 1, 9)
const [ARROW_X, ARROW_Y] = onCircle(100, 102, 72, ARC_END)

export const PouvoirRecuperation: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={102} rx={86} ry={84} />
      <ellipse cx="100" cy="184" rx="60" ry="9" fill={C.light} opacity="0.6" />
    </Ink>
    <Ink>
      <path d={RETURN_ARC} fill={C.ink} />
      <path d={taperedArc(100, 102, 62, 170, 380, 0.6, 3)} fill={C.light} opacity="0.8" />
      {/* La flèche suit l'arc (sens horaire) : sa pointe dessinée vers le haut, tournée de l'angle d'arrivée + 180°. */}
      <g transform={`translate(${ARROW_X} ${ARROW_Y}) rotate(${ARC_END + 180}) scale(1.3)`}>
        <path d="M-1.6 -6L1.6 -6L1.6 40L-1.6 40Z" fill={C.ink} />
        <path d="M0 -26C5 -16 10 -8 10 0C6 -2 3 -2 1.6 0L-1.6 0C-3 -2 -6 -2 -10 0C-10 -8 -5 -16 0 -26Z" fill={C.accent} />
        <path d="M0 -26L0 0" stroke={C.ink} strokeWidth="1" />
        <path d="M0 30C-6 33 -10 40 -9 50L0 44Z" fill={C.mid} />
        <path d="M0 30C6 33 10 40 9 50L0 44Z" fill={C.light} />
      </g>
      <g transform="rotate(-16 100 132)">
        <path d="M84 98L116 98L112 168L88 168Z" fill={C.ink} />
        <path d="M86 112L114 112M88 150L112 150" stroke={C.light} strokeWidth="2.2" />
        <path d="M92 98L90 72M100 98L100 66M108 98L110 74" stroke={C.ink} strokeWidth="2.6" />
        <path d="M90 72C84 70 82 62 86 56L92 64Z M100 66C94 62 94 54 100 48C106 54 106 62 100 66Z M110 74C116 72 118 64 114 58L108 66Z" fill={C.mid} />
        <path d="M100 66C97 60 97 54 100 48" fill="none" stroke={C.pale} strokeWidth="1.2" />
        <circle cx="95" cy="126" r="1.8" fill={C.hi} />
      </g>
      <path d={shards([[166, 34, 45, 8, 1.4], [26, 70, -60, 7, 1.2], [178, 150, -45, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[40, 182, 15, 7], [160, 186, -15, 7], [100, 14, 90, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={2} opacity={0.5} />
  </g>
)

// Mise à mort (Traqueuse) : le réticule posé sur le crâne marqué, barré d'une entaille de sang (le glyphe : la cible
// barrée).
export const PouvoirMiseAMort: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={84} ry={82} />
      <circle cx="100" cy="100" r="52" fill={C.hi} opacity="0.4" />
    </Ink>
    <Ink>
      <path d="M100 58C124 58 140 74 140 96C140 108 134 116 127 121L127 134C127 140 121 143 115 141L85 141C79 143 73 140 73 134L73 121C66 116 60 108 60 96C60 74 76 58 100 58Z" fill={C.ink} stroke={C.ink} strokeWidth="6" strokeLinejoin="round" />
      <path d="M100 58C124 58 140 74 140 96C140 108 134 116 127 121L127 134C127 140 121 143 115 141L85 141C79 143 73 140 73 134L73 121C66 116 60 108 60 96C60 74 76 58 100 58Z" fill={C.pale} />
      <path d="M66 84C70 70 82 62 94 60C84 66 74 74 70 88Z" fill={C.hi} />
      <path d="M72 100C72 90 82 86 90 90C95 94 95 104 90 109C84 114 72 112 72 100Z" fill={C.ink} />
      <path d="M110 90C118 86 128 90 128 100C127 112 115 114 110 109C105 104 105 94 110 90Z" fill={C.ink} />
      <path d="M100 112C103 118 106 124 103 127L100 124L97 127C94 124 97 118 100 112Z" fill={C.ink} />
      <path d="M86 132L86 141M93 131L93 141M100 131L100 141M107 131L107 141M114 132L114 141" stroke={C.ink} strokeWidth="1.8" />
      <circle cx="100" cy="100" r="74" fill="none" stroke={C.ink} strokeWidth="5" />
      <circle cx="100" cy="100" r="62" fill="none" stroke={C.ink} strokeWidth="1.6" strokeDasharray="4 6" />
      <path d="M100 8L100 40M100 160L100 192M8 100L40 100M160 100L192 100" stroke={C.ink} strokeWidth="5" strokeLinecap="round" />
      <path d="M50 152L150 48" stroke={C.ink} strokeWidth="11" strokeLinecap="round" />
      <path d="M50 152L150 48" stroke={C.accent} strokeWidth="6" strokeLinecap="round" />
      <path d="M78 124C78 132 76 138 78 146C80 140 82 134 82 126Z M118 82C118 88 117 92 119 98C121 93 122 88 121 82Z" fill={C.accent} />
      <circle cx="100" cy="100" r="4" fill={C.ink} />
      <path d={shards([[160, 30, 45, 8, 1.4], [30, 30, -45, 7, 1.2], [170, 168, -45, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[28, 176, 30, 7], [176, 186, -15, 6], [186, 64, 60, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={1} flip opacity={0.5} />
  </g>
)

// Écho (Hérétique) : l'orbe qui résonne, ses ondes en anneaux brisés qui s'éloignent et faiblissent (le glyphe :
// orbe et ondes).
export const PouvoirEcho: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={88} ry={84} />
      <circle cx="100" cy="100" r="44" fill={C.hi} opacity="0.55" />
    </Ink>
    <Ink>
      <path d={taperedArc(100, 100, 50, -60, 60, 2, 6)} fill={C.ink} />
      <path d={taperedArc(100, 100, 50, 120, 240, 2, 6)} fill={C.ink} />
      <path d={taperedArc(100, 100, 66, -50, 50, 1.6, 4.4)} fill={C.ink} opacity="0.8" />
      <path d={taperedArc(100, 100, 66, 130, 230, 1.6, 4.4)} fill={C.ink} opacity="0.8" />
      <path d={taperedArc(100, 100, 82, -40, 40, 1.2, 3)} fill={C.ink} opacity="0.55" />
      <path d={taperedArc(100, 100, 82, 140, 220, 1.2, 3)} fill={C.ink} opacity="0.55" />
      <circle cx="100" cy="100" r="34" fill={C.ink} />
      <Dots d="M100 68A32 32 0 1 1 99.9 68Z" fade fill={C.light} opacity={0.8} />
      <path d="M76 90C80 78 90 70 102 70C92 74 84 80 80 94Z" fill={C.hi} />
      <circle cx="100" cy="100" r="14" fill={C.mid} />
      <circle cx="100" cy="100" r="11" fill={C.accent} />
      <path d="M100 89C104 95 104 105 100 111C96 105 96 95 100 89Z" fill={C.ink} />
      <circle cx="96" cy="95" r="1.8" fill={C.hi} />
      <path d="M86 150C90 160 96 166 100 176C104 166 110 160 114 150C108 154 92 154 86 150Z" fill={C.ink} />
      <path d="M70 176L130 176L136 188L64 188Z" fill={C.ink} />
      <path d={shards([[100, 16, 90, 8, 1.4], [30, 40, -45, 7, 1.2], [170, 40, 45, 7, 1.2]])} fill={C.hi} />
      <path d={shards([[34, 168, 20, 7], [166, 168, -20, 7], [186, 120, 70, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={0} opacity={0.5} />
  </g>
)

// Canalisation (Hérétique) : le losange de mana qui flotte dans son anneau de runes, quatre courants qui convergent
// vers lui (le glyphe : un losange dans un anneau).
export const PouvoirCanalisation: ArtComponent = () => (
  <g>
    <Ink f={WASH}>
      <Halo cx={100} cy={100} rx={86} ry={84} />
      <path d="M100 30L140 100L100 170L60 100Z" fill={C.hi} opacity="0.5" />
    </Ink>
    <Ink>
      <path d="M14 22C40 30 56 52 70 76M186 22C160 30 144 52 130 76M14 178C40 170 56 148 70 124M186 178C160 170 144 148 130 124" fill="none" stroke={C.ink} strokeWidth="4" strokeLinecap="round" />
      <path d="M28 40C46 48 56 62 64 76M172 40C154 48 144 62 136 76M28 160C46 152 56 138 64 124M172 160C154 152 144 138 136 124" fill="none" stroke={C.light} strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="100" cy="100" rx="76" ry="30" fill="none" stroke={C.ink} strokeWidth="5" transform="rotate(-14 100 100)" />
      <path d="M100 30L136 100L100 170L64 100Z" fill={C.ink} />
      <path d="M100 42L127 100L100 158L73 100Z" fill={C.accent} />
      <path d="M100 42L100 158L73 100Z" fill={C.mid} opacity="0.45" />
      <path d="M100 42L127 100L100 100Z" fill={C.hi} opacity="0.55" />
      <path d="M73 100L127 100" stroke={C.ink} strokeWidth="1.6" />
      <path d="M100 42L100 158" stroke={C.ink} strokeWidth="1" opacity="0.6" />
      <path d="M84 66L90 56" stroke={C.hi} strokeWidth="2" strokeLinecap="round" />
      <path d="M100 112A76 30 0 0 0 176 82" fill="none" stroke={C.ink} strokeWidth="5" transform="rotate(-14 100 100)" />
      <path d="M38 92L44 88M50 116L56 114M150 84L156 86M160 108L166 106" stroke={C.pale} strokeWidth="2.2" strokeLinecap="round" />
      <path d={shards([[100, 14, 90, 8, 1.4], [100, 186, 90, 7, 1.2], [176, 100, 0, 6, 1.2], [24, 100, 0, 6, 1.2]])} fill={C.hi} />
      <path d={shards([[150, 180, -20, 6], [50, 180, 20, 6], [160, 16, 30, 5]])} fill={C.ink} />
    </Ink>
    <Specks turn={3} flip opacity={0.5} />
  </g>
)
