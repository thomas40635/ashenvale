// Nappes d'ambiance : bourdon filtré, souffle de vent, cloche lointaine au hasard (pur : définitions et tirages).
import type { AmbienceName } from './sfx'

export interface AmbienceDef {
  drone: {
    freqs: number[]
    wave: 'sine' | 'triangle' | 'sawtooth'
    /** Coupure du passe-bas (Hz). */
    cutoff: number
    gain: number
    /** Lente ondulation de la coupure (Hz). */
    wobble: number
    /** Désaccord alterné entre les voix (cents) : battements lents. */
    detune: number
  }
  wind: { gain: number; freq: number; q: number; sweep: number; rate: number }
  bell: { notes: number[]; gain: number; minGap: number; maxGap: number; decay: number }
}

export const AMBIENCE_NAMES: readonly AmbienceName[] = ['titre', 'carte', 'combat', 'boss', 'repos']

export const AMBIENCES: Record<AmbienceName, AmbienceDef> = {
  titre: {
    drone: { freqs: [55, 82.41], wave: 'sawtooth', cutoff: 380, gain: 0.05, wobble: 0.07, detune: 6 },
    wind: { gain: 0.02, freq: 700, q: 0.8, sweep: 300, rate: 0.05 },
    bell: { notes: [440, 523.25, 659.25, 783.99], gain: 0.03, minGap: 9, maxGap: 17, decay: 3.5 },
  },
  carte: {
    drone: { freqs: [73.42, 110], wave: 'sawtooth', cutoff: 450, gain: 0.04, wobble: 0.05, detune: 5 },
    wind: { gain: 0.028, freq: 900, q: 0.7, sweep: 400, rate: 0.07 },
    bell: { notes: [587.33, 659.25, 880, 987.77], gain: 0.028, minGap: 11, maxGap: 20, decay: 3.2 },
  },
  combat: {
    drone: { freqs: [41.2, 61.74, 82.41], wave: 'sawtooth', cutoff: 300, gain: 0.05, wobble: 0.11, detune: 9 },
    wind: { gain: 0.016, freq: 500, q: 1, sweep: 200, rate: 0.09 },
    bell: { notes: [329.63, 392, 493.88], gain: 0.022, minGap: 14, maxGap: 26, decay: 2.5 },
  },
  boss: {
    drone: { freqs: [32.7, 34.65, 49], wave: 'sawtooth', cutoff: 260, gain: 0.055, wobble: 0.16, detune: 12 },
    wind: { gain: 0.02, freq: 380, q: 1.2, sweep: 180, rate: 0.12 },
    bell: { notes: [130.81, 155.56], gain: 0.03, minGap: 10, maxGap: 18, decay: 4 },
  },
  repos: {
    drone: { freqs: [98, 146.83, 246.94], wave: 'triangle', cutoff: 600, gain: 0.035, wobble: 0.04, detune: 4 },
    wind: { gain: 0.014, freq: 1200, q: 0.6, sweep: 500, rate: 0.04 },
    bell: { notes: [783.99, 987.77, 1174.66, 1567.98], gain: 0.026, minGap: 7, maxGap: 13, decay: 3 },
  },
}

/** Durée du fondu enchaîné entre deux nappes (s). */
export const AMBIENCE_FADE = 2.4

/** Délai avant la prochaine cloche (s). */
export function nextBellDelay(def: AmbienceDef, rand: () => number): number {
  return def.bell.minGap + rand() * (def.bell.maxGap - def.bell.minGap)
}

/** Indice de la prochaine note de cloche, jamais deux fois la même d'affilée. */
export function pickBell(def: AmbienceDef, rand: () => number, last: number): number {
  const n = def.bell.notes.length
  if (n <= 1) return 0
  let i = Math.min(n - 1, Math.floor(rand() * n))
  if (i === last) i = (i + 1 + Math.min(n - 2, Math.floor(rand() * (n - 1)))) % n
  return i
}
