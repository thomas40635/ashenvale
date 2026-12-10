// Recettes des sons : chaque son est décrit comme une liste de voix (oscillateurs ou bruit filtré)
// avec enveloppe percussive. Pur (aucune dépendance à WebAudio) : le rendu est dans engine.ts.
// Palette sonore : papier, bois, encre, cloche. Rien de criard, des attaques douces.
import type { SfxName } from './sfx'

export interface FilterSpec {
  type: 'lowpass' | 'highpass' | 'bandpass'
  freq: number
  /** Glissement exponentiel de la fréquence de coupure jusqu'à la fin de la voix. */
  freqEnd?: number
  q?: number
}

interface VoiceBase {
  /** Départ, en secondes après le déclenchement. */
  at: number
  /** Durée totale (attaque comprise), en secondes. */
  dur: number
  /** Gain de crête (0..1). */
  gain: number
  attack?: number
  filter?: FilterSpec
  /** Panoramique (-1..1). */
  pan?: number
}

export interface ToneVoice extends VoiceBase {
  kind: 'tone'
  wave: 'sine' | 'triangle' | 'square' | 'sawtooth'
  freq: number
  freqEnd?: number
  detune?: number
}

export interface NoiseVoice extends VoiceBase {
  kind: 'noise'
  filter: FilterSpec
}

export type Voice = ToneVoice | NoiseVoice

export const SFX_NAMES: readonly SfxName[] = [
  'hover',
  'select',
  'click',
  'draw',
  'shuffle',
  'play',
  'hit',
  'hitHeavy',
  'crit',
  'block',
  'dodge',
  'heal',
  'status',
  'fire',
  'ice',
  'shock',
  'poison',
  'death',
  'turn',
  'enemyTurn',
  'xp',
  'levelUp',
  'gold',
  'victory',
  'defeat',
  'power',
  'powerReady',
  'lucky',
  'treeBuy',
  'mapRaise',
  'mapMark',
  'mapLower',
  'thunder',
]

/** Écart minimal entre deux déclenchements d'un même son (anti-rafale), en ms. */
export const DEFAULT_MIN_GAP = 40
export const MIN_GAP: Partial<Record<SfxName, number>> = {
  hover: 70,
  shuffle: 160,
  victory: 600,
  defeat: 600,
  levelUp: 400,
  enemyTurn: 120,
  mapRaise: 400,
  mapLower: 400,
  thunder: 3000,
}

/** Sons qui passent même quand toutes les voix sont prises (ils remplacent la plus ancienne). */
export const PRIORITY: ReadonlySet<SfxName> = new Set<SfxName>(['victory', 'defeat', 'levelUp', 'death', 'hitHeavy', 'crit'])

const tone = (at: number, dur: number, freq: number, gain: number, wave: ToneVoice['wave'] = 'sine', extra: Partial<ToneVoice> = {}): ToneVoice => ({
  kind: 'tone',
  at,
  dur,
  freq,
  gain,
  wave,
  ...extra,
})

const noise = (at: number, dur: number, gain: number, filter: FilterSpec, extra: Partial<NoiseVoice> = {}): NoiseVoice => ({
  kind: 'noise',
  at,
  dur,
  gain,
  filter,
  ...extra,
})

/** Cloche : partiels inharmoniques qui s'éteignent d'autant plus vite qu'ils sont aigus. */
export function bell(at: number, freq: number, gain: number, dur: number, pan = 0): ToneVoice[] {
  const partials: [number, number, number][] = [
    [1, 1, 1],
    [2.0, 0.32, 0.65],
    [2.76, 0.45, 0.5],
    [5.4, 0.16, 0.26],
  ]
  return partials.map(([ratio, g, d]) => tone(at, dur * d, freq * ratio, gain * g, 'sine', { attack: 0.003, pan }))
}

/** Tintement métallique bref (armure, pièces) : partiels serrés et non harmoniques. */
function clank(at: number, freq: number, gain: number, dur: number, pan = 0): ToneVoice[] {
  return [
    [1, 1, 1],
    [2.41, 0.55, 0.6],
    [3.73, 0.35, 0.42],
    [5.12, 0.2, 0.3],
  ].map(([ratio, g, d]) => tone(at, dur * d, freq * ratio, gain * g, 'sine', { attack: 0.002, pan }))
}

/** Coup sourd (bois, peau) : sinus qui chute très vite. */
function thud(at: number, from: number, to: number, gain: number, dur: number): ToneVoice {
  return tone(at, dur, from, gain, 'sine', { freqEnd: to, attack: 0.003 })
}

function crackle(rand: () => number, count: number, span: number, lo: number, hi: number, gain: number): NoiseVoice[] {
  return Array.from({ length: count }, () =>
    noise(rand() * span, 0.006 + rand() * 0.016, gain * (0.5 + rand() * 0.5), { type: 'bandpass', freq: lo + rand() * (hi - lo), q: 2.2 }, { attack: 0.001, pan: rand() * 0.6 - 0.3 }),
  )
}

const C5 = 523.25
const E5 = 659.25
const G5 = 783.99
const D6 = 1174.66
const C6 = 1046.5
const E6 = 1318.51
const G6 = 1567.98
const A6 = 1760
const C7 = 2093
const D7 = 2349.32

/** Voix d'un son. `rand` donne les variations (pas deux coups tout à fait identiques). */
export function sfxVoices(name: SfxName, rand: () => number = Math.random): Voice[] {
  const vary = (v: number, pct = 0.06) => v * (1 + (rand() * 2 - 1) * pct)
  switch (name) {
    case 'hover':
      return [noise(0, 0.018, 0.05, { type: 'highpass', freq: 4200, q: 0.7 }, { attack: 0.001 }), tone(0, 0.022, vary(2400), 0.012)]
    case 'select':
      return [
        noise(0, 0.03, 0.07, { type: 'bandpass', freq: 3000, q: 1 }, { attack: 0.002 }),
        tone(0.005, 0.09, 660, 0.06, 'triangle', { freqEnd: 880, attack: 0.004 }),
      ]
    case 'click':
      return [noise(0, 0.025, 0.12, { type: 'bandpass', freq: vary(1800), q: 1.3 }, { attack: 0.001 }), thud(0, vary(420), 260, 0.12, 0.06)]
    case 'draw':
      return [noise(0, 0.1, vary(0.11, 0.15), { type: 'bandpass', freq: vary(2000), freqEnd: vary(4200), q: 0.9 }, { attack: 0.018, pan: rand() * 0.4 - 0.2 })]
    case 'shuffle':
      return Array.from({ length: 7 }, (_, i) =>
        noise(i * 0.045 + rand() * 0.012, 0.06, 0.06 + rand() * 0.04, { type: 'bandpass', freq: 1800 + rand() * 1000, freqEnd: 3600 + rand() * 1400, q: 0.9 }, { attack: 0.01, pan: (i % 2 ? 0.25 : -0.25) }),
      )
    case 'play':
      return [
        noise(0, 0.12, 0.11, { type: 'bandpass', freq: 1200, freqEnd: 2600, q: 0.8 }, { attack: 0.02 }),
        thud(0.06, vary(150), 70, 0.22, 0.15),
        noise(0.06, 0.06, 0.1, { type: 'lowpass', freq: 420 }, { attack: 0.002 }),
      ]
    case 'hit':
      return [
        thud(0, vary(115), 48, 0.38, 0.2),
        noise(0, 0.13, 0.26, { type: 'lowpass', freq: 900, freqEnd: 200, q: 0.7 }, { attack: 0.002 }),
        noise(0, 0.03, 0.09, { type: 'bandpass', freq: vary(2400), q: 1.2 }, { attack: 0.001 }),
      ]
    case 'hitHeavy':
      return [
        thud(0, vary(82), 34, 0.5, 0.38),
        tone(0, 0.2, 165, 0.16, 'triangle', { freqEnd: 60, attack: 0.003 }),
        noise(0, 0.26, 0.32, { type: 'lowpass', freq: 750, freqEnd: 140, q: 0.8 }, { attack: 0.002 }),
        noise(0, 0.035, 0.11, { type: 'bandpass', freq: vary(2000), q: 1.2 }, { attack: 0.001 }),
      ]
    case 'crit':
      return [
        noise(0, 0.05, 0.2, { type: 'highpass', freq: 2600, q: 0.9 }, { attack: 0.001 }),
        thud(0, vary(125), 50, 0.32, 0.18),
        tone(0.01, 0.16, 1320, 0.06, 'triangle', { attack: 0.002 }),
        ...bell(0.015, 1760, 0.045, 0.32),
      ]
    case 'block':
      return [...clank(0, vary(640, 0.04), 0.08, 0.28), noise(0, 0.03, 0.08, { type: 'bandpass', freq: 5200, q: 1.5 }, { attack: 0.001 })]
    case 'dodge':
      return [noise(0, 0.15, 0.12, { type: 'bandpass', freq: 900, freqEnd: 3400, q: 1.4 }, { attack: 0.035, pan: rand() < 0.5 ? -0.3 : 0.3 })]
    case 'heal':
      return [...bell(0, C6, 0.05, 0.75, -0.15), ...bell(0.08, E6, 0.042, 0.65), ...bell(0.16, G6, 0.036, 0.6, 0.15)]
    case 'status':
      return [tone(0, 0.12, vary(520), 0.055, 'triangle', { freqEnd: 390, attack: 0.004 }), noise(0, 0.04, 0.045, { type: 'bandpass', freq: 1500, q: 1 }, { attack: 0.002 })]
    case 'fire':
      return [noise(0, 0.36, 0.07, { type: 'lowpass', freq: 520, q: 0.6 }, { attack: 0.05 }), ...crackle(rand, 10, 0.32, 1500, 4200, 0.13)]
    case 'ice':
      return [
        noise(0, 0.05, 0.06, { type: 'highpass', freq: 6000, q: 0.7 }, { attack: 0.001 }),
        tone(0, 0.26, C7, 0.04, 'sine', { attack: 0.002, pan: -0.2 }),
        tone(0.03, 0.24, 2637, 0.035, 'sine', { attack: 0.002, pan: 0.2 }),
        tone(0.06, 0.22, 3136, 0.03, 'sine', { attack: 0.002 }),
        ...bell(0.02, G6, 0.025, 0.4),
      ]
    case 'shock':
      return [
        tone(0, 0.22, vary(118), 0.05, 'sawtooth', { filter: { type: 'bandpass', freq: 1800, q: 3 }, attack: 0.002 }),
        ...crackle(rand, 14, 0.2, 3000, 7000, 0.12),
      ]
    case 'poison': {
      let t = 0
      return Array.from({ length: 5 }, () => {
        const f = 280 + rand() * 320
        const v = tone(t, 0.06, f, 0.07, 'sine', { freqEnd: f * 1.8, attack: 0.004, pan: rand() * 0.5 - 0.25 })
        t += 0.04 + rand() * 0.035
        return v
      })
    }
    case 'death':
      return [
        tone(0, 0.7, 220, 0.09, 'sawtooth', { freqEnd: 55, filter: { type: 'lowpass', freq: 900, freqEnd: 180 }, attack: 0.01 }),
        tone(0, 0.8, 110, 0.2, 'sine', { freqEnd: 38, attack: 0.01 }),
        noise(0, 0.4, 0.06, { type: 'lowpass', freq: 600, q: 0.7 }, { attack: 0.01 }),
      ]
    case 'turn':
      return bell(0, 880, 0.075, 0.9)
    case 'enemyTurn':
      return [
        thud(0, 92, 54, 0.3, 0.34),
        noise(0, 0.12, 0.11, { type: 'lowpass', freq: 300 }, { attack: 0.003 }),
        thud(0.18, 82, 50, 0.2, 0.3),
      ]
    case 'xp':
      return [C6, E6, G6].map((f, i) => tone(i * 0.05, 0.13, f, 0.05, 'triangle', { attack: 0.004 }))
    case 'levelUp':
      return [
        ...[C5, E5, G5, C6, E6].flatMap((f, i) => bell(i * 0.07, f, 0.055, 0.85, (i - 2) * 0.12)),
        tone(0.28, 0.6, C7, 0.012, 'triangle', { attack: 0.06 }),
      ]
    case 'gold':
      return [0, 0.05, 0.09, 0.14].flatMap((at, i) => clank(at + rand() * 0.012, 2000 + rand() * 700, 0.04 - i * 0.004, 0.16, rand() * 0.6 - 0.3))
    case 'victory':
      return [
        ...bell(0, C5, 0.06, 0.6),
        ...bell(0.12, G5, 0.06, 0.6),
        ...bell(0.24, C6, 0.06, 0.7),
        ...bell(0.42, E6, 0.045, 1.2, -0.2),
        ...bell(0.42, G6, 0.04, 1.2, 0.2),
        ...bell(0.42, C7 / 2, 0.05, 1.3),
      ]
    // Pouvoir : un souffle d'encre qui monte, un coup de bois sourd, une cloche grave (rien de criard).
    case 'power':
      return [
        noise(0, 0.18, 0.09, { type: 'bandpass', freq: 520, freqEnd: 2300, q: 1.1 }, { attack: 0.04 }),
        thud(0.04, vary(170), 82, 0.18, 0.18),
        ...bell(0.06, 587.33, 0.04, 0.6),
      ]
    // Pouvoir de nouveau prêt : l'encre qui se retire en un souffle qui monte, un petit choc mat quand la carte rebondit,
    // puis deux tintements clairs.
    case 'powerReady':
      return [
        noise(0, 0.26, 0.05, { type: 'bandpass', freq: 520, freqEnd: 3400, q: 1.4 }, { attack: 0.16 }),
        tone(0.02, 0.24, 330, 0.03, 'triangle', { freqEnd: 880, attack: 0.12 }),
        thud(0.24, vary(300), 150, 0.09, 0.1),
        ...bell(0.26, E6, 0.032, 0.46, -0.1),
        ...bell(0.33, A6, 0.028, 0.42, 0.1),
      ]
    // Coup de chance : un scintillement pentatonique qui monte, distinct de l'XP.
    case 'lucky':
      return [
        ...[D6, A6, D7].map((f, i) => tone(i * 0.045, 0.14, f, 0.034, 'triangle', { attack: 0.003, pan: (i - 1) * 0.2 })),
        noise(0, 0.05, 0.04, { type: 'highpass', freq: 5200, q: 0.7 }, { attack: 0.002 }),
      ]
    // Nœud de l'arbre acheté : un coup de tampon sur le papier, puis deux cloches claires qui montent.
    case 'treeBuy':
      return [
        noise(0, 0.05, 0.1, { type: 'bandpass', freq: vary(1500), q: 1 }, { attack: 0.002 }),
        thud(0.005, vary(240), 110, 0.16, 0.12),
        ...bell(0.03, G5, 0.04, 0.55, -0.1),
        ...bell(0.1, D6, 0.032, 0.5, 0.1),
      ]
    // Carte levée : la feuille qui se déplie (froissements qui montent), un souffle d'air, puis le papier qui se tend.
    case 'mapRaise':
      return [
        noise(0, 0.42, 0.05, { type: 'lowpass', freq: 380, freqEnd: 900, q: 0.6 }, { attack: 0.16 }),
        ...[0, 0.07, 0.15, 0.22, 0.3].map((at, i) =>
          noise(at + rand() * 0.02, 0.07 + rand() * 0.04, 0.05 + rand() * 0.03, { type: 'bandpass', freq: 1300 + i * 350 + rand() * 300, freqEnd: 2600 + i * 400, q: 0.8 }, { attack: 0.012, pan: i % 2 ? 0.25 : -0.25 }),
        ),
        noise(0.38, 0.035, 0.08, { type: 'highpass', freq: 2400, q: 0.8 }, { attack: 0.002 }),
        thud(0.38, vary(210), 120, 0.05, 0.07),
      ]
    // Destination marquée : deux coups de plume qui grattent le papier.
    case 'mapMark':
      return [
        noise(0, 0.16, 0.06, { type: 'bandpass', freq: vary(3400), freqEnd: vary(4600), q: 2.4 }, { attack: 0.02, pan: -0.1 }),
        noise(0.2, 0.22, 0.055, { type: 'bandpass', freq: vary(3000), freqEnd: vary(4200), q: 2.4 }, { attack: 0.025, pan: 0.1 }),
        ...crackle(rand, 6, 0.4, 3500, 6500, 0.05),
      ]
    // Carte baissée : un froissement qui descend, un souffle, la feuille repliée d'un coup sec.
    case 'mapLower':
      return [
        noise(0, 0.3, 0.07, { type: 'bandpass', freq: 3000, freqEnd: 800, q: 0.9 }, { attack: 0.04 }),
        noise(0.04, 0.36, 0.045, { type: 'lowpass', freq: 900, freqEnd: 300, q: 0.6 }, { attack: 0.08 }),
        noise(0.3, 0.04, 0.07, { type: 'bandpass', freq: vary(1700), q: 1.1 }, { attack: 0.002 }),
        thud(0.3, vary(180), 95, 0.07, 0.08),
      ]
    // Tonnerre au loin : un claquement étouffé, puis le grondement qui roule en vagues graves, d'un côté à l'autre.
    case 'thunder':
      return [
        noise(0, 0.3, 0.05, { type: 'lowpass', freq: vary(1100), freqEnd: 320, q: 0.5 }, { attack: 0.012 }),
        ...[0.06, 0.42, 0.9].map((at, i) =>
          noise(at + rand() * 0.08, 1.05 - i * 0.12, 0.1 - i * 0.025, { type: 'lowpass', freq: vary(240), freqEnd: 85, q: 0.7 }, { attack: 0.22, pan: (rand() * 2 - 1) * 0.45 }),
        ),
        tone(0.04, 1.9, vary(48), 0.06, 'sine', { freqEnd: 34, attack: 0.4 }),
      ]
    case 'defeat':
      return [
        tone(0, 1.8, 55, 0.11, 'sawtooth', { filter: { type: 'lowpass', freq: 300, freqEnd: 110 }, attack: 0.2 }),
        tone(0, 2, 41.2, 0.18, 'sine', { attack: 0.25 }),
        ...bell(0.1, 196, 0.05, 1.8),
        ...bell(0.1, 233.08, 0.03, 1.6),
      ]
  }
}

/** Durée totale d'une liste de voix, en secondes. */
export function voicesDuration(voices: readonly Voice[]): number {
  return voices.reduce((m, v) => Math.max(m, v.at + v.dur), 0)
}
