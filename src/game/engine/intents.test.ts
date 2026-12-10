import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { rand, randInt, seedState } from '../rng'
import { FIXTURE } from './__fixtures__/content'
import { edit, enemy, give, hitsOf, patch, setStatuses, source, start, withSources } from './__fixtures__/helpers'
import { endPlayerTurn, endTurn, enemyActionOrder, playCard, previewIntent, resolveEnemyTurn, startPlayerTurn } from './index'
import type { CombatState, Modifier, StatusId } from '../types'

beforeAll(() => setContent(FIXTURE))

/** Intentions successives d'un ennemi sur n tours (le joueur ne fait rien). */
function intents(state: CombatState, n: number, uid = 'e1'): (string | null)[] {
  const out: (string | null)[] = []
  let s = state
  for (let i = 0; i < n; i++) {
    out.push(enemy(s, uid).intent)
    s = endTurn(edit(s, (x) => (x.player.hp = x.player.maxHp))).state
  }
  return out
}

describe('choix de l’intention', () => {
  it('cycle : ordre des coups par défaut, en boucle', () => {
    expect(intents(start({ enemies: ['brute'] }), 5)).toEqual(['coup', 'double', 'coup', 'double', 'coup'])
  })

  it('cycle : ordre imposé', () => {
    expect(intents(start({ enemies: ['cycliste'] }), 5)).toEqual(['b', 'a', 'c', 'b', 'a'])
  })

  it('firstMove : premier coup imposé, le cycle reprend après lui', () => {
    expect(intents(start({ enemies: ['ouvreur'] }), 5)).toEqual(['b', 'c', 'a', 'b', 'c'])
  })

  it('randomStart : départ aléatoire, puis le cycle', () => {
    const starts = new Set<string | null>()
    for (let seed = 0; seed < 30; seed++) {
      const seq = intents(start({ enemies: ['hasard'], seed }), 4)
      starts.add(seq[0])
      const order = ['a', 'b', 'c']
      const i = order.indexOf(seq[0] ?? '')
      expect(seq).toEqual([0, 1, 2, 3].map((k) => order[(i + k) % 3]))
    }
    expect(starts.size).toBe(3)
  })

  it('random : tirage pondéré, jamais plus de maxRepeat fois de suite', () => {
    for (let seed = 0; seed < 10; seed++) {
      const seq = intents(start({ enemies: ['obstine'], seed }), 30)
      const text = seq.join(',')
      expect(text).not.toContain('lourd,lourd,lourd')
      // Le poids 100 contre 1 domine : « lourd » deux fois sur trois au moins.
      expect(seq.filter((m) => m === 'lourd').length).toBeGreaterThanOrEqual(19)
    }
  })

  it('random : maxRepeat par défaut 2', () => {
    setContent({
      ...FIXTURE,
      enemies: { ...FIXTURE.enemies, obstine: { ...FIXTURE.enemies.obstine, pattern: { type: 'random' } } },
    })
    const seq = intents(start({ enemies: ['obstine'] }), 30).join(',')
    expect(seq).not.toContain('lourd,lourd,lourd')
    expect(seq).toContain('lourd,lourd')
    setContent(FIXTURE)
  })

  it('invocation : l’invoqué choisit aussitôt son intention, plafond RULES.maxEnemies', () => {
    let s = endPlayerTurn(start({ enemies: ['chef'] })).state
    const r = resolveEnemyTurn(s, 'e1')
    expect(r.state.enemies).toHaveLength(2)
    expect(enemy(r.state, 'e2')).toMatchObject({ defId: 'serviteur', tier: 'invocation', hp: 6, intent: 'griffe', alive: true })
    const summonAt = r.events.findIndex((e) => e.t === 'summon')
    expect(r.events[summonAt]).toEqual({ t: 'summon', uid: 'e2', defId: 'serviteur' })
    expect(r.events[summonAt + 1]).toEqual({ t: 'intent', uid: 'e2', moveId: 'griffe' })
    // Plateau plein : l'invocation ne fait rien.
    s = endPlayerTurn(start({ enemies: ['chef', 'mannequin', 'mannequin', 'mannequin', 'mannequin'] })).state
    const full = resolveEnemyTurn(s, 'e1')
    expect(full.state.enemies).toHaveLength(RULES.maxEnemies)
    expect(full.events.filter((e) => e.t === 'summon')).toHaveLength(0)
  })

  it('un ennemi invoqué pendant la phase ennemie n’agit pas avant la phase suivante', () => {
    const s = start({ enemies: ['chef'] })
    const r = endTurn(s)
    expect(r.events.filter((e) => e.t === 'enemyTurn')).toEqual([{ t: 'enemyTurn', uid: 'e1' }])
    expect(enemyActionOrder(endPlayerTurn(r.state).state)).toEqual(['e1', 'e2'])
  })

  it('un coup qui ne fait qu’invoquer est écarté quand le plateau est plein', () => {
    let s = start({ enemies: ['mannequin', 'mannequin', 'mannequin', 'mannequin', 'chef'] })
    // Le chef choisit « appel » en premier... mais le plateau est déjà plein.
    expect(enemy(s, 'e5').intent).toBe('taille')
    s = start({ enemies: ['chef', 'mannequin', 'mannequin', 'mannequin'] })
    expect(enemy(s).intent).toBe('appel')
    s = endTurn(s).state
    // 5 ennemis : « appel » est sauté, le cycle continue.
    expect(s.enemies.filter((e) => e.alive)).toHaveLength(5)
    expect(enemy(s).intent).toBe('taille')
    s = endTurn(edit(s, (x) => (x.player.hp = 70))).state
    expect(enemy(s).intent).toBe('taille')
  })
})

describe('chef et phases', () => {
  it('la mort d’un chef tue aussitôt les invocations, puis victoire', () => {
    let s = start({ enemies: ['chef', 'serviteur', 'serviteur'] })
    s = patch(s, 'e1', { hp: 3 })
    const [s2, uid] = give(s, 'frappe')
    const r = playCard(s2, uid, 'e1')
    expect(r.events.filter((e) => e.t === 'death').map((e) => (e.t === 'death' ? e.uid : ''))).toEqual(['e1', 'e2', 'e3'])
    expect(r.state.enemies.every((e) => !e.alive && e.hp === 0)).toBe(true)
    expect(r.state.phase).toBe('won')
    expect(r.events.at(-1)).toEqual({ t: 'won' })
  })

  it('la mort d’un chef n’emporte pas les ennemis qui ne sont pas des invocations', () => {
    const s = patch(start({ enemies: ['chef', 'serviteur', 'mannequin'] }), 'e1', { hp: 3 })
    const [s2, uid] = give(s, 'frappe')
    const r = playCard(s2, uid, 'e1')
    expect(r.state.phase).toBe('player')
    expect(enemy(r.state, 'e3').alive).toBe(true)
  })

  it('phase : onEnter, curseur à 0, nouvelle intention (phaseChange puis intent)', () => {
    const s = patch(start({ enemies: ['colosse'] }), 'e1', { hp: 56 })
    const [s2, uid] = give(s, 'frappe')
    const r = playCard(s2, uid, 'e1')
    const e = enemy(r.state)
    expect(e.phase).toBe(0)
    expect(e.block).toBe(10)
    expect(e.intent).toBe('fureur')
    const types = r.events.map((x) => x.t)
    expect(types.slice(types.indexOf('phaseChange'))).toEqual(['phaseChange', 'block', 'intent', 'discard'])
    // Le cycle de la phase suit.
    expect(intents(r.state, 3)).toEqual(['fureur', 'repos', 'fureur'])
  })

  it('phase : la plus avancée atteinte d’un coup', () => {
    const s = patch(start({ enemies: ['colosse'] }), 'e1', { hp: 21 })
    const [s2, uid] = give(s, 'enorme')
    const r = playCard(s2, uid, 'e1')
    expect(r.events.filter((e) => e.t === 'phaseChange')).toEqual([{ t: 'phaseChange', uid: 'e1', phase: 1 }])
    expect(enemy(r.state).intent).toBe('agonie')
    expect(enemy(r.state).block).toBe(0)
  })

  it('phase atteinte pendant la phase ennemie : l’action annoncée est jouée, la phase prend effet avant le tour du joueur', () => {
    // Les Épines du joueur font passer le colosse sous 50 % pendant son attaque.
    const s = setStatuses(patch(start({ enemies: ['colosse'] }), 'e1', { hp: 52 }), 'player', { epines: 3 })
    const r = resolveEnemyTurn(endPlayerTurn(s).state, 'e1')
    expect(enemy(r.state).hp).toBe(49)
    expect(enemy(r.state).phase).toBe(-1)
    expect(enemy(r.state).intent).toBe('poing')
    const next = startPlayerTurn(r.state)
    expect(enemy(next.state).phase).toBe(0)
    expect(enemy(next.state).intent).toBe('fureur')
    const types = next.events.map((x) => x.t)
    expect(types.indexOf('phaseChange')).toBeLessThan(types.indexOf('turnStart'))
    expect(Object.keys(next.state.counters).some((k) => k.startsWith('phase:'))).toBe(false)
  })

  it('le Poison qui fait changer de phase au début de son tour ne change pas le coup annoncé', () => {
    const s = setStatuses(patch(start({ enemies: ['colosse'] }), 'e1', { hp: 53 }), 'e1', { poison: 4 })
    expect(previewIntent(s, 'e1')).toMatchObject({ moveId: 'poing', damage: 10 })
    const r = endTurn(s)
    const move = r.events.find((e) => e.t === 'move')
    expect(move).toMatchObject({ moveId: 'poing' })
    expect(hitsOf(r.events, { source: 'e1', target: 'player', kind: 'attack' }).map((h) => h.amount)).toEqual([10])
    expect(enemy(r.state)).toMatchObject({ phase: 0, block: 10, intent: 'fureur' })
    expect(r.state.phase).toBe('player')
  })
})

describe('plafond des invocations', () => {
  it('au plus RULES.maxSummons invocations vivantes : l’invocation est sautée, l’aperçu le dit', () => {
    expect(RULES.maxSummons).toBeLessThan(RULES.maxEnemies)
    const full = start({ enemies: ['chef', ...Array(RULES.maxSummons).fill('serviteur')] })
    expect(enemy(full).intent).toBe('taille')
    const room = start({ enemies: ['chef', ...Array(RULES.maxSummons - 1).fill('serviteur')] })
    expect(previewIntent(room, 'e1')).toMatchObject({ icons: ['invocation'], summon: 1 })
    const r = endTurn(edit(room, (x) => (x.player.hp = 70)))
    expect(r.state.enemies.filter((e) => e.alive && e.tier === 'invocation')).toHaveLength(RULES.maxSummons)
    // Plafond atteint : le cycle saute l'appel.
    expect(enemy(r.state).intent).toBe('taille')
    const again = endTurn(edit(r.state, (x) => (x.player.hp = 70)))
    expect(again.events.filter((e) => e.t === 'summon')).toHaveLength(0)
    expect(enemy(again.state).intent).toBe('taille')
  })
})

describe('intention affichée', () => {
  it('icônes déduites, nombre de coups, armure, soin, altérations', () => {
    let s = start({ enemies: ['brute'] })
    expect(previewIntent(s, 'e1')).toEqual({ moveId: 'coup', name: 'Coup', icons: ['attaque'], damage: 6, hits: 1 })
    s = endTurn(s).state
    expect(previewIntent(s, 'e1')).toMatchObject({ moveId: 'double', damage: 3, hits: 2 })
    s = start({ enemies: ['sorcier'], placeId: 'sanctuaire' })
    expect(previewIntent(s, 'e1')).toEqual({
      moveId: 'malefice',
      name: 'Maléfice',
      icons: ['malediction', 'renfort', 'soin', 'defense'],
      block: 6,
      heal: 6,
      statuses: [
        { status: 'gel', stacks: 2, onPlayer: true },
        { status: 'force', stacks: 1, onPlayer: false },
      ],
    })
    s = endTurn(s).state
    expect(previewIntent(s, 'e1')?.icons).toEqual(['vol'])
    s = endTurn(s).state
    expect(previewIntent(s, 'e1')?.icons).toEqual(['mystere'])
    expect(previewIntent(start({ enemies: ['mannequin'] }), 'e1')?.icons).toEqual(['mystere'])
    expect(previewIntent(start({ enemies: ['chef'] }), 'e1')).toMatchObject({ icons: ['invocation'], summon: 1 })
  })

  it('valeurs effectives : Force, Gel, Marque du joueur, lieu, armure du joueur (bonusVsBlock)', () => {
    let s = start({ enemies: ['brute'] })
    s = setStatuses(s, 'e1', { force: 3, gel: 1 })
    s = setStatuses(s, 'player', { marque: 2 })
    s = withSources(s, source('lieu', { modifiers: [{ kind: 'damageBonus', amount: 1, side: 'enemies' }] }))
    expect(previewIntent(s, 'e1')?.damage).toBe(11)
    setContent({
      ...FIXTURE,
      enemies: {
        ...FIXTURE.enemies,
        brute: { ...FIXTURE.enemies.brute, moves: [{ id: 'coup', name: 'Coup', effects: [{ kind: 'damage', amount: 2, bonusVsBlock: 4, target: 'target' }] }] },
      },
    })
    expect(previewIntent(start({ enemies: ['brute'] }), 'e1')?.damage).toBe(2)
    expect(previewIntent(patch(start({ enemies: ['brute'] }), 'player', { block: 1 }), 'e1')?.damage).toBe(6)
    setContent(FIXTURE)
  })

  it('altération à l’impact (par coup, total) et vol de vie annoncés, bonus du lieu compris', () => {
    const bite = { kind: 'damage' as const, amount: 5, hits: 2, target: 'target' as const, lifesteal: 4, onHit: { status: 'brulure' as const, stacks: 3 } }
    setContent({
      ...FIXTURE,
      enemies: { ...FIXTURE.enemies, brute: { ...FIXTURE.enemies.brute, moves: [{ id: 'coup', name: 'Coup', effects: [bite] }] } },
    })
    let s = start({ enemies: ['brute'] })
    s = withSources(s, source('lieu', { modifiers: [{ kind: 'statusBonus', status: 'brulure', amount: 1, side: 'all' }, { kind: 'healPct', pct: 50, side: 'all' }] }))
    expect(previewIntent(s, 'e1')).toEqual({
      moveId: 'coup',
      name: 'Coup',
      icons: ['attaque', 'malediction', 'soin'],
      damage: 5,
      hits: 2,
      lifesteal: 6,
      statuses: [{ status: 'brulure', stacks: 8, onPlayer: true, perHit: 4 }],
    })
    const r = resolveEnemyTurn(endPlayerTurn(patch(s, 'e1', { hp: 10 })).state, 'e1')
    expect(r.state.player.statuses.brulure).toBe(8)
    expect(r.events).toContainEqual(expect.objectContaining({ t: 'heal', target: 'e1', amount: 6 }))
    setContent(FIXTURE)
  })

  it('compte la Force que donne un allié qui agit avant et n’a pas encore agi (Ordre royal)', () => {
    const order = { kind: 'status' as const, status: 'force' as const, stacks: 2, target: 'allAllies' as const }
    setContent({
      ...FIXTURE,
      enemies: { ...FIXTURE.enemies, cycliste: { ...FIXTURE.enemies.cycliste, moves: [{ id: 'b', name: 'Ordre', effects: [order] }] } },
    })
    // e1 (cycliste) agit avant e2 (brute) : +2 pour e2. e3 (brute) aussi. Un allié qui agit après ne compte pas.
    const s = start({ enemies: ['brute', 'cycliste', 'brute'] })
    expect(previewIntent(s, 'e1')?.damage).toBe(6)
    expect(previewIntent(s, 'e3')?.damage).toBe(8)
    // Phase ennemie : e2 n'a pas encore agi, l'annonce reste à 8 ; après son action, la Force est sur e3.
    const enemyPhase = endPlayerTurn(s).state
    expect(previewIntent(enemyPhase, 'e3')?.damage).toBe(8)
    const acted = resolveEnemyTurn(resolveEnemyTurn(enemyPhase, 'e1').state, 'e2').state
    expect(acted.enemies[2].statuses.force).toBe(2)
    expect(previewIntent(acted, 'e3')?.damage).toBe(8)
    expect(hitsOf(resolveEnemyTurn(acted, 'e3').events, { source: 'e3', target: 'player', kind: 'attack' })[0]?.amount).toBe(8)
    setContent(FIXTURE)
  })

  it('null si l’ennemi est mort, absent ou sans intention', () => {
    const s = start({ enemies: ['brute'] })
    expect(previewIntent(patch(s, 'e1', { hp: 0 }), 'e1')).toBeNull()
    expect(previewIntent(s, 'e9')).toBeNull()
    expect(previewIntent(edit(s, (x) => (x.enemies[0].intent = null)), 'e1')).toBeNull()
  })

  it('propriété : dégâts affichés = PV réellement perdus (joueur sans armure ni Esquive)', () => {
    const pool = ['brute', 'givreux', 'meute', 'cuirasse', 'chef', 'colosse']
    const statuses: StatusId[] = ['force', 'gel', 'marque']
    let checked = 0
    for (let seed = 0; seed < 300; seed++) {
      const g = { rngState: seedState(seed * 7919 + 1) }
      const enemies = Array.from({ length: randInt(g, 1, 4) }, () => pool[randInt(g, 0, pool.length - 1)])
      let s = start({ enemies, seed, hp: 2000, maxHp: 2000 })
      // Quelques tours pour varier les intentions et les phases.
      const turns = randInt(g, 0, 3)
      for (let t = 0; t < turns && s.phase === 'player'; t++) s = endTurn(edit(s, (x) => (x.player.hp = 2000))).state
      if (s.phase !== 'player') continue
      const modifiers: Modifier[] = []
      if (rand(g) < 0.5) modifiers.push({ kind: 'damageBonus', amount: randInt(g, 1, 4), side: rand(g) < 0.5 ? 'enemies' : 'all' })
      if (rand(g) < 0.4) modifiers.push({ kind: 'damageBonus', amount: 3, side: 'enemies', element: 'glace' })
      if (rand(g) < 0.4) modifiers.push({ kind: 'damageBonus', amount: 2, side: 'enemies', vsStatus: 'marque' })
      if (rand(g) < 0.4) modifiers.push({ kind: 'damageBonus', amount: 5, side: 'enemies', whenSelfHpBelowPct: 60 })
      if (rand(g) < 0.4) modifiers.push({ kind: 'damageBonus', amount: 4, side: 'enemies', vsTargetHpBelowPct: 50 })
      if (rand(g) < 0.3) modifiers.push({ kind: 'damageBonus', amount: 9 })
      if (rand(g) < 0.3) modifiers.push({ kind: 'critChance', pct: 25 })
      s = withSources(s, source('p', { modifiers }))
      s = edit(s, (x) => {
        // Loin du seuil de 50 % : un seuil franchi au milieu d'une attaque changerait les coups suivants.
        x.player.hp = rand(g) < 0.5 ? randInt(g, 300, 900) : randInt(g, 1400, 2000)
        x.player.statuses = {}
        if (rand(g) < 0.5) x.player.statuses.marque = randInt(g, 1, 4)
        for (const e of x.enemies) {
          if (!e.alive) continue
          e.hp = randInt(g, 1, e.maxHp)
          for (const st of statuses) if (st !== 'marque' && rand(g) < 0.4) e.statuses[st] = randInt(g, 1, 5)
        }
      })
      s = endPlayerTurn(s).state
      if (s.phase !== 'enemy') continue
      s = edit(s, (x) => {
        x.player.block = 0
        delete x.player.statuses.esquive
        delete x.player.statuses.epines
        delete x.player.statuses.saignement
      })
      for (const uid of enemyActionOrder(s)) {
        if (s.phase !== 'enemy') break
        const preview = previewIntent(s, uid)
        const before = s.player.hp
        const r = resolveEnemyTurn(s, uid)
        const hits = hitsOf(r.events, { source: uid, target: 'player', kind: 'attack' })
        if (preview?.damage !== undefined) {
          expect(hits.map((h) => h.amount)).toEqual(Array(preview.hits).fill(preview.damage))
          expect(before - r.state.player.hp).toBe(preview.damage * (preview.hits ?? 1))
          checked++
        } else {
          expect(hits).toHaveLength(0)
        }
        s = r.state
      }
    }
    expect(checked).toBeGreaterThan(200)
  })
})

describe('après la fin du combat', () => {
  it('aucune action n’a d’effet', () => {
    const won = edit(start({ enemies: ['brute'] }), (x) => (x.phase = 'won'))
    const [s, uid] = give(won, 'frappe')
    for (const r of [playCard(s, uid, 'e1'), endTurn(s), endPlayerTurn(s), resolveEnemyTurn(s, 'e1'), startPlayerTurn(s)]) {
      expect(r.state).toBe(s)
      expect(r.events).toEqual([])
    }
  })
})
