// L'arbre de compétences de l'accueil, au milieu des héros : le visuel peint (l'arbre devant sa lune), dont le noir est
// devenu transparent pour qu'il se fonde dans la brume (tools/visuels-heros/arbre.swift). Chaque point à dépenser
// allume un nœud cyan sur une touffe du feuillage ; sans point, aucun nœud ne charge le dessin.
import treeArt from '../../assets/arbre-accueil.png'
import { cx } from '../../components/util'
import { TREE_KNOTS, TREE_VIEW } from './homeLook'
import styles from './HomeTree.module.css'

/** Ordre d'allumage : la cime, puis vers les côtés, la petite touffe du dedans en dernier. */
const LIGHT_ORDER = [5, 4, 6, 2, 8, 0, 7, 1, 3]

export function HomeTree({ lit, className }: { lit: number; className?: string }) {
  const on = new Set(LIGHT_ORDER.slice(0, lit))
  return (
    <svg viewBox={`0 0 ${TREE_VIEW.w} ${TREE_VIEW.h}`} className={cx(styles.tree, className)} aria-hidden="true" focusable="false">
      <image href={treeArt} width={TREE_VIEW.w} height={TREE_VIEW.h} />
      {/* Le pointeur ne prend que l'arbre : sa couronne avec la lune, puis le tronc et les racines */}
      <ellipse cx={TREE_VIEW.w / 2} cy={330} rx={TREE_VIEW.w / 2} ry={320} className={styles.hit} />
      <rect x={210} y={560} width={370} height={TREE_VIEW.h - 560} className={styles.hit} />
      {TREE_KNOTS.map((k, i) =>
        on.has(i) ? (
          <g key={i} className={styles.knot} style={{ animationDelay: `${(i % 3) * -0.6}s` }}>
            <circle cx={k.x} cy={k.y} r={40} className={styles.glow} />
            <circle cx={k.x} cy={k.y} r={20} className={styles.bead} />
          </g>
        ) : null,
      )}
    </svg>
  )
}
