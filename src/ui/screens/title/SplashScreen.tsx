// Écran titre, avant l'accueil : la citadelle au loin sous la cendre (décor vivant, MenuShell), le logo en grand et
// « Continuer ». Arrivée : on sort de la brume épaisse en marchant pendant que le décor s'avance, le logo émerge du
// flou, un éclair le salue, puis le bouton paraît. Sortie : on avance dans le décor, la brume s'épaissit, le logo monte
// se poser à sa place sur l'accueil (splashLook.ts), qui se lève autour de lui, sur son propre décor.
import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { parseDuration } from '../../fx/tokens'
import { mistDuration, mistIn, mistVeil, mistWalk, MIST_MS } from '../../mist/mistState'
import { useStageSize } from '../../stage'
import { tokenS } from '../shared/motion'
import { exitSwitchMs } from '../shared/useEncounterExit'
import { Logo } from './Logo'
import { readSplashTokens, SPLASH, splashFit, splashMs } from './splashLook'
import styles from './SplashScreen.module.css'

export interface SplashScreenProps {
  /** Départ en cours (MenuShell) : le logo monte, le bouton s'efface. */
  leaving: boolean
  speed: number
  reduced: boolean
  /** Continuer vers l'accueil : l'appelant mène le départ. */
  onContinue: () => void
}

const EASE = [0.2, 0.8, 0.2, 1] as const
/** Montée du logo : douce au départ et à l'arrivée, sur le temps du départ (exitSwitchMs). */
const FLIGHT_EASE = [0.65, 0, 0.35, 1] as const

function rootMs(name: string, fallback: number): number {
  if (typeof document === 'undefined') return fallback
  return parseDuration(getComputedStyle(document.documentElement).getPropertyValue(name)) ?? fallback
}

export function SplashScreen({ leaving, speed, reduced, onContinue }: SplashScreenProps) {
  const size = useStageSize()
  const fit = useMemo(() => splashFit(size.width, size.height, readSplashTokens()), [size.width, size.height])
  const tempo = useRef({ speed, reduced })
  const gone = useRef(false)
  const s = (ms: number) => splashMs(ms, speed) / 1000

  // Arrivée : la brume est épaisse d'un coup, puis se fait voile pendant que le décor s'avance ; on y marche.
  useLayoutEffect(() => {
    const { speed: k, reduced: still } = tempo.current
    const ms = mistDuration(rootMs('--place-enter', 2400), k, still)
    mistIn(0)
    mistVeil(ms)
    mistWalk(ms)
  }, [])

  // Départ : on marche dans la brume jusqu'à l'accueil, le temps que son voile se pose.
  useEffect(() => {
    if (!leaving) return
    const { speed: k, reduced: still } = tempo.current
    mistWalk(exitSwitchMs(k) + mistDuration(rootMs('--mist-veil-in', MIST_MS.veil), k, still))
  }, [leaving])

  const go = () => {
    if (gone.current) return
    gone.current = true
    playSfx('click')
    onContinue()
  }

  // Entrée ou Espace, n'importe où (le bouton, lui, répond déjà au clavier quand il a le focus).
  const latest = useRef(go)
  useLayoutEffect(() => {
    latest.current = go
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key !== 'Enter' && e.key !== ' ') return
      if (e.target instanceof HTMLElement && e.target.closest('button, a, input, select, textarea')) return
      e.preventDefault()
      latest.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const flight = exitSwitchMs(speed) / 1000
  const med = tokenS('--t-med', 240)
  const slow = tokenS('--t-slow', 480)

  return (
    <div className={styles.screen}>
      <motion.h1
        className={styles.mast}
        style={{ originX: 0.5, originY: 0 }}
        initial={
          reduced
            ? false
            : { opacity: 0, y: fit.restY + SPLASH.logoRise, scale: SPLASH.logoGrow, filter: `blur(${SPLASH.logoBlur}px)` }
        }
        animate={
          leaving
            ? { opacity: 1, y: 0, scale: fit.homeScale, filter: 'blur(0px)' }
            : { opacity: 1, y: fit.restY, scale: 1, filter: 'blur(0px)' }
        }
        transition={
          leaving
            ? { duration: flight, ease: FLIGHT_EASE }
            : { duration: s(SPLASH.logoMs), delay: s(SPLASH.logoDelay), ease: EASE }
        }
      >
        <span className={styles.logoBox} style={{ width: fit.width }}>
          <Logo className={styles.logo} />
        </span>
      </motion.h1>

      <motion.div
        className={styles.foot}
        data-leaving={leaving || undefined}
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={leaving ? { opacity: 0, y: 10 } : { opacity: 1, y: 0 }}
        transition={leaving ? { duration: med, ease: EASE } : { duration: slow, delay: s(SPLASH.ctaDelay), ease: EASE }}
      >
        <Button variant="primary" size="lg" className={styles.continue} aria-disabled={leaving || undefined} onClick={go}>
          Continuer
        </Button>
      </motion.div>
    </div>
  )
}
