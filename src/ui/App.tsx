// Application : planches de contrôle (?kit, ?fx, ?ecrans), sinon la scène : l'écran titre au lancement (la citadelle,
// le logo, « Continuer »), puis l'accueil (les héros debout autour de l'arbre, sur un décor voilé de brume) ou l'écran
// de la run (sous garde-fou) et sa barre globale ; par-dessus l'écran courant, l'arbre de compétences.
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { Suspense, lazy, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { sameAllocation, treeEditable } from '../game/run'
import type { RunState } from '../game/types'
import { setAmbience, setMusic } from './audio/sfx'
import themeUrl from './assets/audio/theme-principal.m4a'
import { FxProvider } from './fx'
import { useMistOut } from './mist/useMistOut'
import { Mist } from './mist/Mist'
import { OverMistContext } from './mist/overMist'
import mistStyles from './mist/Mist.module.css'
import { TopBar } from './overlays/TopBar'
import { runScreen } from './runScreen'
import { ambienceFor, screenKey, tableAmbiance, themeFor } from './scene'
import { effectiveReduced } from './settings'
import { tokenS } from './screens/shared/motion'
import { ScreenGuard } from './screens/shared/ScreenGuard'
import { MenuShell } from './screens/title/MenuShell'
import { SplashScreen } from './screens/title/SplashScreen'
import { SPLASH, SPLASH_DECOR, splashMs } from './screens/title/splashLook'
import { TitleScreen } from './screens/title/TitleScreen'
import { TreeScreen } from './screens/tree/TreeScreen'
// Extension explicite : « ./Stage » se confondrait avec stage.ts sur un disque insensible à la casse.
import { Stage } from './Stage.tsx'
import { isRunOver, useGame } from './store'
import type { Game } from './store'
import styles from './App.module.css'

const KitPreview = lazy(() => import('./kit/KitPreview'))
const FxPreview = lazy(() => import('./fx/FxPreview'))
const ScreensPreview = lazy(() => import('./preview/ScreensPreview'))

function previewMode(): 'kit' | 'fx' | 'ecrans' | null {
  if (typeof window === 'undefined') return null
  const query = new URLSearchParams(window.location.search)
  if (query.has('kit')) return 'kit'
  if (query.has('fx')) return 'fx'
  if (query.has('ecrans')) return 'ecrans'
  return null
}

/**
 * Accueil ; `leave(go)` : départ vers la partie (MenuShell), puis `go`. `logoIn` : faux en venant de l'écran titre (son
 * logo s'est posé à la place de celui de l'accueil).
 */
function menuScreen(game: Game, systemReduced: boolean, leave: (go: () => void) => void, logoIn: boolean): ReactNode {
  return (
    <TitleScreen
      logoIn={logoIn}
      saves={game.saves}
      wins={game.wins}
      onContinue={(heroId) => leave(() => game.continueRun(heroId))}
      onStart={(heroId) => leave(() => game.startRun(heroId))}
      onReset={game.resetHero}
      onTree={() => game.openTree()}
      treePoints={game.profile.points}
      settings={game.settings}
      onSettings={game.updateSettings}
      systemReduced={systemReduced}
    />
  )
}

function runScreenFor(game: Game, run: RunState): ReactNode {
  const { dispatch, settings } = game
  const openTree = () => game.openTree()
  return runScreen(run, { dispatch, settings, onTree: openTree, treePoints: game.profile.points, onNewGame: game.newGame })
}

function GameApp() {
  const game = useGame()
  const { run, settings } = game
  const systemReduced = useReducedMotion() ?? false
  const reduced = effectiveReduced(settings, systemReduced)
  const key = screenKey(run)
  const ambience = ambienceFor(run)
  // Hors des étapes, le thème principal remplace la nappe d'ambiance
  const theme = themeFor(run)
  const duration = tokenS('--t-med', 240)
  // Écran titre : au lancement seulement (un retour à l'accueil depuis une partie n'y repasse pas).
  const [splash, setSplash] = useState(true)
  // L'accueil reçoit le logo de l'écran titre, déjà posé ; il retrouve son arrivée après une partie.
  const [logoHandoff, setLogoHandoff] = useState(false)

  useEffect(() => {
    setAmbience(theme ? null : ambience)
    setMusic(theme ? themeUrl : null)
  }, [ambience, theme])

  // Brume entre les lieux : levée en arrivant ailleurs que sur la carte ; un voile sur le menu (l'écran titre pose
  // lui-même le sien, en sortant de la brume épaisse).
  useMistOut(run ? key : splash ? 'splash' : key, settings.speed, reduced, run === null)
  const [overMist, setOverMist] = useState<HTMLDivElement | null>(null)

  return (
    <FxProvider reduced={reduced} speed={settings.speed}>
      <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
        <Stage ambiance={tableAmbiance(run)}>
          {/* Arbre ouvert : l'écran courant et la barre globale restent montés, masqués et inertes (l'arbre se pose sur
              la table, ni le focus ni les lecteurs d'écran ne passent dessous). */}
          <div className={styles.under} inert={game.treeOpen || undefined} data-hidden={game.treeOpen || undefined}>
            <OverMistContext.Provider value={overMist}>
            {/* Menu : l'écran titre sur la citadelle, puis l'accueil sur la route ; chaque décor s'efface quand on le
                quitte (l'accueil, quand la partie commence). */}
            <AnimatePresence initial={false}>
              {run ? null : splash ? (
                <MenuShell
                  key="splash"
                  screen="splash"
                  decor={SPLASH_DECOR}
                  hold
                  opening={{ delay: splashMs(SPLASH.boltAt, settings.speed), power: SPLASH.boltPower }}
                  speed={settings.speed}
                  reduced={reduced}
                >
                  {(leave, leaving) => (
                    <SplashScreen
                      leaving={leaving}
                      speed={settings.speed}
                      reduced={reduced}
                      onContinue={() =>
                        leave(() => {
                          setLogoHandoff(true)
                          setSplash(false)
                        })
                      }
                    />
                  )}
                </MenuShell>
              ) : (
                <MenuShell key="menu" screen="title" speed={settings.speed} reduced={reduced} paused={game.treeOpen}>
                  {(leave) =>
                    menuScreen(
                      game,
                      systemReduced,
                      (go) =>
                        leave(() => {
                          setLogoHandoff(false)
                          go()
                        }),
                      !logoHandoff,
                    )
                  }
                </MenuShell>
              )}
            </AnimatePresence>
            <AnimatePresence initial={false}>
              {run ? (
                <motion.div
                  key={key}
                  className={styles.screen}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8, pointerEvents: 'none' }}
                  transition={{ duration, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <ScreenGuard onAbandon={game.quitRun} onTitle={game.leaveToTitle}>
                    {runScreenFor(game, run)}
                  </ScreenGuard>
                </motion.div>
              ) : null}
            </AnimatePresence>
            </OverMistContext.Provider>
            {/* La brume, puis ce qui se tient devant elle (la carte d'acte, par un portail). */}
            <Mist speed={settings.speed} reduced={reduced} />
            <div ref={setOverMist} className={mistStyles.over} />
            {run ? (
              <TopBar
                run={run}
                settings={settings}
                systemReduced={systemReduced}
                onSettings={game.updateSettings}
                onQuit={game.quitRun}
                canQuit={!isRunOver(run)}
                onTree={() => game.openTree()}
                treePoints={game.profile.points}
                onHome={game.leaveToTitle}
              />
            ) : null}
          </div>
          <AnimatePresence>
            {game.treeOpen ? (
              <TreeScreen
                key="tree"
                profile={game.profile}
                heroId={run?.heroId ?? game.treeHero}
                editable={treeEditable(run)}
                pending={run !== null && !isRunOver(run) && !sameAllocation(game.profile.nodes, run.tree)}
                onHero={run ? undefined : game.showTreeHero}
                onBuy={game.buyNode}
                onReset={game.resetTree}
                onClose={game.closeTree}
              />
            ) : null}
          </AnimatePresence>
        </Stage>
      </MotionConfig>
    </FxProvider>
  )
}

export default function App() {
  const mode = previewMode()
  if (mode === 'kit') {
    return (
      <Suspense fallback={null}>
        <KitPreview />
      </Suspense>
    )
  }
  if (mode === 'fx') {
    return (
      <Suspense fallback={null}>
        <FxPreview />
      </Suspense>
    )
  }
  if (mode === 'ecrans') {
    return (
      <Suspense fallback={null}>
        <ScreensPreview />
      </Suspense>
    )
  }
  return <GameApp />
}
