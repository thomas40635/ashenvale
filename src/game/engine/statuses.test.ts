import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { FIXTURE } from './__fixtures__/content'
import { edit, enemy, give, hitsOf, patch, setStatuses, source, start, withSources } from './__fixtures__/helpers'
import { endPlayerTurn, endTurn, playCard, resolveEnemyTurn, startPlayerTurn } from './index'
import type { CombatState } from '../types'

beforeAll(() => setContent(FIXTURE))

/** Phase ennemie prête (fin du tour du joueur). */
const enemyPhase = (s: CombatState) => endPlayerTurn(s).state

describe('altérations et leurs moments', () => {
  it('Force : dure tout le combat', () => {
    let s = setStatuses(start(), 'player', { force: 2 })
    s = endTurn(endTurn(s).state).state
    expect(s.player.statuses.force).toBe(2)
  })

  it('Marque : retirée à la fin du round, sur tous les combattants', () => {
    let s = setStatuses(start({ enemies: ['mannequin', 'mannequin'] }), 'e1', { marque: 3 })
    s = setStatuses(s, 'player', { marque: 2 })
    s = enemyPhase(s)
    expect(enemy(s).statuses.marque).toBe(3)
    s = resolveEnemyTurn(s, 'e1').state
    expect(enemy(s).statuses.marque).toBe(3)
    const r = startPlayerTurn(s)
    expect(enemy(r.state).statuses.marque).toBeUndefined()
    expect(r.state.player.statuses.marque).toBeUndefined()
    expect(r.events).toContainEqual({ t: 'status', target: 'e1', status: 'marque', delta: -3, total: 0 })
  })

  it('Saignement : −1 à la fin du tour du porteur', () => {
    let s = setStatuses(start(), 'player', { saignement: 3 })
    s = setStatuses(s, 'e1', { saignement: 2 })
    s = enemyPhase(s)
    expect(s.player.statuses.saignement).toBe(2)
    expect(enemy(s).statuses.saignement).toBe(2)
    s = resolveEnemyTurn(s, 'e1').state
    expect(enemy(s).statuses.saignement).toBe(1)
  })

  it('Poison : perd N au début du tour du porteur, puis N−1 (après la remise à zéro de l’armure)', () => {
    let s = patch(setStatuses(start(), 'player', { poison: 3 }), 'player', { block: 10 })
    s = enemyPhase(s)
    const r = startPlayerTurn(s)
    expect(r.state.player.hp).toBe(67)
    expect(r.state.player.statuses.poison).toBe(2)
    expect(hitsOf(r.events, { target: 'player' })[0]).toMatchObject({ kind: 'status', element: 'poison', amount: 3, blocked: 0 })
    // Ennemi : au début de son tour.
    s = enemyPhase(setStatuses(start(), 'e1', { poison: 1 }))
    const r2 = resolveEnemyTurn(s, 'e1')
    expect(enemy(r2.state).hp).toBe(39)
    expect(enemy(r2.state).statuses.poison).toBeUndefined()
  })

  it('Poison : peut tuer (victoire ou défaite)', () => {
    let s = enemyPhase(patch(setStatuses(start(), 'e1', { poison: 5 }), 'e1', { hp: 5 }))
    let r = resolveEnemyTurn(s, 'e1')
    expect(r.state.phase).toBe('won')
    expect(r.events.filter((e) => e.t === 'move')).toHaveLength(0)
    s = enemyPhase(patch(setStatuses(start(), 'player', { poison: 5 }), 'player', { hp: 5 }))
    r = startPlayerTurn(s)
    expect(r.state.phase).toBe('lost')
    expect(r.state.hand).toHaveLength(0)
  })

  it('Brûlure : perd N à la fin du tour du porteur, puis disparaît', () => {
    let s = setStatuses(start(), 'player', { brulure: 4 })
    s = setStatuses(s, 'e1', { brulure: 3 })
    s = enemyPhase(s)
    expect(s.player.hp).toBe(66)
    expect(s.player.statuses.brulure).toBeUndefined()
    // La Brûlure de l'ennemi n'agit qu'à la fin de son propre tour.
    expect(enemy(s).hp).toBe(40)
    const r = resolveEnemyTurn(s, 'e1')
    expect(enemy(r.state).hp).toBe(37)
    expect(hitsOf(r.events)[0]).toMatchObject({ kind: 'status', element: 'feu' })
  })

  it('Gel : −1 à la fin du tour du porteur', () => {
    let s = setStatuses(start({ enemies: ['brute'] }), 'player', { gel: 2 })
    s = setStatuses(s, 'e1', { gel: 2 })
    s = enemyPhase(s)
    expect(s.player.statuses.gel).toBe(1)
    const r = resolveEnemyTurn(s, 'e1')
    // Le Gel agit sur l'attaque, puis diminue.
    expect(hitsOf(r.events, { target: 'player' })[0].amount).toBe(4)
    expect(enemy(r.state).statuses.gel).toBe(1)
  })

  it('Esquive et Épines : retirées au début du tour du porteur', () => {
    let s = setStatuses(start({ enemies: ['brute'] }), 'player', { esquive: 2, epines: 3 })
    s = enemyPhase(s)
    s = resolveEnemyTurn(s, 'e1').state
    // Un coup esquivé (une charge), l'Esquive restante tient jusqu'au tour du joueur.
    expect(s.player.statuses.esquive).toBe(1)
    expect(enemy(s).hp).toBe(30)
    s = startPlayerTurn(s).state
    expect(s.player.statuses.esquive).toBeUndefined()
    expect(s.player.statuses.epines).toBeUndefined()
    // Ennemi : au début de son tour.
    s = enemyPhase(setStatuses(start({ enemies: ['brute'] }), 'e1', { esquive: 1, epines: 2 }))
    const r = resolveEnemyTurn(s, 'e1')
    expect(enemy(r.state).statuses.esquive).toBeUndefined()
    expect(enemy(r.state).statuses.epines).toBeUndefined()
  })

  it('Armure : remise à 0 au début du tour du porteur seulement', () => {
    let s = patch(start({ enemies: ['brute'] }), 'player', { block: 5 })
    s = patch(s, 'e1', { block: 7 })
    s = enemyPhase(s)
    expect(s.player.block).toBe(5)
    s = resolveEnemyTurn(s, 'e1').state
    expect(enemy(s).block).toBe(0)
    // Le coup de 6 a été absorbé par 5 d'armure : 1 PV perdu.
    expect(s.player.hp).toBe(69)
    s = startPlayerTurn(s).state
    expect(s.player.block).toBe(0)
  })

  it('Entrave : N énergie de moins au prochain tour, puis retirée ; jamais sous 0', () => {
    let s = enemyPhase(setStatuses(start(), 'player', { entrave: 2 }))
    let r = startPlayerTurn(s)
    expect(r.state.energy).toBe(1)
    expect(r.state.player.statuses.entrave).toBeUndefined()
    expect(endTurn(r.state).state.energy).toBe(3)
    s = enemyPhase(setStatuses(start(), 'player', { entrave: 9 }))
    r = startPlayerTurn(s)
    expect(r.state.energy).toBe(0)
  })

  it('plafonds de cumuls (Esquive et Gel à part)', () => {
    let s = setStatuses(start(), 'e1', { marque: RULES.maxStatusStacks - 1 })
    let [s2, uid] = give(s, 'marque')
    expect(enemy(playCard(s2, uid, 'e1').state).statuses.marque).toBe(RULES.maxStatusStacks)
    s = withSources(start(), source('esq', { triggers: [{ on: 'cardPlayed', effects: [{ kind: 'status', status: 'esquive', stacks: 5, target: 'self' }] }] }))
    ;[s2, uid] = give(s, 'garde')
    expect(playCard(s2, uid).state.player.statuses.esquive).toBe(RULES.maxDodgeStacks)
    s = withSources(start(), source('gel', { triggers: [{ on: 'cardPlayed', effects: [{ kind: 'status', status: 'gel', stacks: 9, target: 'target' }] }] }))
    ;[s2, uid] = give(s, 'frappe')
    expect(enemy(playCard(s2, uid, 'e1').state).statuses.gel).toBe(RULES.maxGelStacks)
  })

  it('statusBonus : par côté de la source', () => {
    const s = withSources(
      start({ enemies: ['sorcier'] }),
      source('b', {
        modifiers: [
          { kind: 'statusBonus', status: 'gel', amount: 1, side: 'enemies' },
          { kind: 'statusBonus', status: 'marque', amount: 5, side: 'enemies' },
        ],
      }),
    )
    // Le joueur ne profite pas d'un bonus côté ennemis.
    const [s2, uid] = give(s, 'marque')
    expect(enemy(playCard(s2, uid, 'e1').state).statuses.marque).toBe(3)
    const r = resolveEnemyTurn(enemyPhase(s), 'e1')
    expect(r.state.player.statuses.gel).toBe(3)
  })

  it('une altération n’est jamais posée sur un mort', () => {
    const s = edit(start({ enemies: ['mannequin', 'mannequin'] }), (x) => {
      x.enemies[0].alive = false
      x.enemies[0].hp = 0
    })
    const [s2, uid] = give(s, 'marques')
    const r = playCard(s2, uid)
    expect(enemy(r.state, 'e1').statuses.marque).toBeUndefined()
    expect(enemy(r.state, 'e2').statuses.marque).toBe(2)
  })
})
