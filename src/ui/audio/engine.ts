// Rendu WebAudio : contexte, chaîne maître (gain + compresseur), rendu des voix et des nappes.
// Tout est protégé : sans WebAudio, createRig renvoie null et rien d'autre n'est appelé.
import { AMBIENCES, nextBellDelay, pickBell } from './ambience'
import type { AmbienceName } from './sfx'
import { bell } from './voices'
import type { Voice } from './voices'

/** Volume maître (bas par défaut). */
export const MASTER_VOLUME = 0.32
/** Volume relatif des nappes par rapport aux bruitages. */
export const AMBIENCE_VOLUME = 0.8
/** Volume relatif de la musique (thème principal, mixé fort : environ -11 dB en moyenne). */
export const MUSIC_VOLUME = 0.6

type AudioCtor = new (options?: AudioContextOptions) => AudioContext

export interface Rig {
  ctx: AudioContext
  master: GainNode
  sfx: GainNode
  amb: GainNode
  mus: GainNode
  noise: AudioBuffer
  panner: boolean
}

export interface Playing {
  stop(): void
}

export function audioConstructor(): AudioCtor | null {
  const g = globalThis as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor }
  return g.AudioContext ?? g.webkitAudioContext ?? null
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
const freq = (f: number) => clamp(Number.isFinite(f) ? f : 440, 10, 20000)

function quiet(fn: () => void) {
  try {
    fn()
  } catch {
    // nœud déjà arrêté ou déconnecté
  }
}

/** Fige un paramètre à sa valeur courante (pour enchaîner une rampe sans saut). */
function holdAt(p: AudioParam, t: number) {
  const anyP = p as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam }
  if (typeof anyP.cancelAndHoldAtTime === 'function') anyP.cancelAndHoldAtTime(t)
  else {
    const v = p.value
    p.cancelScheduledValues(t)
    p.setValueAtTime(v, t)
  }
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * 1.5))
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  return buf
}

export function createRig(): Rig | null {
  const Ctor = audioConstructor()
  if (!Ctor) return null
  try {
    const ctx = new Ctor({ latencyHint: 'interactive' })
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.knee.value = 12
    comp.ratio.value = 4
    comp.attack.value = 0.004
    comp.release.value = 0.2
    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(comp)
    comp.connect(ctx.destination)
    const sfx = ctx.createGain()
    sfx.gain.value = 1
    sfx.connect(master)
    const amb = ctx.createGain()
    amb.gain.value = AMBIENCE_VOLUME
    amb.connect(master)
    const mus = ctx.createGain()
    mus.gain.value = MUSIC_VOLUME
    mus.connect(master)
    return { ctx, master, sfx, amb, mus, noise: makeNoise(ctx), panner: typeof ctx.createStereoPanner === 'function' }
  } catch {
    return null
  }
}

/** Amène le volume maître vers `target` en douceur. */
export function rampMaster(rig: Rig, target: number, time = 0.08) {
  const t = rig.ctx.currentTime
  holdAt(rig.master.gain, t)
  rig.master.gain.linearRampToValueAtTime(target, t + time)
}

/** Débloque la sortie sur iOS : un échantillon silencieux joué pendant le geste. */
export function primeOutput(rig: Rig) {
  quiet(() => {
    const b = rig.ctx.createBuffer(1, 1, rig.ctx.sampleRate)
    const s = rig.ctx.createBufferSource()
    s.buffer = b
    s.connect(rig.ctx.destination)
    s.start(0)
    s.onended = () => quiet(() => s.disconnect())
  })
}

/** Joue une liste de voix vers `out` ; renvoie de quoi la couper. */
export function renderVoices(rig: Rig, voices: readonly Voice[], out: AudioNode): Playing {
  const { ctx } = rig
  const t0 = ctx.currentTime + 0.005
  const inst = ctx.createGain()
  inst.gain.value = 1
  inst.connect(out)
  const sources: AudioScheduledSourceNode[] = []
  let pending = 0

  for (const v of voices) {
    const t = t0 + Math.max(0, v.at)
    const dur = Math.max(0.012, v.dur)
    const attack = clamp(v.attack ?? 0.004, 0.001, dur * 0.5)
    const end = t + dur
    const nodes: AudioNode[] = []

    const g = ctx.createGain()
    g.gain.value = 0
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(clamp(v.gain, 0.0001, 1), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, end)
    nodes.push(g)

    let src: AudioScheduledSourceNode
    let noiseSrc: AudioBufferSourceNode | null = null
    if (v.kind === 'tone') {
      const o = ctx.createOscillator()
      o.type = v.wave
      o.frequency.setValueAtTime(freq(v.freq), t)
      if (v.freqEnd) o.frequency.exponentialRampToValueAtTime(freq(v.freqEnd), end)
      if (v.detune) o.detune.value = v.detune
      src = o
    } else {
      const b = ctx.createBufferSource()
      b.buffer = rig.noise
      b.loop = true
      src = noiseSrc = b
    }
    nodes.push(src)

    let head: AudioNode = src
    if (v.filter) {
      const f = ctx.createBiquadFilter()
      f.type = v.filter.type
      f.frequency.setValueAtTime(freq(v.filter.freq), t)
      if (v.filter.freqEnd) f.frequency.exponentialRampToValueAtTime(freq(v.filter.freqEnd), end)
      f.Q.value = v.filter.q ?? 0.7
      head.connect(f)
      head = f
      nodes.push(f)
    }
    head.connect(g)
    let tail: AudioNode = g
    if (v.pan && rig.panner) {
      const p = ctx.createStereoPanner()
      p.pan.value = clamp(v.pan, -1, 1)
      g.connect(p)
      tail = p
      nodes.push(p)
    }
    tail.connect(inst)

    if (noiseSrc) noiseSrc.start(t, Math.random() * Math.max(0, rig.noise.duration - dur - 0.05))
    else src.start(t)
    src.stop(end + 0.03)
    sources.push(src)
    pending += 1
    src.onended = () => {
      for (const n of nodes) quiet(() => n.disconnect())
      pending -= 1
      if (pending === 0) quiet(() => inst.disconnect())
    }
  }

  return {
    stop() {
      const t = ctx.currentTime
      quiet(() => {
        holdAt(inst.gain, t)
        inst.gain.linearRampToValueAtTime(0, t + 0.04)
      })
      for (const s of sources) quiet(() => s.stop(t + 0.05))
    },
  }
}

/** Bornes de la boucle d'un morceau (s) : du premier au dernier son audible, sans le silence de l'encodage. */
export interface MusicLoop {
  start: number
  end: number
}

/** Premier et dernier échantillon audibles (au-dessus de -60 dB) d'un morceau décodé. */
export function musicLoop(buffer: AudioBuffer, threshold = 0.001): MusicLoop {
  const { length, sampleRate, numberOfChannels } = buffer
  const channels = Array.from({ length: numberOfChannels }, (_, c) => buffer.getChannelData(c))
  const loud = (i: number) => channels.some((d) => Math.abs(d[i] ?? 0) > threshold)
  let first = 0
  while (first < length && !loud(first)) first++
  let last = length - 1
  while (last > first && !loud(last)) last--
  if (last <= first) return { start: 0, end: buffer.duration }
  return { start: first / sampleRate, end: (last + 1) / sampleRate }
}

export interface MusicHandle {
  /** Fond puis arrête ; rend la position atteinte dans le morceau (s), pour reprendre au même endroit. */
  stop(fade: number): number
}

/** Joue un morceau en boucle à partir de `at` (s), avec un fondu d'entrée. */
export function startMusic(rig: Rig, buffer: AudioBuffer, loop: MusicLoop, at: number, fade: number): MusicHandle {
  const { ctx } = rig
  const now = ctx.currentTime
  const out = ctx.createGain()
  out.gain.setValueAtTime(0, now)
  out.gain.linearRampToValueAtTime(1, now + fade)
  out.connect(rig.mus)
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  src.loopStart = loop.start
  src.loopEnd = loop.end
  src.connect(out)
  const span = Math.max(0.01, loop.end - loop.start)
  const offset = at >= loop.start && at < loop.end ? at : loop.start
  src.start(now, offset)
  let stopped: number | null = null
  return {
    stop(fadeOut: number) {
      const t = ctx.currentTime
      if (stopped !== null) return stopped
      stopped = loop.start + ((offset - loop.start + Math.max(0, t - now)) % span)
      quiet(() => {
        holdAt(out.gain, t)
        out.gain.linearRampToValueAtTime(0, t + fadeOut)
        src.stop(t + fadeOut + 0.05)
      })
      src.onended = () =>
        quiet(() => {
          src.disconnect()
          out.disconnect()
        })
      return stopped
    },
  }
}

export interface AmbienceHandle {
  name: AmbienceName
  stop(fade: number): void
}

/** Lance une nappe (bourdon, vent, cloches lointaines) avec un fondu d'entrée. */
export function startAmbience(rig: Rig, name: AmbienceName, fade: number): AmbienceHandle {
  const def = AMBIENCES[name]
  const { ctx } = rig
  const now = ctx.currentTime
  const nodes: AudioNode[] = []
  const sources: AudioScheduledSourceNode[] = []
  const node = <T extends AudioNode>(n: T): T => {
    nodes.push(n)
    return n
  }
  const osc = (type: OscillatorType, f: number) => {
    const o = node(ctx.createOscillator())
    o.type = type
    o.frequency.value = f
    sources.push(o)
    return o
  }
  const gain = (v: number) => {
    const g = node(ctx.createGain())
    g.gain.value = v
    return g
  }

  const out = gain(0)
  out.gain.setValueAtTime(0, now)
  out.gain.linearRampToValueAtTime(1, now + fade)
  out.connect(rig.amb)

  // Bourdon filtré, coupure qui ondule lentement
  const lp = node(ctx.createBiquadFilter())
  lp.type = 'lowpass'
  lp.frequency.value = def.drone.cutoff
  lp.Q.value = 0.8
  const drone = gain(def.drone.gain)
  lp.connect(drone)
  drone.connect(out)
  def.drone.freqs.forEach((f, i) => {
    const o = osc(def.drone.wave, f)
    o.detune.value = (i % 2 ? 1 : -1) * def.drone.detune
    o.connect(lp)
  })
  const wob = osc('sine', def.drone.wobble)
  const wobDepth = gain(def.drone.cutoff * 0.35)
  wob.connect(wobDepth)
  wobDepth.connect(lp.frequency)

  // Souffle de vent : bruit en passe-bande qui balaie, avec des rafales
  const air = node(ctx.createBufferSource())
  air.buffer = rig.noise
  air.loop = true
  sources.push(air)
  const bp = node(ctx.createBiquadFilter())
  bp.type = 'bandpass'
  bp.frequency.value = def.wind.freq
  bp.Q.value = def.wind.q
  const wind = gain(def.wind.gain)
  air.connect(bp)
  bp.connect(wind)
  wind.connect(out)
  const sweep = osc('sine', def.wind.rate)
  const sweepDepth = gain(def.wind.sweep)
  sweep.connect(sweepDepth)
  sweepDepth.connect(bp.frequency)
  const gust = osc('sine', def.wind.rate * 0.63)
  const gustDepth = gain(def.wind.gain * 0.6)
  gust.connect(gustDepth)
  gustDepth.connect(wind.gain)

  // Cloches lointaines (assourdies)
  const far = node(ctx.createBiquadFilter())
  far.type = 'lowpass'
  far.frequency.value = 2400
  far.connect(out)

  for (const s of sources) {
    if (s === air) air.start(now, Math.random() * Math.max(0, rig.noise.duration - 0.1))
    else s.start(now)
  }

  let alive = true
  let last = -1
  let timer: ReturnType<typeof setTimeout> | null = null
  const ring = () => {
    timer = null
    if (!alive) return
    quiet(() => {
      if (ctx.state !== 'running') return
      last = pickBell(def, Math.random, last)
      renderVoices(rig, bell(0, def.bell.notes[last], def.bell.gain, def.bell.decay, Math.random() * 0.8 - 0.4), far)
    })
    timer = setTimeout(ring, nextBellDelay(def, Math.random) * 1000)
  }
  timer = setTimeout(ring, (2 + Math.random() * 5) * 1000)

  return {
    name,
    stop(fadeOut) {
      if (!alive) return
      alive = false
      if (timer) clearTimeout(timer)
      const t = ctx.currentTime
      quiet(() => {
        holdAt(out.gain, t)
        out.gain.linearRampToValueAtTime(0, t + fadeOut)
      })
      for (const s of sources) quiet(() => s.stop(t + fadeOut + 0.05))
      setTimeout(() => nodes.forEach((n) => quiet(() => n.disconnect())), (fadeOut + 0.3) * 1000)
    },
  }
}
