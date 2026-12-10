// Héros : portraits en buste, silhouette forte, œil rouge, arme reconnaissable. Les quatre montrent leur visuel peint
// (paintedArt.ts) à la place du dessin : la carte cadrée en carré, ou la silhouette détourée sur l'accueil.
import type { ArtComponent } from '../index'
import { C, Eye, Halo, Plate, Specks, blots, flame, shards } from './kit'
import { painted } from './painted'

// Anciens dessins à l'encre des quatre héros, remplacés le 10/12 par leurs visuels peints ; gardés faute d'historique
// du projet (aucun écran ne les affiche plus).
export const SentinelleEncre: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={88} r={76} />
        <Halo cx={108} cy={62} r={40} fill={C.pale} />
        <path d="M14 70C50 58 70 50 92 30L98 36C78 58 52 70 18 80ZM150 150C170 140 186 126 196 110L200 118C190 136 174 150 156 160Z" fill={C.pale} />
      </>
    }
    eye={<Eye x={106} y={66} r={6} />}
    top={
      <>
        <Specks d="M0 128H200V200H0Z" fill={C.pale} />
        <path d={shards(11, 10, 104, 92, 82, 100, 4.5)} fill={C.ink} />
        <path d={blots(5, 9, 168, 20, 26, 60, 2.2)} fill={C.ink} />
      </>
    }
  >
    {/* cape */}
    <path d="M60 88C44 112 28 152 6 205H198L186 194L199 181L184 175L196 158L181 150C172 126 160 104 142 88Z" fill={C.ink} />
    <path d="M150 120C160 140 166 164 168 196M44 140C38 160 30 180 24 200" stroke={C.mid} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    {/* crinière du heaume */}
    <path d="M98 36C106 20 126 11 150 12C170 14 184 24 193 40C181 32 168 29 157 31C170 38 176 49 178 62C165 47 151 42 138 42C146 49 148 57 145 66C137 53 124 46 111 47Z" fill={C.ink} />
    <path d="M118 30C134 22 152 20 168 24M128 38C142 34 156 36 168 44" stroke={C.mid} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    {/* torse */}
    <path d="M70 100C66 130 68 170 64 205H138C134 170 134 130 130 100C116 92 84 92 70 100Z" fill={C.mid} />
    <path d="M76 112C92 105 110 105 124 112C122 119 120 124 118 129C106 123 94 123 82 129C80 123 78 118 76 112Z" fill={C.light} />
    <path d="M80 114C92 110 104 109 116 111" stroke={C.hi} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    <path d="M99 104L101 104L100 158Z" fill={C.ink} />
    <path d="M67 158C88 165 112 165 133 158L134 170C112 177 88 177 66 170Z" fill={C.ink} />
    <path d="M66 182C88 189 112 189 134 182L135 192C112 199 88 199 65 192Z" fill={C.ink} />
    {/* épaulières */}
    <path d="M46 106C44 84 62 74 82 80C92 85 94 98 88 109C76 116 56 118 46 106Z" fill={C.ink} />
    <path d="M51 103C50 88 63 81 78 84C85 88 87 96 83 104C74 109 59 111 51 103Z" fill={C.light} />
    <path d="M50 96C58 90 72 89 84 94" stroke={C.ink} strokeWidth={2.2} fill="none" />
    <path d="M56 88C62 84 70 83 76 85" stroke={C.hi} strokeWidth={1.3} fill="none" strokeLinecap="round" />
    <path d="M154 106C156 84 138 74 118 80C108 85 106 98 112 109C124 116 144 118 154 106Z" fill={C.ink} />
    <path d="M149 103C150 88 137 81 122 84C115 88 113 96 117 104C126 109 141 111 149 103Z" fill={C.mid} />
    {/* heaume */}
    <path d="M78 76C76 50 86 33 100 31C114 33 124 50 122 76C122 87 118 95 112 99H88C82 95 78 87 78 76Z" fill={C.ink} />
    <path d="M83 75C82 55 88 41 98 37C96 50 95 64 96 95H89C85 91 83 84 83 75Z" fill={C.pale} />
    <path d="M86 52C88 45 92 40 96 38C93 44 91 50 90 58Z" fill={C.hi} />
    <path d="M79 62C92 59 108 59 121 62L121 70C108 67 92 67 79 70Z" fill={C.ink} />
    <path d="M86 80h3v3h-3zM86 86h3v3h-3zM91 83h3v3h-3z" fill={C.ink} />
    {/* bouclier */}
    <path d="M18 106C42 99 72 103 95 116C93 151 79 179 50 199C29 177 16 146 18 106Z" fill={C.ink} />
    <path d="M26 112C46 107 70 110 88 120C86 148 74 171 50 189C34 171 25 146 26 112Z" fill={C.light} />
    <path d="M29 142L56 125L87 138L85 148L56 135L32 153Z" fill={C.ink} />
    <path d="M36 118C44 116 52 116 60 117" stroke={C.hi} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <path d="M40 166L46 170M62 160L58 168M72 124L66 130" stroke={C.mid} strokeWidth={1.4} strokeLinecap="round" />
    {/* bras */}
    <path d="M126 102C140 106 152 110 160 118L157 134C146 133 134 127 122 120Z" fill={C.mid} />
    {/* épée */}
    <path d="M145 106L159 105C162 70 165 40 166 12L161 2C156 14 152 42 145 106Z" fill={C.ink} />
    <path d="M149 103L156 102C158 70 161 42 162 16L160 10C157 22 154 46 149 103Z" fill={C.hi} />
    <path d="M152 100L153 100L159 24Z" fill={C.light} />
    <path d="M131 106C144 104 158 103 172 100L173 108C159 111 145 112 131 113Z" fill={C.ink} />
    <path d="M148 112H155L153 140H147Z" fill={C.ink} />
    <ellipse cx={150} cy={143} rx={5} ry={4.4} fill={C.ink} />
    <path d="M141 116C149 111 160 113 163 121C164 130 155 135 147 133C140 129 139 121 141 116Z" fill={C.ink} />
    <path d="M144 119C149 116 155 117 157 121" stroke={C.light} strokeWidth={1.5} fill="none" />
  </Plate>
)

export const OmbreEncre: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={86} r={76} />
        <Halo cx={100} cy={66} r={38} fill={C.pale} />
        {/* écharpe de fumée */}
        <path d="M126 104C150 100 160 84 164 64C168 44 184 32 202 34V54C190 52 182 60 180 74C176 104 158 122 132 124Z" fill={C.light} />
        <path d="M144 70C148 46 162 28 184 20C174 34 168 48 168 62C160 60 150 64 144 70ZM164 100C180 92 192 96 202 106V122C192 112 180 106 164 108Z" fill={C.pale} />
        <path d="M60 104C40 100 26 86 22 66C20 52 10 44 -2 44V60C6 60 10 66 12 76C16 98 34 114 60 118Z" fill={C.pale} />
      </>
    }
    eye={
      <>
        <Eye x={91} y={70} r={5.2} a={12} />
        <Eye x={111} y={70} r={5.2} a={-12} />
      </>
    }
    top={
      <>
        <Specks d="M0 110H200V200H0Z" fill={C.pale} />
        <path d={shards(23, 12, 100, 100, 78, 100, 4)} fill={C.ink} />
      </>
    }
  >
    {/* cape et capuche */}
    <path d="M106 12C88 16 70 34 66 60C63 78 66 92 57 104C42 116 24 130 13 152C5 168 1 186 -2 205H202C199 186 193 166 182 150C170 130 152 116 141 104C134 92 138 76 134 58C130 38 122 22 106 12Z" fill={C.ink} />
    <path d="M46 130C40 150 36 176 34 200M160 132C166 152 168 176 170 200" stroke={C.mid} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <path d="M74 66C76 44 90 34 102 34C118 34 128 48 128 66C128 86 116 100 101 104C86 102 74 88 74 66Z" fill={C.mid} />
    <path d="M80 67C81 50 92 42 102 42C114 42 122 52 122 67C122 82 114 94 101 98C88 96 80 84 80 67Z" fill={C.ink} />
    <path d="M76 58C80 44 90 37 101 36" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* écharpe */}
    <path d="M70 92C90 104 116 104 136 92C141 101 141 110 137 118C114 127 88 127 65 116C63 107 65 99 70 92Z" fill={C.light} />
    <path d="M72 104C92 112 114 112 134 104" stroke={C.mid} strokeWidth={1.8} fill="none" />
    <path d="M128 108C140 112 150 120 154 132L146 136C142 126 134 118 124 116Z" fill={C.light} />
    {/* torse */}
    <path d="M82 124C92 130 108 130 118 124L124 205H76Z" fill={C.mid} />
    <path d="M80 140L122 172L120 180L78 148Z" fill={C.ink} />
    {/* bras et poings */}
    <path d="M86 186C80 172 74 160 68 150L58 156C62 170 70 184 78 196Z" fill={C.mid} />
    <path d="M114 186C120 172 126 160 132 150L142 156C138 170 130 184 122 196Z" fill={C.mid} />
    {/* dague gauche */}
    <path d="M60 146L66 140C54 124 40 108 22 94C34 112 46 128 60 146Z" fill={C.ink} />
    <path d="M58 140L62 136C52 124 42 112 30 102C38 116 48 128 58 140Z" fill={C.hi} />
    <path d="M50 146L70 132L74 137L54 151Z" fill={C.ink} />
    <path d="M56 150C60 144 68 142 72 148C74 154 70 160 64 160C58 160 54 156 56 150Z" fill={C.ink} />
    {/* dague droite */}
    <path d="M140 146L134 140C146 124 160 108 178 94C166 112 154 128 140 146Z" fill={C.ink} />
    <path d="M142 140L138 136C148 124 158 112 170 102C162 116 152 128 142 140Z" fill={C.hi} />
    <path d="M150 146L130 132L126 137L146 151Z" fill={C.ink} />
    <path d="M144 150C140 144 132 142 128 148C126 154 130 160 136 160C142 160 146 156 144 150Z" fill={C.ink} />
  </Plate>
)

export const TraqueuseEncre: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={112} cy={88} r={76} />
        <Halo cx={124} cy={70} r={36} fill={C.pale} />
        <path d="M2 84H64L60 88H4ZM6 106H58L54 109H10ZM14 74H50L47 77H16Z" fill={C.pale} />
      </>
    }
    eye={<Eye x={107} y={64} r={5.2} a={-6} />}
    top={
      <>
        <Specks d="M0 120H200V200H0Z" fill={C.pale} />
        <path d={shards(31, 9, 110, 100, 80, 98, 4)} fill={C.ink} />
      </>
    }
  >
    {/* buste et cape */}
    <path d="M98 106C112 96 150 94 172 106C186 126 192 160 198 205H84C86 170 90 132 98 106Z" fill={C.ink} />
    <path d="M176 128C182 150 186 176 188 200" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {/* carquois */}
    <path d="M157 152L175 158L197 104L181 97Z" fill={C.light} />
    <path d="M161 140L179 146L182 138L164 132ZM170 116L188 122L191 114L173 108Z" fill={C.ink} />
    <path d="M182 100L186 74M188 102L196 78M178 99L174 76" stroke={C.ink} strokeWidth={1.8} strokeLinecap="round" />
    <path d="M186 74L181 62L188 66L192 58L192 70ZM196 78L195 64L200 70V80ZM174 76L166 66L174 68L176 58L178 72Z" fill={C.ink} />
    {/* plumes de la capuche */}
    <path d="M140 44C156 30 172 25 188 27C176 35 162 43 147 52Z" fill={C.ink} />
    <path d="M150 58C168 49 184 49 198 55C184 59 169 63 154 67Z" fill={C.ink} />
    <path d="M150 74C166 72 180 76 192 84C178 84 164 84 150 82Z" fill={C.ink} />
    <path d="M146 46C160 36 172 32 184 30M154 60C168 54 182 53 194 56M154 77C166 77 176 80 186 83" stroke={C.mid} strokeWidth={1.2} fill="none" />
    {/* capuche */}
    <path d="M94 84C90 56 106 33 131 33C154 35 167 56 163 80C161 97 151 109 136 113L100 109C97 101 95 92 94 84Z" fill={C.ink} />
    <path d="M108 42L116 30L121 41L130 28L135 40L145 32L146 45L157 42L153 54Z" fill={C.ink} />
    {/* visage de profil */}
    <path d="M106 48C102 52 100 56 99 61L90 70L97 73C96 77 98 79 96 83C98 88 100 91 104 93C111 95 119 93 125 88L127 50C119 46 112 46 106 48Z" fill={C.light} />
    <path d="M98 58C103 47 116 42 129 46L129 60C118 55 108 55 98 58Z" fill={C.ink} />
    <path d="M118 62C121 72 121 82 118 92L127 90L128 58Z" fill={C.mid} />
    {/* arc */}
    <path d="M58 9C44 24 31 56 31 100C31 144 44 176 58 191L53 195C37 178 24 146 24 100C24 54 37 21 53 5Z" fill={C.ink} />
    <path d="M53 5C58 3 62 6 61 11ZM53 195C58 197 62 194 61 189Z" fill={C.ink} />
    <path d="M57 8L124 96L57 192" stroke={C.ink} strokeWidth={1.2} fill="none" />
    {/* bras tendu */}
    <path d="M104 102C84 97 58 95 36 95L34 107C56 109 84 113 104 117Z" fill={C.mid} />
    <path d="M60 97C70 97 82 98 92 100" stroke={C.light} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    <path d="M24 94C30 90 38 92 40 98C42 105 38 110 31 110C25 108 22 100 24 94Z" fill={C.ink} />
    {/* bras qui tire */}
    <path d="M126 90C142 85 160 80 178 81C182 88 180 95 173 99C158 101 142 104 128 105Z" fill={C.mid} />
    <path d="M142 88C154 85 164 84 174 85" stroke={C.light} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    <path d="M116 92C122 87 131 89 134 95C135 102 130 107 123 106C117 104 114 98 116 92Z" fill={C.ink} />
    {/* flèche */}
    <path d="M14 95H126V98H14Z" fill={C.ink} />
    <path d="M2 96.5L18 89L15 96.5L18 104Z" fill={C.ink} />
    <path d="M104 96C107 92 110 91 114 91L112 96ZM104 97C107 101 110 102 114 102L112 97Z" fill={C.ink} />
  </Plate>
)

export const HeretiqueEncre: ArtComponent = () => (
  <Plate
    back={
      <>
        <Halo cx={100} cy={92} r={76} />
        <Halo cx={158} cy={30} r={38} fill={C.pale} />
        {/* volutes qui montent du livre */}
        <path d="M60 120C50 104 58 92 52 78C48 68 40 64 36 56C46 60 56 66 60 78C64 92 58 104 66 116Z" fill={C.light} />
        <path d="M84 118C90 104 82 94 88 84C92 76 98 72 100 64C102 74 96 82 94 90C92 100 96 108 90 120Z" fill={C.pale} />
      </>
    }
    eye={
      <>
        <Eye x={94} y={68} r={5} a={10} />
        <Eye x={113} y={68} r={5} a={-10} />
      </>
    }
    top={
      <>
        <path d={shards(41, 16, 160, 24, 30, 46, 3.4)} fill={C.ink} />
        <Specks d="M0 120H200V200H0Z" fill={C.pale} />
      </>
    }
  >
    {/* robe */}
    <path d="M70 90C56 120 40 160 24 205H178C166 160 150 120 134 90C120 82 84 82 70 90Z" fill={C.ink} />
    <path d="M58 140C52 160 46 182 42 200M146 140C152 160 158 180 162 200M102 150V200" stroke={C.mid} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {/* sceau sur la poitrine */}
    <path d="M92 150L112 150L102 168Z" stroke={C.light} strokeWidth={2} fill="none" strokeLinejoin="round" />
    {/* capuche */}
    <path d="M76 82C70 54 84 30 106 26C120 25 130 34 133 48C136 60 134 72 130 82C127 94 119 101 104 103C88 101 79 94 76 82Z" fill={C.ink} />
    <path d="M106 26C116 18 128 16 138 20C130 22 124 28 122 34Z" fill={C.ink} />
    <path d="M82 70C83 52 93 42 104 42C116 42 125 52 125 70C125 84 116 96 104 98C92 96 82 84 82 70Z" fill={C.mid} />
    <path d="M87 71C88 56 96 48 104 48C113 48 120 56 120 71C120 82 113 92 104 94C95 92 87 82 87 71Z" fill={C.ink} />
    <path d="M80 56C84 42 94 34 106 33" stroke={C.light} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* bras levé, main ouverte */}
    <path d="M122 90C132 80 140 72 146 64L170 70C164 82 154 96 142 108Z" fill={C.ink} />
    <path d="M147 70C146 62 151 58 158 58C165 58 170 62 169 70C164 74 152 74 147 70Z" fill={C.light} />
    <path d="M149 62L145 50M154 59L152 46M160 59L162 46M165 62L170 51M168 68L176 64" stroke={C.light} strokeWidth={3} fill="none" strokeLinecap="round" />
    {/* flamme */}
    <path d={flame(145, 36, 10, 22, -7)} fill={C.mid} />
    <path d={flame(172, 34, 9, 18, 6)} fill={C.mid} />
    <path d={flame(158, 46, 34, 52, -4)} fill={C.mid} />
    <path d={flame(158, 44, 22, 36, 2)} fill={C.pale} />
    <path d={flame(158, 42, 11, 18, -1)} fill={C.hi} />
    {/* livre ouvert */}
    <path d="M40 124C54 116 68 117 80 124C92 117 106 116 118 122L118 150C106 145 92 146 80 153C68 146 54 145 42 152Z" fill={C.ink} />
    <path d="M45 126C56 120 68 121 78 127L79 148C68 143 57 143 47 148Z" fill={C.hi} />
    <path d="M82 127C92 121 104 120 114 125L114 146C104 142 92 143 82 148Z" fill={C.pale} />
    <path d="M51 131C58 128 66 128 73 131M51 137C58 134 66 134 73 137M87 131C94 128 102 128 109 130M87 137C94 134 102 134 109 136" stroke={C.mid} strokeWidth={1.2} fill="none" />
    <path d="M66 150C72 146 84 148 88 154C84 160 72 160 66 156Z" fill={C.light} />
  </Plate>
)

export const HERO_ART = {
  'hero-sentinelle': painted('hero-sentinelle'),
  'hero-ombre': painted('hero-ombre'),
  'hero-traqueuse': painted('hero-traqueuse'),
  'hero-heretique': painted('hero-heretique'),
} as const satisfies Record<string, ArtComponent>
