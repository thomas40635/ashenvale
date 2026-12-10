// Brume entre les lieux : elle s'installe sur le lieu qu'on quitte, reste épaisse sous la carte d'acte, puis se dissipe
// sur le lieu suivant. On la traverse en marchant : des nappes floues réparties en profondeur viennent vers nous et nous
// dépassent ; on marche en quittant un lieu, en baissant la carte et en arrivant ; devant la carte, on se tient presque
// immobile. Un seul état pour toute l'application (Mist.tsx le dessine) ; règles pures, testées.

/** Brume voulue : levée (0) ou épaisse (1), atteinte en `ms` ; `seq` change à chaque nouvel ordre. Marche : `walk`
 *  change à chaque pas demandé, pour `walkMs`. Voile : la même brume, moins opaque (--mist-veil), qu'on ne traverse pas
 *  (accueil et choix du héros : leur décor se devine au travers). */
export interface MistState {
  level: 0 | 1
  veil: boolean
  ms: number
  seq: number
  walk: number
  walkMs: number
}

const EMPTY: MistState = { level: 0, veil: false, ms: 0, seq: 0, walk: 0, walkMs: 0 }
let state: MistState = EMPTY
const listeners = new Set<() => void>()

export function getMist(): MistState {
  return state
}

export function subscribeMist(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function publish(next: MistState): void {
  state = next
  for (const l of listeners) l()
}

function setMist(level: 0 | 1, ms: number, veil: boolean): void {
  if (state.level === level && state.veil === veil) return
  publish({ ...state, level, veil, ms: Math.max(0, ms), seq: state.seq + 1 })
}

/**
 * La brume s'installe, épaisse (départ d'un lieu ou de l'accueil, arrivée sur la carte) ; on y entre en marchant. Sans
 * effet si elle est là.
 */
export function mistIn(ms: number): void {
  setMist(1, ms, false)
}

/** La brume se dissipe (arrivée dans un lieu) ; on en sort en marchant. Sans effet si elle est déjà levée. */
export function mistOut(ms: number): void {
  setMist(0, ms, state.veil)
}

/** Voile de brume (accueil, choix du héros) : la même brume, moins opaque, immobile. Sans effet s'il est là. */
export function mistVeil(ms: number): void {
  setMist(1, ms, true)
}

/** On se remet en marche dans la brume pendant `ms` (la carte se baisse : on repart). */
export function mistWalk(ms: number): void {
  if (ms <= 0) return
  publish({ ...state, walk: state.walk + 1, walkMs: ms })
}

/** Remise à zéro (tests). */
export function resetMist(): void {
  state = EMPTY
}

/** Durées de la brume, ms à vitesse ×1 (tokens.css : --mist-in, --mist-out, --mist-veil-in). */
export const MIST_MS = { in: 900, out: 1500, veil: 1500 } as const

/** Durée à la vitesse du réglage ; nulle en animations réduites (la brume est là, ou pas, d'un coup). */
export function mistDuration(base: number, speed: number, reduced: boolean): number {
  if (reduced) return 0
  return base / (speed > 0 ? speed : 1)
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Courbe d'une transition de brume (p de 0 à 1) : douce au départ et à l'arrivée. */
export const mistEase = (p: number) => -(Math.cos(Math.PI * clamp01(p)) - 1) / 2

/**
 * Part de brume à `edge` (0 au centre de l'écran, 1 aux bords) au niveau `level` : les bords d'abord en s'installant,
 * le centre d'abord en se dissipant (le lieu suivant se dévoile du milieu).
 */
export function mistReveal(level: number, edge: number): number {
  return smoothstep(0, 1, level * 1.6 - (1 - clamp01(edge)) * 0.6)
}

// ─── Marche dans la brume ──────────────────────────────────────────────────────────────────────────────────────────

/** Profondeurs (1 : la distance où une nappe de taille 1 couvre la moitié de la hauteur de l'écran). */
export const MIST_DEPTH = { near: 0.32, far: 3.6 } as const

/**
 * Allure, en profondeur par seconde à vitesse ×1 : à peine devant la carte, franche en marchant. accel / decel : temps
 * de réponse (s) quand on se met en marche, quand on s'arrête. drift : vent de côté (largeur de monde par seconde).
 */
export const MIST_PACE = { still: 0.1, walk: 1.8, accel: 0.28, decel: 0.65, drift: 0.05 } as const

/** Pas de la marche : balancement vertical (part de la hauteur de l'écran) et pas par seconde. */
export const MIST_STEP = { bob: 0.009, rate: 1.8 } as const

/** Nombre de dessins de nappe (Mist.tsx les tire une fois, en clair et en sombre). */
export const WISP_SHAPES = 4

/** Une nappe de brume dans le monde : x, y (y vers le bas) et sa taille, en unités de monde ; z, sa profondeur. */
export interface Wisp {
  x: number
  y: number
  z: number
  size: number
  /** Étirement horizontal : la brume se couche en bancs. */
  stretch: number
  shape: number
  /** Nappe claire (sinon, sombre comme le fond). */
  light: boolean
  alpha: number
}

export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Une nappe à la profondeur z, quelque part dans le champ de vue (aspect : largeur / hauteur de l'écran). */
export function spawnWisp(rand: () => number, z: number, aspect: number): Wisp {
  const light = rand() < 0.6
  return {
    x: (rand() * 2 - 1) * aspect * z * 1.05,
    y: (rand() * 2 - 1) * z * 0.95 + z * 0.06,
    z,
    size: light ? 0.7 + rand() * 0.8 : 1.1 + rand() * 1.1,
    stretch: 1.5 + rand() * 1.1,
    shape: Math.floor(rand() * WISP_SHAPES) % WISP_SHAPES,
    light,
    alpha: light ? 0.28 + rand() * 0.18 : 0.3 + rand() * 0.2,
  }
}

/** Les nappes de départ, à toutes les profondeurs (même graine, même brume). */
export function makeWisps(count = 34, seed = 7, aspect = 16 / 9): Wisp[] {
  const rand = seeded(seed)
  return Array.from({ length: count }, () => spawnWisp(rand, MIST_DEPTH.near + rand() * (MIST_DEPTH.far - MIST_DEPTH.near), aspect))
}

/** Où dessiner une nappe : centre et demi-axes, en parts de la largeur (x, rx) et de la hauteur (y, ry) de l'écran. */
export function projectWisp(w: Wisp, aspect: number): { x: number; y: number; rx: number; ry: number } {
  const ry = w.size / (4 * w.z)
  return {
    x: 0.5 + w.x / w.z / (2 * aspect),
    y: 0.5 + w.y / w.z / 2,
    rx: (ry * w.stretch) / aspect,
    ry,
  }
}

/** Visibilité d'une nappe selon sa profondeur : elle naît au loin, s'efface en nous dépassant. */
export function wispFade(z: number): number {
  return smoothstep(MIST_DEPTH.far, MIST_DEPTH.far * 0.72, z) * smoothstep(MIST_DEPTH.near, MIST_DEPTH.near * 2.4, z)
}

/** Distance au centre de l'écran d'une nappe projetée (0 au centre, 1 aux bords). */
export function wispEdge(p: { x: number; y: number }): number {
  return clamp01(Math.hypot((p.x - 0.5) * 2, (p.y - 0.5) * 2) / 1.2)
}

/**
 * On avance de `dz` (profondeur) et le vent pousse de `dx` : les nappes approchent ; celles qui nous ont dépassés ou
 * sont sorties du champ renaissent au loin. Modifie `wisps` sur place.
 */
export function advanceWisps(wisps: Wisp[], dz: number, dx: number, aspect: number, rand: () => number): void {
  for (let i = 0; i < wisps.length; i++) {
    const w = wisps[i]
    w.z -= dz
    w.x += dx
    const p = w.z > 0 ? projectWisp(w, aspect) : null
    const gone = !p || w.z < MIST_DEPTH.near || p.x + p.rx < -0.05 || p.x - p.rx > 1.05 || p.y + p.ry < -0.05 || p.y - p.ry > 1.05
    if (gone) wisps[i] = spawnWisp(rand, MIST_DEPTH.far + rand() * 0.5, aspect)
  }
}

/** Rapproche `current` de `target` en `dt` s, avec un temps de réponse `tau` s (sans jamais le dépasser). */
export function approach(current: number, target: number, dt: number, tau: number): number {
  if (tau <= 0) return target
  return current + (target - current) * (1 - Math.exp(-Math.max(0, dt) / tau))
}

/** Balancement du pas (part de la hauteur) : un rebond par pas, à la mesure de la marche (0 à 1). */
export function stepBob(phase: number, walking: number): number {
  return (Math.abs(Math.sin(phase)) - 0.5) * MIST_STEP.bob * clamp01(walking)
}
