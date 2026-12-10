import { describe, expect, it } from 'vitest'
import type { CombatEvent } from '../../../game/types'
import { scenarioSteps } from './__fixtures__/combats'
import { ENEMY_ROW, PORTRAIT_W } from './layout'
import { DEFAULT_PACE, MAX_STEP_MS, PACE_TOKENS, gapAfter, parseDuration, planStep, readPace, scaled } from './timeline'

// Lecture du fichier de jetons (environnement node) ; import dynamique : les types node ne sont pas ceux de l'appli.
const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { readFileSync: (path: URL, encoding: 'utf8') => string }
const tokens = fs.readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8')
const token = (name: string): string => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)
  return m ? m[1].trim() : ''
}

const full = { speed: 1, reduced: false }

describe('rythme : jetons', () => {
  it('les durées par défaut sont celles de tokens.css', () => {
    expect(readPace(token)).toEqual(DEFAULT_PACE)
    for (const name of Object.values(PACE_TOKENS)) expect(parseDuration(token(name)), name).not.toBeNull()
  })

  it('la hauteur réservée à l’intention est celle du jeton', () => {
    expect(token('--combat-intent-h')).toBe(`${ENEMY_ROW.intentH}px`)
  })

  it('les largeurs de portrait de la table sont celles des jetons', () => {
    expect(token('--portrait-w-lg')).toBe(`${PORTRAIT_W.lg}px`)
    expect(token('--portrait-w')).toBe(`${PORTRAIT_W.md}px`)
    expect(token('--portrait-w-sm')).toBe(`${PORTRAIT_W.sm}px`)
  })

  it('lecture tolérante : ms, s, valeurs illisibles ignorées', () => {
    expect(parseDuration('120ms')).toBe(120)
    expect(parseDuration(' 0.3s ')).toBe(300)
    expect(parseDuration('vite')).toBeNull()
    expect(readPace(() => '')).toEqual(DEFAULT_PACE)
  })
})

describe('rythme : plan d’une étape', () => {
  const steps = scenarioSteps()

  it('chaque événement est joué une fois, dans l’ordre, le premier tout de suite', () => {
    for (const { step } of steps) {
      const plan = planStep(step.events, DEFAULT_PACE, full)
      expect(plan.items.map((i) => i.event)).toEqual(step.events)
      if (plan.items.length) expect(plan.items[0].at).toBe(0)
      for (let i = 1; i < plan.items.length; i++) expect(plan.items[i].at).toBeGreaterThanOrEqual(plan.items[i - 1].at)
      expect(plan.total).toBeGreaterThanOrEqual(plan.items[plan.items.length - 1]?.at ?? 0)
    }
  })

  it('jamais bloquant : une étape tient sous le plafond, petite tenue finale comprise', () => {
    for (const { step } of steps) {
      expect(planStep(step.events, DEFAULT_PACE, full).total).toBeLessThanOrEqual(MAX_STEP_MS + DEFAULT_PACE.beat)
    }
  })

  it('les décalages ordinaires restent entre 0 et 160 ms ; vol, mort et phase un peu plus', () => {
    const long = new Set(['play', 'death', 'phaseChange', 'move', 'summon', 'shuffle'])
    for (const { step } of steps) {
      step.events.forEach((ev, i) => {
        const g = gapAfter(ev, step.events[i + 1], DEFAULT_PACE)
        expect(g).toBeGreaterThanOrEqual(0)
        if (!long.has(ev.t)) expect(g, ev.t).toBeLessThanOrEqual(160)
      })
    }
  })

  it('vitesse ×2 : deux fois plus court ; animations réduites : plus bref', () => {
    const events = steps.find((r) => r.step.events.length > 10)?.step.events ?? []
    const base = planStep(events, DEFAULT_PACE, full).total
    expect(planStep(events, DEFAULT_PACE, { speed: 2, reduced: false }).total).toBeCloseTo(base / 2, -1)
    expect(planStep(events, DEFAULT_PACE, { speed: 1, reduced: true }).total).toBeLessThan(base)
    expect(scaled(400, { speed: 2, reduced: false })).toBe(200)
    expect(scaled(10, { speed: 2, reduced: false }, 60)).toBe(60)
  })

  it('une carte jouée vole avant que ses coups ne portent ; l’énergie payée part avec elle', () => {
    const events: CombatEvent[] = [
      { t: 'energy', delta: -1, total: 2 },
      { t: 'play', uid: 'd1', defId: 'epee', targetUid: 'e1', element: 'physique', cardType: 'attaque' },
      { t: 'hit', source: 'player', target: 'e1', amount: 6, blocked: 0, element: 'physique', kind: 'attack', crit: false, dodged: false, hpAfter: 4, blockAfter: 0 },
      { t: 'discard', uid: 'd1' },
    ]
    const plan = planStep(events, DEFAULT_PACE, full)
    expect(plan.items[1].at).toBe(0)
    expect(plan.items[2].at).toBe(DEFAULT_PACE.flight)
  })

  it('un pouvoir : le mana payé part avec lui, sa traînée file avant ses effets', () => {
    const events: CombatEvent[] = [
      { t: 'energy', delta: -1, total: 2 },
      { t: 'power', slot: 0, powerId: 'lame-fantome' },
      { t: 'status', target: 'player', status: 'fantome', delta: 2, total: 2 },
    ]
    const plan = planStep(events, DEFAULT_PACE, full)
    expect(plan.items[1].at).toBe(0)
    expect(plan.items[2].at).toBe(gapAfter(events[1], events[2], DEFAULT_PACE))
    expect(gapAfter(events[1], events[2], DEFAULT_PACE)).toBeGreaterThan(DEFAULT_PACE.beat)
    expect(gapAfter(events[1], events[2], DEFAULT_PACE)).toBeLessThanOrEqual(DEFAULT_PACE.flight)
  })

  it('une étape vide ne dure rien', () => {
    expect(planStep([], DEFAULT_PACE, full)).toEqual({ items: [], total: 0 })
  })
})
