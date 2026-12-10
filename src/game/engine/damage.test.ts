import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { setContent } from '../content'
import { seedState } from '../rng'
import { FIXTURE } from './__fixtures__/content'
import {
  edit,
  enemy,
  eventTypes,
  give,
  hitsOf,
  patch,
  setStatuses,
  source,
  start,
  withSources,
} from './__fixtures__/helpers'
import { playCard, resolveEnemyTurn, endPlayerTurn, endTurn } from './index'
import type { CombatState, Modifier } from '../types'

beforeAll(() => setContent(FIXTURE))

/** Joue une carte donnée sur e1 et renvoie l'étape. */
function play(state: CombatState, defId: string, target: string | undefined = 'e1') {
  const [s, uid] = give(state, defId)
  return playCard(s, uid, target)
}

const mods = (...m: Modifier[]) => source('mods', { modifiers: m })

describe('calcul d’un coup : étapes 1 à 8', () => {
  it('1. base : les dégâts de la carte', () => {
    const r = play(start(), 'frappe')
    expect(enemy(r.state).hp).toBe(34)
    const [hit] = hitsOf(r.events)
    expect(hit).toMatchObject({ source: 'player', target: 'e1', amount: 6, blocked: 0, kind: 'attack', element: 'physique' })
  })

  it('2. Force de la source', () => {
    const r = play(setStatuses(start(), 'player', { force: 2 }), 'frappe')
    expect(enemy(r.state).hp).toBe(32)
  })

  it('3. Rage : s’ajoute à chaque coup d’une carte Attaque, puis est retirée', () => {
    const r = play(setStatuses(start(), 'player', { rage: 3 }), 'triple')
    expect(hitsOf(r.events).map((h) => h.amount)).toEqual([5, 5, 5])
    expect(r.state.player.statuses.rage).toBeUndefined()
    expect(r.events).toContainEqual({ t: 'status', target: 'player', status: 'rage', delta: -3, total: 0 })
  })

  it('3. Rage : seule celle d’avant la carte part ; celle qu’une Attaque se pose reste (Coup de bélier)', () => {
    setContent({
      ...FIXTURE,
      cards: {
        ...FIXTURE.cards,
        belier: {
          ...FIXTURE.cards.frappe,
          id: 'belier',
          effects: [
            { kind: 'damage', amount: 6, target: 'target' },
            { kind: 'status', status: 'rage', stacks: 3, target: 'self' },
          ],
        },
      },
    })
    // Rage 4 avant : elle s'ajoute au coup puis part ; la Rage 3 posée par la carte reste pour la prochaine Attaque.
    const r = play(setStatuses(start(), 'player', { rage: 4 }), 'belier')
    expect(hitsOf(r.events)[0].amount).toBe(10)
    expect(r.state.player.statuses.rage).toBe(3)
    expect(r.events).toContainEqual({ t: 'status', target: 'player', status: 'rage', delta: -4, total: 3 })
    // Sans Rage avant : Rage 3 après, son propre coup sans bonus.
    const fresh = play(start(), 'belier')
    expect(hitsOf(fresh.events)[0].amount).toBe(6)
    expect(fresh.state.player.statuses.rage).toBe(3)
    setContent(FIXTURE)
  })

  it('3. Rage : ignorée et conservée par une carte qui n’est pas une Attaque', () => {
    const r = play(setStatuses(start(), 'player', { rage: 3 }), 'coup_garde')
    expect(hitsOf(r.events)[0].amount).toBe(4)
    expect(r.state.player.statuses.rage).toBe(3)
  })

  it('3. Rage gagnée par une Compétence puis consommée par la prochaine Attaque', () => {
    let s = play(start(), 'colere').state
    expect(s.player.statuses.rage).toBe(4)
    s = play(s, 'frappe').state
    expect(enemy(s).hp).toBe(30)
    expect(s.player.statuses.rage).toBeUndefined()
  })

  it('3. Rage : sans effet sur les coups ennemis', () => {
    let s = start({ enemies: ['brute'] })
    s = setStatuses(s, 'e1', { rage: 5 })
    s = endPlayerTurn(s).state
    const r = resolveEnemyTurn(s, 'e1')
    expect(hitsOf(r.events, { target: 'player' })[0].amount).toBe(6)
  })

  it('4. damageBonus : côté joueur par défaut, ignoré pour le côté ennemi', () => {
    const s = withSources(start(), mods({ kind: 'damageBonus', amount: 2 }, { kind: 'damageBonus', amount: 5, side: 'enemies' }))
    expect(enemy(play(s, 'frappe').state).hp).toBe(32)
  })

  it('4. damageBonus : côté « all » pour tous', () => {
    const s = withSources(start(), mods({ kind: 'damageBonus', amount: 1, side: 'all' }))
    expect(enemy(play(s, 'frappe').state).hp).toBe(33)
  })

  it('4. damageBonus : élément du coup', () => {
    const s = withSources(start(), mods({ kind: 'damageBonus', amount: 2, element: 'feu' }))
    expect(hitsOf(play(s, 'tison').events)[0]).toMatchObject({ amount: 5, element: 'feu' })
    expect(hitsOf(play(s, 'frappe').events)[0].amount).toBe(6)
  })

  it('4. damageBonus : vsStatus seulement si la cible porte l’altération', () => {
    const s = withSources(start(), mods({ kind: 'damageBonus', amount: 4, vsStatus: 'poison' }))
    expect(hitsOf(play(s, 'frappe').events)[0].amount).toBe(6)
    expect(hitsOf(play(setStatuses(s, 'e1', { poison: 1 }), 'frappe').events)[0].amount).toBe(10)
  })

  it('4. damageBonus : seuil de PV de la source (à X % ou moins)', () => {
    const s = withSources(start(), mods({ kind: 'damageBonus', amount: 3, whenSelfHpBelowPct: 50 }))
    expect(hitsOf(play(patch(s, 'player', { hp: 41 }), 'frappe').events)[0].amount).toBe(6)
    expect(hitsOf(play(patch(s, 'player', { hp: 40 }), 'frappe').events)[0].amount).toBe(9)
  })

  it('4. damageBonus : seuil de PV de la cible', () => {
    const s = withSources(start(), mods({ kind: 'damageBonus', amount: 3, vsTargetHpBelowPct: 25 }))
    expect(hitsOf(play(patch(s, 'e1', { hp: 11 }), 'frappe').events)[0].amount).toBe(6)
    expect(hitsOf(play(patch(s, 'e1', { hp: 10 }), 'frappe').events)[0].amount).toBe(9)
  })

  it('5. bonusVsBlock seulement si la cible a de l’armure avant le coup', () => {
    expect(hitsOf(play(start(), 'brisegarde').events)[0].amount).toBe(4)
    const r = play(patch(start(), 'e1', { block: 3 }), 'brisegarde')
    expect(hitsOf(r.events)[0]).toMatchObject({ amount: 6, blocked: 3 })
  })

  it('6. scalePerAlly : par allié vivant de la source, hors elle-même', () => {
    let s = start({ enemies: ['meute', 'meute', 'meute'] })
    s = endPlayerTurn(s).state
    expect(hitsOf(resolveEnemyTurn(s, 'e1').events, { target: 'player' })[0].amount).toBe(6)
    s = edit(s, (x) => {
      x.enemies[2].alive = false
      x.enemies[2].hp = 0
    })
    expect(hitsOf(resolveEnemyTurn(s, 'e1').events, { target: 'player' })[0].amount).toBe(4)
  })

  it('7. Marque de la cible', () => {
    expect(enemy(play(setStatuses(start(), 'e1', { marque: 3 }), 'frappe').state).hp).toBe(31)
  })

  it('8. Gel de la source, après tous les bonus, plancher 0', () => {
    expect(hitsOf(play(setStatuses(start(), 'player', { gel: 2 }), 'frappe').events)[0].amount).toBe(4)
    expect(hitsOf(play(setStatuses(start(), 'player', { gel: 10 }), 'frappe').events)[0].amount).toBe(0)
    // 6 + 3 (Marque) − 5 (Gel) = 4 : le plancher porte sur le total, pas sur chaque étape.
    let s = setStatuses(start(), 'player', { gel: 5 })
    s = setStatuses(s, 'e1', { marque: 3 })
    expect(hitsOf(play(s, 'frappe').events)[0].amount).toBe(4)
    // 6 + 2 (Force) − 10 = −2 : plancher 0.
    s = setStatuses(start(), 'player', { gel: 10, force: 2 })
    expect(hitsOf(play(s, 'frappe').events)[0].amount).toBe(0)
  })
})

describe('calcul d’un coup : étapes 9 à 16', () => {
  const critState = (seed: number) =>
    edit(withSources(start(), mods({ kind: 'critChance', pct: 100 })), (s) => {
      s.rngState = seedState(seed)
    })

  it('9. coup double : double après le plancher, chance plafonnée à maxCritPct', () => {
    let crits = 0
    const total = 400
    for (let seed = 0; seed < total; seed++) {
      const [hit] = hitsOf(play(setStatuses(critState(seed), 'player', { force: 1 }), 'frappe').events)
      if (hit.crit) {
        crits++
        expect(hit.amount).toBe(14)
      } else {
        expect(hit.amount).toBe(7)
      }
    }
    // Plafond 25 % malgré 100 % demandés.
    expect(crits / total).toBeGreaterThan(0.15)
    expect(crits / total).toBeLessThan(0.35)
  })

  it('9. coup double : même graine, même résultat ; aucun tirage sans chance', () => {
    const [s42, uid] = give(critState(42), 'triple')
    const a = playCard(s42, uid, 'e1')
    const b = playCard(s42, uid, 'e1')
    expect(a.events).toEqual(b.events)
    const s = start()
    expect(play(s, 'frappe').state.rngState).toBe(s.rngState)
  })

  it('9. coup double : jamais pour un ennemi', () => {
    let s = withSources(start({ enemies: ['brute'] }), mods({ kind: 'critChance', pct: 100 }))
    s = endPlayerTurn(s).state
    for (let seed = 0; seed < 50; seed++) {
      const r = resolveEnemyTurn(edit(s, (x) => (x.rngState = seedState(seed))), 'e1')
      expect(hitsOf(r.events, { target: 'player' })[0]).toMatchObject({ crit: false, amount: 6 })
    }
  })

  it('10. Esquive : une charge par coup, le coup est entièrement annulé', () => {
    const r = play(setStatuses(start(), 'e1', { esquive: 2 }), 'triple')
    expect(hitsOf(r.events).map((h) => [h.dodged, h.amount])).toEqual([
      [true, 0],
      [true, 0],
      [false, 2],
    ])
    expect(enemy(r.state).hp).toBe(38)
    expect(enemy(r.state).statuses.esquive).toBeUndefined()
  })

  it('10. Esquive : annule aussi Saignement, onHit et Épines', () => {
    let s = setStatuses(start(), 'e1', { esquive: 1, saignement: 3, epines: 4 })
    const r = play(s, 'tison')
    expect(hitsOf(r.events)).toHaveLength(1)
    expect(hitsOf(r.events)[0].dodged).toBe(true)
    expect(enemy(r.state).hp).toBe(40)
    expect(enemy(r.state).statuses.brulure).toBeUndefined()
    expect(r.state.player.hp).toBe(70)
    // Vol de vie : aucun coup n'a fait perdre de PV.
    s = patch(setStatuses(start(), 'e1', { esquive: 3 }), 'player', { hp: 50 })
    expect(play(s, 'morsure').state.player.hp).toBe(50)
  })

  it('11. perce : ignore N points d’armure sans les consommer', () => {
    const r = play(patch(start(), 'e1', { block: 5 }), 'percee')
    // 5 dégâts, armure 5 dont 3 ignorés : 2 absorbés, 3 perdus, 3 d'armure restante.
    expect(hitsOf(r.events)[0]).toMatchObject({ amount: 3, blocked: 2, blockAfter: 3 })
    expect(enemy(r.state).hp).toBe(37)
    const r2 = play(patch(start(), 'e1', { block: 2 }), 'percee')
    expect(hitsOf(r2.events)[0]).toMatchObject({ amount: 5, blocked: 0, blockAfter: 2 })
  })

  it('11. absorption par l’armure', () => {
    const r = play(patch(start(), 'e1', { block: 10 }), 'frappe')
    expect(hitsOf(r.events)[0]).toMatchObject({ amount: 0, blocked: 6, blockAfter: 4, hpAfter: 40 })
    const r2 = play(patch(start(), 'e1', { block: 4 }), 'frappe')
    expect(hitsOf(r2.events)[0]).toMatchObject({ amount: 2, blocked: 4, blockAfter: 0 })
  })

  it('13. Saignement : N PV de plus par coup, même si le coup est absorbé', () => {
    const s = patch(setStatuses(start(), 'e1', { saignement: 2 }), 'e1', { block: 20 })
    const r = play(s, 'triple')
    const hits = hitsOf(r.events)
    expect(hits.map((h) => [h.kind, h.amount])).toEqual([
      ['attack', 0],
      ['status', 2],
      ['attack', 0],
      ['status', 2],
      ['attack', 0],
      ['status', 2],
    ])
    expect(enemy(r.state).hp).toBe(34)
    // Le Saignement ne diminue pas quand il agit.
    expect(enemy(r.state).statuses.saignement).toBe(2)
  })

  it('14. onHit : altération à chaque coup, avec le bonus statusBonus de la source', () => {
    expect(enemy(play(start(), 'tison').state).statuses.brulure).toBe(2)
    const s = withSources(start(), mods({ kind: 'statusBonus', status: 'brulure', amount: 1 }))
    expect(enemy(play(s, 'tison').state).statuses.brulure).toBe(3)
  })

  it('15. Épines : l’attaquant perd N PV par coup (non esquivé)', () => {
    const r = play(setStatuses(start(), 'e1', { epines: 3 }), 'triple')
    expect(hitsOf(r.events, { kind: 'thorns' })).toHaveLength(3)
    expect(hitsOf(r.events, { kind: 'thorns' })[0]).toMatchObject({ source: 'e1', target: 'player', amount: 3 })
    expect(r.state.player.hp).toBe(61)
  })

  it('15. Épines : même si le coup est absorbé, et même si la cible meurt', () => {
    let r = play(patch(setStatuses(start(), 'e1', { epines: 2 }), 'e1', { block: 50 }), 'frappe')
    expect(r.state.player.hp).toBe(68)
    r = play(patch(setStatuses(start(), 'e1', { epines: 2 }), 'e1', { hp: 1 }), 'frappe')
    expect(r.state.player.hp).toBe(68)
    expect(r.state.phase).toBe('won')
  })

  it('16. mort de la cible puis de la source : la cible meurt d’abord (victoire)', () => {
    const s = patch(patch(setStatuses(start(), 'e1', { epines: 5 }), 'e1', { hp: 3 }), 'player', { hp: 5 })
    const r = play(s, 'frappe')
    const types = eventTypes(r.events)
    expect(types.indexOf('death')).toBeLessThan(types.indexOf('won'))
    expect(r.state.phase).toBe('won')
    expect(r.events.filter((e) => e.t === 'death')).toEqual([{ t: 'death', uid: 'e1' }])
  })

  it('16. les Épines peuvent tuer l’attaquant', () => {
    const s = patch(setStatuses(start(), 'e1', { epines: 5 }), 'player', { hp: 5 })
    const r = play(s, 'triple')
    expect(r.state.phase).toBe('lost')
    // Plus de coups après la mort de la source.
    expect(hitsOf(r.events, { kind: 'attack' })).toHaveLength(1)
    expect(r.events.at(-1)).toEqual({ t: 'lost' })
  })

  it('ordre des événements d’un coup : coup, Saignement, onHit, Épines, mort', () => {
    const s = patch(setStatuses(start(), 'e1', { saignement: 1, epines: 1 }), 'e1', { hp: 4 })
    const r = play(s, 'tison')
    const seq = r.events
      .filter((e) => e.t === 'hit' || e.t === 'death' || e.t === 'status')
      .map((e) => (e.t === 'hit' ? `hit:${e.kind}` : e.t))
    expect(seq).toEqual(['hit:attack', 'hit:status', 'hit:thorns', 'death'])
    // Cible morte après le Saignement : pas de onHit sur un mort.
  })

  it('vol de vie : une seule fois par effet, si au moins un coup a fait perdre des PV', () => {
    const s = patch(start(), 'player', { hp: 50 })
    const r = play(s, 'morsure')
    expect(r.state.player.hp).toBe(53)
    expect(r.events.filter((e) => e.t === 'heal')).toHaveLength(1)
    // Tout absorbé : pas de vol de vie.
    expect(play(patch(s, 'e1', { block: 30 }), 'morsure').state.player.hp).toBe(50)
  })

  it('vol de vie : s’applique même si le coup gagne le combat', () => {
    const s = patch(patch(start(), 'player', { hp: 50 }), 'e1', { hp: 2 })
    const r = play(s, 'morsure')
    expect(r.state.phase).toBe('won')
    expect(r.state.player.hp).toBe(53)
  })

  it('vol de vie du joueur : au plus RULES.maxLifestealPerCombat PV par combat, bonus de soin compris (ABUS-1)', () => {
    let s = withSources(patch(start({ hp: 10, maxHp: 200 }), 'e1', { hp: 999, maxHp: 999 }), source('alchimie', { modifiers: [{ kind: 'healPct', pct: 50 }] }))
    const healed: number[] = []
    for (let i = 0; i < 6; i++) {
      const r = play(s, 'morsure')
      healed.push(r.state.player.hp - s.player.hp)
      s = edit(r.state, (x) => (x.energy = 3))
    }
    // 3 × 1,5 = 4 par carte, puis le reste du plafond, puis plus rien.
    expect(healed).toEqual([4, 4, RULES.maxLifestealPerCombat - 8, 0, 0, 0])
    expect(s.counters.lifesteal).toBe(RULES.maxLifestealPerCombat)
  })

  it('vol de vie d’un ennemi : sans plafond', () => {
    setContent({
      ...FIXTURE,
      enemies: {
        ...FIXTURE.enemies,
        brute: { ...FIXTURE.enemies.brute, moves: [{ id: 'coup', name: 'Coup', effects: [{ kind: 'damage', amount: 2, target: 'target', lifesteal: 8 }] }] },
      },
    })
    let s = patch(start({ enemies: ['brute'], hp: 500, maxHp: 500 }), 'e1', { hp: 1, maxHp: 999 })
    for (let i = 0; i < 3; i++) s = endTurn(s).state
    expect(enemy(s, 'e1').hp).toBe(1 + 3 * 8)
    setContent(FIXTURE)
  })

  it('statistiques de dégâts', () => {
    const r = play(patch(start(), 'e1', { hp: 4 }), 'frappe')
    expect(r.state.stats.damageDealt).toBe(4)
  })
})

describe('coups multiples et cibles', () => {
  it('cible unique : les coups restants sont perdus si elle meurt', () => {
    const s = patch(start({ enemies: ['mannequin', 'mannequin'] }), 'e1', { hp: 3 })
    const r = play(s, 'triple', 'e1')
    expect(hitsOf(r.events)).toHaveLength(2)
    expect(enemy(r.state, 'e2').hp).toBe(40)
    expect(r.state.phase).toBe('player')
  })

  it('au hasard : une cible vivante tirée à chaque coup', () => {
    const s = patch(start({ enemies: ['mannequin', 'mannequin'] }), 'e1', { hp: 3 })
    const e1Hits = new Set<number>()
    for (let seed = 0; seed < 30; seed++) {
      const r = play(edit(s, (x) => (x.rngState = seedState(seed))), 'rafale')
      const hits = hitsOf(r.events)
      expect(hits).toHaveLength(4)
      // e1 meurt au premier coup reçu : il n'en reçoit jamais deux.
      const onE1 = hits.filter((h) => h.target === 'e1').length
      expect(onE1).toBeLessThanOrEqual(1)
      expect(enemy(r.state, 'e2').hp).toBe(40 - 3 * (4 - onE1))
      e1Hits.add(onE1)
    }
    expect([...e1Hits].sort()).toEqual([0, 1])
  })

  it('à tous : tous les coups sur chaque adversaire vivant', () => {
    let s = start({ enemies: ['mannequin', 'mannequin', 'mannequin'] })
    s = edit(s, (x) => {
      x.enemies[1].alive = false
      x.enemies[1].hp = 0
    })
    const r = play(s, 'balayage', undefined)
    expect(hitsOf(r.events).map((h) => h.target)).toEqual(['e1', 'e3'])
    expect(enemy(r.state, 'e1').hp).toBe(36)
    expect(enemy(r.state, 'e3').hp).toBe(36)
  })
})
