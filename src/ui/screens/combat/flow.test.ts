import { describe, expect, it } from 'vitest'
import { endPlayerTurn, endTurn, resolveEnemyTurn } from '../../../game/engine'
import { SCENARIOS, startCombat } from './__fixtures__/combats'
import { endTurnSteps, enemySteps, isOver, resumeSteps, shouldPersist } from './flow'

const last = <T,>(xs: T[]): T | undefined => xs[xs.length - 1]

describe('fin de tour pilotée par étapes', () => {
  it('donne exactement le même état que endTurn du moteur', () => {
    for (const sc of SCENARIOS) {
      let s = startCombat(sc.hero, sc.enemies, sc.seed, sc.placeId ? { placeId: sc.placeId } : {})
      for (let turn = 0; turn < 8 && !isOver(s); turn++) {
        const steps = [...endTurnSteps(s)]
        const expected = endTurn(s).state
        expect(last(steps)?.state).toStrictEqual(expected)
        s = expected
      }
    }
  })

  it('une étape par ennemi qui agit, puis l’ouverture du tour suivant', () => {
    const s = startCombat('sentinelle', ['squelette', 'rat', 'gobelin'], 4)
    const steps = [...endTurnSteps(s)]
    expect(steps.map((st) => st.actor ?? null)).toEqual([null, 'e1', 'e2', 'e3', null])
    expect(steps[0].state.phase).toBe('enemy')
    expect(last(steps)?.state.phase).toBe('player')
    expect(last(steps)?.events.some((e) => e.t === 'turnStart')).toBe(true)
  })

  it('rien hors du tour du joueur', () => {
    const s = startCombat('ombre', ['rat'], 1)
    const enemy = endPlayerTurn(s).state
    expect([...endTurnSteps(enemy)]).toEqual([])
  })

  it('ne sauvegarde jamais au milieu de la phase ennemie, toujours à la fin d’une fin de tour', () => {
    for (const sc of SCENARIOS) {
      let s = startCombat(sc.hero, sc.enemies, sc.seed)
      for (let turn = 0; turn < 8 && !isOver(s); turn++) {
        const steps = [...endTurnSteps(s)]
        const persisted = steps.filter((st) => shouldPersist(st.state))
        // Seule la dernière étape (ou une victoire / défaite) est sauvegardée.
        expect(persisted.every((st) => st === last(steps) || isOver(st.state))).toBe(true)
        expect(steps.slice(0, -1).every((st) => st.state.phase === 'enemy' || isOver(st.state))).toBe(true)
        const end = last(steps)?.state
        expect(end && shouldPersist(end)).toBe(true)
        if (!end) break
        s = end
      }
    }
  })

  it('reprise d’une ancienne sauvegarde en phase ennemie : la phase se rejoue puis le joueur reprend la main', () => {
    const s = startCombat('traqueuse', ['squelette', 'squelette'], 6)
    const enemy = endPlayerTurn(s).state
    const steps = [...resumeSteps(enemy)]
    const end = last(steps)?.state
    expect(end && (end.phase === 'player' || isOver(end))).toBe(true)
    expect(end && shouldPersist(end)).toBe(true)
    // Même au milieu de la phase (un ennemi a déjà agi) : jamais bloqué.
    const mid = resolveEnemyTurn(enemy, 'e1').state
    const again = last([...resumeSteps(mid)])?.state
    expect(again && shouldPersist(again)).toBe(true)
  })

  it('rien à reprendre au tour du joueur', () => {
    const s = startCombat('heretique', ['cultiste'], 2)
    expect([...enemySteps(s)]).toEqual([])
  })
})
