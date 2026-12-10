// Planche des écrans (?ecrans) : les vrais écrans du jeu (carte, rencontres, événements, combats) sur une run factice,
// et un panneau flottant pour passer de l'un à l'autre, repliable en bouton rond. Chaque écran se joue comme en partie
// (la run avance dans la planche) ; rien n'est sauvegardé, la partie du joueur n'est pas touchée.
// Page précédente / suivante : scène précédente ou suivante.
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { getContent } from '../../game/content'
import { runReducer } from '../../game/run'
import type { HeroId, RunAction, RunState } from '../../game/types'
import { setAmbience, setSoundEnabled, unlockAudio } from '../audio/sfx'
import { cx } from '../components/util'
import { FxProvider } from '../fx'
import { Icon } from '../icons/Icon'
import { Mist } from '../mist/Mist'
import mistStyles from '../mist/Mist.module.css'
import { OverMistContext } from '../mist/overMist'
import { useMistOut } from '../mist/useMistOut'
import { TopBar } from '../overlays/TopBar'
import { runScreen } from '../runScreen'
import { ambienceFor, roman, tableAmbiance } from '../scene'
import { ScreenGuard } from '../screens/shared/ScreenGuard'
import { tokenS } from '../screens/shared/motion'
import { effectiveReduced, loadSettings } from '../settings'
import type { Settings } from '../settings'
import { Stage } from '../Stage.tsx'
import { DEFAULT_SCENE, buildScene, resolveScene, sceneList } from './scenes'
import type { Act, SceneDef } from './scenes'
import styles from './ScreensPreview.module.css'

const ACTS: Act[] = [1, 2, 3]
const KEY = 'cardshero.ecrans.v1'

interface Choice {
  hero: HeroId
  act: Act
  scene: string
  open: boolean
}

/** Dernier choix (héros, acte, scène, panneau ouvert), gardé dans ce navigateur pour rouvrir la planche au même endroit. */
function loadChoice(): Choice {
  const base: Choice = { hero: 'sentinelle', act: 1, scene: DEFAULT_SCENE, open: true }
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return base
    const v = JSON.parse(raw) as Partial<Choice>
    return {
      hero: typeof v.hero === 'string' && v.hero in getContent().heroes ? (v.hero as HeroId) : base.hero,
      act: v.act === 2 || v.act === 3 ? v.act : 1,
      scene: typeof v.scene === 'string' ? v.scene : base.scene,
      open: typeof v.open === 'boolean' ? v.open : base.open,
    }
  } catch {
    return base
  }
}

function saveChoice(choice: Choice): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(choice))
  } catch {
    // stockage indisponible : la planche repart de la scène par défaut
  }
}

/** Groupes du panneau, dans l'ordre de la liste. */
function groupsOf(scenes: SceneDef[]): [SceneDef['group'], SceneDef[]][] {
  const out = new Map<SceneDef['group'], SceneDef[]>()
  for (const s of scenes) out.set(s.group, [...(out.get(s.group) ?? []), s])
  return [...out]
}

/** Pictogramme du bouton replié : quatre écrans en grille. */
function ScreensGlyph() {
  return (
    <svg viewBox="0 0 24 24" className={styles.glyph} aria-hidden="true" focusable="false">
      <rect x="3" y="4" width="8" height="7" rx="1.5" />
      <rect x="13" y="4" width="8" height="7" rx="1.5" />
      <rect x="3" y="13" width="8" height="7" rx="1.5" />
      <rect x="13" y="13" width="8" height="7" rx="1.5" />
    </svg>
  )
}

export default function ScreensPreview() {
  const [choice, setChoice] = useState(loadChoice)
  const scenes = useMemo(() => sceneList(choice.act), [choice.act])
  // Scène absente de l'acte choisi (un lieu d'un autre acte) : la première de même nature.
  const sceneId = resolveScene(scenes, choice.scene)
  const scene = scenes.find((s) => s.id === sceneId)
  // Chaque réouverture (même scène) repart d'une run neuve.
  const [nonce, setNonce] = useState(0)
  const [run, setRun] = useState<RunState | null>(() => buildScene(sceneId, choice.hero, choice.act))
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const systemReduced = useReducedMotion() ?? false
  const reduced = effectiveReduced(settings, systemReduced)
  const panelId = 'ecrans-panneau'

  useEffect(() => saveChoice({ ...choice, scene: sceneId }), [choice, sceneId])
  useEffect(() => setSoundEnabled(settings.sound), [settings.sound])
  const ambience = ambienceFor(run)
  useEffect(() => setAmbience(ambience), [ambience])

  const open = useCallback(
    (patch: Partial<Choice>) => {
      const next = { ...choice, ...patch }
      const id = resolveScene(sceneList(next.act), next.scene)
      setChoice({ ...next, scene: id })
      setRun(buildScene(id, next.hero, next.act))
      setNonce((n) => n + 1)
    },
    [choice],
  )
  const replay = () => open({})
  const step = useCallback(
    (by: number) => {
      const i = scenes.findIndex((s) => s.id === sceneId)
      const next = scenes[(i + by + scenes.length) % scenes.length]
      if (next) open({ scene: next.id })
    },
    [scenes, sceneId, open],
  )

  // Page précédente / suivante : la scène voisine (les flèches et Échap restent au combat).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'PageDown' && e.key !== 'PageUp') return
      e.preventDefault()
      step(e.key === 'PageDown' ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step])

  const dispatch = useCallback((action: RunAction) => {
    setRun((r) => (r ? runReducer(r, action) : r))
  }, [])
  const setOpen = (value: boolean) => {
    unlockAudio()
    setChoice((prev) => ({ ...prev, open: value }))
  }
  const duration = tokenS('--t-med', 240)
  const heroes = Object.values(getContent().heroes)
  const screenKey = `${sceneId}:${choice.hero}:${choice.act}:${nonce}:${run?.screen ?? 'vide'}`
  // Brume entre les lieux, comme en partie : levée en arrivant ailleurs que sur la carte.
  useMistOut(run?.screen === 'map' ? 'map' : screenKey, settings.speed, reduced)
  const [overMist, setOverMist] = useState<HTMLDivElement | null>(null)

  return (
    <FxProvider reduced={reduced} speed={settings.speed}>
      <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
        <Stage ambiance={tableAmbiance(run)}>
          <OverMistContext.Provider value={overMist}>
          <AnimatePresence initial={false}>
            <motion.div
              key={screenKey}
              className={styles.screen}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, pointerEvents: 'none' }}
              transition={{ duration, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {run ? (
                <ScreenGuard onAbandon={replay} onTitle={replay}>
                  {runScreen(run, { dispatch, settings, onTree: () => {}, treePoints: 0, onNewGame: replay })}
                </ScreenGuard>
              ) : (
                <p className={styles.empty}>Scène indisponible</p>
              )}
            </motion.div>
          </AnimatePresence>
          </OverMistContext.Provider>
          {/* La brume, puis ce qui se tient devant elle (la carte d'acte, par un portail). */}
          <Mist speed={settings.speed} reduced={reduced} />
          <div ref={setOverMist} className={mistStyles.over} />
          {run ? (
            <TopBar run={run} settings={settings} systemReduced={systemReduced} onSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))} onQuit={replay} canQuit={false} />
          ) : null}
        </Stage>

        {/* Panneau flottant, hors de la scène : il garde sa taille quelle que soit la fenêtre. */}
        <div className={styles.dock}>
          <button
            type="button"
            className={cx(styles.toggle, choice.open && styles.toggleOpen)}
            aria-expanded={choice.open}
            aria-controls={panelId}
            aria-label={choice.open ? 'Replier le panneau des écrans' : 'Ouvrir le panneau des écrans'}
            title={choice.open ? 'Replier' : 'Écrans'}
            onClick={() => setOpen(!choice.open)}
          >
            {choice.open ? <Icon name="fermer" className={styles.glyph} /> : <ScreensGlyph />}
          </button>
          <AnimatePresence>
            {choice.open ? (
              <motion.aside
                id={panelId}
                className={styles.panel}
                aria-label="Écrans"
                initial={{ opacity: 0, x: -12, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -12, scale: 0.97 }}
                transition={{ duration: duration * 0.8, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <header className={styles.head}>
                  <span className={styles.heading}>Écrans</span>
                  <span className={styles.nav}>
                    <button type="button" className={styles.navBtn} aria-label="Scène précédente" title="Précédente (Page précédente)" onClick={() => step(-1)}>
                      <Icon name="fleche" className={cx(styles.navIcon, styles.back)} />
                    </button>
                    <button type="button" className={styles.navBtn} aria-label="Scène suivante" title="Suivante (Page suivante)" onClick={() => step(1)}>
                      <Icon name="fleche" className={styles.navIcon} />
                    </button>
                  </span>
                </header>

                <div className={styles.current}>
                  <span className={styles.currentLabel}>{scene?.label ?? sceneId}</span>
                  <button type="button" className={styles.replay} onClick={replay}>
                    Rejouer
                  </button>
                </div>

                <div className={styles.row} role="group" aria-label="Héros">
                  {heroes.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className={cx(styles.chip, h.id === choice.hero && styles.on)}
                      aria-pressed={h.id === choice.hero}
                      onClick={() => open({ hero: h.id })}
                    >
                      {h.name}
                    </button>
                  ))}
                </div>
                <div className={styles.row} role="group" aria-label="Acte">
                  {ACTS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      className={cx(styles.chip, styles.act, a === choice.act && styles.on)}
                      aria-pressed={a === choice.act}
                      onClick={() => open({ act: a })}
                    >
                      {`Acte ${roman(a)}`}
                    </button>
                  ))}
                </div>

                <nav className={styles.list} aria-label="Scènes">
                  {groupsOf(scenes).map(([group, items]) => (
                    <section key={group} className={styles.group}>
                      <h2 className={styles.groupTitle}>{group}</h2>
                      {items.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className={cx(styles.item, s.id === sceneId && styles.on)}
                          aria-current={s.id === sceneId ? 'true' : undefined}
                          onClick={() => open({ scene: s.id })}
                        >
                          <span className={styles.itemLabel}>{s.label}</span>
                          {s.hint ? <span className={styles.hint}>{s.hint}</span> : null}
                        </button>
                      ))}
                    </section>
                  ))}
                </nav>
              </motion.aside>
            ) : null}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </FxProvider>
  )
}
