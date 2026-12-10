// Moteur du fond de lieu : contexte WebGL 2, texture de l'illustration, boucle d'images et réactions qui s'éteignent.
// Sans WebGL 2, createBackdrop renvoie null (le composant pose alors l'illustration fixe).
// Animations réduites : une seule image, caméra au repos, ni boucle ni réaction.
import type { Element } from '../../game/types'
import type { Rgb } from './colors'
import type { PlaceLook } from './looks'
import {
  MAX_RIPPLES,
  REST,
  RIPPLE_LIFE,
  addRipple,
  ageRipples,
  decay,
  enterCamera,
  idleCamera,
  leaveCamera,
  toImage,
} from './motion'
import type { BackdropImpulse, Camera, Ripple } from './motion'
import { FRAGMENT, VERTEX } from './shader'

export interface BackdropFrame {
  /** Largeur de la surface et hauteur de la bande (px logiques). */
  width: number
  height: number
  /** Début et fin du fondu vers la table (px logiques depuis le haut de la bande). */
  fadeFrom: number
  fadeTo: number
  /** Px du canevas par px logique. */
  pixelRatio: number
}

/** Couleurs résolues depuis les jetons (colors.ts). */
export interface BackdropColors {
  table: Rgb
  fog: Rgb
  hurt: Rgb
  lights: readonly Rgb[]
  particles: Rgb
  elements: Partial<Record<Element, Rgb>>
}

export interface BackdropTiming {
  /** Durées à vitesse ×1 (ms). */
  enter: number
  leave: number
  exposure: number
}

export interface Backdrop {
  setLook(look: PlaceLook, image: HTMLImageElement, colors: BackdropColors): void
  setFrame(frame: BackdropFrame): void
  setTempo(speed: number, reduced: boolean): void
  setTiming(timing: BackdropTiming): void
  /** Arrivée dans le lieu : elle part dès que l'illustration est prête. */
  enter(): void
  leave(outcome: 'won' | 'lost'): void
  /** `at` : point d'où part la réaction, en px logiques de la bande ; null pour le centre du lieu. */
  impulse(imp: BackdropImpulse, at: { x: number; y: number } | null): void
  destroy(): void
}

/** Agrandissement de base : une marge autour de l'image pour la respiration, les secousses et le travelling. */
const ZOOM = 1.06
/** Écart minimal entre deux images (ms), avec une marge pour la gigue des écrans à 60 Hz. */
const FRAME_MS = 1000 / 60 - 2
/** Le fondu vers la table finit au plus à cette part de la hauteur de l'image (son bas n'est jamais étiré). */
const IMAGE_REACH = 0.9

const UNIFORMS = [
  'u_img',
  'u_res',
  'u_frame',
  'u_fade',
  'u_imgTop',
  'u_time',
  'u_pclock',
  'u_zoom',
  'u_vanish',
  'u_cam',
  'u_grade',
  'u_exposure',
  'u_lights',
  'u_lightColors',
  'u_flicker',
  'u_flare',
  'u_fog',
  'u_fogColor',
  'u_wind',
  'u_gust',
  'u_pa',
  'u_pb',
  'u_pcolor',
  'u_ripples',
  'u_rippleLife',
  'u_hurt',
  'u_rage',
  'u_bolt',
  'u_flash',
  'u_hurtColor',
  'u_table',
] as const
type UniformName = (typeof UNIFORMS)[number]

interface Gpu {
  gl: WebGL2RenderingContext
  program: WebGLProgram
  texture: WebGLTexture | null
  u: Record<UniformName, WebGLUniformLocation | null>
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    console.warn('Fond du lieu :', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function setup(gl: WebGL2RenderingContext): Gpu | null {
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT)
  if (!vs || !fs) return null
  const program = gl.createProgram()
  if (!program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    console.warn('Fond du lieu :', gl.getProgramInfoLog(program))
    return null
  }
  const u = {} as Record<UniformName, WebGLUniformLocation | null>
  for (const name of UNIFORMS) u[name] = gl.getUniformLocation(program, name)
  return { gl, program, texture: null, u }
}

function upload(gpu: Gpu, image: HTMLImageElement): void {
  const { gl } = gpu
  if (gpu.texture) gl.deleteTexture(gpu.texture)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gpu.texture = texture
}

type Phase = { k: 'wait' } | { k: 'enter'; p: number } | { k: 'idle' } | { k: 'leave'; p: number; outcome: 'won' | 'lost' }

export function createBackdrop(canvas: HTMLCanvasElement): Backdrop | null {
  const context = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!context) return null
  const gl: WebGL2RenderingContext = context
  let gpu = setup(gl)
  if (!gpu) return null

  let look: PlaceLook | null = null
  let image: HTMLImageElement | null = null
  let colors: BackdropColors | null = null
  let frame: BackdropFrame = { width: 1600, height: 600, fadeFrom: 440, fadeTo: 600, pixelRatio: 1 }
  let timing: BackdropTiming = { enter: 2400, leave: 1100, exposure: 0.92 }
  let speed = 1
  let reduced = false
  let phase: Phase = { k: 'wait' }
  let wantEnter = false

  // Réactions : elles s'éteignent d'elles-mêmes.
  let time = 0
  let pclock = 0
  let ripples: Ripple[] = []
  let hurt = 0
  let rage = 0
  let flare = 0
  let gust = 0
  let agitate = 0
  let bolt = 0
  let boltEcho = -1
  let echoPower = 0.65
  let nextStorm = 6 + Math.random() * 6
  let flash: { color: Rgb; amount: number } = { color: [1, 1, 1], amount: 0 }

  let raf = 0
  let last = 0
  let lost = false

  const imageHeight = () => (image ? frame.width * (image.naturalHeight / image.naturalWidth) : frame.width * (9 / 16))
  /** L'image couvre la largeur, posée en haut ; dans une fenêtre très haute, elle descend pour rester derrière les ennemis. */
  const imageTop = () => Math.max(0, frame.fadeTo - imageHeight() * IMAGE_REACH)

  function resize() {
    const w = Math.max(1, Math.round(frame.width * frame.pixelRatio))
    const h = Math.max(1, Math.round(frame.height * frame.pixelRatio))
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
  }

  function camera(): Camera {
    if (reduced) return REST
    const sway = look?.sway ?? { amp: 1, rate: 1 }
    const idle = idleCamera(time * sway.rate)
    const move = phase.k === 'enter' ? enterCamera(phase.p) : phase.k === 'leave' ? leaveCamera(phase.p, phase.outcome) : REST
    return {
      ...move,
      panX: move.panX + idle.panX * sway.amp,
      panY: move.panY + idle.panY * sway.amp,
      dolly: move.dolly + idle.dolly * sway.amp,
    }
  }

  function draw() {
    if (!gpu || lost) return
    const { u } = gpu
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!look || !colors || !gpu.texture || phase.k === 'wait') return
    gl.useProgram(gpu.program)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, gpu.texture)
    gl.uniform1i(u.u_img, 0)
    const ih = imageHeight()
    gl.uniform2f(u.u_res, canvas.width, canvas.height)
    gl.uniform4f(u.u_frame, frame.width, frame.height, ih, frame.width / ih)
    gl.uniform2f(u.u_fade, frame.fadeFrom, frame.fadeTo)
    gl.uniform1f(u.u_imgTop, imageTop())
    gl.uniform1f(u.u_time, reduced ? 0 : time)
    gl.uniform1f(u.u_pclock, reduced ? 0 : pclock)
    gl.uniform1f(u.u_zoom, ZOOM)
    gl.uniform2f(u.u_vanish, look.vanish[0], look.vanish[1])
    const cam = camera()
    gl.uniform3f(u.u_cam, cam.panX, cam.panY, cam.dolly)
    gl.uniform4f(u.u_grade, cam.bright, cam.haze, cam.desat, cam.red)
    gl.uniform1f(u.u_exposure, timing.exposure * look.exposure)

    const lights = new Float32Array(8)
    const lightColors = new Float32Array(6)
    look.lights.slice(0, 2).forEach((l, i) => {
      lights.set([l.at[0], l.at[1], l.radius, l.strength], i * 4)
      lightColors.set(colors?.lights[i] ?? [1, 1, 1], i * 3)
    })
    gl.uniform4fv(u.u_lights, lights)
    gl.uniform3fv(u.u_lightColors, lightColors)
    gl.uniform2f(u.u_flicker, look.lights[0]?.flicker ? 1 : 0, look.lights[1]?.flicker ? 1 : 0)
    gl.uniform1f(u.u_flare, flare)

    gl.uniform3f(u.u_fog, look.fog.density, look.fog.y, look.fog.speed)
    gl.uniform3fv(u.u_fogColor, colors.fog)
    gl.uniform1f(u.u_wind, look.wind)
    gl.uniform1f(u.u_gust, gust)

    const p = look.particles
    gl.uniform4f(u.u_pa, p.density, p.size, p.wander, p.twinkle)
    gl.uniform4f(u.u_pb, p.drift[0], p.drift[1], p.brightness, p.lit ? 1 : 0)
    gl.uniform3fv(u.u_pcolor, colors.particles)

    const rip = new Float32Array(MAX_RIPPLES * 4)
    ripples.slice(0, MAX_RIPPLES).forEach((r, i) => rip.set([r.x, r.y, r.age, r.power], i * 4))
    gl.uniform4fv(u.u_ripples, rip)
    gl.uniform1f(u.u_rippleLife, RIPPLE_LIFE)
    gl.uniform1f(u.u_hurt, hurt)
    gl.uniform1f(u.u_rage, rage)
    gl.uniform1f(u.u_bolt, bolt)
    gl.uniform4f(u.u_flash, flash.color[0], flash.color[1], flash.color[2], flash.amount)
    gl.uniform3fv(u.u_hurtColor, colors.hurt)
    gl.uniform3fv(u.u_table, colors.table)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** Avance l'état ; `dt` en secondes réelles. Les réactions suivent la vitesse du combat, pas la respiration. */
  function step(dt: number) {
    time += dt
    const k = dt * speed
    pclock += dt * (1 + agitate * 3)
    if (phase.k === 'enter') {
      const p = phase.p + (k * 1000) / timing.enter
      phase = p >= 1 ? { k: 'idle' } : { k: 'enter', p }
    } else if (phase.k === 'leave') {
      phase = { ...phase, p: Math.min(1, phase.p + (k * 1000) / timing.leave) }
    }
    ripples = ageRipples(ripples, k)
    hurt = decay(hurt, k, 0.09)
    rage = decay(rage, k, 0.25)
    flare = decay(flare, k, 0.35)
    gust = decay(gust, k, 0.5)
    agitate = decay(agitate, k, 0.6)
    bolt = decay(bolt, dt, 0.06)
    flash = { ...flash, amount: decay(flash.amount, k, 0.18) }
    if (boltEcho >= 0) {
      boltEcho -= dt
      if (boltEcho < 0) bolt = Math.max(bolt, echoPower)
    }
    if (look?.storm && phase.k === 'idle') {
      nextStorm -= dt
      if (nextStorm <= 0) {
        strike(0.9)
        nextStorm = 7 + Math.random() * 10
      }
    }
  }

  function strike(power: number) {
    bolt = Math.max(bolt, power)
    echoPower = power * 0.72
    boltEcho = 0.11
  }

  function loop(now: number) {
    raf = 0
    // Une image tous les 1/60 s au plus : un écran à 120 Hz ne double pas le travail.
    if (last && now - last < FRAME_MS) {
      raf = requestAnimationFrame(loop)
      return
    }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
    last = now
    step(dt)
    draw()
    if (!reduced && !lost) raf = requestAnimationFrame(loop)
  }

  function start() {
    if (raf || reduced || lost) return
    last = 0
    raf = requestAnimationFrame(loop)
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  function begin() {
    if (!look || !image) return
    phase = reduced ? { k: 'idle' } : wantEnter ? { k: 'enter', p: 0 } : { k: 'idle' }
    wantEnter = false
    if (reduced) draw()
    else start()
  }

  const onLost = (e: Event) => {
    e.preventDefault()
    lost = true
    stop()
  }
  const onRestored = () => {
    lost = false
    gpu = setup(gl)
    if (gpu && image) upload(gpu, image)
    if (reduced) draw()
    else start()
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  return {
    setLook(nextLook, nextImage, nextColors) {
      look = nextLook
      image = nextImage
      colors = nextColors
      if (gpu) upload(gpu, nextImage)
      begin()
    },
    setFrame(next) {
      frame = next
      resize()
      draw()
    },
    setTempo(nextSpeed, nextReduced) {
      speed = nextSpeed > 0 ? nextSpeed : 1
      if (nextReduced === reduced) return
      reduced = nextReduced
      if (reduced) {
        stop()
        if (phase.k !== 'wait') phase = { k: 'idle' }
        draw()
      } else if (phase.k !== 'wait') start()
    },
    setTiming(next) {
      timing = next
    },
    enter() {
      if (phase.k === 'wait') wantEnter = true
    },
    leave(outcome) {
      if (reduced || phase.k === 'wait') return
      phase = { k: 'leave', p: 0, outcome }
    },
    impulse(imp, at) {
      if (reduced || !look || phase.k === 'wait') return
      const origin = at
        ? toImage(at, { width: frame.width, imageHeight: imageHeight(), top: imageTop() }, look.vanish, ZOOM)
        : { x: look.vanish[0] + (0.5 - look.vanish[0]) / ZOOM, y: look.vanish[1] - 0.08 }
      switch (imp.kind) {
        case 'hit': {
          ripples = addRipple(ripples, { ...origin, age: 0, power: 0.35 + 0.65 * imp.power })
          gust = Math.min(2, gust + 0.6 * imp.power)
          agitate = Math.min(3, agitate + 0.7 * imp.power)
          const color = colors?.elements[imp.element]
          if (color) flash = { color, amount: Math.max(flash.amount, 0.1 + 0.25 * imp.power) }
          if (imp.element === 'foudre') strike(0.45 + 0.35 * imp.power)
          return
        }
        case 'hurt':
          hurt = Math.max(hurt, 0.45 + 0.55 * imp.power)
          return
        case 'kill':
          ripples = addRipple(ripples, { ...origin, age: 0, power: 1.5 })
          flare = 1
          gust = Math.min(2, gust + 1)
          agitate = Math.min(3, agitate + 1.6)
          return
        case 'summon': {
          ripples = addRipple(ripples, { ...origin, age: 0, power: 0.8 })
          agitate = Math.min(3, agitate + 0.5)
          const color = colors?.lights[0]
          if (color) flash = { color, amount: Math.max(flash.amount, 0.25) }
          return
        }
        case 'flare':
          flare = Math.max(flare, 0.8)
          return
        case 'rage':
          rage = 1
          flare = Math.max(flare, 0.5)
          return
        case 'bolt':
          strike(imp.power)
          return
      }
    },
    destroy() {
      stop()
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      if (gpu && !lost) {
        if (gpu.texture) gl.deleteTexture(gpu.texture)
        gl.deleteProgram(gpu.program)
      }
      gpu = null
    },
  }
}
