// Ancien arbre de compétences de l'accueil (remplacé le 10/12 par le visuel peint, HomeTree), gardé faute d'historique
// du projet ; aucun écran ne l'affiche plus. Il était dessiné à l'encre au milieu des héros : un tronc noueux, trois maîtresses
// branches (comme les branches Force, Armure et Chance de son écran) et des nœuds ronds au bout des rameaux. Chaque point
// à dépenser allume un nœud en cyan.
import { useId } from 'react'
import { cx } from '../../components/util'
import styles from './InkTree.module.css'

/** Branches : tracé et épaisseur du trait (viewBox 420 × 430, le sol en bas). */
const LIMBS: readonly { d: string; w: number }[] = [
  // Maîtresses branches : gauche, milieu, droite.
  { d: 'M198 274C180 236 136 214 98 172', w: 18 },
  { d: 'M210 268C206 222 214 172 208 122C206 96 204 74 212 50', w: 15 },
  { d: 'M222 274C242 238 286 214 322 176', w: 18 },
  // Rameaux de gauche.
  { d: 'M132 208C116 226 92 234 60 232', w: 8 },
  { d: 'M112 188C98 162 96 134 104 106', w: 7 },
  { d: 'M98 172C78 162 58 160 42 168', w: 6 },
  // Rameaux du milieu.
  { d: 'M210 172C232 160 252 140 262 116', w: 7 },
  { d: 'M208 142C190 130 172 110 166 84', w: 6 },
  // Rameaux de droite.
  { d: 'M290 210C308 228 332 236 360 236', w: 8 },
  { d: 'M310 190C326 162 328 136 322 110', w: 7 },
  { d: 'M322 176C344 164 364 164 382 174', w: 6 },
  // Brindilles sans nœud.
  { d: 'M152 222C146 208 146 196 150 184', w: 3.5 },
  { d: 'M272 222C280 208 282 196 278 184', w: 3.5 },
  { d: 'M206 200C194 194 186 184 182 172', w: 3 },
  { d: 'M234 156C244 160 252 168 256 178', w: 3 },
  { d: 'M84 220C80 236 72 248 62 256', w: 3 },
  { d: 'M338 222C346 238 356 248 368 254', w: 3 },
]

/** Tronc plein, évasé en racines. */
const TRUNK =
  'M146 430C170 422 182 404 186 378C190 340 186 302 192 262C198 250 222 250 228 262C234 302 230 340 234 378C238 404 250 422 276 430Z'

/** Racines qui courent au sol. */
const ROOTS = 'M188 418C170 424 150 428 122 430M232 418C252 424 276 428 304 430M200 424C196 428 192 430 186 431'


/** Nœuds au bout des rameaux (viewBox 420 × 430), de gauche à droite. */
const TREE_KNOTS: readonly { x: number; y: number }[] = [
  { x: 42, y: 168 },
  { x: 60, y: 232 },
  { x: 104, y: 104 },
  { x: 166, y: 82 },
  { x: 212, y: 48 },
  { x: 262, y: 114 },
  { x: 322, y: 108 },
  { x: 382, y: 174 },
  { x: 360, y: 236 },
]

/** Ordre d'allumage : du sommet vers les côtés. */
const LIGHT_ORDER = [4, 3, 5, 2, 6, 0, 7, 1, 8]

/**
 * Bords d'encre de l'arbre : le filtre des illustrations (InkDefs, ink-rough) ne couvre que leur viewBox de 200 ; celui-ci
 * reprend ses deux déformations, à l'échelle du dessin, sur tout le viewBox de l'arbre.
 */
function RoughDef({ id }: { id: string }) {
  return (
    <filter id={id} filterUnits="userSpaceOnUse" x={-20} y={-20} width={460} height={470} colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves={2} seed={3} result="warp" />
      <feDisplacementMap in="SourceGraphic" in2="warp" scale={5} xChannelSelector="R" yChannelSelector="G" result="bent" />
      <feTurbulence type="fractalNoise" baseFrequency="0.14" numOctaves={1} seed={8} result="bristle" />
      <feDisplacementMap in="bent" in2="bristle" scale={1.8} xChannelSelector="G" yChannelSelector="R" />
    </filter>
  )
}

export function InkTree({ lit, className }: { lit: number; className?: string }) {
  const on = new Set(LIGHT_ORDER.slice(0, lit))
  const rough = `home-tree-rough-${useId().replace(/[^\w-]/g, '')}`
  return (
    <svg viewBox="0 0 420 430" className={cx(styles.tree, className)} aria-hidden="true" focusable="false">
      <defs>
        <RoughDef id={rough} />
      </defs>
      <ellipse cx={212} cy={150} rx={196} ry={128} className={styles.hit} />
      <g filter={`url(#${rough})`}>
        <path d={TRUNK} className={styles.wood} />
        <path d={ROOTS} className={styles.limb} strokeWidth={6} />
        {LIMBS.map((l, i) => (
          <path key={i} d={l.d} className={styles.limb} strokeWidth={l.w} />
        ))}
        {/* Lumière sur le flanc gauche du tronc et des branches */}
        <path d="M194 380C192 340 192 300 198 268M188 262C170 232 140 214 112 186" className={styles.edge} />
      </g>
      {TREE_KNOTS.map((k, i) => (
        <g key={i} className={cx(styles.knot, on.has(i) && styles.lit)} style={{ animationDelay: `${(i % 3) * -0.6}s` }}>
          <circle cx={k.x} cy={k.y} r={20} className={styles.glow} />
          <circle cx={k.x} cy={k.y} r={10.5} className={styles.bead} />
        </g>
      ))}
    </svg>
  )
}
