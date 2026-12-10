import { describe, expect, it } from 'vitest'
import { usePower as applyPower, playCard } from '../../../game/engine'
import type { CombatState } from '../../../game/types'
import { scenarioSteps, startCombat } from './__fixtures__/combats'
import { endTurnSteps } from './flow'
import { applyEvent, applyEvents } from './patch'

/** Ce que l'écran affiche d'un état : combattants, énergie, piles (la pioche en multiensemble). */
function shown(s: CombatState) {
  const sorted = (cards: { uid: string }[]) => cards.map((c) => c.uid).sort()
  const fighter = (c: CombatState['player'] | CombatState['enemies'][number]) => ({
    uid: c.uid,
    hp: c.hp,
    block: c.block,
    statuses: c.statuses,
  })
  return {
    // La phase 'enemy' n'a pas d'événement : seules la victoire et la défaite comptent à l'écran.
    over: s.phase === 'won' || s.phase === 'lost' ? s.phase : null,
    turn: s.turn,
    energy: s.energy,
    xpEarned: s.xpEarned,
    player: fighter(s.player),
    enemies: s.enemies.map((e) => ({ ...fighter(e), alive: e.alive, intent: e.intent, phase: e.phase })),
    hand: s.hand.map((c) => c.uid),
    draw: sorted(s.drawPile),
    discard: sorted(s.discardPile),
    exhaust: sorted(s.exhaustPile),
  }
}

describe('état affiché pendant une étape', () => {
  const recorded = scenarioSteps()

  it('les scénarios couvrent les événements à mettre en scène', () => {
    const kinds = new Set(recorded.flatMap((r) => r.step.events.map((e) => e.t)))
    for (const t of ['play', 'hit', 'block', 'status', 'energy', 'draw', 'discard', 'shuffle', 'move', 'intent', 'death', 'summon', 'turnStart', 'enemyTurn', 'won']) {
      expect(kinds, t).toContain(t)
    }
    expect(recorded.length).toBeGreaterThan(60)
  })

  it('appliquer tous les événements d’une étape redonne l’état final affiché', () => {
    for (const { before, step } of recorded) {
      expect(shown(applyEvents(before, step.events, step.state))).toEqual(shown(step.state))
    }
  })

  it('les PV affichés suivent les coups un par un', () => {
    const rec = recorded.find((r) => r.step.events.filter((e) => e.t === 'hit' && e.target !== 'player').length >= 1)
    expect(rec).toBeDefined()
    if (!rec) return
    let s = rec.before
    for (const ev of rec.step.events) {
      s = applyEvent(s, ev, rec.step.state)
      if (ev.t === 'hit') {
        const c = ev.target === 'player' ? s.player : s.enemies.find((e) => e.uid === ev.target)
        expect(c?.hp).toBe(ev.hpAfter)
        expect(c?.block).toBe(ev.blockAfter)
      }
    }
  })

  it('pouvoirs : le délai commence à l’usage, baisse au tour suivant, revient à 0 (powerReady) ; la carte reprise revient en main', () => {
    const s0 = startCombat('traqueuse', ['squelette'], 5, { powers: [{ id: 'recuperation', upgraded: false }] })
    const tir = s0.hand.find((c) => c.defId === 'tir')
    expect(tir).toBeDefined()
    if (!tir) return
    const played = playCard(s0, tir.uid, s0.enemies[0].uid)
    const used = applyPower(played.state, 0)
    expect(used.events.map((e) => e.t)).toEqual(['power', 'recall'])
    const shownUse = applyEvents(played.state, used.events, used.state)
    expect(shownUse.powers).toEqual(used.state.powers)
    expect(shownUse.hand.map((c) => c.uid)).toContain(tir.uid)
    expect(shownUse.discardPile.map((c) => c.uid)).not.toContain(tir.uid)
    // Fin de tour : chaque étape affichée retombe sur les délais du moteur (baisse sans événement au début du tour).
    let s = used.state
    for (let turn = 0; turn < 4 && s.phase !== 'won' && s.phase !== 'lost'; turn++) {
      for (const step of endTurnSteps(s)) {
        expect(applyEvents(s, step.events, step.state).powers).toEqual(step.state.powers)
        s = step.state
      }
    }
    expect(s.powers[0].wait).toBe(0)
  })

  it('une carte jouée quitte la main puis arrive dans sa pile ; l’état d’entrée n’est jamais modifié', () => {
    const state = startCombat('sentinelle', ['squelette'], 2)
    const frozen = structuredClone(state)
    const uid = state.hand[0].uid
    const played = applyEvent(state, { t: 'play', uid, defId: state.hand[0].defId, element: 'physique', cardType: 'attaque' }, state)
    expect(played.hand.map((c) => c.uid)).not.toContain(uid)
    expect(played.discardPile.map((c) => c.uid)).not.toContain(uid)
    const landed = applyEvent(played, { t: 'discard', uid }, state)
    expect(landed.discardPile.map((c) => c.uid)).toContain(uid)
    expect(state).toStrictEqual(frozen)
  })
})
