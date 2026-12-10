// Secousse de la scène : propriété CSS `translate` animée par Web Animations (composite 'add'),
// indépendante du `transform` d'échelle de la scène.
import { STAGE } from '../stage'
import { shakeOffsets } from './curves'

// Plusieurs écrans peuvent s'enregistrer (la scène, puis l'écran de combat) : pile des cibles,
// la plus récente encore dans le document gagne ; null retire la plus récente.
const targets: HTMLElement[] = []
let current: Animation | null = null
let currentStrength: 'light' | 'heavy' = 'light'

export function setShakeElement(el: HTMLElement | null): void {
  current?.cancel()
  current = null
  if (!el) {
    targets.pop()
    return
  }
  const i = targets.indexOf(el)
  if (i >= 0) targets.splice(i, 1)
  targets.push(el)
}

export function getShakeElement(): HTMLElement | null {
  for (let i = targets.length - 1; i >= 0; i--) {
    const el = targets[i]
    if (el.isConnected !== false) return el
    targets.splice(i, 1)
  }
  return null
}

/**
 * Échelle d'affichage de la scène (1 = 1600 × 900 à taille réelle), bornée : la variable --stage-s héritée
 * par la cible si elle existe, sinon la taille de la cible rapportée à la scène logique, sinon la fenêtre.
 */
export function stageScale(): number {
  let k = 1
  const target = getShakeElement()
  try {
    const declared = target && typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(target).getPropertyValue('--stage-s')) : NaN
    if (Number.isFinite(declared) && declared > 0) k = declared
    else if (target) {
      const r = target.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) k = Math.min(r.width / STAGE.width, r.height / STAGE.height)
    } else if (typeof window !== 'undefined' && window.innerWidth > 0) {
      k = Math.min(window.innerWidth / STAGE.width, window.innerHeight / STAGE.height)
    }
  } catch {
    k = 1
  }
  return Math.min(2, Math.max(0.35, k))
}

export function runShake(strength: 'light' | 'heavy', amplitude: number, duration: number, rand: () => number): void {
  const el = getShakeElement()
  if (!el || typeof el.animate !== 'function') return
  if (current && current.playState === 'running' && currentStrength === 'heavy' && strength === 'light') return
  current?.cancel()
  const frames: Keyframe[] = shakeOffsets(strength, amplitude, rand).map(([x, y]) => ({ translate: `${x}px ${y}px` }))
  try {
    current = el.animate(frames, { duration, easing: 'linear', composite: 'add' })
    currentStrength = strength
    current.onfinish = () => {
      current = null
    }
  } catch {
    current = null
  }
}
