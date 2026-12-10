import { describe, expect, it } from 'vitest'
import { createStacker, floaterMotion, impactContent, impactPower, signed } from './floaters'
import type { HitInfo } from './floaters'
import { DEFAULT_TIMINGS, parseDuration, readFxTokens } from './tokens'

const hit = (over: Partial<HitInfo> = {}): HitInfo => ({ element: 'physique', amount: 6, blocked: 0, crit: false, dodged: false, kind: 'attack', ...over })
const T = { number: 700, numberReduced: 480, status: 640, ease: 'ease-out' }

describe('contenu d’un impact', () => {
  it('PV perdus en gros, armure absorbée en petit à côté', () => {
    expect(impactContent(hit())).toEqual({ text: '6', tone: 'damage', blocked: undefined, big: true })
    expect(impactContent(hit({ amount: 4, blocked: 3 }))).toMatchObject({ text: '4', tone: 'damage', blocked: 3 })
  })

  it('coup double : ton accent et « ×2 »', () => {
    expect(impactContent(hit({ amount: 12, crit: true }))).toMatchObject({ text: '12', tone: 'crit', badge: '×2' })
  })

  it('tout absorbé : seule l’armure ; esquive : le mot', () => {
    expect(impactContent(hit({ amount: 0, blocked: 5 }))).toEqual({ text: '5', tone: 'block' })
    expect(impactContent(hit({ dodged: true }))).toEqual({ text: 'ESQUIVE', tone: 'dodge' })
  })

  it('petits coups (poison, épines) : chiffre normal, pas en gros', () => {
    expect(impactContent(hit({ kind: 'status', amount: 3, element: 'poison' })).big).toBe(false)
  })

  it('intensité : coup double plus fort, altération plus faible, esquive nulle', () => {
    expect(impactPower(hit({ crit: true }))).toBeGreaterThan(impactPower(hit()))
    expect(impactPower(hit({ kind: 'status' }))).toBeLessThan(impactPower(hit()))
    expect(impactPower(hit({ amount: 40 }))).toBeGreaterThan(impactPower(hit({ amount: 2 })))
    expect(impactPower(hit({ dodged: true }))).toBe(0)
  })

  it('signes : plus et vrai moins', () => {
    expect(signed(2)).toBe('+2')
    expect(signed(-1)).toBe('−1')
  })
})

describe('empilement des chiffres', () => {
  it('les coups rapprochés montent en quinconce, puis la pile se vide', () => {
    const s = createStacker()
    expect(s.place(100, 100, 0)).toEqual({ x: 100, y: 100 })
    const second = s.place(100, 100, 50)
    expect(second.y).toBeLessThan(100)
    const third = s.place(100, 100, 100)
    expect(third.y).toBeLessThan(second.y)
    expect(Math.sign(third.x - 100)).toBe(-Math.sign(second.x - 100))
    expect(s.place(600, 100, 120)).toEqual({ x: 600, y: 100 })
    expect(s.place(100, 100, 2000)).toEqual({ x: 100, y: 100 })
  })
})

describe('mouvement des chiffres', () => {
  const f = { kind: 'number' as const, tone: 'damage' as const, rot: 4, k: 1 }

  it('plein : saut puis montée, apparition et effacement', () => {
    const m = floaterMotion(f, false, 1, T)
    expect(m.duration).toBe(700)
    expect(m.frames[0].opacity).toBe(0)
    expect(m.frames[m.frames.length - 1].opacity).toBe(0)
    expect(m.frames.every((k) => typeof k.transform === 'string')).toBe(true)
    expect(String(m.frames[1].transform)).toContain('scale(1.3)')
    expect(floaterMotion({ ...f, tone: 'crit' }, false, 1, T).frames[1].transform).toContain('scale(1.45)')
    expect(m.easing).toBe('ease-out')
  })

  it('réduit : fondu seul, plus court ; la vitesse divise les durées', () => {
    const m = floaterMotion(f, true, 1, T)
    expect(m.duration).toBe(480)
    expect(m.frames.every((k) => k.transform === undefined)).toBe(true)
    expect(floaterMotion(f, false, 2, T).duration).toBe(350)
    expect(floaterMotion({ ...f, kind: 'status' }, false, 1.5, T).duration).toBeCloseTo(640 / 1.5)
  })
})

describe('jetons', () => {
  it('lecture des durées', () => {
    expect(parseDuration('240ms')).toBe(240)
    expect(parseDuration(' 0.3s ')).toBe(300)
    expect(parseDuration('120')).toBe(120)
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('vite')).toBeNull()
  })

  it('sans document : couleurs vides (rien n’est dessiné), durées par défaut', () => {
    const t = readFxTokens()
    expect(t.colors.encre).toBe('')
    expect(t.timings).toEqual(DEFAULT_TIMINGS)
  })
})
