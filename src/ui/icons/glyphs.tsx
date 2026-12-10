// Jeu d'icônes à l'encre : silhouettes pleines (currentColor) dans un viewBox 0 0 24 24.
import type { ReactElement } from 'react'
import type { EffectGlyph, Element, IntentIcon, NodeKind, StatusId } from '../../game/types'

export type UiIconName =
  | 'or'
  | 'coeur'
  | 'energie'
  | 'deck'
  | 'reglages'
  | 'son-on'
  | 'son-off'
  | 'animations'
  | 'fermer'
  | 'fleche'
  | 'xp'
  | 'armure'
  | 'pouvoir'
  | 'arbre'
  | 'echange'
  | 'sablier'
  | 'reinitialiser'
  | 'cadenas'
  | 'crane'
  | 'lieux'
  | 'kit'
  | 'fx'
  | 'accueil'

/** Icône d'effet (tête de ligne du texte des cartes, pastilles d'effet) : `effect-${EffectGlyph}`. */
export type EffectIconName = `effect-${EffectGlyph}`

/** Pouvoirs du héros dessinés : leur glyphe (HeroPowerDef.glyph) est `power-<id>`. */
export const POWER_GLYPH_IDS = [
  'sang-bouillant',
  'charge',
  'lame-fantome',
  'contagion',
  'recuperation',
  'mise-a-mort',
  'echo',
  'canalisation',
] as const

export type PowerIconName = `power-${(typeof POWER_GLYPH_IDS)[number]}`

export type IconName =
  | `intent-${IntentIcon}`
  | `status-${StatusId}`
  | `node-${NodeKind}`
  | `element-${Element}`
  | EffectIconName
  | PowerIconName
  | UiIconName

const f = (n: number) => Math.round(n * 100) / 100

/** Étoile à n branches centrée en (12, 12), première pointe vers le haut. */
function star(points: number, outer: number, inner: number): string {
  const out: string[] = []
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (Math.PI * i) / points - Math.PI / 2
    out.push(`${f(12 + Math.cos(a) * r)} ${f(12 + Math.sin(a) * r)}`)
  }
  return `M${out.join(' L')} Z`
}

/** Roue dentée percée au centre (à remplir en evenodd). */
function gear(teeth: number, outer: number, inner: number, hole: number): string {
  const pts: string[] = []
  const step = (Math.PI * 2) / teeth
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2
    const corners = [
      [a - step * 0.5, inner],
      [a - step * 0.22, inner],
      [a - step * 0.14, outer],
      [a + step * 0.14, outer],
      [a + step * 0.22, inner],
    ] as const
    for (const [ang, r] of corners) pts.push(`${f(12 + Math.cos(ang) * r)} ${f(12 + Math.sin(ang) * r)}`)
  }
  const h = `M${f(12 - hole)} 12 a${hole} ${hole} 0 1 0 ${f(hole * 2)} 0 a${hole} ${hole} 0 1 0 ${f(-hole * 2)} 0 Z`
  return `M${pts.join(' L')} Z ${h}`
}

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

const sword = (
  <>
    <path d="M21.6 2.4 L20.8 5.8 L10 16.6 L7.4 14 L18.2 3.2 Z" />
    <path d="M5.7 12.3 L11.7 18.3" {...line} strokeWidth={2.6} />
    <path d="M8.7 15.3 L5 19" {...line} strokeWidth={2.8} />
    <circle cx="4" cy="20" r="1.9" />
  </>
)

const shield = 'M12 2.2 L20 5 V11.2 C20 16.4 16.6 20 12 21.8 C7.4 20 4 16.4 4 11.2 V5 Z'

const flame =
  'M12 2 C12.8 5.6 17.5 7.8 17.5 13.6 A5.5 5.5 0 0 1 6.5 13.6 C6.5 11 7.9 9.3 8.9 8 C9.3 9.6 10.1 10.6 11.3 11.1 C11.2 8.3 11 5.2 12 2 Z'

const snowArm = (
  <>
    <path d="M12 2.5 V21.5" />
    <path d="M9.4 4.2 L12 6.6 L14.6 4.2" />
    <path d="M9.4 19.8 L12 17.4 L14.6 19.8" />
  </>
)

/** Pétale effilé, pointe vers le haut (rosace du bonus élémentaire). */
const petal = 'M12 9.7 C10.2 7.9 10.3 5.1 12 2.2 C13.7 5.1 13.8 7.9 12 9.7 Z'

/** Goutte pointe en haut, de centre (x, y) et de rayon r (Sang bouillant, Contagion). */
function drop(x: number, y: number, r: number): string {
  const tip = f(y - 2.1 * r)
  const side = f(y - 0.8 * r)
  return `M${f(x)} ${tip} C${f(x)} ${tip} ${f(x - r)} ${side} ${f(x - r)} ${f(y)} A${f(r)} ${f(r)} 0 0 0 ${f(x + r)} ${f(y)} C${f(x + r)} ${side} ${f(x)} ${tip} ${f(x)} ${tip} Z`
}

/** Dague droite, pointe en haut, axée sur x = 12 (Fantôme, Lame fantôme ; tournée au besoin). */
const dagger = (
  <>
    <path d="M12 1.8 L14.1 5.2 V13.4 H9.9 V5.2 Z" />
    <path d="M7.2 13.4 H16.8 V15.6 H7.2 Z" />
    <path d="M10.9 15.6 H13.1 V19.6 H10.9 Z" />
    <circle cx="12" cy="21" r="1.6" />
  </>
)

/** Feuille en cœur du trèfle, pointe au centre (12, 12), lobes vers le haut. */
const leaf =
  'M12 11.6 C10.9 10.6 7.8 8.7 7.8 5.9 C7.8 4.3 8.9 3.2 10.2 3.2 C11.1 3.2 11.7 3.7 12 4.5 C12.3 3.7 12.9 3.2 13.8 3.2 C15.1 3.2 16.2 4.3 16.2 5.9 C16.2 8.7 13.1 10.6 12 11.6 Z'

const BASE: Record<Exclude<IconName, EffectIconName>, ReactElement> = {
  // Intentions
  'intent-attaque': sword,
  'intent-defense': <path d={shield} />,
  'intent-soin': <path d="M9.6 3 H14.4 V9.6 H21 V14.4 H14.4 V21 H9.6 V14.4 H3 V9.6 H9.6 Z" />,
  'intent-invocation': (
    <>
      <ellipse cx="12" cy="20" rx="8" ry="2.3" {...line} strokeWidth={1.8} />
      <path
        fillRule="evenodd"
        d="M7.5 16.5 V10 A4.5 4.5 0 0 1 16.5 10 V16.5 L15 15.2 L13.5 16.5 L12 15.2 L10.5 16.5 L9 15.2 Z M9.6 9.2 H11.2 V11 H9.6 Z M12.8 9.2 H14.4 V11 H12.8 Z"
      />
    </>
  ),
  'intent-malediction': (
    <path d="M12 12 A1.5 1.5 0 0 1 15 12 A3 3 0 0 1 9 12 A4.5 4.5 0 0 1 18 12 A6 6 0 0 1 6 12" {...line} strokeWidth={2.1} />
  ),
  'intent-renfort': (
    <g {...line} strokeWidth={2.6}>
      <path d="M5 12.5 L12 5.5 L19 12.5" />
      <path d="M5 19 L12 12 L19 19" />
    </g>
  ),
  'intent-vol': (
    <g {...line}>
      <path d="M12 2.5 L19 12 L12 21.5 L5 12 Z" strokeWidth={2} />
      <path d="M4 4 L20 20" strokeWidth={2.2} />
    </g>
  ),
  'intent-mystere': (
    <>
      <path d="M8.6 8.4 A3.5 3.5 0 1 1 14 11.3 C12.8 12.1 12 12.9 12 14.4 V15.2" {...line} strokeWidth={2.6} />
      <circle cx="12" cy="19.4" r="1.6" />
    </>
  ),

  // Altérations
  'status-force': (
    <path
      fillRule="evenodd"
      d="M4.6 5.4 A1.4 1.4 0 0 1 7.4 5.4 V11 H4.6 Z M8.2 4.4 A1.4 1.4 0 0 1 11 4.4 V11 H8.2 Z M11.8 4.4 A1.4 1.4 0 0 1 14.6 4.4 V11 H11.8 Z M15.4 5.4 A1.4 1.4 0 0 1 18.2 5.4 V11 H15.4 Z M4.6 11.8 H18.2 V15 A5 5 0 0 1 13.2 20 H9.6 A5 5 0 0 1 4.6 15 Z M6.2 13.8 H13 V14.7 H6.2 Z"
    />
  ),
  'status-rage': (
    <g {...line} strokeWidth={2.4}>
      <path d="M9.5 3.5 V6 A3.5 3.5 0 0 1 6 9.5 H3.5" />
      <path d="M14.5 3.5 V6 A3.5 3.5 0 0 0 18 9.5 H20.5" />
      <path d="M9.5 20.5 V18 A3.5 3.5 0 0 0 6 14.5 H3.5" />
      <path d="M14.5 20.5 V18 A3.5 3.5 0 0 1 18 14.5 H20.5" />
    </g>
  ),
  'status-marque': (
    <>
      <circle cx="12" cy="12" r="7.6" {...line} strokeWidth={2} />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 1.5 V5 M12 19 V22.5 M1.5 12 H5 M19 12 H22.5" {...line} strokeWidth={2} />
    </>
  ),
  'status-saignement': (
    <>
      <path d="M10.5 3 C10.5 3 4.5 10 4.5 14.4 A6 6 0 0 0 16.5 14.4 C16.5 10 10.5 3 10.5 3 Z" />
      <path d="M18.5 2.5 C18.5 2.5 16.4 5.2 16.4 6.7 A2.1 2.1 0 0 0 20.6 6.7 C20.6 5.2 18.5 2.5 18.5 2.5 Z" />
    </>
  ),
  'status-poison': (
    <>
      <circle cx="9" cy="15.5" r="5" />
      <circle cx="16.6" cy="9.6" r="3.2" />
      <circle cx="12.6" cy="4.2" r="1.8" />
      <circle cx="18.4" cy="17.6" r="1.6" />
    </>
  ),
  'status-brulure': (
    <>
      <path d={flame} />
      <circle cx="4.6" cy="6.4" r="1.1" />
      <circle cx="19.6" cy="5" r="0.9" />
      <circle cx="20.2" cy="10" r="0.7" />
    </>
  ),
  'status-gel': (
    <path d="M3 3.5 H21 V7 H3 Z M4 7 L6.5 17.5 L9 7 Z M10 7 L12 21.5 L14 7 Z M15 7 L17.5 15 L20 7 Z" />
  ),
  'status-esquive': (
    <path
      fillRule="evenodd"
      d="M19.5 3 C11.5 3.5 6.4 9 5.6 17.6 L4 21 L5.4 20.8 L7.4 18.2 C15 17.8 19.6 11.6 19.5 3 Z M7.3 18.1 L17.4 5.1 L17.9 5.5 L7.9 18.6 Z"
    />
  ),
  'status-epines': <path d={star(9, 10.5, 5)} />,
  'status-entrave': (
    <g {...line} strokeWidth={2.2}>
      <rect x="2.5" y="8.6" width="11" height="6.8" rx="3.4" transform="rotate(-30 8 12)" />
      <rect x="10.5" y="8.6" width="11" height="6.8" rx="3.4" transform="rotate(-30 16 12)" />
    </g>
  ),
  // Altérations des pouvoirs : le même dessin que le bouton du pouvoir qui les pose (une chose, un dessin).
  // Fantôme : la dague, doublée de son contour décalé (les coups en plus).
  'status-fantome': (
    <>
      <g transform="translate(-2.9 -2.9) rotate(45 12 12)" {...line} strokeWidth={1.5}>
        <path d="M12 1.8 L14.1 5.2 V13.4 H9.9 V5.2 Z M7.2 13.4 H16.8 V15.6 H7.2 Z M10.9 15.6 H13.1 V19.6 H10.9 Z" />
      </g>
      <g transform="translate(1.2 1.2) rotate(45 12 12)">{dagger}</g>
    </>
  ),
  // Réserve : un losange de mana gardé dans un anneau.
  'status-reserve': (
    <>
      <circle cx="12" cy="12" r="9" {...line} strokeWidth={2.2} />
      <path d="M12 6 L16.4 12 L12 18 L7.6 12 Z" />
    </>
  ),
  // Écho : un orbe et deux ondes de chaque côté.
  'status-echo': (
    <>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M7.5 7.5 A6.4 6.4 0 0 0 7.5 16.5 M16.5 7.5 A6.4 6.4 0 0 1 16.5 16.5" {...line} strokeWidth={2.2} />
      <path d="M4.4 4.4 A10.7 10.7 0 0 0 4.4 19.6 M19.6 4.4 A10.7 10.7 0 0 1 19.6 19.6" {...line} strokeWidth={1.7} />
    </>
  ),

  // Pouvoirs du héros (boutons ronds sous la main), d'après la conception (docs/CONCEPTION-ASHENVALE.md §2.2).
  // Sang bouillant : deux gouttes superposées, la seconde au trait, coupée là où la première passe devant.
  'power-sang-bouillant': (
    <>
      <path d={drop(9, 15.8, 5.4)} />
      <path d="M15.6 2.2 C15.6 2.2 20.6 8 20.6 11.6 A5 5 0 0 1 15.7 16.6 M15.6 2.2 C15.6 2.2 13.7 4.4 12.3 6.8" {...line} strokeWidth={1.9} />
    </>
  ),
  // Charge : un écu lancé, trois traits de vitesse derrière lui.
  'power-charge': (
    <>
      <path d={shield} transform="translate(15.4 12) scale(0.74) translate(-12 -12)" />
      <path d="M2.6 8.2 H7.4 M1.6 12 H8 M2.6 15.8 H7.4" {...line} strokeWidth={2.1} />
    </>
  ),
  'power-lame-fantome': (
    <>
      <g transform="translate(-2.9 -2.9) rotate(45 12 12)" {...line} strokeWidth={1.5}>
        <path d="M12 1.8 L14.1 5.2 V13.4 H9.9 V5.2 Z M7.2 13.4 H16.8 V15.6 H7.2 Z M10.9 15.6 H13.1 V19.6 H10.9 Z" />
      </g>
      <g transform="translate(1.2 1.2) rotate(45 12 12)">{dagger}</g>
    </>
  ),
  // Contagion : trois gouttes reliées (ce qu'une cible a, les autres le reçoivent).
  'power-contagion': (
    <>
      <path d="M12 9.6 L7 15.2 M12 9.6 L17 15.2 M8.4 18.6 H15.6" {...line} strokeWidth={1.6} />
      <path d={drop(12, 7.4, 2.7)} />
      <path d={drop(5.6, 17.8, 2.7)} />
      <path d={drop(18.4, 17.8, 2.7)} />
    </>
  ),
  // Récupération : une flèche qui revient en arc de cercle (empennage au départ, pointe au retour).
  'power-recuperation': (
    <>
      <path d="M7.6 18.4 A7.6 7.6 0 1 1 16.9 17.6" {...line} strokeWidth={2.1} />
      <path d="M14.6 19.8 L19 18.9 L15.7 15.4 Z" />
      <path d="M7.6 18.4 L8.7 21.2 M7.6 18.4 L10.6 18.3" {...line} strokeWidth={1.7} />
    </>
  ),
  // Mise à mort : la cible de la Marque, barrée d'une croix.
  'power-mise-a-mort': (
    <>
      <circle cx="12" cy="12" r="7.8" {...line} strokeWidth={2} />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M4.2 4.2 L19.8 19.8 M19.8 4.2 L4.2 19.8" {...line} strokeWidth={2.4} />
    </>
  ),
  'power-echo': (
    <>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M7.5 7.5 A6.4 6.4 0 0 0 7.5 16.5 M16.5 7.5 A6.4 6.4 0 0 1 16.5 16.5" {...line} strokeWidth={2.2} />
      <path d="M4.4 4.4 A10.7 10.7 0 0 0 4.4 19.6 M19.6 4.4 A10.7 10.7 0 0 1 19.6 19.6" {...line} strokeWidth={1.7} />
    </>
  ),
  'power-canalisation': (
    <>
      <circle cx="12" cy="12" r="9" {...line} strokeWidth={2.2} />
      <path d="M12 6 L16.4 12 L12 18 L7.6 12 Z" />
    </>
  ),

  // Nœuds de carte
  'node-combat': (
    <>
      {sword}
      <g transform="translate(24 0) scale(-1 1)">{sword}</g>
    </>
  ),
  'node-elite': (
    <path
      fillRule="evenodd"
      d="M12 5 C7.6 5 5 8 5 11.6 C5 13.8 6 15.2 7.4 16 V19 H9.4 V17.4 H11 V19 H13 V17.4 H14.6 V19 H16.6 V16 C18 15.2 19 13.8 19 11.6 C19 8 16.4 5 12 5 Z M7.7 11.6 A1.7 1.7 0 1 0 11.1 11.6 A1.7 1.7 0 1 0 7.7 11.6 Z M12.9 11.6 A1.7 1.7 0 1 0 16.3 11.6 A1.7 1.7 0 1 0 12.9 11.6 Z M12 13.6 L11.1 15.2 H12.9 Z M6.4 7.2 C4.2 6.4 2.6 4.6 2.6 2.4 C4 3.8 5.8 4.2 7.8 5.6 Z M17.6 7.2 C19.8 6.4 21.4 4.6 21.4 2.4 C20 3.8 18.2 4.2 16.2 5.6 Z"
    />
  ),
  'node-evenement': (
    <g {...line} strokeWidth={1.9}>
      <path d="M7 4.5 H17.5 A2 2 0 0 1 17.5 8.5 H16.5 V18 A2 2 0 0 1 14.5 20 H5.5 A2 2 0 0 1 5.5 16 H7 Z" />
      <path d="M7 16 V6.5 A2 2 0 0 0 5 4.5" />
      <path d="M10 10 H13.5 M10 13 H13.5" />
    </g>
  ),
  'node-marchand': (
    <path
      fillRule="evenodd"
      d="M9 3 H15 L13.4 6.2 C17.6 8 20 11.6 20 15 A5.5 5.5 0 0 1 14.5 20.5 H9.5 A5.5 5.5 0 0 1 4 15 C4 11.6 6.4 8 10.6 6.2 Z M9.6 14.5 A2.4 2.4 0 1 0 14.4 14.5 A2.4 2.4 0 1 0 9.6 14.5 Z"
    />
  ),
  'node-repos': (
    <>
      <path d="M12 3 C13 6 16.5 7.5 16.5 11.5 A4.5 4.5 0 0 1 7.5 11.5 C7.5 9.5 8.5 8.5 9.5 7.5 C9.8 8.7 10.4 9.3 11.3 9.7 C11 8 11 5.5 12 3 Z" />
      <path d="M4 20.5 L20 16 M4 16 L20 20.5" {...line} strokeWidth={2.6} />
    </>
  ),
  'node-tresor': (
    <path
      fillRule="evenodd"
      d="M4 10 V8 A4 4 0 0 1 8 4 H16 A4 4 0 0 1 20 8 V10 Z M4 11.4 H20 V19 A1 1 0 0 1 19 20 H5 A1 1 0 0 1 4 19 Z M10.8 13 H13.2 V16.4 H10.8 Z"
    />
  ),
  'node-boss': <path d="M3 8 L7.5 12 L12 4.5 L16.5 12 L21 8 L19.5 18 H4.5 Z M4.5 19.4 H19.5 V21 H4.5 Z" />,

  // Éléments
  'element-physique': sword,
  'element-feu': (
    <path
      fillRule="evenodd"
      d={`${flame} M12 13 C13.6 14.4 14.6 15.4 14.6 16.8 A2.6 2.6 0 0 1 9.4 16.8 C9.4 15.4 10.4 14.4 12 13 Z`}
    />
  ),
  'element-glace': (
    <g {...line} strokeWidth={1.9}>
      {snowArm}
      <g transform="rotate(60 12 12)">{snowArm}</g>
      <g transform="rotate(120 12 12)">{snowArm}</g>
    </g>
  ),
  'element-foudre': <path d="M13.5 2 L5 13.5 H11 L9.8 22 L19 9.6 H13 Z" />,
  'element-poison': (
    <path
      fillRule="evenodd"
      d="M9 2.5 H15 V4.2 H14 V8.6 L19.2 17.4 A2.6 2.6 0 0 1 17 21.4 H7 A2.6 2.6 0 0 1 4.8 17.4 L10 8.6 V4.2 H9 Z M10.9 9.4 L8.4 13.6 H15.6 L13.1 9.4 Z"
    />
  ),
  'element-arcane': (
    <>
      <path d="M11 3 C11.7 8.6 14.4 11.3 20 12 C14.4 12.7 11.7 15.4 11 21 C10.3 15.4 7.6 12.7 2 12 C7.6 11.3 10.3 8.6 11 3 Z" />
      <path d="M19 2.5 C19.3 4.4 19.9 5 21.8 5.3 C19.9 5.6 19.3 6.2 19 8.1 C18.7 6.2 18.1 5.6 16.2 5.3 C18.1 5 18.7 4.4 19 2.5 Z" />
    </>
  ),

  // Interface
  or: (
    <>
      <path
        fillRule="evenodd"
        d="M2.5 12 A9.5 9.5 0 1 0 21.5 12 A9.5 9.5 0 1 0 2.5 12 Z M4.7 12 A7.3 7.3 0 1 1 19.3 12 A7.3 7.3 0 1 1 4.7 12 Z"
      />
      <path fillRule="evenodd" d="M6.4 12 A5.6 5.6 0 1 0 17.6 12 A5.6 5.6 0 1 0 6.4 12 Z M11.1 8.6 H12.9 V15.4 H11.1 Z" />
    </>
  ),
  coeur: (
    <path d="M12 20.5 C5.5 16 2.5 12.4 2.5 8.6 A4.8 4.8 0 0 1 12 6.4 A4.8 4.8 0 0 1 21.5 8.6 C21.5 12.4 18.5 16 12 20.5 Z" />
  ),
  energie: <path d="M12 2 L19.5 12 L12 22 L4.5 12 Z" />,
  deck: (
    <>
      <rect x="8" y="2.6" width="11" height="15" rx="1.8" transform="rotate(12 13.5 10)" {...line} strokeWidth={1.8} />
      <rect x="4.5" y="6" width="11" height="15" rx="1.8" />
    </>
  ),
  reglages: <path fillRule="evenodd" d={gear(8, 10.4, 7.4, 3.2)} />,
  'son-on': (
    <>
      <path d="M3 9 H7 L12 4.5 V19.5 L7 15 H3 Z" />
      <path d="M15.5 8.5 A5 5 0 0 1 15.5 15.5 M18.2 5.8 A8.8 8.8 0 0 1 18.2 18.2" {...line} strokeWidth={2} />
    </>
  ),
  'son-off': (
    <>
      <path d="M3 9 H7 L12 4.5 V19.5 L7 15 H3 Z" />
      <path d="M15.5 9 L21 14.5 M21 9 L15.5 14.5" {...line} strokeWidth={2.2} />
    </>
  ),
  animations: (
    <>
      <circle cx="16" cy="12" r="4.8" />
      <path d="M2.5 8.2 H8.6 M4 12 H9.4 M2.5 15.8 H8.6" {...line} strokeWidth={2} />
    </>
  ),
  fermer: <path d="M5.5 5.5 L18.5 18.5 M18.5 5.5 L5.5 18.5" {...line} strokeWidth={2.6} />,
  fleche: <path d="M4 12 H19 M13.5 6 L19.5 12 L13.5 18" {...line} strokeWidth={2.6} />,
  xp: <path d={star(5, 10.6, 4.6)} />,
  armure: <path fillRule="evenodd" d={`${shield} M12 4.9 L17.6 6.9 V11.2 C17.6 15 15.4 17.7 12 19.2 Z`} />,
  // Arbre de compétences : trois nœuds reliés en Y (le rang du dessous et une fourche), comme sur son écran.
  arbre: (
    <>
      <path d="M12 16 V12.4 L7.4 8.2 M12 12.4 L16.6 8.2" {...line} strokeWidth={2.3} />
      <circle cx="12" cy="19" r="3.1" />
      <circle cx="6" cy="6.4" r="3.1" />
      <circle cx="18" cy="6.4" r="3.1" />
    </>
  ),
  // Échange des deux côtés d'une fourche : deux flèches opposées.
  echange: <path d="M4.5 8.5 H18 M14.5 4.8 L18.5 8.5 L14.5 12.2 M19.5 15.5 H6 M9.5 11.8 L5.5 15.5 L9.5 19.2" {...line} strokeWidth={2.3} />,
  // Réinitialiser l'arbre : trois quarts de cercle au trait (comme l'échange) qui tournent à rebours, la pointe en haut
  // vers la gauche.
  reinitialiser: (
    <>
      <path d="M4.5 12.5 A7.5 7.5 0 1 0 12 5" {...line} strokeWidth={2.3} />
      <path d="M7.6 5 L12.8 1.2 V8.8 Z" />
    </>
  ),
  // Page verrouillée de l'arbre : un cadenas, l'anse au trait, le corps plein percé d'un trou de serrure.
  cadenas: (
    <>
      <path d="M7.8 10.5 V7.6 A4.2 4.2 0 0 1 16.2 7.6 V10.5" {...line} strokeWidth={2.3} />
      <path fillRule="evenodd" d="M5 10.2 H19 V21 H5 Z M12 12.6 A1.7 1.7 0 0 0 11.1 15.75 V18.4 H12.9 V15.75 A1.7 1.7 0 0 0 12 12.6 Z" />
    </>
  ),
  // Coup mortel annoncé : un crâne plein, orbites, nez et dents percés.
  crane: (
    <path
      fillRule="evenodd"
      d="M12 2.5 C6.8 2.5 3.5 6.1 3.5 10.6 C3.5 13.4 4.8 15.3 6.8 16.4 V19.6 C6.8 20.4 7.4 21 8.2 21 H15.8 C16.6 21 17.2 20.4 17.2 19.6 V16.4 C19.2 15.3 20.5 13.4 20.5 10.6 C20.5 6.1 17.2 2.5 12 2.5 Z M6.2 11.2 A2.4 2.2 0 1 0 11 11.2 A2.4 2.2 0 1 0 6.2 11.2 Z M13 11.2 A2.4 2.2 0 1 0 17.8 11.2 A2.4 2.2 0 1 0 13 11.2 Z M12 13.7 L13.3 16 H10.7 Z M10 18.3 H11.1 V21 H10 Z M12.9 18.3 H14 V21 H12.9 Z"
    />
  ),
  // Fin du tour : un sablier, deux barres, le verre au trait, le sable tombé en bas et ce qui reste en haut.
  sablier: (
    <>
      <path d="M5 2.8 H19 M5 21.2 H19" {...line} strokeWidth={2.4} />
      <path
        d="M7 3 C7 8 10.8 9.6 10.8 12 C10.8 14.4 7 16 7 21 M17 3 C17 8 13.2 9.6 13.2 12 C13.2 14.4 17 16 17 21"
        {...line}
        strokeWidth={1.9}
      />
      <path d="M9.2 7.4 H14.8 C14.2 8.8 12.6 9.8 12 10.8 C11.4 9.8 9.8 8.8 9.2 7.4 Z M12 15.2 C13 16 15.4 17.4 15.8 20 H8.2 C8.6 17.4 11 16 12 15.2 Z" />
    </>
  ),
  // Retour à l'accueil (la partie reste gardée) : une maison, sa porte percée.
  accueil: <path fillRule="evenodd" d="M2.6 11.4 L12 3 L21.4 11.4 L20 13 L19 12.1 V21 H5 V12.1 L4 13 Z M10 21 V15 H14 V21 Z" />,
  // Planches de contrôle de l'accueil. Lieux et écrans : deux sommets sous une lune.
  lieux: (
    <>
      <path d="M1.5 20.5 L8.6 8.6 L12.8 15 L15.6 11.2 L22.5 20.5 Z" />
      <circle cx="17.6" cy="5.4" r="2.5" />
    </>
  ),
  // Kit des composants : trois pièces carrées et une ronde.
  kit: <path d="M3 3 H10.6 V10.6 H3 Z M13.4 3 H21 V10.6 H13.4 Z M3 13.4 H10.6 V21 H3 Z M13.4 17.2 A3.8 3.8 0 1 0 21 17.2 A3.8 3.8 0 1 0 13.4 17.2 Z" />,
  // Effets : un éclat à huit branches.
  fx: <path d={star(8, 10.6, 4.4)} />,
  // Pouvoir sans dessin propre (contenu de test) : une étoile à quatre branches dans un anneau.
  pouvoir: (
    <>
      <circle cx="12" cy="12" r="9" {...line} strokeWidth={2} />
      <path d="M12 5.4 C12.5 9.6 14.4 11.5 18.6 12 C14.4 12.5 12.5 14.4 12 18.6 C11.5 14.4 9.6 12.5 5.4 12 C9.6 11.5 11.5 9.6 12 5.4 Z" />
    </>
  ),
}

/**
 * Icônes d'effet : celles des intentions, altérations, éléments et de l'interface quand elles existent (une même
 * chose garde un seul dessin partout), quatre dessins propres sinon (écu fendu, cœur fêlé, carte ajoutée, rosace).
 */
const EFFECT: Record<EffectGlyph, ReactElement> = {
  degats: BASE['intent-attaque'],
  // Écu fendu en deux moitiés écartées : dégâts en plus contre une cible qui a de l'armure.
  'brise-armure': (
    <>
      <path d="M12 2.2 L10.4 7.6 L13.2 11.4 L10.8 15.8 L12 21.8 C7.4 20 4 16.4 4 11.2 V5 Z" transform="translate(-1.1 0.3) rotate(-4 12 12)" />
      <path d="M12 2.2 L20 5 V11.2 C20 16.4 16.6 20 12 21.8 L10.8 15.8 L13.2 11.4 L10.4 7.6 Z" transform="translate(1.1 0.3) rotate(4 12 12)" />
    </>
  ),
  armure: BASE['intent-defense'],
  soin: BASE.coeur,
  // Cœur fêlé, ses deux moitiés ouvertes depuis la pointe : PV perdus sans coup ni armure.
  'perte-pv': (
    <>
      <path
        d="M12 6.4 L10.6 10.4 L13.2 13.4 L11 16.6 L12 20.5 C5.5 16 2.5 12.4 2.5 8.6 A4.8 4.8 0 0 1 12 6.4 Z"
        transform="translate(-0.5 0) rotate(-8 12 20.5)"
      />
      <path
        d="M12 6.4 A4.8 4.8 0 0 1 21.5 8.6 C21.5 12.4 18.5 16 12 20.5 L11 16.6 L13.2 13.4 L10.6 10.4 Z"
        transform="translate(0.5 0) rotate(8 12 20.5)"
      />
    </>
  ),
  pioche: BASE.deck,
  mana: BASE.energie,
  xp: BASE.xp,
  // Carte percée d'un « + » : carte ajoutée en main ou en défausse.
  carte: (
    <path
      fillRule="evenodd"
      d="M7.2 2.5 H16.8 A2.2 2.2 0 0 1 19 4.7 V19.3 A2.2 2.2 0 0 1 16.8 21.5 H7.2 A2.2 2.2 0 0 1 5 19.3 V4.7 A2.2 2.2 0 0 1 7.2 2.5 Z M10.8 7.6 V10.8 H7.6 V13.2 H10.8 V16.4 H13.2 V13.2 H16.4 V10.8 H13.2 V7.6 Z"
    />
  ),
  invocation: BASE['intent-invocation'],
  // Rosace de quatre pétales effilés autour d'un point : les quatre éléments du bonus élémentaire.
  elementaire: (
    <>
      <path d={petal} />
      <path d={petal} transform="rotate(90 12 12)" />
      <path d={petal} transform="rotate(180 12 12)" />
      <path d={petal} transform="rotate(270 12 12)" />
      <circle cx="12" cy="12" r="1.7" />
    </>
  ),
  feu: BASE['element-feu'],
  glace: BASE['element-glace'],
  foudre: BASE['element-foudre'],
  arcane: BASE['element-arcane'],
  'coup-double': BASE['node-combat'],
  force: BASE['status-force'],
  rage: BASE['status-rage'],
  marque: BASE['status-marque'],
  saignement: BASE['status-saignement'],
  poison: BASE['status-poison'],
  brulure: BASE['status-brulure'],
  gel: BASE['status-gel'],
  esquive: BASE['status-esquive'],
  epines: BASE['status-epines'],
  entrave: BASE['status-entrave'],
  fantome: BASE['status-fantome'],
  reserve: BASE['status-reserve'],
  echo: BASE['status-echo'],
  // Trèfle à quatre feuilles en cœur et sa tige : Chance, pari, coup de chance.
  chance: (
    <>
      <g transform="translate(-1.8 -2.4) scale(1.15)">
        <path d={leaf} transform="rotate(45 12 12)" />
        <path d={leaf} transform="rotate(135 12 12)" />
        <path d={leaf} transform="rotate(225 12 12)" />
        <path d={leaf} transform="rotate(315 12 12)" />
      </g>
      <path d="M12 12.4 C12.2 16.4 13.4 19.6 16.2 22.4" {...line} strokeWidth={2.2} />
    </>
  ),
}

/** Le nom d'icône existe-t-il ? (glyphe d'un pouvoir lu dans le contenu, simple chaîne). */
export function isIconName(name: string): name is IconName {
  return Object.hasOwn(GLYPHS, name)
}

/** Icône du bouton d'un pouvoir : son glyphe s'il est dessiné, sinon l'étoile générique. */
export function powerIcon(glyph: string): IconName {
  return isIconName(glyph) ? glyph : 'pouvoir'
}

/** Tous les glyphes d'effet, dans l'ordre de l'union EffectGlyph (planche ?kit, tests). */
export const EFFECT_GLYPHS = Object.keys(EFFECT) as EffectGlyph[]

const EFFECT_ICONS = Object.fromEntries(EFFECT_GLYPHS.map((g) => [`effect-${g}`, EFFECT[g]])) as Record<EffectIconName, ReactElement>

export const GLYPHS: Record<IconName, ReactElement> = { ...BASE, ...EFFECT_ICONS }

export const ICON_NAMES = Object.keys(GLYPHS) as IconName[]
