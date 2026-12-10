import { afterEach, describe, expect, it } from 'vitest'
import { makeRand } from './curves'
import { createFxEngine } from './engine'
import { getShakeElement, runShake, setShakeElement, stageScale } from './shake'

interface Call {
  frames: Keyframe[]
  options: KeyframeAnimationOptions
}

function fakeEl(rect = { width: 1600, height: 900 }) {
  const calls: Call[] = []
  const el = {
    isConnected: true,
    calls,
    getBoundingClientRect: () => rect,
    animate(frames: Keyframe[], options: KeyframeAnimationOptions) {
      calls.push({ frames, options })
      return { playState: 'running', cancel() {}, onfinish: null }
    },
  }
  return el
}
const asEl = (x: ReturnType<typeof fakeEl>) => x as unknown as HTMLElement

afterEach(() => {
  while (getShakeElement()) setShakeElement(null)
})

describe('cible des secousses', () => {
  it('pile : le plus récent gagne, null revient au précédent', () => {
    const scene = fakeEl()
    const combat = fakeEl()
    setShakeElement(asEl(scene))
    setShakeElement(asEl(combat))
    expect(getShakeElement()).toBe(combat)
    setShakeElement(null)
    expect(getShakeElement()).toBe(scene)
    setShakeElement(asEl(scene))
    expect(getShakeElement()).toBe(scene)
    setShakeElement(null)
    expect(getShakeElement()).toBeNull()
  })

  it('une cible retirée du document est ignorée', () => {
    const scene = fakeEl()
    const gone = fakeEl()
    setShakeElement(asEl(scene))
    setShakeElement(asEl(gone))
    gone.isConnected = false
    expect(getShakeElement()).toBe(scene)
  })

  it('échelle de la scène d’après la taille de la cible, bornée', () => {
    setShakeElement(asEl(fakeEl({ width: 800, height: 450 })))
    expect(stageScale()).toBeCloseTo(0.5)
    setShakeElement(asEl(fakeEl({ width: 100, height: 50 })))
    expect(stageScale()).toBe(0.35)
  })
})

describe('secousse', () => {
  it('anime la propriété translate en composition additive (sans toucher au transform d’échelle)', () => {
    const el = fakeEl()
    setShakeElement(asEl(el))
    runShake('heavy', 10, 340, makeRand(1))
    expect(el.calls).toHaveLength(1)
    const { frames, options } = el.calls[0]
    expect(options.composite).toBe('add')
    expect(options.duration).toBe(340)
    expect(frames.every((f) => typeof f.translate === 'string' && f.transform === undefined)).toBe(true)
    expect(frames[0].translate).toBe('0px 0px')
    expect(frames[frames.length - 1].translate).toBe('0px 0px')
  })

  it('une petite secousse n’interrompt pas une grosse en cours', () => {
    const el = fakeEl()
    setShakeElement(asEl(el))
    runShake('heavy', 10, 340, makeRand(1))
    runShake('light', 4, 200, makeRand(1))
    expect(el.calls).toHaveLength(1)
  })

  it('le moteur : vitesse divise la durée ; réduit : aucune secousse', () => {
    const el = fakeEl()
    setShakeElement(asEl(el))
    createFxEngine({ speed: 2 }).api.shake('light')
    expect(el.calls[0].options.duration).toBe(100)
    createFxEngine({ reduced: true }).api.shake('heavy')
    expect(el.calls).toHaveLength(1)
  })
})
