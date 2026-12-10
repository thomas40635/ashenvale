// État de l'application : la run en cours (sauvegardée après chaque changement), les parties en cours des autres héros
// (une sauvegarde par héros), le profil du joueur (l'arbre de compétences, gardé d'une run à l'autre) et les réglages.
// La logique vit dans createGameStore (testable sans navigateur) ; useGame() branche le magasin unique sur React.
import { useSyncExternalStore } from 'react'
import { getContent } from '../game/content'
import {
  clearHeroRun,
  closeRunInProfile,
  creditRun,
  editTree,
  loadHistory,
  loadProfile,
  loadRuns,
  newRun,
  PROFILE_KEY,
  recordRunEnd,
  repairProfile,
  runReducer,
  runTreeTarget,
  sameAllocation,
  saveHeroRun,
  saveProfile,
  treeEditable,
} from '../game/run'
import type { HeroRuns, RunRecord, TreeEdit, TreeEditRefusal } from '../game/run'
import type { HeroId, Profile, RunAction, RunState } from '../game/types'
import { setSoundEnabled, unlockAudio } from './audio/sfx'
import { setMotionPreference } from './components/util'
import { loadSettings, saveSettings } from './settings'
import type { Settings } from './settings'

export interface GameState {
  run: RunState | null
  /**
   * Parties en cours des héros, une au plus par héros, hors celle qui se joue : l'accueil les montre, « continuer » en
   * reprend une. Un héros sans partie (jamais joué, mort ou vainqueur) repart de zéro.
   */
  saves: HeroRuns
  settings: Settings
  /** Runs gagnées en tout (historique). */
  wins: number
  /** Profil du joueur : points et nœuds de l'arbre, gardés d'une run à l'autre. */
  profile: Profile
  /** Écran de l'arbre ouvert par-dessus l'écran courant. */
  treeOpen: boolean
  /** Héros dont l'arbre montre les versions entre deux runs (en run : toujours celui de la run). */
  treeHero: HeroId
}

export interface GameActions {
  dispatch: (action: RunAction) => void
  /** Nouvelle run du héros avec une graine aléatoire, partie de l'allocation du profil ; sa partie d'avant est remplacée. */
  startRun: (heroId: HeroId) => void
  /** Reprend la partie en cours du héros. */
  continueRun: (heroId: HeroId) => void
  /** Abandon : la sauvegarde du héros est effacée, la run n'entre pas dans l'historique. Retour à l'accueil. */
  quitRun: () => void
  /** Après l'écran de fin : la run quitte la mémoire, retour à l'accueil (le héros y repart de zéro). */
  newGame: () => void
  /** Retour à l'accueil sans effacer la sauvegarde : le héros y garde sa partie en cours. */
  leaveToTitle: () => void
  /** Le héros repart de zéro : sa partie en cours est effacée (comme un abandon, hors de l'historique). */
  resetHero: (heroId: HeroId) => void
  updateSettings: (patch: Partial<Settings>) => void
  /** Ouvre l'écran de l'arbre ; entre deux runs, avec les versions de ce héros s'il est donné. */
  openTree: (heroId?: HeroId) => void
  closeTree: () => void
  /** Entre deux runs : change le héros dont l'arbre montre les versions. */
  showTreeHero: (heroId: HeroId) => void
  /**
   * Achète le nœud, ou l'échange avec l'autre côté de sa fourche. Refusé pendant le combat de la run qui se joue et pour
   * un nœud verrouillé, trop cher ou déjà acheté : renvoie le motif. Une partie sauvegardée en plein combat garde
   * l'allocation de ce combat et reçoit la nouvelle au suivant (syncTree), comme une run qui se joue.
   */
  buyNode: (nodeId: string) => TreeEditRefusal | null
  /** Oubli de tout l'arbre, gratuit ; refusé pendant le combat de la run qui se joue. */
  resetTree: () => TreeEditRefusal | null
}

export interface GameStore extends GameActions {
  getState: () => GameState
  subscribe: (listener: () => void) => () => void
  /**
   * Relit le profil enregistré (un autre onglet l'a écrit, événement 'storage') : l'écran de l'arbre suit, et la run
   * en mémoire reçoit l'allocation pour son prochain combat (sans être réécrite : l'autre onglet joue peut-être la même).
   */
  refreshProfile: () => void
}

/** Accès extérieurs, injectés pour les tests. */
export interface GameDeps {
  /** Parties en cours, une par héros. */
  loadRuns: () => HeroRuns
  /** Enregistre la partie du héros ; null l'efface. */
  saveRun: (heroId: HeroId, run: RunState | null) => void
  recordRunEnd: (run: RunState) => void
  loadHistory: () => RunRecord[]
  loadSettings: () => Settings
  saveSettings: (settings: Settings) => void
  applySettings: (settings: Settings) => void
  loadProfile: () => Profile
  saveProfile: (profile: Profile) => void
  random: () => number
  /** Horloge (identité des runs). Défaut : Date.now. */
  now?: () => number
}

export function isRunOver(run: RunState): boolean {
  return run.screen === 'victory' || run.screen === 'defeat'
}

export function randomSeed(random: () => number): number {
  return Math.floor(random() * 0x7fffffff)
}

/**
 * La run reçoit l'allocation du profil quand elle diffère de celle qu'elle aura au prochain combat (action setTree,
 * effet au prochain combat). Rien pendant un combat (lecture seule) ni pour une run terminée (plus de combat).
 */
export function syncTree(run: RunState, profile: Profile): RunState {
  if (isRunOver(run) || !treeEditable(run) || sameAllocation(profile.nodes, runTreeTarget(run))) return run
  return runReducer(run, { type: 'setTree', nodes: profile.nodes })
}

/** Même profil, à la normalisation de la lecture près (le stockage garde-t-il ce qu'on vient d'y écrire ?). */
function sameProfile(a: Profile, b: Profile): boolean {
  return JSON.stringify(repairProfile(a)) === JSON.stringify(repairProfile(b))
}

/** Parties sans celle du héros. */
function without(saves: HeroRuns, heroId: HeroId): HeroRuns {
  if (!(heroId in saves)) return saves
  const { [heroId]: _gone, ...rest } = saves
  return rest
}

/**
 * Héros montré par l'arbre entre deux runs : le dernier joué s'il a une partie, sinon le premier qui en a une, sinon le
 * dernier joué, sinon le premier du contenu.
 */
function lastHero(saves: HeroRuns, history: readonly RunRecord[]): HeroId {
  const heroes = getContent().heroes
  const last = history.at(-1)?.heroId
  const saved = Object.keys(saves) as HeroId[]
  const candidate = last && saves[last] ? last : (saved[0] ?? last)
  if (candidate && heroes[candidate]) return candidate
  return (Object.keys(heroes)[0] as HeroId | undefined) ?? 'sentinelle'
}

export function createGameStore(deps: GameDeps): GameStore {
  const listeners = new Set<() => void>()
  const now = deps.now ?? Date.now
  const loadedRuns = deps.loadRuns()
  let profile = deps.loadProfile()
  const loaded = profile
  let saves: HeroRuns = {}
  for (const [heroId, saved] of Object.entries(loadedRuns) as [HeroId, RunState][]) {
    // Une run terminée ne se reprend pas (sa fin est déjà enregistrée) ; ses points restent au profil.
    if (isRunOver(saved)) {
      profile = closeRunInProfile(profile, saved)
      deps.saveRun(heroId, null)
      continue
    }
    // Points d'une run sauvegardée pas encore versés (run v1 migrée sur l'écran de montée de niveau) : versés tout de
    // suite, même si la run n'est jamais reprise.
    profile = creditRun(profile, saved)
    saves = { ...saves, [heroId]: saved }
  }
  /** Le stockage garde ce qu'on y écrit ; sinon (mode privé, quota dépassé) le profil en mémoire fait foi. */
  let storageOk = true
  if (profile !== loaded) {
    deps.saveProfile(profile)
    storageOk = sameProfile(deps.loadProfile(), profile)
  }
  const settings = deps.loadSettings()
  deps.applySettings(settings)
  const history = deps.loadHistory()
  let state: GameState = {
    run: null,
    saves,
    settings,
    wins: history.filter((r) => r.outcome === 'victory').length,
    profile,
    treeOpen: false,
    treeHero: lastHero(saves, history),
  }
  /** La fin de la run en cours est déjà dans l'historique. */
  let recorded = false
  /** Runs lancées pendant cette session : rend l'identité unique même à graine et instant égaux. */
  let started = 0
  /**
   * Points de la run en mémoire déjà versés, à la connaissance de cet onglet : ils ne sont jamais versés deux fois,
   * même si un autre onglet a fait sortir ce versement de ceux que le profil garde.
   */
  let runCredit: { id: string; points: number } | null = null

  const set = (patch: Partial<GameState>) => {
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
  }

  /**
   * Profil partagé le plus récent : celui du stockage (un autre onglet a pu l'écrire), sinon celui en mémoire. Le même
   * contenu garde la même référence (pas de nouveau rendu pour rien).
   */
  const latestProfile = (): Profile => {
    if (!storageOk) return state.profile
    const stored = deps.loadProfile()
    return sameProfile(stored, state.profile) ? state.profile : stored
  }

  /**
   * Modifie le profil : relu dans le stockage, modifié, puis écrit tout de suite (avant la run, qu'un arrêt brutal ne
   * fasse jamais perdre un point). Deux onglets ne s'effacent donc pas : chacun part de ce que l'autre a écrit, et un
   * versement est idempotent par run. Renvoie le profil à jour (celui de l'autre onglet si rien n'a changé ici).
   */
  const updateProfile = (change: (profile: Profile) => Profile): Profile => {
    const base = latestProfile()
    const next = change(base)
    if (next !== base) {
      deps.saveProfile(next)
      if (storageOk && !sameProfile(deps.loadProfile(), next)) storageOk = false
    }
    return next
  }

  /** Versement des points de la run (et sa clôture si elle est finie), sur le profil le plus récent. */
  const creditProfile = (run: RunState): Profile => {
    const known = runCredit?.id === run.id ? runCredit.points : 0
    const next = updateProfile((p) => (isRunOver(run) ? closeRunInProfile(p, run, known) : creditRun(p, run, known)))
    const stored = next.credits.find((c) => c.runId === run.id)?.points ?? 0
    runCredit = { id: run.id, points: Math.max(known, stored) }
    return next
  }

  /** Écrit la run (et le profil qu'elle change) ; `extra` part dans la même notification. */
  const commitRun = (incoming: RunState, extra: Partial<GameState> = {}) => {
    const next = creditProfile(incoming)
    if (isRunOver(incoming)) {
      let wins = state.wins
      if (!recorded) {
        deps.recordRunEnd(incoming)
        recorded = true
        if (incoming.screen === 'victory') wins += 1
      }
      deps.saveRun(incoming.heroId, null)
      set({ ...extra, run: incoming, saves: without(state.saves, incoming.heroId), wins, profile: next })
      return
    }
    const run = syncTree(incoming, next)
    deps.saveRun(run.heroId, run)
    set({ ...extra, run, saves: without(state.saves, run.heroId), profile: next })
  }

  /** Achat, échange ou oubli, sur le profil le plus récent ; la run en mémoire reçoit l'allocation (prochain combat). */
  const edit = (change: TreeEdit): TreeEditRefusal | null => {
    let refused: TreeEditRefusal | undefined
    const next = updateProfile((profile) => {
      const result = editTree(profile, state.run, change)
      refused = result.refused
      return result.profile
    })
    const run = state.run
    const synced = run ? syncTree(run, next) : run
    // Seul un changement fait ici réécrit la run (un refus ne fait que rafraîchir le profil lu).
    if (!refused && synced && synced !== run) deps.saveRun(synced.heroId, synced)
    if (next !== state.profile || synced !== run) set({ profile: next, run: synced })
    return refused ?? null
  }

  /** Profil enregistré relu (autre onglet) : l'arbre affiché suit, la run en mémoire aussi, sans être réécrite. */
  const refreshProfile = () => {
    if (!storageOk) return
    const latest = latestProfile()
    if (latest === state.profile) return
    const run = state.run
    set({ profile: latest, run: run ? syncTree(run, latest) : run })
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    refreshProfile,
    dispatch(action) {
      const run = state.run
      if (!run) return
      const next = runReducer(run, action)
      if (next !== run) commitRun(next)
    },
    startRun(heroId) {
      recorded = false
      started += 1
      const seed = randomSeed(deps.random)
      // L'allocation la plus récente (un autre onglet a pu modifier l'arbre) est en vigueur dès le premier combat.
      const run = newRun(heroId, seed, { id: `run-${seed}-${now().toString(36)}-${started}`, tree: latestProfile().nodes })
      commitRun(run, { treeHero: heroId, treeOpen: false })
    },
    continueRun(heroId) {
      const run = state.saves[heroId]
      if (!run || state.run) return
      recorded = false
      // Points en attente (run migrée), puis l'allocation du profil si elle a changé depuis la sauvegarde.
      const next = creditProfile(run)
      const synced = syncTree(run, next)
      if (synced !== run) deps.saveRun(heroId, synced)
      set({ run: synced, saves: without(state.saves, heroId), profile: next, treeHero: heroId, treeOpen: false })
    },
    quitRun() {
      if (state.run) deps.saveRun(state.run.heroId, null)
      recorded = false
      set({ run: null, treeOpen: false })
    },
    newGame() {
      if (state.run && !isRunOver(state.run)) deps.saveRun(state.run.heroId, null)
      recorded = false
      set({ run: null, treeOpen: false })
    },
    leaveToTitle() {
      const run = state.run
      recorded = false
      set({ run: null, saves: run && !isRunOver(run) ? { ...state.saves, [run.heroId]: run } : state.saves, treeOpen: false })
    },
    resetHero(heroId) {
      if (!state.saves[heroId]) return
      deps.saveRun(heroId, null)
      set({ saves: without(state.saves, heroId) })
    },
    updateSettings(patch) {
      const next = { ...state.settings, ...patch }
      deps.saveSettings(next)
      deps.applySettings(next)
      set({ settings: next })
    },
    openTree(heroId) {
      const hero = !state.run && heroId && getContent().heroes[heroId] ? { treeHero: heroId } : {}
      set({ treeOpen: true, ...hero })
    },
    closeTree() {
      if (state.treeOpen) set({ treeOpen: false })
    },
    showTreeHero(heroId) {
      if (!state.run && getContent().heroes[heroId] && heroId !== state.treeHero) set({ treeHero: heroId })
    },
    buyNode(nodeId) {
      return edit({ type: 'buy', nodeId })
    },
    resetTree() {
      return edit({ type: 'reset' })
    },
  }
}

export function applySettings(settings: Settings): void {
  setMotionPreference(settings.animations)
  setSoundEnabled(settings.sound)
}

/** Le son n'est autorisé qu'après un premier geste du joueur. */
function installAudioUnlock(): void {
  if (typeof window === 'undefined') return
  const unlock = () => {
    unlockAudio()
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
  }
  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)
}

/** Un autre onglet a écrit le profil (ou vidé le stockage) : celui-ci le relit. */
function installProfileSync(s: GameStore): void {
  if (typeof window === 'undefined') return
  window.addEventListener('storage', (e) => {
    if (e.key === PROFILE_KEY || e.key === null) s.refreshProfile()
  })
}

let store: GameStore | null = null

function gameStore(): GameStore {
  if (!store) {
    store = createGameStore({
      loadRuns,
      saveRun: (heroId, run) => (run ? saveHeroRun(run) : clearHeroRun(heroId)),
      recordRunEnd,
      loadHistory,
      loadSettings,
      saveSettings,
      applySettings,
      loadProfile,
      saveProfile,
      random: Math.random,
    })
    installAudioUnlock()
    installProfileSync(store)
  }
  return store
}

export type Game = GameState & GameActions

export function useGame(): Game {
  const s = gameStore()
  const state = useSyncExternalStore(s.subscribe, s.getState, s.getState)
  return {
    ...state,
    dispatch: s.dispatch,
    startRun: s.startRun,
    continueRun: s.continueRun,
    quitRun: s.quitRun,
    newGame: s.newGame,
    leaveToTitle: s.leaveToTitle,
    resetHero: s.resetHero,
    updateSettings: s.updateSettings,
    openTree: s.openTree,
    closeTree: s.closeTree,
    showTreeHero: s.showTreeHero,
    buyNode: s.buyNode,
    resetTree: s.resetTree,
  }
}
