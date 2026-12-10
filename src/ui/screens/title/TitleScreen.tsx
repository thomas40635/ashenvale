// Accueil : le logo du concepteur en haut ; au sol, dans la brume, l'arbre de compétences (son visuel peint) et les héros
// debout autour de lui, une partie chacun (homeLook.ts). Un clic sur un héros en cours de partie la continue, sur un
// héros sans partie en commence une ; un clic sur l'arbre l'ouvre. Au coin haut droit, les planches de contrôle et les
// paramètres (HomeBar). Choisir un héros : il s'avance, les autres et l'arbre s'effacent, le logo aussi ; le départ vers
// la partie (brume, décor) est mené par l'appelant (MenuShell).
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { HeroRuns } from '../../../game/run'
import type { HeroId } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Tooltip } from '../../components/Tooltip'
import { cx } from '../../components/util'
import type { CssVars } from '../../components/util'
import { Icon } from '../../icons/Icon'
import type { Settings } from '../../settings'
import { focusEntry } from '../shared/focus'
import { tokenS } from '../shared/motion'
import { PointsBadge } from '../tree/TreeAccess'
import { pointsText, treeAccessLabel } from '../tree/treeLook'
import { HomeBar } from './HomeBar'
import type { Board } from './HomeBar'
import { HomeHeroSpot } from './HomeHero'
import { HOME, HOME_ENTRY, heroEntryRanks, heroSpots, homeHeroes, litKnots, TREE_KNOTS } from './homeLook'
import { HomeTree } from './HomeTree'
import { Logo } from './Logo'
import styles from './TitleScreen.module.css'

export type { Board } from './HomeBar'

export interface TitleScreenProps {
  /** Parties en cours, une par héros. */
  saves: HeroRuns
  wins: number
  /** Continue la partie du héros : appelé dès le clic (l'appelant mène le départ). */
  onContinue: (heroId: HeroId) => void
  /** Commence une partie avec le héros : appelé dès le clic (l'appelant mène le départ). */
  onStart: (heroId: HeroId) => void
  /** Le héros repart de zéro : sa partie est effacée. */
  onReset: (heroId: HeroId) => void
  /** Ouvre l'arbre de compétences (entre deux runs). Absent : l'arbre n'est qu'un décor. */
  onTree?: () => void
  /** Points d'arbre à dépenser : autant de nœuds allumés, et la pastille. */
  treePoints?: number
  /** Réglages : le bouton « Paramètres » n'apparaît qu'avec eux. */
  settings?: Settings
  onSettings?: (patch: Partial<Settings>) => void
  systemReduced?: boolean
  /** Ouvre une planche de contrôle ; défaut : la page de la planche. */
  onBoard?: (board: Board) => void
  /**
   * Le logo arrive avec l'écran (défaut). Faux en venant de l'écran titre : son logo vient de se poser à cette place
   * (SplashScreen.tsx), celui de l'accueil y est déjà.
   */
  logoIn?: boolean
}

const EASE = [0.2, 0.8, 0.2, 1] as const

/** Page d'une planche de contrôle (même adresse, autre requête). */
function openBoard(board: Board): void {
  window.location.search = `?${board}`
}

export function TitleScreen({
  saves,
  wins,
  onContinue,
  onStart,
  onReset,
  onTree,
  treePoints = 0,
  settings,
  onSettings,
  systemReduced = false,
  onBoard = openBoard,
  logoIn = true,
}: TitleScreenProps) {
  const ground = useRef<HTMLDivElement>(null)
  const heroes = useMemo(() => homeHeroes(saves), [saves])
  const spots = heroSpots(heroes.length)
  const ranks = heroEntryRanks(spots)
  const [chosen, setChosen] = useState<HeroId | null>(null)
  const gone = chosen !== null
  const slow = tokenS('--t-slow', 480)
  /** Sortie de la brume (HOME_ENTRY) : flou de départ, nul en animations réduites. */
  const haze = slow > 0 ? `blur(${HOME_ENTRY.blur}px)` : 'blur(0px)'

  // Arrivée au clavier : le premier héros en cours de partie, sinon le premier.
  useEffect(() => {
    const first = ground.current?.querySelector<HTMLElement>('[data-alive] > * > button[aria-label]')
    focusEntry(first ?? ground.current?.querySelector<HTMLElement>('[data-hero] > * > button[aria-label]'))
  }, [])

  const play = (heroId: HeroId, resume: boolean) => {
    if (gone) return
    playSfx('play')
    setChosen(heroId)
    if (resume) onContinue(heroId)
    else onStart(heroId)
  }

  const vars: CssVars = {
    '--home-hero': `${HOME.heroSize}px`,
    '--home-tree-w': `${HOME.treeW}px`,
    '--home-tree-h': `${HOME.treeH}px`,
  }
  const treeHint = treePoints > 0 ? `${pointsText(treePoints)} à dépenser` : null

  return (
    <div className={styles.screen} style={vars}>
      <motion.div
        className={styles.top}
        initial={logoIn ? { opacity: 0, y: 18 } : false}
        animate={gone ? { opacity: 0, y: -18 } : { opacity: 1, y: 0 }}
        transition={{ duration: gone ? slow : slow * 2, ease: EASE }}
      >
        <h1 className={styles.mast}>
          <Logo className={styles.logo} />
        </h1>
        {wins > 0 ? (
          <motion.div
            className={styles.wins}
            initial={logoIn ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: slow * 1.4, delay: slow * HOME_ENTRY.hero.delay, ease: EASE }}
          >
            <Tooltip content="Parties gagnées" focusable>
              <span className={styles.winsInner} aria-label={`${wins} partie${wins > 1 ? 's' : ''} gagnée${wins > 1 ? 's' : ''}`}>
                <Icon name="xp" className={styles.star} />
                {wins}
              </span>
            </Tooltip>
          </motion.div>
        ) : null}
      </motion.div>

      {gone ? null : <HomeBar onBoard={onBoard} settings={settings} onSettings={onSettings} systemReduced={systemReduced} />}

      <motion.div
        className={styles.groundMist}
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: slow * HOME_ENTRY.ground.dur, delay: slow * HOME_ENTRY.ground.delay, ease: 'easeOut' }}
      />
      <div ref={ground} className={styles.ground} role="group" aria-label="Héros">
        <motion.div
          className={cx(styles.treeSpot, gone && styles.gone)}
          initial={{ opacity: 0, y: HOME_ENTRY.rise, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: slow * HOME_ENTRY.tree.dur, delay: slow * HOME_ENTRY.tree.delay, ease: EASE }}
        >
          {/* Le flou se dissipe sur un calque intérieur : l'emplacement garde son filtre pour le recul au survol. */}
          <motion.div
            className={styles.treeHaze}
            initial={{ filter: haze }}
            animate={{ filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
            transition={{ duration: slow * HOME_ENTRY.tree.dur * 0.8, delay: slow * HOME_ENTRY.tree.delay, ease: 'easeOut' }}
          >
          {onTree ? (
            <button
              type="button"
              className={styles.treeButton}
              aria-label={treeAccessLabel(treePoints)}
              disabled={gone}
              onClick={() => {
                playSfx('click')
                onTree()
              }}
            >
              <HomeTree lit={litKnots(treePoints, TREE_KNOTS.length)} className={styles.tree} />
              <span className={styles.treeName}>
                Arbre de
                <br />
                compétences
                {/* Sous le nom, sans décaler l'arbre : le compteur des points, puis l'aide au survol */}
                <span className={styles.treeUnder}>
                  <PointsBadge points={treePoints} className={styles.badge} />
                  {treeHint ? <span className={styles.treeHint}>{treeHint}</span> : null}
                </span>
              </span>
            </button>
          ) : (
            <HomeTree lit={0} className={styles.tree} />
          )}
          </motion.div>
        </motion.div>
        {heroes.map((hero, i) => (
          <HomeHeroSpot
            key={hero.id}
            hero={hero}
            x={spots[i]}
            delay={slow * (HOME_ENTRY.hero.delay + ranks[i] * HOME_ENTRY.hero.step)}
            chosen={chosen === hero.id}
            gone={gone}
            onPlay={() => play(hero.id, hero.progress !== null)}
            onReset={() => {
              playSfx('click')
              onReset(hero.id)
            }}
          />
        ))}
      </div>
    </div>
  )
}
