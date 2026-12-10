import { describe, expect, it } from 'vitest'
import type { CombatEvent } from '../../../game/types'
import { scenarioSteps } from './__fixtures__/combats'
import { HEAVY_HIT, cuesFor, flightEnd, hitSfx, isPreCue } from './cues'
import type { Cue } from './cues'

type Hit = Extract<CombatEvent, { t: 'hit' }>
const hit = (over: Partial<Hit> = {}): Hit => ({
  t: 'hit',
  source: 'player',
  target: 'e1',
  amount: 6,
  blocked: 0,
  element: 'physique',
  kind: 'attack',
  crit: false,
  dodged: false,
  hpAfter: 10,
  blockAfter: 0,
  ...over,
})

const ctx = (events: CombatEvent[], index = 0, reduced = false) => ({ events, index, reduced, playerUid: 'player' })
const kinds = (cues: Cue[]) => cues.map((c) => c.k)

describe('événements → mise en scène', () => {
  it('coup : impact, état touché, son ; secousse forte au-delà de 15 PV perdus', () => {
    expect(kinds(cuesFor(hit(), ctx([hit()])))).toEqual(['impact', 'sfx', 'struck'])
    const big = hit({ amount: HEAVY_HIT + 1 })
    expect(cuesFor(big, ctx([big]))).toContainEqual({ k: 'shake', strength: 'heavy' })
    expect(cuesFor(big, ctx([big], 0, true)).some((c) => c.k === 'shake')).toBe(false)
  })

  it('coup sur le héros : secousse légère ; esquive : le mot ESQUIVE', () => {
    const onMe = hit({ source: 'e1', target: 'player', amount: 5 })
    expect(cuesFor(onMe, ctx([onMe]))).toContainEqual({ k: 'shake', strength: 'light' })
    const dodge = hit({ dodged: true, amount: 0 })
    expect(cuesFor(dodge, ctx([dodge]))).toEqual([
      { k: 'number', at: { uid: 'e1' }, text: 'ESQUIVE', tone: 'dodge' },
      { k: 'sfx', name: 'dodge' },
    ])
  })

  it('sons des coups : double, lourd, élémentaire, bloqué, simple', () => {
    expect(hitSfx(hit({ crit: true }))).toBe('crit')
    expect(hitSfx(hit({ amount: 14 }))).toBe('hitHeavy')
    expect(hitSfx(hit({ element: 'feu' }))).toBe('fire')
    expect(hitSfx(hit({ amount: 0, blocked: 6 }))).toBe('block')
    expect(hitSfx(hit())).toBe('hit')
  })

  it('carte jouée : quitte la main puis vole ; fin du vol lue plus loin dans l’étape ; pas de vol en réduit', () => {
    const play: CombatEvent = { t: 'play', uid: 'd1', defId: 'epee', targetUid: 'e1', element: 'physique', cardType: 'attaque' }
    const events: CombatEvent[] = [play, hit(), { t: 'exhaust', uid: 'd1' }]
    expect(flightEnd(events, 0, 'd1')).toBe('exhaust')
    const cues = cuesFor(play, ctx(events))
    expect(cues[0]).toEqual({ k: 'exit', uid: 'd1', reason: 'play' })
    expect(cues).toContainEqual({ k: 'flight', uid: 'd1', targetUid: 'e1', end: 'exhaust' })
    expect(cuesFor(events[2], ctx(events, 2))).toEqual([{ k: 'land', uid: 'd1' }])
    const reduced = cuesFor(play, ctx(events, 0, true))
    expect(reduced.some((c) => c.k === 'flight')).toBe(false)
    expect(reduced).toContainEqual({ k: 'exit', uid: 'd1', reason: 'fade' })
  })

  it('défausse de fin de tour : les cartes filent vers la défausse', () => {
    const ev: CombatEvent = { t: 'discard', uid: 'd4' }
    expect(cuesFor(ev, ctx([ev]))).toEqual([{ k: 'exit', uid: 'd4', reason: 'discard' }])
  })

  it('mort, invocation, déclencheur, phase, intention', () => {
    expect(kinds(cuesFor({ t: 'death', uid: 'e2' }, ctx([])))).toEqual(['dying', 'burst', 'sfx'])
    expect(kinds(cuesFor({ t: 'summon', uid: 'e3', defId: 'squelette-invoque' }, ctx([])))).toContain('summoned')
    expect(cuesFor({ t: 'trigger', sourceId: 'hero:sentinelle', name: 'Élan' }, ctx([]))).toEqual([
      { k: 'sourceFlash', sourceId: 'hero:sentinelle' },
    ])
    expect(kinds(cuesFor({ t: 'phaseChange', uid: 'e1', phase: 0 }, ctx([])))).toEqual(['flash', 'shake', 'struck', 'sfx'])
    expect(cuesFor({ t: 'intent', uid: 'e1', moveId: null }, ctx([]))).toEqual([])
  })

  it('pouvoir : son bouton et sa traînée, son son ; prêt à nouveau : un tintement (l’éclat est celui du bouton)', () => {
    const power: CombatEvent = { t: 'power', slot: 1, powerId: 'charge', targetUid: 'e2' }
    expect(cuesFor(power, ctx([power]))).toEqual([
      { k: 'power', slot: 1, powerId: 'charge', targetUid: 'e2' },
      { k: 'sfx', name: 'power' },
    ])
    expect(cuesFor({ t: 'power', slot: 0, powerId: 'echo' }, ctx([]))[0]).toEqual({ k: 'power', slot: 0, powerId: 'echo' })
    expect(cuesFor({ t: 'powerReady', slot: 0 }, ctx([]))).toEqual([
      { k: 'powerReady', slot: 0 },
      { k: 'sfx', name: 'powerReady' },
    ])
  })

  it('coup de chance : la carte en plus porte le trèfle (connu avant qu’elle n’apparaisse) ; reprise : de la défausse', () => {
    const lucky = cuesFor({ t: 'draw', uid: 'd7', lucky: true }, ctx([]))
    expect(lucky).toContainEqual({ k: 'lucky', uid: 'd7' })
    expect(lucky).toContainEqual({ k: 'sfx', name: 'lucky' })
    expect(cuesFor({ t: 'draw', uid: 'd7' }, ctx([]))).toEqual([{ k: 'sfx', name: 'draw' }])
    const recall = cuesFor({ t: 'recall', uid: 'd2' }, ctx([]))
    expect(recall[0]).toEqual({ k: 'recalled', uid: 'd2' })
    expect(isPreCue(recall[0])).toBe(true)
    expect(isPreCue(lucky[0])).toBe(true)
    expect(isPreCue({ k: 'power', slot: 0, powerId: 'echo' })).toBe(false)
  })

  it('gains sur la carte du combattant, héros ou ennemi : armure en blanc, Rage en rouge, soin en fond rouge', () => {
    expect(cuesFor({ t: 'block', target: 'e1', amount: 6, blockAfter: 6 }, ctx([]))[0]).toEqual({ k: 'pulse', uid: 'e1', look: 'armure' })
    expect(kinds(cuesFor({ t: 'heal', target: 'player', amount: 4, hpAfter: 40 }, ctx([])))).toEqual(['pulse', 'number', 'sfx'])
    expect(cuesFor({ t: 'heal', target: 'e1', amount: 4, hpAfter: 20 }, ctx([]))[0]).toEqual({ k: 'pulse', uid: 'e1', look: 'soin' })
    const rage = cuesFor({ t: 'status', target: 'e1', status: 'rage', delta: 2, total: 2 }, ctx([]))
    expect(rage[0]).toEqual({ k: 'pulse', uid: 'e1', look: 'rage' })
    expect(kinds(rage)).toEqual(['pulse', 'status', 'sfx'])
    // Les autres altérations gardent leur seule icône
    expect(kinds(cuesFor({ t: 'status', target: 'player', status: 'force', delta: 1, total: 1 }, ctx([])))).toEqual(['status', 'sfx'])
  })

  it('armure perdue (Charge) : ni gerbe ni son d’armure ; pari : l’issue sur le héros', () => {
    expect(cuesFor({ t: 'block', target: 'player', amount: -7, blockAfter: 0 }, ctx([]))).toEqual([])
    expect(cuesFor({ t: 'block', target: 'player', amount: 5, blockAfter: 5 }, ctx([]))[0]).toEqual({ k: 'pulse', uid: 'player', look: 'armure' })
    expect(cuesFor({ t: 'gamble', pct: 56, won: true }, ctx([]))[0]).toEqual({ k: 'number', at: { uid: 'player' }, text: 'GAGNÉ', tone: 'xp' })
    expect(cuesFor({ t: 'gamble', pct: 56, won: false }, ctx([]))).toEqual([{ k: 'number', at: { uid: 'player' }, text: 'PERDU', tone: 'dodge' }])
  })

  it('aucun événement réel ne fait planter la correspondance ; réduit : jamais de vol, de secousse ni de voile', () => {
    for (const { step } of scenarioSteps()) {
      step.events.forEach((ev, index) => {
        expect(() => cuesFor(ev, ctx(step.events, index))).not.toThrow()
        const reduced = cuesFor(ev, ctx(step.events, index, true))
        expect(reduced.some((c) => c.k === 'flight' || c.k === 'shake' || c.k === 'flash' || c.k === 'shuffle')).toBe(false)
      })
    }
  })
})
