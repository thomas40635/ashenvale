// Intégration : vrai contenu, vrai moteur, vraie run. Un bot simple joue des runs complètes pour chaque héros.
import { describe, expect, it } from 'vitest'
import { RULES } from './config'
import { CONTENT } from './data'
import {
  createCombat,
  describeCard,
  endPlayerTurn,
  enemyActionOrder,
  livingEnemies,
  playCard,
  previewIntent,
  resolveCard,
  resolveEnemyTurn,
  startPlayerTurn,
} from './engine'
import { seedState } from './rng'
import { newRun, runReducer } from './run'
import { isRunState } from './run/save'
import { applyAction, chooseAction, playRun, randomRunAction } from './sim/bot'
import type { BotAction, RunReport } from './sim/bot'
import { statusCap } from './engine/statuses'
import type { CombatState, HeroId, IntentPreview, RunAction, RunState, Statuses } from './types'

const HEROES = Object.keys(CONTENT.heroes) as HeroId[]
const SEEDS = [1, 2, 3, 4, 5, 6]
const MAX_ACTIONS = 3000

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const v of Object.values(value)) deepFreeze(v)
  }
  return value
}

/** Gèle l'état d'entrée de la première action de chaque sorte (par écran) et d'une action sur 40. */
function shouldFreeze(seen: Set<string>, run: RunState, action: BotAction, index: number): boolean {
  const key = `${run.screen}:${action.on === 'run' ? action.action.type : action.move.type}`
  if (seen.has(key) && index % 40 !== 0) return false
  seen.add(key)
  return true
}

function checkedRun(heroId: HeroId, seed: number, explore = false, actionTypes?: Set<string>): RunReport {
  const seen = new Set<string>()
  const frozen = new Map<number, RunState>()
  return playRun(heroId, seed, {
    maxActions: MAX_ACTIONS,
    explore,
    before(run, action, index) {
      if (!shouldFreeze(seen, run, action, index)) return
      frozen.set(index, structuredClone(run))
      deepFreeze(run)
    },
    after(prev, next, action, index) {
      actionTypes?.add(action.on === 'run' ? action.action.type : action.move.type)
      const snapshot = frozen.get(index)
      if (snapshot) {
        expect(prev, `état d'entrée modifié (action ${index})`).toStrictEqual(snapshot)
        frozen.delete(index)
      }
      expect(JSON.parse(JSON.stringify(next))).toStrictEqual(next)
      // Toute run réelle, sauvegardée puis relue, est acceptée par « Continuer ».
      expect(isRunState(JSON.parse(JSON.stringify(next))), `sauvegarde refusée (écran ${next.screen})`).toBe(true)
      expect(next.hp).toBeLessThanOrEqual(next.maxHp)
      expect(next.gold).toBeGreaterThanOrEqual(0)
      expect(next.maxEnergy).toBeLessThanOrEqual(RULES.maxEnergyCap)
      if (next.combat) expect(next.combat.turn).toBeLessThanOrEqual(RULES.maxTurns + 1)
    },
  })
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

describe('runs complètes jouées par le bot (vrai contenu, vrai moteur)', () => {
  for (const heroId of HEROES) {
    it(`${heroId} : aucune exception, aucun blocage, états purs et sérialisables`, () => {
      const reports = SEEDS.map((seed) => checkedRun(heroId, seed))
      for (const r of reports) {
        expect(['victory', 'defeat']).toContain(r.result)
        expect(r.actions).toBeLessThan(MAX_ACTIONS)
        expect(r.combats.length).toBeGreaterThan(0)
        for (const c of r.combats) {
          expect(c.timeout, `${heroId} graine ${r.seed} : combat trop long (${c.enemies.join(', ')})`).toBe(false)
          expect(c.turns).toBeLessThanOrEqual(RULES.maxTurns)
        }
        const uids = r.run.deck.map((c) => c.uid)
        expect(new Set(uids).size).toBe(uids.length)
        expect(r.run.deck.every((c) => !c.temporary)).toBe(true)
      }
      const combats = reports.flatMap((r) => r.combats)
      const lines = reports.map(
        (r) =>
          `  graine ${r.seed} : ${r.result === 'victory' ? 'victoire' : 'défaite'}, acte ${r.act} étage ${r.floor}, ` +
          `niveau ${r.level}, ${r.combats.length} combats, ${avg(r.combats.map((c) => c.turns)).toFixed(1)} tours/combat`,
      )
      console.log(
        `${heroId} : ${reports.filter((r) => r.result === 'victory').length}/${reports.length} victoires, ` +
          `${avg(combats.map((c) => c.turns)).toFixed(1)} tours par combat en moyenne\n${lines.join('\n')}`,
      )
    }, 60_000)
  }

  it('explorateur : choix aléatoires (achats, retraits, forges, tous les choix) sans blocage', () => {
    const actions = new Set<string>()
    for (const heroId of HEROES) {
      // Dix graines : le jeu aléatoire meurt tôt contre le contenu rééquilibré et visite rarement un marchand avec assez d'or.
      for (const seed of [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
        // Le garde-fou de durée peut servir ici (jeu aléatoire) : le hook `after` vérifie seulement qu'il tient.
        expect(['victory', 'defeat']).toContain(checkedRun(heroId, seed, true, actions).result)
      }
    }
    // Le retrait payé et l'annulation demandent de l'or chez un marchand, rare au hasard : sur le marchand de la
    // vraie carte, avec 999 or, retrait annulé, retrait choisi au hasard, puis achats au hasard jusqu'à la sortie.
    for (const heroId of HEROES) {
      const start = newRun(heroId, 1)
      const shop = start.map.nodes.find((n) => n.kind === 'marchand')!
      const parent = start.map.nodes.find((n) => n.next.includes(shop.id))!
      let run = runReducer({ ...start, gold: 999, nodeId: parent.id, visited: [parent.id] }, { type: 'selectNode', nodeId: shop.id })
      const rng = { rngState: seedState(1) }
      const script: RunAction[] = [{ type: 'shopRemoveCard' }, { type: 'cancelCardSelect' }, { type: 'shopRemoveCard' }]
      for (let i = 0; i < 30 && (run.screen === 'shop' || run.screen === 'cardSelect'); i++) {
        const action = script[i] ?? randomRunAction(run, rng)
        run = applyAction(run, { on: 'run', action })
        actions.add(action.type)
      }
      expect(run.screen).toBe('map')
    }
    // Le hasard doit au moins avoir visité ces actions, sinon le test ne couvre pas ce qu'il prétend.
    for (const type of ['shopBuyCard', 'shopRemoveCard', 'selectCard', 'cancelCardSelect', 'eventChoice', 'rest', 'takeTreasure']) {
      expect(actions, type).toContain(type)
    }
  }, 60_000)

  it('est déterministe : même héros, même graine, même run', () => {
    const a = playRun('sentinelle', 7)
    const b = playRun('sentinelle', 7)
    expect(b.run).toStrictEqual(a.run)
    expect(b.actions).toBe(a.actions)
  })
})

describe('intentions affichées (vrai contenu)', () => {
  it('les coups, altérations et soins annoncés égalent ceux de l’action (armure comprise)', () => {
    const checked = { damage: 0, statuses: 0, heal: 0, decided: 0 }
    const wrong: string[] = []
    /** Altérations du joueur après l'action, d'après l'annonce et les coups non esquivés. */
    const expectedStatuses = (before: Statuses, preview: IntentPreview, landed: number): Statuses => {
      const out: Statuses = { ...before }
      for (const st of preview.statuses ?? []) {
        if (!st.onPlayer) continue
        const added = st.perHit !== undefined ? st.perHit * landed : st.stacks
        out[st.status] = Math.min(statusCap(st.status), (out[st.status] ?? 0) + added)
        if (!out[st.status]) delete out[st.status]
      }
      return out
    }
    /** Phase ennemie pas à pas : intention lue au moment de finir le tour, puis juste avant l'action de chaque ennemi. */
    const enemyPhase = (state: CombatState): CombatState => {
      const decided = new Map(livingEnemies(state).map((e) => [e.uid, previewIntent(state, e.uid)]))
      let s = endPlayerTurn(state).state
      const living = livingEnemies(s).length
      for (const uid of s.phase === 'enemy' ? enemyActionOrder(s) : []) {
        if (s.phase !== 'enemy') break
        const preview = previewIntent(s, uid)
        const step = resolveEnemyTurn(s, uid)
        const at = step.events.findIndex((e) => e.t === 'move' && e.uid === uid)
        const move = step.events[at]
        const after = step.events.slice(at)
        const hits = after.flatMap((e) => (e.t === 'hit' && e.source === uid && e.target === 'player' && e.kind === 'attack' ? [e] : []))
        const landed = hits.filter((h) => !h.dodged)
        // L'ennemi joue toujours le coup annoncé, même si le Poison le fait changer de phase au début de son tour.
        if (preview && move?.t === 'move' && move.moveId !== preview.moveId) wrong.push(`${uid} : ${preview.moveId} annoncé, ${move.moveId} joué`)
        if (preview && move?.t === 'move' && move.moveId === preview.moveId) {
          const name = `${uid} ${preview.moveId}`
          for (const h of landed) {
            checked.damage++
            if (h.amount + h.blocked !== preview.damage) wrong.push(`${name} : ${preview.damage} ≠ ${h.amount + h.blocked}`)
          }
          // Annonce vue au moment de décider : juste aussi, sauf si un allié est mort ou arrivé entre-temps.
          const early = decided.get(uid)
          if (early && livingEnemies(s).length === living && early.damage !== preview.damage) {
            wrong.push(`${name} : ${early.damage} annoncé en fin de tour, ${preview.damage} avant l'action`)
          } else if (early) checked.decided++
          if (step.state.player.hp > 0 && step.state.phase !== 'won') {
            const want = expectedStatuses(s.player.statuses, preview, landed.length)
            const got = { ...step.state.player.statuses }
            delete want.esquive
            delete got.esquive
            if (JSON.stringify(Object.entries(want).sort()) !== JSON.stringify(Object.entries(got).sort())) {
              wrong.push(`${name} : altérations ${JSON.stringify(want)} annoncées, ${JSON.stringify(got)} posées`)
            } else if (preview.statuses?.some((st) => st.onPlayer)) checked.statuses++
          }
          const heals = after.flatMap((e) => (e.t === 'heal' && e.target === uid ? [e] : []))
          const healed = heals.reduce((n, e) => n + e.amount, 0)
          const want = (preview.heal ?? 0) + (landed.some((h) => h.amount > 0) ? (preview.lifesteal ?? 0) : 0)
          // Le soin réel s'arrête aux PV max ; pas de vol de vie sur le coup qui tue le joueur.
          const self = step.state.enemies.find((x) => x.uid === uid)
          const capped = !self?.alive || self.hp === self.maxHp || step.state.phase === 'lost'
          if (healed !== want && !(capped && healed < want)) wrong.push(`${name} : soin ${want} annoncé, ${healed} reçu`)
          else if (want > 0) checked.heal++
        }
        s = step.state
      }
      return s.phase === 'enemy' ? startPlayerTurn(s).state : s
    }
    for (const heroId of HEROES) {
      for (const seed of [21, 22, 23, 24, 25, 26]) {
        let run = newRun(heroId, seed)
        for (let i = 0; i < MAX_ACTIONS && run.screen !== 'victory' && run.screen !== 'defeat'; i++) {
          const action = chooseAction(run)
          run =
            action.on === 'combat' && action.move.type === 'end'
              ? applyAction(run, { on: 'run', action: { type: 'combatUpdate', combat: enemyPhase(run.combat!) } })
              : applyAction(run, action)
        }
      }
    }
    expect(wrong).toEqual([])
    expect(checked.damage).toBeGreaterThan(300)
    expect(checked.decided).toBeGreaterThan(200)
    expect(checked.statuses).toBeGreaterThan(10)
    expect(checked.heal).toBeGreaterThan(3)
  }, 60_000)

  it('Souverain : « Ordre royal » compte dans l’annonce des gardes qui agissent après lui', () => {
    const deck = Array.from({ length: 10 }, (_, i) => ({ uid: `d${i + 1}`, defId: 'bouclier', upgraded: false }))
    let s = createCombat({ seed: 5, heroId: 'sentinelle', hp: 80, maxHp: 80, maxEnergy: 3, deck, sources: [], enemies: ['souverain', 'garde-damne'], kind: 'boss' }).state
    s = structuredClone(s)
    s.enemies[0].phase = 0
    s.enemies[0].intent = 'ordre'
    s.enemies[1].intent = 'hallebarde'
    expect(previewIntent(s, 'e2')?.damage).toBe(8)
    const acted = resolveEnemyTurn(endPlayerTurn(s).state, 'e1').state
    expect(previewIntent(acted, 'e2')?.damage).toBe(8)
    const hit = resolveEnemyTurn(acted, 'e2').events.find((e) => e.t === 'hit' && e.source === 'e2')
    expect(hit?.t === 'hit' && hit.amount + hit.blocked).toBe(8)
  })
})

describe('texte des cartes en combat (vrai contenu)', () => {
  it('pour chaque carte sur cible unique (et sa forge), les dégâts affichés égalent le premier coup réel de chaque effet', () => {
    // Passif de la Traqueuse (+3 contre une cible marquée) : la Marque posée par la carte elle-même doit compter.
    const oeil = { id: 'hero', name: 'Œil', origin: 'hero' as const, modifiers: CONTENT.heroes.traqueuse.passive.modifiers ?? [], triggers: [] }
    let checked = 0
    for (const def of Object.values(CONTENT.cards)) {
      for (const upgraded of [false, true]) {
        const inst = { uid: 'c1', defId: def.id, upgraded }
        const card = resolveCard(inst)
        const damages = card.effects.filter((e) => e.kind === 'damage')
        const single = damages.length > 0 && damages.every((e) => e.target === 'target')
        if (!single || card.unplayable || card.effects.some((e) => e.kind === 'elementProc')) continue
        for (const block of [0, 6]) {
          const start = createCombat({ seed: 1, heroId: 'traqueuse', hp: 80, maxHp: 80, maxEnergy: 3, deck: [inst], sources: [oeil], enemies: ['golem'], kind: 'combat' }).state
          const s = structuredClone(start)
          Object.assign(s.enemies[0], { hp: 999, maxHp: 999, block })
          s.energy = 10
          // Lignes de dégâts, sans l'icône de tête : le premier morceau est le chiffre.
          const shown = describeCard(card, { state: s, targetUid: 'e1' })
            .filter((l) => l.some((p) => p.t === ' dégâts'))
            .map((l) => l.filter((p) => p.tone !== 'icon'))
          const hits = playCard(s, 'c1', 'e1').events.flatMap((e) => (e.t === 'hit' && e.source === 'player' && e.kind === 'attack' ? [e] : []))
          let at = 0
          damages.forEach((e, i) => {
            expect(Number(shown[i][0].t), `${card.name}${upgraded ? '+' : ''}, effet ${i + 1}, armure ${block}`).toBe(hits[at].amount + hits[at].blocked)
            at += e.hits ?? 1
            checked++
          })
        }
      }
    }
    expect(checked).toBeGreaterThan(40)
  })
})

describe('lieux (vrai contenu)', () => {
  it('Cimetière maudit : un seul Squelette se relève, une fois par combat, même au dernier ennemi', () => {
    const deck = Array.from({ length: 10 }, (_, i) => ({ uid: `d${i + 1}`, defId: 'epee', upgraded: false }))
    const setup = (enemies: string[]) =>
      createCombat({ seed: 3, heroId: 'sentinelle', hp: 80, maxHp: 80, maxEnergy: 3, deck, sources: [], enemies, placeId: 'cimetiere', kind: 'combat' })
        .state
    const start = setup(['rat', 'rat'])
    const kill = (state: CombatState, uid: string): CombatState => {
      const weak = structuredClone(state)
      const e = weak.enemies.find((x) => x.uid === uid)!
      e.hp = 1
      e.block = 0
      return playCard(weak, weak.hand[0].uid, uid).state
    }
    const first = kill(start, 'e1')
    expect(first.enemies.map((e) => e.defId)).toEqual(['rat', 'rat', 'squelette-invoque'])
    expect(livingEnemies(first).map((e) => e.uid)).toEqual(['e2', 'e3'])
    const second = kill(first, 'e2')
    expect(second.enemies).toHaveLength(3)
    expect(second.phase).toBe('player')

    const last = kill(setup(['rat']), 'e1')
    expect(last.phase).toBe('player')
    expect(livingEnemies(last).map((e) => e.defId)).toEqual(['squelette-invoque'])

    // Un chef ne se relève pas : sa mort emporte ses invocations et gagne le combat (Hydre, Souverain, Reine).
    for (const enemies of [['tete-feu', 'hydre', 'tete-glace', 'tete-venin'], ['souverain'], ['reine-araignee']]) {
      const s = setup(enemies)
      const leader = s.enemies.find((e) => e.leader)!
      const won = kill(s, leader.uid)
      expect(won.phase, enemies.join(', ')).toBe('won')
      expect(won.enemies.some((e) => e.defId === 'squelette-invoque')).toBe(false)
    }
  })

  it('Citadelle damnée : +1 dégât par coup pour tous les ennemis, invocations comprises, annoncé par l’intention', () => {
    const deck = Array.from({ length: 10 }, (_, i) => ({ uid: `d${i + 1}`, defId: 'bouclier', upgraded: false }))
    const at = (placeId?: string) =>
      createCombat({ seed: 3, heroId: 'sentinelle', hp: 80, maxHp: 80, maxEnergy: 3, deck, sources: [], enemies: ['reine-araignee'], kind: 'elite', ...(placeId ? { placeId } : {}) }).state
    const plain = structuredClone(at())
    const citadel = structuredClone(at('citadelle'))
    for (const s of [plain, citadel]) {
      s.enemies.push(structuredClone({ ...s.enemies[0], uid: 'e2', defId: 'araignon', tier: 'invocation' as const, leader: false, phase: -1, intent: 'piqure' }))
    }
    for (const uid of ['e1', 'e2']) {
      const base = previewIntent(plain, uid)?.damage
      if (base === undefined) continue
      expect(previewIntent(citadel, uid)?.damage, uid).toBe(base + 1)
    }
    expect(previewIntent(citadel, 'e2')?.damage).toBe((previewIntent(plain, 'e2')?.damage ?? 0) + 1)
  })
})
