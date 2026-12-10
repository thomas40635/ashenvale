import { describe, expect, it } from 'vitest'
import { playCard } from '../../../game/engine'
import type { CombatState } from '../../../game/types'
import { startCombat } from './__fixtures__/combats'
import { endTurnSteps, isOver } from './flow'
import type { FlowStep } from './flow'
import { playPlan, playSequence } from './sequence'
import type { Clock } from './sequence'
import { DEFAULT_PACE, planStep } from './timeline'

/** Horloge factice : chaque attente est notée et rendue tout de suite. */
function fakeClock(alive = () => true): Clock & { waits: number[] } {
  const waits: number[] = []
  return { waits, alive, wait: (ms) => (waits.push(ms), Promise.resolve()) }
}

function recorder() {
  const animated: FlowStep[] = []
  const persisted: CombatState[] = []
  const finished: CombatState[] = []
  return {
    animated,
    persisted,
    finished,
    hooks: {
      animate: async (s: FlowStep) => (animated.push(s), true),
      persist: (s: CombatState) => void persisted.push(s),
      finish: async (s: CombatState) => void finished.push(s),
      enemyPause: () => 50,
    },
  }
}

describe('pilotage : une étape', () => {
  it('les événements arrivent dans l’ordre, à leur instant ; l’attente totale égale la durée de l’étape', async () => {
    const s = startCombat('sentinelle', ['squelette', 'rat'], 2)
    const step = [...endTurnSteps(s)][1]
    const plan = planStep(step.events, DEFAULT_PACE, { speed: 1, reduced: false })
    const clock = fakeClock()
    const seen: number[] = []
    expect(await playPlan(plan, clock, (item) => seen.push(item.index))).toBe(true)
    expect(seen).toEqual(step.events.map((_, i) => i))
    expect(clock.waits.reduce((a, b) => a + b, 0)).toBe(plan.total)
  })

  it('interrompue au démontage : plus aucun événement', async () => {
    const s = startCombat('ombre', ['rat', 'rat'], 2)
    const step = [...endTurnSteps(s)][0]
    const plan = planStep(step.events, DEFAULT_PACE, { speed: 1, reduced: false })
    let up = true
    const clock = fakeClock(() => up)
    const seen: number[] = []
    const ok = await playPlan(plan, { ...clock, wait: async () => void (up = false) }, (item) => seen.push(item.index))
    expect(ok).toBe(false)
    expect(seen.length).toBeLessThan(step.events.length)
  })
})

describe('pilotage : enchaînement des étapes (vrai moteur)', () => {
  it('fin de tour : chaque étape animée, une seule sauvegarde (le tour suivant), une pause par ennemi', async () => {
    const s = startCombat('sentinelle', ['squelette', 'rat'], 2)
    const steps = [...endTurnSteps(s)]
    const r = recorder()
    const clock = fakeClock()
    expect(await playSequence(steps, r.hooks, clock)).toBe('done')
    expect(r.animated).toEqual(steps)
    expect(r.persisted.map((x) => x.phase)).toEqual(['player'])
    expect(r.persisted[0]).toBe(steps[steps.length - 1].state)
    expect(clock.waits.filter((w) => w === 50)).toHaveLength(steps.filter((x) => x.actor).length)
    expect(r.finished).toEqual([])
  })

  it('victoire : l’état gagné est sauvegardé, puis la fin est appelée une fois, et rien après', async () => {
    let s = startCombat('sentinelle', ['rat'], 2)
    const enemy = s.enemies[0]
    s = { ...s, enemies: [{ ...enemy, hp: 1 }] }
    const attack = s.hand.find((c) => playCard(s, c.uid, enemy.uid).state.phase === 'won')
    expect(attack).toBeDefined()
    const win = playCard(s, attack!.uid, enemy.uid)
    const r = recorder()
    const after: FlowStep = { state: win.state, events: [] }
    expect(await playSequence([win, after], r.hooks, fakeClock())).toBe('finished')
    expect(r.animated).toEqual([win])
    expect(r.persisted.map((x) => x.phase)).toEqual(['won'])
    expect(r.finished).toHaveLength(1)
    expect(isOver(r.finished[0])).toBe(true)
  })

  it('interrompue : ni sauvegarde ni fin', async () => {
    const s = startCombat('traqueuse', ['squelette'], 3)
    const r = recorder()
    const end = await playSequence(endTurnSteps(s), { ...r.hooks, animate: async () => false }, fakeClock())
    expect(end).toBe('aborted')
    expect(r.persisted).toEqual([])
    expect(r.finished).toEqual([])
  })
})
