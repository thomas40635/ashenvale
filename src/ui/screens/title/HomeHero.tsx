// Un héros de l'accueil, debout dans la brume : sa silhouette d'encre (son portrait détouré), son nom à ses pieds et, au
// survol, ce que fait un clic. En cours de partie : devant, l'œil allumé, son état au-dessus de la tête (acte, niveau,
// PV) et « Recommencer » à maintenir. Sans partie : en retrait, estompé, l'œil éteint ; il s'éveille au survol.
import { AnimatePresence, motion } from 'motion/react'
import { useRef } from 'react'
import type { RefObject } from 'react'
import { Illustration } from '../../art'
import { PlateCutout } from '../../art/creatures/kit'
import { Gauge } from '../../components/Gauge'
import { Tooltip } from '../../components/Tooltip'
import { cx } from '../../components/util'
import type { CssVars } from '../../components/util'
import { Icon } from '../../icons/Icon'
import { tokenS } from '../shared/motion'
import { HOME, HOME_ENTRY, heroActionText, heroLabel } from './homeLook'
import type { HomeHero } from './homeLook'
import { useHold } from './useHold'
import styles from './HomeHero.module.css'

const EASE = [0.2, 0.8, 0.2, 1] as const

export interface HomeHeroSpotProps {
  hero: HomeHero
  /** Abscisse depuis le milieu du sol. */
  x: number
  /** Retard de son arrivée, en secondes. */
  delay: number
  /** Héros choisi : il s'avance pendant que les autres s'effacent dans la brume. */
  chosen: boolean
  /** Un héros a été choisi : celui-ci s'efface. */
  gone: boolean
  onPlay: () => void
  onReset: () => void
}

/** « Recommencer » : maintenir l'appui efface la partie ; un anneau se remplit autour de la flèche. */
function ResetHold({ name, target, onReset }: { name: string; target: RefObject<HTMLDivElement | null>; onReset: () => void }) {
  const hold = useHold(target, HOME.holdMs, onReset)
  return (
    <Tooltip content="Maintenir pour recommencer" placement="top">
      <button type="button" className={styles.reset} aria-label={`Recommencer avec ${name} : maintenir pour effacer la partie`} {...hold}>
        <svg viewBox="0 0 24 24" className={styles.ring} aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" pathLength={1} className={styles.ringTrack} />
          <circle cx="12" cy="12" r="10.5" pathLength={1} className={styles.ringFill} />
        </svg>
        <Icon name="reinitialiser" className={styles.resetIcon} />
      </button>
    </Tooltip>
  )
}

export function HomeHeroSpot({ hero, x, delay, chosen, gone, onPlay, onReset }: HomeHeroSpotProps) {
  const spot = useRef<HTMLDivElement>(null)
  const p = hero.progress
  const slow = tokenS('--t-slow', 480)
  const entry = slow * HOME_ENTRY.hero.dur
  const vars: CssVars = { '--x': `${x}px`, '--back-y': `${HOME.backY}px`, '--back-s': HOME.backScale }
  return (
    <motion.div
      ref={spot}
      className={cx(styles.spot, p ? styles.alive : styles.asleep, chosen && styles.chosen, gone && !chosen && styles.gone)}
      style={vars}
      data-hero={hero.id}
      data-alive={p ? true : undefined}
      initial={{ opacity: 0, y: HOME_ENTRY.rise }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: entry, delay, ease: EASE }}
    >
      {/* Sortie de la brume : le flou se dissipe sur le corps (l'emplacement garde son filtre pour le recul au survol). */}
      <motion.div
        className={styles.body}
        initial={{ filter: slow > 0 ? `blur(${HOME_ENTRY.blur}px)` : 'blur(0px)' }}
        animate={{ filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
        transition={{ duration: entry * 0.8, delay, ease: 'easeOut' }}
      >
        <AnimatePresence>
          {p ? (
            <motion.div
              key="status"
              className={styles.status}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: slow, ease: EASE } }}
              transition={{ duration: slow * 1.4, delay: delay + slow * HOME_ENTRY.status, ease: EASE }}
            >
              <div className={styles.statusHead}>
                <span className={styles.act}>Acte {p.act}</span>
                <ResetHold name={hero.name} target={spot} onReset={onReset} />
              </div>
              <div className={styles.statusRow}>
                <span className={styles.level} aria-hidden="true">
                  <Icon name="xp" className={styles.star} />
                  {p.level}
                </span>
                <Gauge tone="hp" value={p.hp} max={p.maxHp} label={`${p.hp}/${p.maxHp}`} size="sm" icon="coeur" className={styles.hp} />
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
        <button type="button" className={styles.hero} aria-label={heroLabel(hero)} disabled={gone} onClick={onPlay}>
          <span className={styles.figure}>
            <PlateCutout.Provider value={true}>
              <Illustration art={hero.art} tone="creme" className={styles.art} />
            </PlateCutout.Provider>
          </span>
          <span className={styles.name}>{hero.name}</span>
          <span className={styles.hint}>
            <span className={styles.action}>{heroActionText(hero)}</span>
            <span className={styles.title}>{hero.title}</span>
          </span>
        </button>
      </motion.div>
    </motion.div>
  )
}
