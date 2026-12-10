// Effets sonores synthétisés (WebAudio) et musique (le thème principal, seul fichier audio). Les signatures sont figées.
// Contexte créé paresseusement (au premier geste), gain maître bas + compresseur, anti-rafale et plafond de voix.
// Sans WebAudio (tests, vieux navigateurs), tout se tait sans erreur.
import { AMBIENCE_FADE } from './ambience'
import { createRig, MASTER_VOLUME, musicLoop, primeOutput, rampMaster, renderVoices, startAmbience, startMusic } from './engine'
import type { AmbienceHandle, MusicHandle, MusicLoop, Playing, Rig } from './engine'
import { createLimiter } from './limiter'
import { DEFAULT_MIN_GAP, MIN_GAP, PRIORITY, sfxVoices, voicesDuration } from './voices'

export type SfxName =
  | 'hover'
  | 'select'
  | 'click'
  | 'draw'
  | 'shuffle'
  | 'play'
  | 'hit'
  | 'hitHeavy'
  | 'crit'
  | 'block'
  | 'dodge'
  | 'heal'
  | 'status'
  | 'fire'
  | 'ice'
  | 'shock'
  | 'poison'
  | 'death'
  | 'turn'
  | 'enemyTurn'
  | 'xp'
  | 'levelUp'
  | 'gold'
  | 'victory'
  | 'defeat'
  // Pouvoirs du héros et Chance
  | 'power'
  | 'powerReady'
  | 'lucky'
  // Arbre de compétences : un nœud acheté ou échangé
  | 'treeBuy'
  // Carte d'acte : la feuille levée devant les yeux, la destination marquée à la plume, la feuille baissée
  | 'mapRaise'
  | 'mapMark'
  | 'mapLower'
  // Accueil : le tonnerre, au loin, après un éclair
  | 'thunder'

/** Nappe d'ambiance discrète, synthétisée, selon l'écran. null = silence. */
export type AmbienceName = 'titre' | 'carte' | 'combat' | 'boss' | 'repos'

/** Instances simultanées au plus (tous sons), et d'un même son. */
export const MAX_VOICES = 12
export const MAX_PER_NAME = 3

let rig: Rig | null = null
let failed = false
let enabled = true
let unlocked = false
let desired: AmbienceName | null = null
let ambience: AmbienceHandle | null = null
let suspendTimer: ReturnType<typeof setTimeout> | null = null
/** Musique voulue (adresse du fichier) et celle qui joue ; un morceau reprend là où il s'était arrêté. */
let musicWanted: string | null = null
let music: { src: string; handle: MusicHandle } | null = null
const musicLoads = new Map<string, Promise<{ buffer: AudioBuffer; loop: MusicLoop } | null>>()
const musicAt = new Map<string, number>()
/** Fondus de la musique (s) : elle entre doucement et s'efface quand une étape commence. */
export const MUSIC_FADE_IN = 2
export const MUSIC_FADE_OUT = 1.6
let createdAt = 0
const playing = new Map<number, Playing>()
const limiter = createLimiter({ maxVoices: MAX_VOICES, maxPerName: MAX_PER_NAME, minGap: DEFAULT_MIN_GAP, gaps: MIN_GAP, priority: PRIORITY })

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

function hasGesture(): boolean {
  if (unlocked) return true
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }) : null
  return Boolean(nav?.userActivation?.hasBeenActive)
}

function ensureRig(): Rig | null {
  if (rig || failed) return rig
  rig = createRig()
  if (!rig) {
    failed = true
    return null
  }
  createdAt = nowMs()
  watchVisibility()
  const r = rig
  try {
    r.ctx.addEventListener?.('statechange', () => {
      if (rig === r && isRunning(r)) sync()
    })
  } catch {
    // pas d'événement d'état : resume() suffit
  }
  return rig
}

function isRunning(r: Rig): boolean {
  return r.ctx.state === 'running'
}

function resume(r: Rig) {
  if (isRunning(r)) {
    sync()
    return
  }
  try {
    const p = r.ctx.resume() as Promise<void> | undefined
    p?.then?.(sync, () => {})
  } catch {
    // reprise refusée : on réessaiera au prochain geste
  }
}

function suspend(r: Rig) {
  try {
    const p = r.ctx.suspend() as Promise<void> | undefined
    p?.catch?.(() => {})
  } catch {
    // rien
  }
}

function loadMusic(r: Rig, src: string): Promise<{ buffer: AudioBuffer; loop: MusicLoop } | null> {
  let p = musicLoads.get(src)
  if (!p) {
    p = fetch(src)
      .then((res) => res.arrayBuffer())
      .then((data) => r.ctx.decodeAudioData(data))
      .then((buffer) => ({ buffer, loop: musicLoop(buffer) }))
      .catch(() => {
        musicLoads.delete(src)
        return null
      })
    musicLoads.set(src, p)
  }
  return p
}

/** Musique alignée sur l'état voulu : fondu de sortie (position gardée), puis entrée du morceau voulu une fois chargé. */
function syncMusic(r: Rig) {
  const want = enabled && isRunning(r) ? musicWanted : null
  if ((music?.src ?? null) === want) return
  if (music) {
    musicAt.set(music.src, music.handle.stop(MUSIC_FADE_OUT))
    music = null
  }
  if (want === null) return
  void loadMusic(r, want).then((m) => {
    if (!m || rig !== r || music || musicWanted !== want || !enabled || !isRunning(r)) return
    try {
      music = { src: want, handle: startMusic(r, m.buffer, m.loop, musicAt.get(want) ?? m.loop.start, MUSIC_FADE_IN) }
    } catch {
      music = null
    }
  })
}

/** Volume maître, musique, nappe et suspension alignés sur l'état voulu. */
function sync() {
  const r = rig
  if (!r) return
  try {
    rampMaster(r, enabled ? MASTER_VOLUME : 0)
    syncMusic(r)
    const want = enabled ? desired : null
    if ((ambience?.name ?? null) === want) return
    if (want === null || !isRunning(r)) {
      ambience?.stop(want === null ? 1.2 : 0.2)
      ambience = null
      return
    }
    ambience?.stop(AMBIENCE_FADE)
    ambience = startAmbience(r, want, AMBIENCE_FADE)
  } catch {
    ambience = null
  }
}

let watching = false
function watchVisibility() {
  if (watching || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return
  watching = true
  document.addEventListener('visibilitychange', () => {
    const r = rig
    if (!r) return
    try {
      if (document.hidden) {
        if (isRunning(r)) suspend(r)
      } else if (enabled && unlocked) resume(r)
    } catch {
      // rien
    }
  })
}

/** À appeler sur un geste du joueur pour autoriser le son (politique des navigateurs). */
export function unlockAudio(): void {
  try {
    unlocked = true
    if (!enabled) return
    const r = ensureRig()
    if (!r) return
    if (!isRunning(r)) primeOutput(r)
    resume(r)
  } catch {
    // silence
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    enabled = on
    if (suspendTimer) {
      clearTimeout(suspendTimer)
      suspendTimer = null
    }
    if (on) {
      if (!hasGesture()) return
      const r = ensureRig()
      if (r) resume(r)
      return
    }
    const r = rig
    if (!r) return
    for (const p of playing.values()) p.stop()
    playing.clear()
    limiter.reset()
    sync()
    // Son coupé : on met le contexte en veille une fois le fondu terminé.
    suspendTimer = setTimeout(() => {
      suspendTimer = null
      if (!enabled && rig && isRunning(rig)) suspend(rig)
    }, 1400)
  } catch {
    // silence
  }
}

export function playSfx(name: SfxName): void {
  try {
    if (!enabled || !hasGesture()) return
    const r = ensureRig()
    if (!r) return
    if (!isRunning(r)) {
      // Contexte tout juste créé (premier geste) : le son partira à la reprise. Sinon on ne l'empile pas.
      resume(r)
      if (nowMs() - createdAt > 1000) return
    }
    const voices = sfxVoices(name)
    const ms = voicesDuration(voices) * 1000 + 60
    const admission = limiter.admit(name, nowMs(), ms)
    if (!admission) return
    for (const id of admission.evict) {
      playing.get(id)?.stop()
      playing.delete(id)
    }
    playing.set(admission.id, renderVoices(r, voices, r.sfx))
    setTimeout(() => playing.delete(admission.id), ms + 100)
  } catch {
    // silence
  }
}

/** Musique de fond (adresse d'un fichier audio, jouée en boucle), ou aucune. */
export function setMusic(src: string | null): void {
  try {
    musicWanted = src
    if (rig) sync()
  } catch {
    // silence
  }
}

export function setAmbience(name: AmbienceName | null): void {
  try {
    desired = name
    if (rig) sync()
  } catch {
    // silence
  }
}

// Filet de sécurité : le premier geste du joueur débloque le son, même si l'écran a oublié unlockAudio().
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  const events = ['pointerdown', 'pointerup', 'keydown', 'touchend'] as const
  const onGesture = () => {
    unlockAudio()
    if (rig && isRunning(rig)) for (const e of events) window.removeEventListener(e, onGesture, true)
  }
  for (const e of events) window.addEventListener(e, onGesture, { capture: true, passive: true })
}
