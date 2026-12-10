// Couche plein écran des effets : canvas des particules, voile, chiffres et pastilles (DOM).
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../icons/Icon'
import type { CssVars } from '../components/util'
import type { FxEngine, LiveFloater } from './engine'
import styles from './FxLayer.module.css'

/** Au-delà, les plus anciens disparaissent aussitôt. */
const MAX_FLOATERS = 24

function FloaterView({ f, onDone }: { f: LiveFloater; onDone: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let over = false
    const done = () => {
      if (over) return
      over = true
      onDone(f.id)
    }
    let anim: Animation | null = null
    if (typeof el.animate === 'function') {
      try {
        anim = el.animate(f.motion.frames, { duration: f.motion.duration, easing: f.motion.easing, fill: 'both' })
        anim.onfinish = done
      } catch {
        anim = null
      }
    }
    const timer = setTimeout(done, f.motion.duration + 250)
    return () => {
      over = true
      clearTimeout(timer)
      anim?.cancel()
    }
  }, [f, onDone])

  const pos: CssVars = { left: f.x, top: f.y, '--fx-k': f.k }

  if (f.kind === 'status' && f.status) {
    return (
      <div className={styles.floater} style={pos}>
        <div ref={ref} className={`${styles.chip} ${styles[`st-${f.status}`] ?? ''}`}>
          <Icon name={`status-${f.status}`} className={styles.icon} />
          <span className={styles.chipN}>{f.text}</span>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.floater} style={pos}>
      <div ref={ref} className={`${styles.num} ${styles[f.tone]} ${f.big ? styles.big : ''}`}>
        {f.tone === 'block' ? <Icon name="armure" className={styles.icon} /> : null}
        {f.tone === 'gold' ? <Icon name="or" className={styles.icon} /> : null}
        <span>{f.text}</span>
        {f.badge ? <span className={styles.badge}>{f.badge}</span> : null}
        {f.blocked ? (
          <span className={styles.blocked}>
            <Icon name="armure" className={styles.icon} />
            {f.blocked}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export function FxLayer({ engine }: { engine: FxEngine }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const flashRef = useRef<HTMLDivElement>(null)
  const [floaters, setFloaters] = useState<LiveFloater[]>([])

  useLayoutEffect(() => {
    engine.attach({
      canvas: canvasRef.current,
      flash: flashRef.current,
      onFloater: (f) => setFloaters((list) => (list.length >= MAX_FLOATERS ? [...list.slice(list.length - MAX_FLOATERS + 1), f] : [...list, f])),
    })
    return () => {
      engine.detach()
      setFloaters([])
    }
  }, [engine])

  const remove = useCallback((id: number) => setFloaters((list) => list.filter((f) => f.id !== id)), [])

  return (
    <div className={styles.layer} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
      <div ref={flashRef} className={styles.flash} />
      {floaters.map((f) => (
        <FloaterView key={f.id} f={f} onDone={remove} />
      ))}
    </div>
  )
}
