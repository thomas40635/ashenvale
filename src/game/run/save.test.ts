import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { setContent } from '../content'
import { FIXTURE } from './__fixtures__/content'
import { RULES } from '../config'
import type { RunState } from '../types'
import { accept, craft, endCombat, enterFight, setHp } from './__fixtures__/runs'
import {
  clearHeroRun,
  heroRunKey,
  HISTORY_KEY,
  HISTORY_LIMIT,
  isRunState,
  loadHistory,
  loadRun,
  loadRuns,
  recordRunEnd,
  RUN_KEY,
  RUN_KEY_V1,
  saveHeroRun,
  saveRun,
} from './save'
import type { RunRecord } from './save'
import { availableNodes } from './map'
import { runReducer } from './reducer'
import { buildSources } from './sources'
import { newRun } from './state'

beforeAll(() => setContent(FIXTURE))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

class FakeStorage {
  data = new Map<string, string>()
  get length() {
    return this.data.size
  }
  clear() {
    this.data.clear()
  }
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null
  }
  removeItem(key: string) {
    this.data.delete(key)
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value))
  }
}

const install = () => {
  const storage = new FakeStorage()
  vi.stubGlobal('localStorage', storage)
  return storage
}

const record = (i: number): RunRecord => ({ heroId: 'ombre', outcome: 'defeat', act: 1, level: 2, floors: i, at: i })

describe('une sauvegarde par héros', () => {
  it('chaque héros garde sa partie sous sa clé ; l’effacer n’en touche pas une autre', () => {
    const storage = install()
    const a = newRun('sentinelle', 3)
    const b = newRun('ombre', 4)
    saveHeroRun(a)
    saveHeroRun(b)
    expect(storage.data.has(heroRunKey('sentinelle'))).toBe(true)
    expect(loadRuns()).toStrictEqual({ sentinelle: a, ombre: b })
    clearHeroRun('sentinelle')
    expect(storage.data.has(heroRunKey('sentinelle'))).toBe(false)
    expect(loadRuns()).toStrictEqual({ ombre: b })
  })

  it('une partie rangée sous la clé d’un autre héros, ou illisible, est ignorée', () => {
    const storage = install()
    storage.setItem(heroRunKey('sentinelle'), JSON.stringify(newRun('ombre', 3)))
    storage.setItem(heroRunKey('ombre'), '{pas du json')
    expect(loadRuns()).toEqual({})
  })

  it('l’ancienne sauvegarde unique rejoint son héros s’il n’a pas de partie, puis la clé unique est effacée', () => {
    const storage = install()
    const old = newRun('ombre', 8)
    saveRun(old)
    expect(loadRuns()).toStrictEqual({ ombre: old })
    expect(storage.data.has(RUN_KEY)).toBe(false)
    expect(storage.data.has(heroRunKey('ombre'))).toBe(true)
    // Le héros a déjà une partie : elle reste, l'ancienne est effacée.
    const kept = newRun('ombre', 9)
    saveHeroRun(kept)
    saveRun(newRun('ombre', 10))
    expect(loadRuns()).toStrictEqual({ ombre: kept })
    expect(storage.data.has(RUN_KEY)).toBe(false)
  })
})

describe('sauvegarde de la run', () => {
  it('fait un aller-retour sans perte', () => {
    const storage = install()
    const run = newRun('sentinelle', 77)
    saveRun(run)
    expect(storage.data.has(RUN_KEY)).toBe(true)
    expect(loadRun()).toStrictEqual(run)
  })

  it('efface la sauvegarde avec null', () => {
    const storage = install()
    saveRun(newRun('sentinelle', 1))
    saveRun(null)
    expect(storage.data.has(RUN_KEY)).toBe(false)
    expect(loadRun()).toBeNull()
  })

  it('ignore une sauvegarde absente, illisible ou d’une autre version', () => {
    const storage = install()
    expect(loadRun()).toBeNull()
    storage.setItem(RUN_KEY, '{pas du json')
    expect(loadRun()).toBeNull()
    storage.setItem(RUN_KEY, JSON.stringify({ ...newRun('sentinelle', 1), version: 3 }))
    expect(loadRun()).toBeNull()
    // Une run v1 rangée sous la clé v2 n'est pas lue comme une v2.
    storage.setItem(RUN_KEY, JSON.stringify({ ...newRun('sentinelle', 1), version: 1 }))
    expect(loadRun()).toBeNull()
    storage.setItem(RUN_KEY, JSON.stringify({ version: 2 }))
    expect(loadRun()).toBeNull()
    storage.setItem(RUN_KEY, JSON.stringify({ ...newRun('sentinelle', 1), deck: 'abc' }))
    expect(loadRun()).toBeNull()
    for (const raw of ['null', '42', '"texte"', '[]']) {
      storage.setItem(RUN_KEY, raw)
      expect(loadRun()).toBeNull()
    }
  })

  it('écarte une sauvegarde incohérente : écran sans ses données, ancien format, identifiant inconnu (ROB-01)', () => {
    const storage = install()
    const put = (v: unknown) => {
      storage.setItem(RUN_KEY, JSON.stringify(v))
      return loadRun()
    }
    const run = newRun('sentinelle', 5)
    const fight = runReducer(run, { type: 'selectNode', nodeId: availableNodes(run)[0] })
    const combat = fight.combat!
    expect(fight.screen).toBe('combat')
    expect(put(fight)).toEqual(fight)
    // (a) écran de combat sans combat ; (b) combat d'avant l'ajout de sources et counters ; (c) ennemi renommé.
    expect(put({ ...fight, combat: null })).toBeNull()
    const { sources: _s, counters: _c, ...old } = combat
    expect(put({ ...fight, combat: old })).toBeNull()
    expect(put({ ...fight, combat: { ...combat, enemies: [{ ...combat.enemies[0], defId: 'inconnu' }] } })).toBeNull()
    expect(put({ ...fight, combat: { ...combat, hand: [{ uid: 'x', defId: 'inconnue', upgraded: false }] } })).toBeNull()
    // Identifiants de la run inconnus du contenu.
    expect(put({ ...run, heroId: 'inconnu' })).toBeNull()
    expect(put({ ...run, deck: [...run.deck, { uid: 'x', defId: 'inconnue', upgraded: false }] })).toBeNull()
    expect(put({ ...run, relics: ['inconnue'] })).toBeNull()
    expect(put({ ...run, upgrades: ['inconnue'] })).toBeNull()
    expect(put({ ...run, nodeId: 'ailleurs' })).toBeNull()
    expect(put({ ...run, act: 9 })).toBeNull()
    // Chaque écran exige ses données ; un trésor vide (aucune relique disponible) reste valide. La montée de niveau
    // n'a plus de données propres (plus de choix).
    for (const screen of ['reward', 'shop', 'event', 'cardSelect', 'inconnu']) {
      expect(put({ ...run, screen }), screen).toBeNull()
    }
    expect(put({ ...run, screen: 'levelup', pendingLevelUps: 1 })).toEqual({ ...run, screen: 'levelup', pendingLevelUps: 1 })
    // Événement : le résultat affiché est un texte, le choix un indice.
    const eventId = Object.keys(FIXTURE.events)[0]
    const atEvent = { ...run, screen: 'event', event: { eventId, chosen: 0, result: 'Vous passez votre chemin.' } }
    expect(put(atEvent)).toEqual(atEvent)
    expect(put({ ...atEvent, event: { eventId, chosen: null } })).toEqual({ ...atEvent, event: { eventId, chosen: null } })
    expect(put({ ...atEvent, event: { eventId, chosen: 0, result: { casse: 'oui' } } })).toBeNull()
    expect(put({ ...atEvent, event: { eventId, chosen: 'premier' } })).toBeNull()
    // Reliques gagnées par le choix : des reliques connues.
    const relicId = Object.keys(FIXTURE.relics)[0]
    const withRelic = { ...atEvent, event: { ...atEvent.event, relics: [relicId] } }
    expect(put(withRelic)).toEqual(withRelic)
    expect(put({ ...atEvent, event: { ...atEvent.event, relics: ['inconnue'] } })).toBeNull()
    // Combat promis par le choix : une rencontre connue.
    const withFight = { ...atEvent, event: { ...atEvent.event, fight: FIXTURE.encounters[0].id } }
    expect(put(withFight)).toEqual(withFight)
    expect(put({ ...atEvent, event: { ...atEvent.event, fight: 'inconnue' } })).toBeNull()
    expect(put({ ...run, screen: 'treasure', treasure: { relicId: 'inconnue', taken: false } })).toBeNull()
    expect(put({ ...run, screen: 'treasure', treasure: null })).toEqual({ ...run, screen: 'treasure', treasure: null })
    expect(put({ ...run, screen: 'defeat' })).toEqual({ ...run, screen: 'defeat' })
  })

  it('combat : acte, Chance et pouvoirs exigés et validés (pouvoirs connus, délais numériques, deux emplacements au plus)', () => {
    const storage = install()
    const put = (v: unknown) => {
      storage.setItem(RUN_KEY, JSON.stringify(v))
      return loadRun()
    }
    const run = newRun('sentinelle', 5)
    const fight = runReducer(run, { type: 'selectNode', nodeId: availableNodes(run)[0] })
    const combat = fight.combat!
    expect(combat).toMatchObject({ act: 1, luck: 0, powers: [] })
    const ready = { id: 'rempart', upgraded: false, cooldown: 2, wait: 0 }
    const withPowers = { ...fight, combat: { ...combat, powers: [ready, { ...ready, upgraded: true, wait: 1 }] } }
    expect(put(withPowers)).toEqual(withPowers)
    expect(put({ ...fight, combat: { ...combat, act: 4 } })).toBeNull()
    expect(put({ ...fight, combat: { ...combat, luck: 'trois' } })).toBeNull()
    expect(put({ ...fight, combat: { ...combat, powers: [{ ...ready, id: 'inconnu' }] } })).toBeNull()
    expect(put({ ...fight, combat: { ...combat, powers: [{ ...ready, wait: '1' }] } })).toBeNull()
    expect(put({ ...fight, combat: { ...combat, powers: [{ ...ready, upgraded: 'non' }] } })).toBeNull()
    expect(put({ ...fight, combat: { ...combat, powers: [ready, ready, ready] } })).toBeNull()
  })

  it('combat sauvegardé avant les pouvoirs : complété (acte de la run, Chance de base, emplacement 1 prêt), puis validé', () => {
    const storage = install()
    const run = newRun('sentinelle', 5)
    const fight = runReducer(run, { type: 'selectNode', nodeId: availableNodes(run)[0] })
    const { act: _a, luck: _l, powers: _p, ...old } = fight.combat!
    storage.setItem(RUN_KEY, JSON.stringify({ ...fight, act: 1, combat: old }))
    // Les héros du contenu de test n'ont ni Chance ni pouvoir : acte 1, Chance 0, aucun pouvoir.
    expect(loadRun()?.combat).toEqual({ ...old, act: 1, luck: 0, powers: [] })
    const ombre = { ...fight.combat!, player: { ...fight.combat!.player, heroId: 'ombre' } }
    const { act: _b, luck: _m, powers: _q, ...oldOmbre } = ombre
    storage.setItem(RUN_KEY, JSON.stringify({ ...fight, heroId: 'ombre', combat: oldOmbre }))
    expect(loadRun()?.combat).toMatchObject({ act: 1, luck: 0, powers: [] })
    // Une forme cassée reste refusée.
    storage.setItem(RUN_KEY, JSON.stringify({ ...fight, combat: { ...old, powers: 'aucun' } }))
    expect(loadRun()).toBeNull()
  })

  it('ne plante jamais sans localStorage ou quand il lève une exception', () => {
    const run = newRun('sentinelle', 1)
    expect(() => saveRun(run)).not.toThrow()
    expect(loadRun()).toBeNull()
    expect(loadHistory()).toEqual([])
    expect(() => recordRunEnd(run)).not.toThrow()

    const broken = install()
    vi.spyOn(broken, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    vi.spyOn(broken, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    vi.spyOn(broken, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(() => saveRun(run)).not.toThrow()
    expect(() => saveRun(null)).not.toThrow()
    expect(loadRun()).toBeNull()
    expect(() => recordRunEnd(run)).not.toThrow()
    expect(loadHistory()).toEqual([])

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('accès refusé')
      },
    })
    try {
      expect(() => saveRun(run)).not.toThrow()
      expect(loadRun()).toBeNull()
      expect(loadHistory()).toEqual([])
    } finally {
      Reflect.deleteProperty(globalThis, 'localStorage')
    }
  })
})

describe('historique', () => {
  it('ajoute un RunRecord daté avec Date.now()', () => {
    install()
    vi.spyOn(Date, 'now').mockReturnValue(1234)
    const run = newRun('ombre', 3)
    run.act = 2
    run.level = 5
    run.stats.floorsClimbed = 11
    run.screen = 'defeat'
    recordRunEnd(run)
    run.screen = 'victory'
    run.act = 3
    recordRunEnd(run)
    run.treePoints = 4
    recordRunEnd(run)
    expect(loadHistory()).toEqual([
      { heroId: 'ombre', outcome: 'defeat', act: 2, level: 5, floors: 11, at: 1234, points: 0 },
      { heroId: 'ombre', outcome: 'victory', act: 3, level: 5, floors: 11, at: 1234, points: 0 },
      { heroId: 'ombre', outcome: 'victory', act: 3, level: 5, floors: 11, at: 1234, points: 4 },
    ])
  })

  it('garde les 50 dernières runs', () => {
    const storage = install()
    storage.setItem(HISTORY_KEY, JSON.stringify(Array.from({ length: HISTORY_LIMIT }, (_, i) => record(i))))
    recordRunEnd(newRun('sentinelle', 1))
    const history = loadHistory()
    expect(history).toHaveLength(HISTORY_LIMIT)
    expect(history[0].floors).toBe(1)
    expect(history[HISTORY_LIMIT - 1].heroId).toBe('sentinelle')
  })

  it('ignore un historique corrompu et les entrées invalides', () => {
    const storage = install()
    storage.setItem(HISTORY_KEY, 'corrompu')
    expect(loadHistory()).toEqual([])
    recordRunEnd(newRun('sentinelle', 1))
    expect(loadHistory()).toHaveLength(1)
    storage.setItem(HISTORY_KEY, JSON.stringify([record(1), { heroId: 'ombre' }, null, 'x', { ...record(2), outcome: 'abandon' }]))
    expect(loadHistory()).toEqual([record(1)])
    storage.setItem(HISTORY_KEY, JSON.stringify({ records: [] }))
    expect(loadHistory()).toEqual([])
  })
})

/** Run v1 (vague précédente) fabriquée depuis une run v2 : PV écrits, plus d'arbre ni de PV perdus, choix de niveau. */
function toV1(run: RunState, upgradeChoices: string[] | null = null): Record<string, unknown> {
  const { id: _i, hpLost: _h, baseMaxHp: _b, luck: _l, tree: _t, nextTree: _n, treePoints: _p, ...rest } = structuredClone(run)
  return { ...rest, version: 1, upgradeChoices }
}

describe('sauvegarde v2', () => {
  const putter = () => {
    const storage = install()
    return (v: unknown) => {
      storage.setItem(RUN_KEY, JSON.stringify(v))
      return loadRun()
    }
  }

  it('chaque champ nouveau absent ou faux : sauvegarde ignorée', () => {
    const put = putter()
    const run = newRun('sentinelle', 5, { tree: ['t-peau', 't-or'] })
    expect(put(run)).toStrictEqual(run)
    const broken: [string, unknown][] = [
      ['id', undefined],
      ['id', ''],
      ['id', 7],
      ['tree', undefined],
      ['tree', ['inconnu']],
      ['tree', ['t-forge']],
      ['tree', ['t-or', 't-prix']],
      ['tree', ['t-peau', 't-peau']],
      ['nextTree', undefined],
      ['nextTree', ['inconnu']],
      ['treePoints', undefined],
      ['treePoints', -1],
      ['hpLost', undefined],
      ['hpLost', -3],
      ['hpLost', 'beaucoup'],
      ['baseMaxHp', 0],
      ['baseMaxHp', undefined],
      ['luck', undefined],
      ['luck', RULES.maxLuck + 1],
      ['luck', -1],
      ['upgrades', ['inconnue']],
    ]
    for (const [key, value] of broken) {
      const v = { ...run, [key]: value }
      if (value === undefined) delete (v as Record<string, unknown>)[key]
      expect(put(v), `${key} = ${JSON.stringify(value)}`).toBeNull()
    }
    expect(put({ ...run, stats: { ...run.stats, bossesWon: 'deux' } })).toBeNull()
    expect(put({ ...run, nextTree: ['t-peau'] })).toStrictEqual({ ...run, nextTree: ['t-peau'] })
  })

  it('hp et maxHp écrits ne sont jamais crus : recalculés depuis hpLost, baseMaxHp et l’arbre', () => {
    const put = putter()
    const run = setHp(newRun('sentinelle', 5, { tree: ['t-peau'] }), 60)
    expect([run.hp, run.maxHp, run.hpLost]).toEqual([60, 85, 25])
    expect(put({ ...run, hp: 999, maxHp: 1 })).toStrictEqual(run)
    const { hp: _h, maxHp: _m, ...bare } = run
    expect(put(bare)).toStrictEqual(run)
    // Défaite : PV affichés à 0.
    expect(put({ ...run, hpLost: 500, screen: 'defeat' })).toMatchObject({ hp: 0, maxHp: 85 })
  })

  it('aller-retour sans perte à chaque écran, puis la même suite donne le même état (déterminisme)', () => {
    const put = putter()
    const states: RunState[] = [
      newRun('ombre', 8, { tree: ['t-arme'] }),
      enterFight('elite'),
      endCombat(enterFight('boss'), { xpEarned: 12 }),
      accept(endCombat(enterFight('combat'), { xpEarned: 30 }), { type: 'pickCardReward', cardId: null }),
      accept(craft('marchand'), { type: 'selectNode', nodeId: 'a' }),
      accept(craft('repos'), { type: 'selectNode', nodeId: 'a' }),
    ]
    for (const run of states) {
      const back = put(run)
      expect(back, run.screen).toStrictEqual(run)
      const action = run.screen === 'levelup' ? { type: 'closeLevelUp' as const } : { type: 'setTree' as const, nodes: ['t-peau'] }
      expect(runReducer(back!, action), run.screen).toStrictEqual(runReducer(run, action))
    }
  })
})

describe('migration des runs v1', () => {
  const putV1 = (v: unknown) => {
    const storage = install()
    storage.setItem(RUN_KEY_V1, JSON.stringify(v))
    return storage
  }

  it('sur la carte : identité v1-graine, PV perdus, aucun nœud, anciennes améliorations et transformations gardées ; v2 écrite, v1 effacée', () => {
    const base = setHp(newRun('sentinelle', 9), 60)
    base.upgrades = ['peau-dure', 'erudit']
    base.deck[0] = { ...base.deck[0], mod: 'embrasee' }
    const storage = putV1(toV1(base))
    const run = loadRun()!
    expect(run).toMatchObject({ version: 2, id: 'v1-9', hp: 60, maxHp: 80, hpLost: 20, baseMaxHp: 80, luck: 0, tree: [], nextTree: null, treePoints: 0 })
    expect(run.upgrades).toEqual(['peau-dure', 'erudit'])
    expect(run.deck[0].mod).toBe('embrasee')
    expect('upgradeChoices' in run).toBe(false)
    expect(isRunState(run)).toBe(true)
    expect(JSON.parse(storage.getItem(RUN_KEY)!)).toStrictEqual(run)
    expect(storage.getItem(RUN_KEY_V1)).toBeNull()
    // Leurs passifs agissent encore (jusqu'à la fin de la run).
    expect(buildSources(run).map((s) => s.id)).toEqual(['hero:sentinelle', 'upgrade:peau-dure:1', 'upgrade:erudit:1'])
    // Relue ensuite comme une v2 ordinaire.
    expect(loadRun()).toStrictEqual(run)
  })

  it('sur la montée de niveau : les montées en attente deviennent des points, les choix disparaissent', () => {
    // L'écran de niveau n'est plus atteint en jeu (le niveau se montre sur la récompense) ; une run v1 sauvegardée dessus
    // se relit toujours.
    const reached = accept(endCombat(enterFight('combat'), { xpEarned: 30 }), { type: 'pickCardReward', cardId: null })
    const base = { ...reached, screen: 'levelup' as const, pendingLevelUps: 2 }
    putV1(toV1({ ...base, treePoints: 0 }, ['vigueur', 'erudit', 'garde']))
    const run = loadRun()!
    expect(run.screen).toBe('levelup')
    expect(run.pendingLevelUps).toBe(2)
    expect(run.treePoints).toBe(2 * RULES.treePointsPerLevel)
    expect(accept(run, { type: 'closeLevelUp' }).screen).toBe('map')
  })

  it('en combat : acte, Chance de base et emplacement 1 complétés, PV du combat inchangés', () => {
    const fight = enterFight('combat')
    const { act: _a, luck: _l, powers: _p, ...oldCombat } = fight.combat!
    putV1({ ...toV1(fight), combat: { ...oldCombat, player: { ...oldCombat.player, hp: 44 } } })
    const run = loadRun()!
    expect(run.screen).toBe('combat')
    expect(run.combat).toMatchObject({ act: 1, luck: 0, powers: [], player: { hp: 44 } })
    expect(run.id).toBe('v1-42')
  })

  it('une v1 illisible ou incohérente est ignorée ; une v2 présente passe avant', () => {
    let storage = putV1({ version: 1, deck: 'abc' })
    expect(loadRun()).toBeNull()
    storage = putV1('{pas du json')
    storage.setItem(RUN_KEY_V1, '{pas du json')
    expect(loadRun()).toBeNull()
    const v2 = newRun('ombre', 3)
    storage = putV1(toV1(newRun('sentinelle', 4)))
    storage.setItem(RUN_KEY, JSON.stringify(v2))
    expect(loadRun()).toStrictEqual(v2)
    // Effacer la run efface aussi une v1 restée en place.
    saveRun(null)
    expect(storage.getItem(RUN_KEY_V1)).toBeNull()
    expect(loadRun()).toBeNull()
  })
})
