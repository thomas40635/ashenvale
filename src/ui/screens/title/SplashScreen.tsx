// Écran titre, avant l'accueil, sur le même décor que lui (la route, MenuShell) : le logo en grand et « Continuer ».
// Arrivée : on sort de la brume épaisse en marchant pendant que le décor s'avance, le logo émerge du flou, un éclair le
// salue, puis le bouton paraît. Sortie : le décor reste ; le bouton s'efface, on fait quelques pas dans le voile de
// brume et le logo monte se poser à sa place sur l'accueil (splashLook.ts), qui sort de la brume autour de lui.
import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { parseDuration } from '../../fx/tokens'
import { mistDuration, mistIn, mistVeil, mistWalk } from '../../mist/mistState'
import { useStageSize } from '../../stage'
import { isReducedMotion, tokenS } from '../shared/motion'
import { Logo } from './Logo'
import { readSplashTokens, SPLASH, splashFit, splashMs } from './splashLook'
import styles from './SplashScreen.module.css'

export interface SplashScreenProps {
  speed: number
  reduced: boolean
  /** Le logo s'est posé à sa place sur l'accueil : l'appelant affiche l'accueil. */
  onContinue: () => void
}

const EASE = [0.2, 0.8, 0.2, 1] as const
/** Montée du logo : douce au départ et à l'arrivée. */
const FLIGHT_EASE = [0.65, 0, 0.35, 1] as const

function rootMs(name: string, fallback: number): number {
  if (typeof document === 'undefined') return fallback
  return parseDuration(getComputedStyle(document.documentElement).getPropertyValue(name)) ?? fallback
}

export function SplashScreen({ speed, reduced, onContinue }: SplashScreenProps) {
  const size = useStageSize()
  const fit = useMemo(() => splashFit(size.width, size.height, readSplashTokens()), [size.width, size.height])
  const tempo = useRef({ speed, reduced })
  const [leaving, setLeaving] = useState(false)
  const gone = useRef(false)
  const timer = useRef(0)
  const s = (ms: number) => splashMs(ms, speed) / 1000

  // Arrivée : la brume est épaisse d'un coup, puis se fait voile pendant que le décor s'avance ; on y marche.
  useLayoutEffect(() => {
    const { speed: k, reduced: still } = tempo.current
    const ms = mistDuration(rootMs('--place-enter', 2400), k, still)
    mistIn(0)
    mistVeil(ms)
    mistWalk(ms)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const go = () => {
    if (gone.current) return
    gone.current = true
    playSfx('click')
    const flight = isReducedMotion() ? 0 : splashMs(SPLASH.flightMs, speed)
    if (flight <= 0) {
      onContinue()
      return
    }
    setLeaving(true)
    // Quelques pas vers les héros, dans le voile : le temps de la montée du logo et de leur arrivée.
    mistWalk(flight * 2)
    timer.current = window.setTimeout(onContinue, flight)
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
            ? { duration: s(SPLASH.flightMs), ease: FLIGHT_EASE }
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
