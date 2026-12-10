import { describe, expect, it, vi } from 'vitest'
import '../game/data'
import { availableNodes, emptyProfile, newRun, repairProfile } from '../game/run'
import { PROFILE_CREDITS_KEPT } from '../game/run/profile'
import type { HeroId, Profile, RunState } from '../game/types'
import type { Settings } from './settings'
import { createGameStore, isRunOver, randomSeed } from './store'
import type { GameDeps } from './store'

const SETTINGS: Settings = { animations: 'full', sound: true, speed: 1 }

function setup(over: Partial<GameDeps> = {}) {
  /** Écritures de sauvegarde, dans l'ordre : la run écrite, ou null pour un effacement. */
  const saves: (RunState | null)[] = []
  /** Héros de chaque écriture. */
  const savedHeroes: HeroId[] = []
  const records: RunState[] = []
  const applied: Settings[] = []
  const savedSettings: Settings[] = []
  const profiles: Profile[] = []
  const deps: GameDeps = {
    loadRuns: () => ({}),
    saveRun: (heroId, run) => {
      savedHeroes.push(heroId)
      saves.push(run)
    },
    recordRunEnd: (run) => {
      records.push(run)
    },
    loadHistory: () => [],
    loadSettings: () => ({ ...SETTINGS }),
    saveSettings: (s) => {
      savedSettings.push(s)
    },
    applySettings: (s) => {
      applied.push(s)
    },
    loadProfile: () => emptyProfile(),
    saveProfile: (p) => {
      profiles.push(p)
    },
    random: () => 0.5,
    ...over,
  }
  return { store: createGameStore(deps), saves, savedHeroes, records, applied, savedSettings, profiles }
}

/** Run gagnante au prochain pas : récompense du boss de l'acte III. */
function bossRewardRun(): RunState {
  const run = newRun('sentinelle', 7)
  const boss = run.map.nodes.find((n) => n.kind === 'boss')
  if (!boss) throw new Error('pas de boss')
  return {
    ...run,
    act: 3,
    nodeId: boss.id,
    visited: [boss.id],
    screen: 'reward',
    reward: { gold: 0, xp: 0, cardChoices: [], cardPicked: false },
  }
}

describe('store : démarrage', () => {
  it('sans sauvegarde : accueil, pas de run, aucune partie en cours, réglages appliqués', () => {
    const { store, applied } = setup()
    const s = store.getState()
    expect(s.run).toBeNull()
    expect(s.saves).toEqual({})
    expect(applied).toEqual([SETTINGS])
  })

  it('une partie par héros : « continuer » reprend celle du héros sans la réécrire, les autres restent', () => {
    const ombre = newRun('ombre', 3)
    const traqueuse = newRun('traqueuse', 4)
    const { store, saves } = setup({ loadRuns: () => ({ ombre, traqueuse }) })
    expect(store.getState().saves).toEqual({ ombre, traqueuse })
    store.continueRun('ombre')
    expect(store.getState().run).toBe(ombre)
    expect(store.getState().saves).toEqual({ traqueuse })
    expect(saves).toEqual([])
    // Un héros sans partie ne reprend rien ; une run en cours ne se remplace pas par une autre.
    store.continueRun('traqueuse')
    expect(store.getState().run).toBe(ombre)
  })

  it('retour à l’accueil sans abandon : la partie rejoint celles des héros et « continuer » la reprend', () => {
    const other = newRun('sentinelle', 9)
    const { store, saves, savedHeroes } = setup({ loadRuns: () => ({ sentinelle: other }) })
    store.startRun('ombre')
    const run = store.getState().run
    expect(savedHeroes.at(-1)).toBe('ombre')
    store.leaveToTitle()
    expect(store.getState().run).toBeNull()
    expect(store.getState().saves).toEqual({ sentinelle: other, ombre: run })
    expect(saves.at(-1)).toBe(run)
    store.continueRun('ombre')
    expect(store.getState().run).toBe(run)
    expect(store.getState().saves).toEqual({ sentinelle: other })
  })

  it('une sauvegarde de run terminée est effacée, les autres restent', () => {
    const over = { ...newRun('ombre', 3), screen: 'defeat' as const }
    const live = newRun('heretique', 5)
    const { store, saves, savedHeroes } = setup({ loadRuns: () => ({ ombre: over, heretique: live }) })
    expect(store.getState().saves).toEqual({ heretique: live })
    expect(saves).toEqual([null])
    expect(savedHeroes).toEqual(['ombre'])
  })

  it('repartir de zéro : la partie du héros est effacée, sans historique ; les autres restent', () => {
    const ombre = newRun('ombre', 3)
    const traqueuse = newRun('traqueuse', 4)
    const { store, saves, savedHeroes, records } = setup({ loadRuns: () => ({ ombre, traqueuse }) })
    store.resetHero('ombre')
    expect(store.getState().saves).toEqual({ traqueuse })
    expect(saves).toEqual([null])
    expect(savedHeroes).toEqual(['ombre'])
    expect(records).toEqual([])
    // Sans partie : rien à effacer.
    store.resetHero('sentinelle')
    expect(saves).toHaveLength(1)
  })

  it('compte les runs gagnées de l’historique', () => {
    const rec = { heroId: 'ombre' as const, act: 3, level: 5, floors: 20, at: 1 }
    const { store } = setup({
      loadHistory: () => [
        { ...rec, outcome: 'victory' },
        { ...rec, outcome: 'defeat' },
        { ...rec, outcome: 'victory' },
      ],
    })
    expect(store.getState().wins).toBe(2)
  })
})

describe('store : run', () => {
  it('startRun : graine tirée, run sauvegardée', () => {
    const { store, saves } = setup()
    store.startRun('traqueuse')
    const run = store.getState().run
    expect(run?.heroId).toBe('traqueuse')
    expect(run?.seed).toBe(randomSeed(() => 0.5))
    expect(run?.screen).toBe('map')
    expect(saves).toEqual([run])
  })

  it('sauvegarde après chaque action acceptée, rien sur une action refusée', () => {
    const { store, saves } = setup()
    store.startRun('sentinelle')
    const before = store.getState().run
    if (!before) throw new Error('run absente')
    store.dispatch({ type: 'pickCardReward', cardId: null })
    expect(store.getState().run).toBe(before)
    expect(saves).toHaveLength(1)
    store.dispatch({ type: 'selectNode', nodeId: availableNodes(before)[0] })
    const after = store.getState().run
    expect(after?.screen).toBe('combat')
    expect(saves).toHaveLength(2)
    expect(saves[1]).toBe(after)
  })

  it('défaite : fin enregistrée une fois, sauvegarde effacée, run gardée pour l’écran de fin', () => {
    const { store, saves, records } = setup()
    store.startRun('sentinelle')
    const start = store.getState().run
    if (!start) throw new Error('run absente')
    store.dispatch({ type: 'selectNode', nodeId: availableNodes(start)[0] })
    const fighting = store.getState().run
    if (!fighting?.combat) throw new Error('combat absent')
    const lost = { ...fighting.combat, phase: 'lost' as const, player: { ...fighting.combat.player, hp: 0 } }
    store.dispatch({ type: 'combatUpdate', combat: lost })
    store.dispatch({ type: 'combatFinish' })
    const end = store.getState().run
    expect(end?.screen).toBe('defeat')
    expect(records).toEqual([end])
    expect(saves[saves.length - 1]).toBeNull()
    store.dispatch({ type: 'combatFinish' })
    expect(records).toHaveLength(1)
    expect(store.getState().wins).toBe(0)
  })

  it('victoire : runs gagnées +1', () => {
    const { store, records, saves } = setup({ loadRuns: () => ({ sentinelle: bossRewardRun() }) })
    store.continueRun('sentinelle')
    store.dispatch({ type: 'pickCardReward', cardId: null })
    const run = store.getState().run
    expect(run && isRunOver(run)).toBe(true)
    expect(run?.screen).toBe('victory')
    expect(records).toHaveLength(1)
    expect(saves).toEqual([null])
    expect(store.getState().wins).toBe(1)
  })

  it('abandon : sauvegarde du héros effacée, pas d’historique, retour à l’accueil', () => {
    const { store, saves, savedHeroes, records } = setup()
    store.startRun('heretique')
    store.quitRun()
    const s = store.getState()
    expect(s.run).toBeNull()
    expect(s.saves).toEqual({})
    expect(saves[saves.length - 1]).toBeNull()
    expect(savedHeroes.at(-1)).toBe('heretique')
    expect(records).toEqual([])
  })

  it('nouvelle partie après la fin : retour à l’accueil, le héros y repart de zéro', () => {
    const { store } = setup({ loadRuns: () => ({ sentinelle: bossRewardRun() }) })
    store.continueRun('sentinelle')
    store.dispatch({ type: 'pickCardReward', cardId: null })
    store.newGame()
    expect(store.getState().run).toBeNull()
    expect(store.getState().saves).toEqual({})
  })
})

describe('store : réglages et abonnements', () => {
  it('updateSettings : fusion, sauvegarde, application', () => {
    const { store, applied, savedSettings } = setup()
    store.updateSettings({ sound: false, speed: 2 })
    const expected = { animations: 'full', sound: false, speed: 2 }
    expect(store.getState().settings).toEqual(expected)
    expect(savedSettings).toEqual([expected])
    expect(applied[applied.length - 1]).toEqual(expected)
  })

  it('prévient les abonnés à chaque changement, plus après désabonnement', () => {
    const { store } = setup()
    const listener = vi.fn()
    const off = store.subscribe(listener)
    store.startRun('ombre')
    store.updateSettings({ sound: false })
    expect(listener).toHaveBeenCalledTimes(2)
    off()
    store.quitRun()
    expect(listener).toHaveBeenCalledTimes(2)
  })
})

/** Profil de départ avec des points libres (et, au besoin, des nœuds déjà achetés). */
function profileWith(points: number, nodes: string[] = [], cost = 0): Profile {
  return { ...emptyProfile(), points, earned: points + cost, nodes }
}

/** Gagne le premier combat de la carte avec beaucoup d'XP : des niveaux, donc des points d'arbre. */
function winFirstFight(store: ReturnType<typeof setup>['store'], xpEarned = 200) {
  const start = store.getState().run
  if (!start) throw new Error('run absente')
  store.dispatch({ type: 'selectNode', nodeId: availableNodes(start)[0] })
  const fighting = store.getState().run
  if (!fighting?.combat) throw new Error('combat absent')
  store.dispatch({ type: 'combatUpdate', combat: { ...fighting.combat, phase: 'won', xpEarned } })
  store.dispatch({ type: 'combatFinish' })
}

describe('store : profil et arbre', () => {
  it('points d’un niveau versés au profil à chaque changement de la run, écrits avant la run', () => {
    const log: string[] = []
    const { store } = setup({
      saveRun: () => {
        log.push('run')
      },
      saveProfile: () => {
        log.push('profil')
      },
    })
    store.startRun('sentinelle')
    winFirstFight(store)
    const run = store.getState().run
    expect(run?.treePoints).toBeGreaterThan(0)
    expect(store.getState().profile.points).toBe(run?.treePoints)
    expect(store.getState().profile.earned).toBe(run?.treePoints)
    // Le profil est écrit juste avant la run qui lui a versé ses points.
    const i = log.indexOf('profil')
    expect(i).toBeGreaterThan(0)
    expect(log[i + 1]).toBe('run')
    // Une action refusée ne reverse rien.
    store.dispatch({ type: 'combatFinish' })
    expect(store.getState().profile.points).toBe(run?.treePoints)
  })

  it('nouvelle run : allocation du profil en vigueur, identité unique à chaque run', () => {
    const { store } = setup({ loadProfile: () => profileWith(0, ['armure-peau'], 1) })
    store.startRun('ombre')
    const first = store.getState().run
    expect(first?.tree).toEqual(['armure-peau'])
    expect(first?.nextTree).toBeNull()
    expect(first?.maxHp).toBeGreaterThan(newRun('ombre', 1).maxHp)
    store.quitRun()
    store.startRun('ombre')
    expect(store.getState().run?.id).not.toBe(first?.id)
    expect(store.getState().treeHero).toBe('ombre')
  })

  it('achat hors combat : profil écrit, la run reçoit l’allocation pour son prochain combat', () => {
    const { store, profiles, saves } = setup({ loadProfile: () => profileWith(3) })
    store.startRun('sentinelle')
    const before = store.getState().run
    expect(store.buyNode('armure-peau')).toBeNull()
    const s = store.getState()
    expect(s.profile.nodes).toEqual(['armure-peau'])
    expect(s.profile.points).toBe(2)
    expect(profiles.at(-1)).toBe(s.profile)
    expect(s.run?.nextTree).toEqual(['armure-peau'])
    // Rien n'agit avant le combat suivant : PV max inchangés.
    expect(s.run?.maxHp).toBe(before?.maxHp)
    expect(saves.at(-1)).toBe(s.run)
    // Au combat suivant, l'allocation entre en vigueur.
    store.dispatch({ type: 'selectNode', nodeId: availableNodes(s.run!)[0] })
    expect(store.getState().run?.tree).toEqual(['armure-peau'])
    expect(store.getState().run?.combat?.player.maxHp).toBe((before?.maxHp ?? 0) + 6)
  })

  it('refus : nœud verrouillé, trop cher, déjà acheté ; rien n’est écrit', () => {
    const { store, profiles } = setup({ loadProfile: () => profileWith(1) })
    expect(store.buyNode('armure-fonderie')).toBe('locked')
    expect(store.buyNode('armure-peau')).toBeNull()
    expect(store.buyNode('armure-peau')).toBe('owned')
    expect(store.buyNode('force-affutage')).toBe('points')
    expect(store.buyNode('inconnu')).toBe('unknown')
    expect(profiles).toHaveLength(1)
  })

  it('combat de la run qui se joue : arbre en lecture seule ; une partie sauvegardée en combat ne le bloque pas', () => {
    const { store } = setup({ loadProfile: () => profileWith(3) })
    store.startRun('sentinelle')
    const run = store.getState().run!
    store.dispatch({ type: 'selectNode', nodeId: availableNodes(run)[0] })
    expect(store.getState().run?.screen).toBe('combat')
    expect(store.buyNode('armure-peau')).toBe('combat')
    expect(store.resetTree()).toBe('combat')
    expect(store.getState().profile.nodes).toEqual([])

    // Sauvegardée en plein combat, la partie garde l'allocation de ce combat ; elle recevra la nouvelle au suivant.
    const fighting = store.getState().run!
    const other = setup({ loadRuns: () => ({ sentinelle: fighting }), loadProfile: () => profileWith(3) })
    expect(other.store.buyNode('armure-peau')).toBeNull()
    expect(other.profiles.at(-1)?.nodes).toEqual(['armure-peau'])
    other.store.continueRun('sentinelle')
    expect(other.store.getState().run).toBe(fighting)
    expect(other.store.getState().run?.tree).toEqual(fighting.tree)
  })

  it('oubli : tous les points rendus, la run suit (toujours au prochain combat)', () => {
    const { store } = setup({ loadProfile: () => profileWith(0, ['armure-peau', 'force-affutage'], 2) })
    store.startRun('traqueuse')
    expect(store.resetTree()).toBeNull()
    const s = store.getState()
    expect(s.profile.nodes).toEqual([])
    expect(s.profile.points).toBe(2)
    // L'allocation en vigueur reste jusqu'au prochain combat ; l'oubli attend.
    expect([...(s.run?.tree ?? [])].sort()).toEqual(['armure-peau', 'force-affutage'])
    expect(s.run?.nextTree).toEqual([])
    // Racheter la même allocation : plus rien n'attend.
    store.buyNode('armure-peau')
    store.buyNode('force-affutage')
    expect(store.getState().run?.nextTree).toBeNull()
    // Oublier un arbre vide ne change rien.
    const empty = setup()
    expect(empty.store.resetTree()).toBeNull()
    expect(empty.profiles).toEqual([])
  })

  it('reprise : points en attente versés au démarrage, allocation du profil envoyée à la run', () => {
    const saved = { ...newRun('heretique', 5, { id: 'v1-5' }), treePoints: 2 }
    const { store, profiles, saves } = setup({ loadRuns: () => ({ heretique: saved }), loadProfile: () => profileWith(1, ['force-affutage'], 1) })
    expect(store.getState().profile.points).toBe(3)
    expect(profiles).toHaveLength(1)
    expect(store.getState().treeHero).toBe('heretique')
    store.continueRun('heretique')
    const run = store.getState().run
    expect(run?.nextTree).toEqual(['force-affutage'])
    expect(saves.at(-1)).toBe(run)
    // Le même état ne verse pas deux fois.
    expect(store.getState().profile.points).toBe(3)
  })

  it('fin de run : comptée une fois dans le profil ; ses points restent', () => {
    const { store } = setup({ loadRuns: () => ({ sentinelle: { ...bossRewardRun(), treePoints: 4 } }) })
    expect(store.getState().profile.points).toBe(4)
    store.continueRun('sentinelle')
    store.dispatch({ type: 'pickCardReward', cardId: null })
    expect(store.getState().run?.screen).toBe('victory')
    expect(store.getState().profile.runs).toBe(1)
    expect(store.getState().profile.points).toBe(4)
    // Entre deux runs, l'arbre se modifie toujours ; la run terminée ne reçoit plus rien.
    expect(store.buyNode('armure-peau')).toBeNull()
    expect(store.getState().run?.nextTree).toBeNull()
    expect(store.getState().profile.runs).toBe(1)
  })

  it('écran de l’arbre : ouverture, fermeture, héros affiché entre deux runs seulement', () => {
    const { store } = setup()
    expect(store.getState().treeOpen).toBe(false)
    store.openTree('traqueuse')
    expect(store.getState().treeOpen).toBe(true)
    expect(store.getState().treeHero).toBe('traqueuse')
    store.showTreeHero('ombre')
    expect(store.getState().treeHero).toBe('ombre')
    store.closeTree()
    expect(store.getState().treeOpen).toBe(false)
    store.startRun('heretique')
    store.openTree('ombre')
    store.showTreeHero('sentinelle')
    expect(store.getState().treeHero).toBe('heretique')
    store.quitRun()
    expect(store.getState().treeOpen).toBe(false)
  })
})

/**
 * Stockage partagé par deux magasins (deux onglets) : profil et run y passent en JSON, comme dans localStorage. Le
 * profil relu est réparé comme par loadProfile.
 */
function sharedStorage(initial: Profile = emptyProfile()) {
  let profile = JSON.stringify(initial)
  const runs = new Map<HeroId, string>()
  const tab = () =>
    setup({
      loadProfile: () => repairProfile(JSON.parse(profile)),
      saveProfile: (p) => {
        profile = JSON.stringify(p)
      },
      loadRuns: () => Object.fromEntries([...runs].map(([id, r]) => [id, JSON.parse(r) as RunState])),
      saveRun: (heroId, r) => {
        if (r) runs.set(heroId, JSON.stringify(r))
        else runs.delete(heroId)
      },
    }).store
  return {
    tab,
    stored: () => repairProfile(JSON.parse(profile)),
    storedRun: (heroId: HeroId) => {
      const r = runs.get(heroId)
      return r ? (JSON.parse(r) as RunState) : null
    },
  }
}

describe('store : deux onglets sur le même stockage', () => {
  it('un point versé par l’un n’est pas effacé par un achat de l’autre, même run abandonnée', () => {
    const disk = sharedStorage(profileWith(3))
    const a = disk.tab()
    a.startRun('sentinelle')
    const b = disk.tab()
    winFirstFight(a, 20)
    const gained = a.getState().run!.treePoints
    expect(gained).toBeGreaterThan(0)
    expect(disk.stored().earned).toBe(3 + gained)
    // A abandonne la run qui a versé ses points ; B, ouvert avant, achète avec le profil lu à son ouverture.
    a.quitRun()
    expect(b.buyNode('armure-peau')).toBeNull()
    expect(disk.stored()).toMatchObject({ earned: 3 + gained, points: 3 + gained - 1, nodes: ['armure-peau'] })
    expect(b.getState().profile).toEqual(disk.stored())
    // Rechargement : rien n'est perdu.
    expect(disk.tab().getState().profile.earned).toBe(3 + gained)
  })

  it('la même run dans deux onglets : l’onglet resté en arrière ne réécrit pas un profil périmé', () => {
    const disk = sharedStorage()
    const a = disk.tab()
    a.startRun('traqueuse')
    const b = disk.tab()
    b.continueRun('traqueuse')
    winFirstFight(b, 200)
    const fromB = disk.stored().earned
    expect(fromB).toBeGreaterThan(1)
    // A, resté sur l'état de départ de la même run, gagne un seul niveau : les points de B restent, rien de plus.
    winFirstFight(a, 20)
    expect(a.getState().run!.treePoints).toBeLessThan(fromB)
    expect(disk.stored().earned).toBe(fromB)
    expect(a.getState().profile.earned).toBe(fromB)
  })

  it('une run gardée en mémoire n’est jamais versée deux fois, même sortie des versements gardés par l’autre onglet', () => {
    const disk = sharedStorage()
    const a = disk.tab()
    a.startRun('ombre')
    winFirstFight(a, 20)
    const first = disk.stored().earned
    expect(first).toBeGreaterThan(0)
    // B joue et termine assez de runs pour faire sortir celle de A des versements gardés.
    const b = disk.tab()
    for (let i = 0; i < PROFILE_CREDITS_KEPT + 1; i++) {
      b.startRun('sentinelle')
      winFirstFight(b, 20)
      b.quitRun()
    }
    const before = disk.stored()
    expect(before.credits.some((c) => c.runId === a.getState().run!.id)).toBe(false)
    // A reprend sa run : un geste sans nouveau niveau ne reverse rien.
    a.dispatch({ type: 'pickCardReward', cardId: null })
    expect(disk.stored().earned).toBe(before.earned)
  })

  it('un achat de l’autre onglet arrive par refreshProfile : arbre affiché et run (prochain combat), sans réécrire la run', () => {
    const disk = sharedStorage(profileWith(2))
    const a = disk.tab()
    a.startRun('heretique')
    const b = disk.tab()
    expect(b.buyNode('armure-peau')).toBeNull()
    const savesBefore = disk.stored()
    a.refreshProfile()
    expect(a.getState().profile).toEqual(savesBefore)
    expect(a.getState().run?.nextTree).toEqual(['armure-peau'])
    expect(disk.storedRun('heretique')?.nextTree).toBeNull()
    // Rien de neuf : même référence, aucune notification.
    const listener = vi.fn()
    a.subscribe(listener)
    a.refreshProfile()
    expect(listener).not.toHaveBeenCalled()
  })

  it('stockage qui ne garde rien (mode privé) : le profil en mémoire fait foi', () => {
    const { store, profiles } = setup({ loadProfile: () => emptyProfile() })
    store.startRun('sentinelle')
    winFirstFight(store, 20)
    const earned = store.getState().profile.earned
    expect(earned).toBeGreaterThan(0)
    expect(store.buyNode('armure-peau')).toBeNull()
    expect(store.getState().profile).toMatchObject({ earned, nodes: ['armure-peau'] })
    expect(profiles.at(-1)).toBe(store.getState().profile)
  })
})
