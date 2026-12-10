// Profil du joueur : achat, échange de fourche, oubli, versement des points, réparation, stockage, vues de l'écran.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { setContent } from '../content'
import { CONTENT } from '../data'
import type { Profile, RunState } from '../types'
import {
  buyNode,
  canBuyNode,
  closeRunInProfile,
  creditRun,
  editTree,
  emptyProfile,
  loadProfile,
  PROFILE_CREDITS_KEPT,
  PROFILE_KEY,
  repairProfile,
  resetTree,
  saveProfile,
  treeEditable,
  treeView,
} from './profile'
import { allocationCost, isValidAllocation, treeNode } from './tree'

beforeAll(() => setContent(CONTENT))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const withPoints = (points: number): Profile => ({ ...emptyProfile(), points, earned: points })
const buyAll = (profile: Profile, ids: string[]) => ids.reduce(buyNode, profile)
const invariant = (p: Profile) => {
  expect(p.points).toBeGreaterThanOrEqual(0)
  expect(p.points + allocationCost(p.nodes)).toBe(p.earned)
  expect(isValidAllocation(p.nodes)).toBe(true)
}
const runAt = (id: string, treePoints: number, screen: RunState['screen'] = 'map') => ({ id, treePoints, screen })

describe('achat', () => {
  it('achète un nœud achetable et payable : points retirés, nœud ajouté dans l’ordre d’achat', () => {
    const p = buyAll(withPoints(5), ['armure-peau', 'force-affutage', 'force-armurerie'])
    expect(p.nodes).toEqual(['armure-peau', 'force-affutage', 'force-armurerie'])
    expect(p.points).toBe(1)
    invariant(p)
  })

  it('refuse sans le rang inférieur, sans points, déjà acheté, inconnu (même profil)', () => {
    const p = withPoints(3)
    expect(canBuyNode(p, 'force-armurerie')).toBe('locked')
    expect(buyNode(p, 'force-armurerie')).toBe(p)
    expect(canBuyNode(withPoints(0), 'force-affutage')).toBe('points')
    expect(buyNode(withPoints(0), 'force-affutage').nodes).toEqual([])
    const owned = buyNode(p, 'force-affutage')
    expect(canBuyNode(owned, 'force-affutage')).toBe('owned')
    expect(buyNode(owned, 'force-affutage')).toBe(owned)
    expect(canBuyNode(p, 'inconnu')).toBe('unknown')
    expect(buyNode(p, 'inconnu')).toBe(p)
  })

  it('échange gratuit des deux côtés d’une fourche, même sans point libre ; les rangs du dessus restent', () => {
    const chain = ['force-affutage', 'force-armurerie', 'force-rage', 'force-predateur', 'force-coups']
    const p = buyAll(withPoints(15), chain)
    expect(p.points).toBe(0)
    expect(canBuyNode(p, 'force-berserker')).toBe('swap')
    const swapped = buyNode(p, 'force-berserker')
    expect(swapped.nodes).toEqual(['force-affutage', 'force-armurerie', 'force-rage', 'force-berserker', 'force-coups'])
    expect(swapped.points).toBe(0)
    invariant(swapped)
    // Et retour.
    expect(buyNode(swapped, 'force-predateur').nodes).toEqual(chain)
    // Branche Héros : les deux Armes.
    const arme = buyAll(withPoints(1), ['heros-arme-a', 'heros-arme-b'])
    expect(arme.nodes).toEqual(['heros-arme-b'])
  })

  it('oubli : tout l’arbre, gratuit, tous les points rendus', () => {
    const p = buyAll(withPoints(10), ['armure-peau', 'armure-fonderie', 'armure-forgeron'])
    const reset = resetTree(p)
    expect(reset.nodes).toEqual([])
    expect(reset.points).toBe(10)
    expect(reset.earned).toBe(10)
    expect(resetTree(reset)).toBe(reset)
  })

  it('modification refusée pendant un combat (run en cours ou sauvegardée sur l’écran combat)', () => {
    const p = withPoints(3)
    expect(treeEditable(null)).toBe(true)
    expect(treeEditable({ screen: 'map' })).toBe(true)
    expect(treeEditable({ screen: 'levelup' })).toBe(true)
    expect(treeEditable({ screen: 'combat' })).toBe(false)
    expect(editTree(p, { screen: 'combat' }, { type: 'buy', nodeId: 'armure-peau' })).toEqual({ profile: p, refused: 'combat' })
    expect(editTree(p, { screen: 'combat' }, { type: 'reset' }).refused).toBe('combat')
    expect(editTree(p, { screen: 'reward' }, { type: 'buy', nodeId: 'armure-peau' }).profile.nodes).toEqual(['armure-peau'])
    expect(editTree(p, null, { type: 'buy', nodeId: 'force-rage' })).toEqual({ profile: p, refused: 'locked' })
    expect(editTree(withPoints(0), undefined, { type: 'buy', nodeId: 'armure-peau' }).refused).toBe('points')
  })
})

describe('versement des points', () => {
  it('idempotent : appliqué deux fois au même état, il verse une fois ; seuls les nouveaux points de la run comptent', () => {
    const once = creditRun(emptyProfile(), runAt('r1', 2))
    expect([once.points, once.earned]).toEqual([2, 2])
    expect(creditRun(once, runAt('r1', 2))).toBe(once)
    const more = creditRun(once, runAt('r1', 5))
    expect([more.points, more.earned]).toEqual([5, 5])
  })

  it('une run plus ancienne rechargée ne reprend rien ; une nouvelle run (autre id) verse ses propres points', () => {
    const p = creditRun(emptyProfile(), runAt('r1', 4))
    expect(creditRun(p, runAt('r1', 2))).toBe(p)
    const next = creditRun(p, runAt('r2', 3))
    expect([next.points, next.earned]).toEqual([7, 7])
    // Retour à la première run (deux onglets) : rien de plus tant qu'elle ne gagne pas de niveau.
    expect(creditRun(next, runAt('r1', 4))).toBe(next)
    expect(creditRun(next, runAt('r1', 5)).earned).toBe(8)
  })

  it('les points versés s’ajoutent aux points libres, même quand des nœuds sont achetés', () => {
    const p = buyNode(creditRun(emptyProfile(), runAt('r1', 1)), 'armure-peau')
    const q = creditRun(p, runAt('r1', 3))
    expect(q.points).toBe(2)
    invariant(q)
  })

  it('fin de run : versée puis comptée une seule fois ; une run en cours n’est pas comptée', () => {
    const p = closeRunInProfile(emptyProfile(), runAt('r1', 3, 'defeat'))
    expect([p.points, p.runs]).toEqual([3, 1])
    expect(closeRunInProfile(p, runAt('r1', 3, 'defeat'))).toBe(p)
    expect(closeRunInProfile(p, runAt('r2', 0, 'map'))).toBe(p)
    const won = closeRunInProfile(p, runAt('r2', 0, 'victory'))
    expect([won.points, won.runs]).toEqual([3, 2])
  })

  it('versements bornés aux runs récentes', () => {
    let p = emptyProfile()
    for (let i = 0; i < PROFILE_CREDITS_KEPT + 5; i++) p = creditRun(p, runAt(`r${i}`, 1))
    expect(p.credits).toHaveLength(PROFILE_CREDITS_KEPT)
    expect(p.earned).toBe(PROFILE_CREDITS_KEPT + 5)
    expect(p.credits.at(-1)!.runId).toBe(`r${PROFILE_CREDITS_KEPT + 4}`)
  })
})

describe('réparation', () => {
  it('absent, texte, liste, nombre : profil vide, jamais d’exception', () => {
    for (const raw of [null, undefined, 'texte', 42, [], true]) expect(repairProfile(raw)).toEqual(emptyProfile())
  })

  it('nombres négatifs ou non entiers → 0 ; nœuds inconnus ou en double retirés', () => {
    const p = repairProfile({ points: -3, earned: 2.5, runs: 'deux', nodes: ['armure-peau', 'inconnu', 'armure-peau'], credits: 'x' })
    expect(p).toEqual({ version: 1, points: 0, earned: 1, nodes: ['armure-peau'], credits: [], runs: 0 })
    invariant(p)
  })

  it('earned relevé au moins à points + coût (on ne perd jamais de points)', () => {
    const p = repairProfile({ points: 2, earned: 1, nodes: ['armure-peau', 'armure-fonderie'], credits: [] })
    expect(p).toMatchObject({ points: 2, earned: 5, nodes: ['armure-peau', 'armure-fonderie'] })
    invariant(p)
  })

  it('allocation invalide ou coûts changés : oubli complet, tous les points gardés', () => {
    const invalid = repairProfile({ points: 1, earned: 3, nodes: ['force-armurerie'] })
    expect(invalid).toMatchObject({ points: 3, earned: 3, nodes: [] })
    const fork = repairProfile({ points: 0, earned: 2, nodes: ['heros-arme-a', 'heros-arme-b'] })
    expect(fork).toMatchObject({ points: 2, earned: 2, nodes: [] })
    // Coûts baissés par une vague suivante : points + coût < earned.
    const cheaper = repairProfile({ points: 1, earned: 9, nodes: ['armure-peau'] })
    expect(cheaper).toMatchObject({ points: 9, earned: 9, nodes: [] })
    for (const p of [invalid, fork, cheaper]) invariant(p)
  })

  it('versements : entrées valides gardées (la dernière d’une run l’emporte), forme à un seul versement acceptée', () => {
    const p = repairProfile({
      points: 3,
      earned: 3,
      nodes: [],
      credits: [{ runId: 'a', points: 1 }, { runId: '', points: 2 }, null, { runId: 'b', points: -1, closed: true }, { runId: 'a', points: 3 }],
    })
    expect(p.credits).toEqual([
      { runId: 'b', points: 0, closed: true },
      { runId: 'a', points: 3 },
    ])
    expect(repairProfile({ points: 1, earned: 1, nodes: [], credit: { runId: 'x', points: 1 } }).credits).toEqual([{ runId: 'x', points: 1 }])
  })
})

describe('stockage', () => {
  class FakeStorage {
    data = new Map<string, string>()
    getItem(key: string) {
      return this.data.get(key) ?? null
    }
    setItem(key: string, value: string) {
      this.data.set(key, String(value))
    }
    removeItem(key: string) {
      this.data.delete(key)
    }
  }

  it('aller-retour sans perte sous sa propre clé ; illisible : profil vide', () => {
    const storage = new FakeStorage()
    vi.stubGlobal('localStorage', storage)
    const p = buyNode(creditRun(emptyProfile(), runAt('r1', 3)), 'armure-peau')
    saveProfile(p)
    expect(storage.data.has(PROFILE_KEY)).toBe(true)
    expect(PROFILE_KEY).toBe('cardshero.profile.v1')
    expect(loadProfile()).toEqual(p)
    storage.setItem(PROFILE_KEY, '{cassé')
    expect(loadProfile()).toEqual(emptyProfile())
  })

  it('ne lève jamais d’exception sans stockage ou quand il en lève', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => {
        throw new Error('SecurityError')
      },
    })
    expect(() => saveProfile(emptyProfile())).not.toThrow()
    expect(loadProfile()).toEqual(emptyProfile())
  })
})

describe('vue de l’arbre', () => {
  it('cinq colonnes, nom du héros sur la branche Héros, versions du héros affiché, états et lignes d’état', () => {
    const p = buyAll(withPoints(4), ['heros-arme-a', 'armure-peau'])
    const view = treeView(p, 'traqueuse')
    expect(view).toMatchObject({ heroId: 'traqueuse', points: 2, earned: 4, spent: 2 })
    expect(view.branches.map((b) => b.name)).toEqual(['Force', 'Armure', 'Chance', 'Pouvoirs', 'La Traqueuse'])
    expect(view.branches.map((b) => b.nodes.length)).toEqual([9, 9, 10, 6, 6])
    const nodes = Object.fromEntries(view.branches.flatMap((b) => b.nodes).map((n) => [n.id, n]))
    expect(nodes['heros-arme-a']).toMatchObject({ name: 'Tir incendiaire', state: 'owned', status: 'Acheté', side: 'a', pair: 'heros-arme-b' })
    expect(nodes['heros-arme-b']).toMatchObject({ name: 'Tir barbelé', state: 'swap', status: 'Échanger avec Tir incendiaire (gratuit)', side: 'b' })
    expect(nodes['armure-fonderie']).toMatchObject({ state: 'available', status: `Coût ${treeNode('armure-fonderie')!.cost}`, unlocks: ['garde-de-fer', 'cuirasse'] })
    // Coût lu dans les données (réglé par l'équilibrage) : il manque le coût moins les 2 points libres.
    const missing = treeNode('heros-talent')!.cost - 2
    expect(missing).toBeGreaterThan(1)
    expect(nodes['heros-talent']).toMatchObject({ name: 'Pisteuse', state: 'expensive', status: `Il manque ${missing} points` })
    expect(nodes['force-rage']).toMatchObject({ state: 'locked', status: 'Prends d’abord un nœud du rang 2' })
    expect(nodes['force-affutage'].side).toBeUndefined()
    // Pouvoirs : noms et glyphes des pouvoirs du héros.
    expect(nodes['pouvoirs-eveil']).toMatchObject({ text: 'Débloque Mise à mort', glyph: 'power-mise-a-mort' })
    expect(nodes['pouvoirs-discipline']).toMatchObject({ glyph: 'power-recuperation', upgradesPower: 'recuperation' })
    expect(view.branches[3].glyph).toBe('power-recuperation')
    expect(nodes['chance-tacticien'].status).toBe('Prends d’abord un nœud du rang 4')
  })
})
