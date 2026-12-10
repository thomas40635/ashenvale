// Fond du lieu de combat : l'illustration du lieu couvre le haut de la table, des bords de la surface jusqu'aux
// ennemis, et s'efface avant la zone du héros, la main et les piles. Elle vit (renderer.ts) et réagit au combat.
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { Ref } from 'react'
import type { ArtKey, Element } from '../../game/types'
import type { FxPoint } from '../fx'
import { parseDuration } from '../fx/tokens'
import { useStageSize } from '../stage'
import type { StageSize } from '../stage'
import { ELEMENT_TOKENS, colorReader } from './colors'
import type { Rgb } from './colors'
import { placeLook } from './looks'
import type { PlaceLook } from './looks'
import type { BackdropImpulse } from './motion'
import { createBackdrop } from './renderer'
import type { Backdrop, BackdropColors, BackdropFrame, BackdropTiming } from './renderer'
import styles from './PlaceBackdrop.module.css'

export interface PlaceBackdropHandle {
  /** Réaction du lieu ; `at` : point de l'écran d'où elle part (centre d'un portrait), null pour le centre du lieu. */
  impulse(imp: BackdropImpulse, at: FxPoint | null): void
  /** Fin du combat : on repart (victoire) ou on s'effondre (défaite). */
  leave(outcome: 'won' | 'lost'): void
}

export interface PlaceBackdropProps {
  /** Illustration du lieu (PlaceDef.art) ou décor hors combat (DECOR_LOOKS) ; rien n'est affiché pour une clé sans fond. */
  art: ArtKey | string | undefined
  reduced: boolean
  speed: number
  /** Arrivée en marchant (défaut) ; faux pour un retour dans le même lieu (sélection de cartes annulée) : il est déjà là. */
  enter?: boolean
  ref?: Ref<PlaceBackdropHandle>
}

/** Largeur maximale du canevas (px de l'écran) : l'illustration n'a pas plus de détail au-delà. */
const MAX_BACKING = 2200

interface Tokens {
  fadeFrom: number
  fadeTo: number
  timing: BackdropTiming
}

function readTokens(): Tokens {
  const style = getComputedStyle(document.documentElement)
  const px = (name: string, fallback: number) => {
    const n = Number.parseFloat(style.getPropertyValue(name))
    return Number.isFinite(n) ? n : fallback
  }
  const ms = (name: string, fallback: number) => parseDuration(style.getPropertyValue(name)) ?? fallback
  return {
    fadeFrom: px('--place-fade-from', 420),
    fadeTo: px('--place-fade-to', 580),
    timing: { enter: ms('--place-enter', 2400), leave: ms('--place-leave', 1100), exposure: px('--place-exposure', 0.92) },
  }
}

function readColors(host: HTMLElement, look: PlaceLook): BackdropColors {
  const reader = colorReader(host)
  const white: Rgb = [1, 1, 1]
  const read = (token: string) => reader.read(token) ?? white
  const elements: Partial<Record<Element, Rgb>> = {}
  for (const [element, token] of Object.entries(ELEMENT_TOKENS) as [Element, string][]) elements[element] = read(token)
  const colors: BackdropColors = {
    table: reader.read('--c-table') ?? [0, 0, 0],
    fog: read('--place-fog'),
    hurt: read('--place-hurt'),
    lights: look.lights.map((l) => read(l.color)),
    particles: read(look.particles.color),
    elements,
  }
  reader.dispose()
  return colors
}

/**
 * Bande et fondu en px logiques : la taille de mise en page de la bande (hors échelle de la scène) et le haut de la
 * zone sûre ; le canevas suit la taille affichée et la densité de l'écran.
 */
function measure(box: HTMLElement, size: StageSize): BackdropFrame {
  const t = readTokens()
  const width = box.offsetWidth || size.width
  const height = box.offsetHeight || size.safe.top + t.fadeTo
  const shown = box.getBoundingClientRect().width
  const scale = shown > 0 ? shown / width : size.scale
  const dpr = window.devicePixelRatio || 1
  return {
    width,
    height,
    fadeFrom: size.safe.top + t.fadeFrom,
    fadeTo: size.safe.top + t.fadeTo,
    pixelRatio: Math.min(scale * dpr, MAX_BACKING / width),
  }
}

export function PlaceBackdrop({ art, reduced, speed, enter = true, ref }: PlaceBackdropProps) {
  const look = placeLook(art)
  const size = useStageSize()
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<Backdrop | null>(null)
  const frame = useRef<BackdropFrame | null>(null)
  const [still, setStill] = useState(false)
  /** Dernières valeurs, lues par le moteur à sa création. */
  const live = useRef({ size, speed, reduced, enter })
  useLayoutEffect(() => {
    live.current = { size, speed, reduced, enter }
  })

  useImperativeHandle(
    ref,
    () => ({
      impulse(imp, at) {
        const c = canvas.current
        const f = frame.current
        if (!engine.current || !c || !f) return
        let local: { x: number; y: number } | null = null
        if (at) {
          const r = c.getBoundingClientRect()
          if (r.width > 0 && r.height > 0) local = { x: ((at.x - r.left) / r.width) * f.width, y: ((at.y - r.top) / r.height) * f.height }
        }
        engine.current.impulse(imp, local)
      },
      leave(outcome) {
        engine.current?.leave(outcome)
      },
    }),
    [],
  )

  // Un moteur par lieu affiché : il entre dans le lieu dès que l'illustration est prête.
  useEffect(() => {
    const c = canvas.current
    const host = box.current
    if (!look || !c || !host) return
    const backdrop = createBackdrop(c)
    if (!backdrop) {
      setStill(true)
      return
    }
    engine.current = backdrop
    const fit = () => {
      frame.current = measure(host, live.current.size)
      backdrop.setFrame(frame.current)
    }
    fit()
    backdrop.setTiming(readTokens().timing)
    backdrop.setTempo(live.current.speed, live.current.reduced)
    if (live.current.enter) backdrop.enter()
    // La bande change de taille avec la fenêtre (planche ?fx comprise, hors scène).
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    observer?.observe(host)
    let cancelled = false
    const img = new Image()
    img.decoding = 'async'
    img.src = look.image
    const ready = () => {
      if (!cancelled && img.naturalWidth > 0) backdrop.setLook(look, img, readColors(host, look))
    }
    img.decode().then(ready, ready)
    return () => {
      cancelled = true
      observer?.disconnect()
      backdrop.destroy()
      engine.current = null
    }
    // Le lieu ne change pas pendant un combat ; l'échelle et le tempo ont leurs propres effets.
  }, [look])

  // Échelle de la scène : la taille de mise en page ne bouge pas, la taille affichée si.
  useEffect(() => {
    if (!engine.current || !box.current) return
    frame.current = measure(box.current, size)
    engine.current.setFrame(frame.current)
  }, [size])

  useEffect(() => {
    engine.current?.setTempo(speed, reduced)
  }, [speed, reduced])

  if (!look) return null
  return (
    <div ref={box} className={styles.backdrop} aria-hidden="true">
      {still ? <img className={styles.still} src={look.image} alt="" /> : <canvas ref={canvas} className={styles.canvas} />}
    </div>
  )
}
