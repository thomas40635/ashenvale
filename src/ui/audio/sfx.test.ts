import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AMBIENCE_NAMES } from './ambience'
import type { SfxName } from './sfx'
import { SFX_NAMES, sfxVoices } from './voices'

const load = async () => {
  vi.resetModules()
  return import('./sfx')
}

const everything = (m: Awaited<ReturnType<typeof load>>) => {
  m.unlockAudio()
  m.setSoundEnabled(true)
  for (const n of SFX_NAMES) m.playSfx(n)
  for (const a of AMBIENCE_NAMES) m.setAmbience(a)
  m.setAmbience(null)
  m.setSoundEnabled(false)
  m.playSfx('hit')
  m.setAmbience('combat')
  m.setSoundEnabled(true)
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('sans WebAudio', () => {
  it('aucun appel ne lève (environnement de test)', async () => {
    const m = await load()
    expect(() => everything(m)).not.toThrow()
  })

  it('aucun appel ne lève si le navigateur refuse de créer le contexte', async () => {
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('refusé')
        }
      },
    )
    const m = await load()
    expect(() => everything(m)).not.toThrow()
  })
})

// --- Faux WebAudio : assez fidèle pour lever là où un vrai navigateur lèverait ---------------------------

const finite = (...v: number[]) => {
  if (v.some((x) => !Number.isFinite(x))) throw new TypeError('valeur non finie')
}

class FakeParam {
  value: number
  last: number
  constructor(v: number) {
    this.value = v
    this.last = v
  }
  setValueAtTime(v: number, t: number) {
    finite(v, t)
    this.last = v
    return this
  }
  linearRampToValueAtTime(v: number, t: number) {
    finite(v, t)
    this.last = v
    return this
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    finite(v, t)
    if (!(v > 0)) throw new RangeError('rampe exponentielle vers une valeur nulle ou négative')
    this.last = v
    return this
  }
  setTargetAtTime(v: number, t: number, c: number) {
    finite(v, t, c)
    this.last = v
    return this
  }
  cancelScheduledValues(t: number) {
    finite(t)
    return this
  }
}

class FakeNode {
  ctx: FakeContext
  out: unknown[] = []
  constructor(ctx: FakeContext) {
    this.ctx = ctx
  }
  connect<T>(n: T): T {
    if (!n) throw new TypeError('destination absente')
    this.out.push(n)
    return n
  }
  disconnect() {
    this.out = []
  }
}

class FakeSource extends FakeNode {
  started = false
  stopped = false
  onended: (() => void) | null = null
  start(t = 0) {
    finite(t)
    if (t < 0) throw new RangeError('départ négatif')
    if (this.started) throw new Error('InvalidStateError : déjà démarré')
    this.started = true
    this.ctx.started.push(this)
  }
  stop(t = 0) {
    finite(t)
    if (!this.started) throw new Error('InvalidStateError : arrêt avant départ')
    this.stopped = true
  }
}

const WAVES = new Set(['sine', 'square', 'sawtooth', 'triangle'])
class FakeOsc extends FakeSource {
  private _type = 'sine'
  frequency = new FakeParam(440)
  detune = new FakeParam(0)
  get type() {
    return this._type
  }
  set type(v: string) {
    if (!WAVES.has(v)) throw new TypeError(`forme d’onde inconnue : ${v}`)
    this._type = v
  }
}

class FakeBufferSource extends FakeSource {
  buffer: FakeBuffer | null = null
  loop = false
  override start(t = 0, offset = 0) {
    if (!this.buffer) throw new Error('pas de tampon')
    finite(offset)
    if (offset < 0) throw new RangeError('décalage négatif')
    super.start(t)
  }
}

class FakeBuffer {
  duration: number
  private data: Float32Array
  constructor(channels: number, length: number, rate: number) {
    if (channels < 1 || length < 1) throw new Error('tampon vide')
    this.data = new Float32Array(length)
    this.duration = length / rate
  }
  getChannelData() {
    return this.data
  }
}

const FILTERS = new Set(['lowpass', 'highpass', 'bandpass'])
class FakeBiquad extends FakeNode {
  private _type = 'lowpass'
  frequency = new FakeParam(350)
  Q = new FakeParam(1)
  get type() {
    return this._type
  }
  set type(v: string) {
    if (!FILTERS.has(v)) throw new TypeError(`filtre inconnu : ${v}`)
    this._type = v
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam(1)
}

class FakeContext {
  static all: FakeContext[] = []
  state: 'suspended' | 'running' | 'closed' = 'suspended'
  currentTime = 0
  sampleRate = 48000
  destination: FakeNode
  started: FakeSource[] = []
  gains: FakeGain[] = []
  constructor() {
    this.destination = new FakeNode(this)
    FakeContext.all.push(this)
  }
  resume() {
    this.state = 'running'
    return Promise.resolve()
  }
  suspend() {
    this.state = 'suspended'
    return Promise.resolve()
  }
  createGain() {
    const g = new FakeGain(this)
    this.gains.push(g)
    return g
  }
  createOscillator() {
    return new FakeOsc(this)
  }
  createBufferSource() {
    return new FakeBufferSource(this)
  }
  createBiquadFilter() {
    return new FakeBiquad(this)
  }
  createStereoPanner() {
    return Object.assign(new FakeNode(this), { pan: new FakeParam(0) })
  }
  createDynamicsCompressor() {
    return Object.assign(new FakeNode(this), {
      threshold: new FakeParam(-24),
      knee: new FakeParam(30),
      ratio: new FakeParam(12),
      attack: new FakeParam(0.003),
      release: new FakeParam(0.25),
    })
  }
  createBuffer(channels: number, length: number, rate: number) {
    return new FakeBuffer(channels, length, rate)
  }
}

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('avec un faux WebAudio', () => {
  beforeEach(() => {
    FakeContext.all = []
    vi.stubGlobal('AudioContext', FakeContext)
  })

  it('chaque son se rend sans erreur et chaque source démarre et s’arrête', async () => {
    const { createRig, renderVoices } = await import('./engine')
    const rig = createRig()!
    expect(rig).not.toBeNull()
    const ctx = FakeContext.all[0]
    for (const name of SFX_NAMES) {
      const before = ctx.started.length
      const sound = renderVoices(rig, sfxVoices(name), rig.sfx)
      const started = ctx.started.slice(before)
      expect(started.length, name).toBe(sfxVoices(name).length)
      expect(started.every((s) => s.stopped), name).toBe(true)
      expect(() => sound.stop(), name).not.toThrow()
    }
  })

  it('rien avant le premier geste ; contexte créé une seule fois ; volume maître bas', async () => {
    const m = await load()
    m.playSfx('click')
    expect(FakeContext.all).toHaveLength(0)
    m.unlockAudio()
    m.unlockAudio()
    expect(FakeContext.all).toHaveLength(1)
    await tick()
    const ctx = FakeContext.all[0]
    expect(ctx.state).toBe('running')
    const master = ctx.gains[0]
    expect(master.gain.last).toBeGreaterThan(0)
    expect(master.gain.last).toBeLessThanOrEqual(0.5)
  })

  it('anti-rafale : une rafale du même son ne joue qu’une fois', async () => {
    const m = await load()
    m.unlockAudio()
    await tick()
    const ctx = FakeContext.all[0]
    const before = ctx.started.length
    for (let i = 0; i < 10; i++) m.playSfx('hit')
    expect(ctx.started.length - before).toBe(sfxVoices('hit').length)
  })

  it('plafond de voix : au-delà, seuls les sons prioritaires passent, en coupant les plus anciens', async () => {
    const m = await load()
    m.unlockAudio()
    await tick()
    const ctx = FakeContext.all[0]
    const played: SfxName[] = []
    for (const n of SFX_NAMES) {
      const before = ctx.started.length
      m.playSfx(n)
      if (ctx.started.length > before) played.push(n)
    }
    expect(played.slice(0, m.MAX_VOICES)).toEqual(SFX_NAMES.slice(0, m.MAX_VOICES))
    const late = played.slice(m.MAX_VOICES)
    expect(late.length).toBeGreaterThan(0)
    expect(late.every((n) => ['death', 'levelUp', 'victory', 'defeat', 'hitHeavy', 'crit'].includes(n))).toBe(true)
  })

  it('son coupé : volume maître à 0, plus rien ne joue, la nappe s’arrête ; réactivé : tout revient', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const m = await load()
    m.unlockAudio()
    await Promise.resolve()
    await Promise.resolve()
    const ctx = FakeContext.all[0]
    const primed = ctx.started.length
    m.setAmbience('combat')
    const amb = ctx.started.slice(primed)
    expect(amb.length).toBeGreaterThan(3)
    m.setSoundEnabled(false)
    expect(ctx.gains[0].gain.last).toBe(0)
    expect(amb.every((s) => s.stopped)).toBe(true)
    const before = ctx.started.length
    m.playSfx('gold')
    expect(ctx.started.length).toBe(before)
    vi.advanceTimersByTime(2000)
    expect(ctx.state).toBe('suspended')
    m.setSoundEnabled(true)
    await Promise.resolve()
    await Promise.resolve()
    expect(ctx.state).toBe('running')
    expect(ctx.gains[0].gain.last).toBeGreaterThan(0)
    expect(ctx.started.length).toBeGreaterThan(before)
  })

  it('nappes : fondu enchaîné à chaque changement, même nom sans effet, cloches lointaines sans erreur', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const m = await load()
    m.unlockAudio()
    await Promise.resolve()
    await Promise.resolve()
    const ctx = FakeContext.all[0]
    const primed = ctx.started.length
    m.setAmbience('titre')
    const titre = ctx.started.slice(primed)
    m.setAmbience('titre')
    expect(ctx.started.length).toBe(primed + titre.length)
    m.setAmbience('boss')
    expect(titre.every((s) => s.stopped)).toBe(true)
    const boss = ctx.started.slice(primed + titre.length)
    expect(boss.length).toBeGreaterThan(3)
    expect(boss.some((s) => s.stopped)).toBe(false)
    const beforeBells = ctx.started.length
    expect(() => vi.advanceTimersByTime(60_000)).not.toThrow()
    expect(ctx.started.length).toBeGreaterThan(beforeBells)
    m.setAmbience(null)
    expect(boss.every((s) => s.stopped)).toBe(true)
  })
})

describe('musique : boucle du thème', () => {
  it('la boucle va du premier au dernier son audible (silence d’encodage et fin muette retirés)', async () => {
    const { musicLoop } = await import('./engine')
    const sampleRate = 100
    const data = new Float32Array(1000)
    data.fill(0.2, 30, 950)
    const buffer = { length: 1000, sampleRate, numberOfChannels: 1, duration: 10, getChannelData: () => data } as unknown as AudioBuffer
    expect(musicLoop(buffer)).toEqual({ start: 0.3, end: 9.5 })
    const silent = { ...buffer, getChannelData: () => new Float32Array(1000) } as unknown as AudioBuffer
    expect(musicLoop(silent)).toEqual({ start: 0, end: 10 })
  })
})
