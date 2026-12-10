// Brume entre les lieux (mistState.ts) : posée sur toute la surface, au-dessus des écrans et sous la carte d'acte.
// Un fond sombre, plus dense aux bords, et des nappes floues réparties en profondeur qu'on traverse : elles viennent vers
// nous et nous dépassent, vite en marchant (départ d'un lieu, carte qu'on baisse, arrivée), à peine devant la carte.
// Dessinée à la définition de l'écran (une brume agrandie depuis une petite image laisse voir son tramage). Rien ne
// tourne quand elle est levée.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { colorReader } from '../backdrop/colors'
import type { Rgb } from '../backdrop/colors'
import { useStageSize } from '../stage'
import {
  MIST_PACE,
  MIST_STEP,
  WISP_SHAPES,
  advanceWisps,
  approach,
  getMist,
  makeWisps,
  mistEase,
  mistReveal,
  projectWisp,
  stepBob,
  subscribeMist,
  wispEdge,
  wispFade,
} from './mistState'
import type { MistState } from './mistState'
import { fogSprite } from './mistSprites'
import styles from './Mist.module.css'

/** Largeur du canevas au plus (px de l'écran) : au-delà, la brume floue n'y gagne rien. */
const MAX_WIDTH = 1920

interface Tempo {
  speed: number
  reduced: boolean
}

interface Colors {
  body: Rgb
  wisp: Rgb
  density: number
  /** Part de l'opacité gardée en voile (menu). */
  veil: number
}

function readColors(host: HTMLElement): Colors {
  const reader = colorReader(host)
  const body = reader.read('--mist-body') ?? [0.16, 0.15, 0.17]
  const wisp = reader.read('--mist-wisp') ?? [0.79, 0.82, 0.85]
  reader.dispose()
  const style = getComputedStyle(host)
  const density = Number.parseFloat(style.getPropertyValue('--mist-density'))
  const veil = Number.parseFloat(style.getPropertyValue('--mist-veil'))
  return { body, wisp, density: Number.isFinite(density) ? density : 0.86, veil: Number.isFinite(veil) ? veil : 0.5 }
}

const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`

interface Player {
  sync(state: MistState): void
  resize(width: number, height: number): void
  destroy(): void
}

function createPlayer(canvas: HTMLCanvasElement, host: HTMLElement, tempo: () => Tempo): Player {
  const ctx = canvas.getContext('2d')
  const colors = readColors(host)
  const sprites = {
    light: Array.from({ length: WISP_SHAPES }, (_, i) => fogSprite(colors.wisp, 11 + i * 7)),
    dark: Array.from({ length: WISP_SHAPES }, (_, i) => fogSprite(colors.body, 41 + i * 7)),
  }
  const rand = Math.random
  const wisps = makeWisps()

  let level = 0
  let from = 0
  let target = 0
  // Opacité d'ensemble : 1, ou la part du voile ; elle suit la même transition que l'épaisseur.
  let opacity = 1
  let opacityFrom = 1
  let opacityTo = 1
  let start = 0
  let ms = 0
  let seq = -1
  let walkSeq = getMist().walk
  let walkEnd = 0
  let pace: number = MIST_PACE.still
  let phase = 0
  let last = 0
  let raf = 0

  const draw = (bob: number) => {
    if (!ctx) return
    const W = canvas.width
    const H = canvas.height
    ctx.clearRect(0, 0, W, H)
    if (level <= 0.001) return
    const aspect = W / H
    // Fond : il gagne le centre depuis les bords en s'installant, le libère d'abord en se dissipant.
    const center = colors.density * opacity * mistReveal(level, 0)
    const edge = colors.density * opacity * mistReveal(level, 1)
    const reach = Math.hypot(W, H) / 2
    const body = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, reach)
    body.addColorStop(0, rgba(colors.body, center))
    body.addColorStop(0.6, rgba(colors.body, (center + edge) / 2))
    body.addColorStop(1, rgba(colors.body, edge))
    ctx.fillStyle = body
    ctx.fillRect(0, 0, W, H)
    // Bords plus denses : la brume enveloppe, le centre respire.
    const rim = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, reach * 1.2)
    rim.addColorStop(0, rgba(colors.body, 0))
    rim.addColorStop(1, rgba(colors.body, Math.min(1, edge * 0.9)))
    ctx.fillStyle = rim
    ctx.fillRect(0, 0, W, H)
    // Nappes, des plus lointaines aux plus proches.
    const order = [...wisps].sort((a, b) => b.z - a.z)
    for (const w of order) {
      const p = projectWisp(w, aspect)
      const a = w.alpha * opacity * wispFade(w.z) * mistReveal(level, wispEdge(p))
      if (a < 0.004) continue
      ctx.globalAlpha = a
      const sprite = (w.light ? sprites.light : sprites.dark)[w.shape]
      ctx.drawImage(sprite, (p.x - p.rx) * W, (p.y + bob - p.ry) * H, p.rx * 2 * W, p.ry * 2 * H)
    }
    ctx.globalAlpha = 1
  }

  const frame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
    last = now
    const p = ms > 0 ? (now - start) / ms : 1
    level = from + (target - from) * mistEase(p)
    opacity = opacityFrom + (opacityTo - opacityFrom) * mistEase(p)
    const { speed, reduced } = tempo()
    const k = speed > 0 ? speed : 1
    const walking = now < walkEnd
    const goal = reduced ? 0 : (walking ? MIST_PACE.walk : MIST_PACE.still) * k
    pace = approach(pace, goal, dt, goal > pace ? MIST_PACE.accel / k : MIST_PACE.decel / k)
    advanceWisps(wisps, pace * dt, reduced ? 0 : MIST_PACE.drift * k * dt, canvas.width / canvas.height, rand)
    const stride = (pace - MIST_PACE.still * k) / ((MIST_PACE.walk - MIST_PACE.still) * k)
    phase += dt * Math.PI * MIST_STEP.rate * k
    draw(reduced ? 0 : stepBob(phase, stride))
    host.dataset.on = level > 0.001 ? 'true' : 'false'
    // La brume levée et la transition finie : plus rien à dessiner.
    if (p >= 1 && target === 0) {
      raf = 0
      return
    }
    raf = requestAnimationFrame(frame)
  }

  const kick = () => {
    if (raf) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  return {
    sync(st) {
      const now = performance.now()
      if (st.seq !== seq) {
        const first = seq === -1
        seq = st.seq
        from = level
        target = st.level
        opacityTo = st.veil ? colors.veil : 1
        // Brume levée : elle revient directement à son opacité voulue.
        opacityFrom = level <= 0.001 ? opacityTo : opacity
        start = now
        ms = st.ms
        // Ordre sans durée (animations réduites, brume posée d'un coup) : tenu tout de suite, sans attendre une image ;
        // un ordre suivant part de là (l'écran titre s'ouvre dans la brume épaisse, puis elle se fait voile).
        if (ms <= 0) {
          from = target
          level = target
          opacityFrom = opacityTo
          opacity = opacityTo
        }
        // On entre dans la brume en marchant ; on en sort en marchant, et on ralentit en arrivant. Le voile du menu se
        // pose sans qu'on bouge.
        if (!first && !(st.veil && st.level === 1)) walkEnd = Math.max(walkEnd, now + (st.level === 1 ? st.ms : st.ms * 0.55))
      }
      if (st.walk !== walkSeq) {
        walkSeq = st.walk
        walkEnd = Math.max(walkEnd, now + st.walkMs)
      }
      kick()
    },
    resize(width, height) {
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      if (!raf && level > 0.001) draw(0)
    },
    destroy() {
      cancelAnimationFrame(raf)
      raf = 0
    },
  }
}

/** speed : vitesse du réglage ; reduced : animations réduites (la brume ne bouge pas). */
export function Mist({ speed = 1, reduced = false }: { speed?: number; reduced?: boolean }) {
  const size = useStageSize()
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const player = useRef<Player | null>(null)
  const tempo = useRef<Tempo>({ speed, reduced })
  useLayoutEffect(() => {
    tempo.current = { speed, reduced }
  })

  useEffect(() => {
    const c = canvas.current
    const el = host.current
    if (!c || !el) return
    const p = createPlayer(c, el, () => tempo.current)
    player.current = p
    const sync = () => p.sync(getMist())
    sync()
    const stop = subscribeMist(sync)
    return () => {
      stop()
      p.destroy()
      player.current = null
    }
  }, [])

  // À la définition de l'écran : la surface en px de la fenêtre, au plus MAX_WIDTH de large.
  useEffect(() => {
    const width = Math.min(MAX_WIDTH, Math.max(64, Math.round(size.width * size.scale)))
    player.current?.resize(width, Math.max(36, Math.round((width * size.height) / size.width)))
  }, [size])

  return (
    <div ref={host} className={styles.mist} aria-hidden="true" data-on="false">
      <canvas ref={canvas} className={styles.canvas} />
    </div>
  )
}
