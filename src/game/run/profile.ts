// Profil du joueur (REGLES §7.15) : l'arbre de compétences, gardé d'une run à l'autre et entre les héros, hors de la
// sauvegarde de la run. Fonctions pures (achat, échange de fourche, oubli, versement des points, réparation, vues pour
// l'écran de l'arbre) ; seules loadProfile et saveProfile touchent au stockage, protégées comme les sauvegardes.
import { getContent } from '../content'
import type { HeroId, Profile, ProfileCredit, RunState, TreeBranch, TreeNodeDef } from '../types'
import { readJson, writeJson } from './storage'
import { allocationCost, forkPartner, isValidAllocation, nodeText, nodeVersion, treeNode, treeNodes } from './tree'

export const PROFILE_KEY = 'cardshero.profile.v1'
/** Versements gardés (runs les plus récentes) : une run rechargée ne reprend rien, une run nouvelle verse les siens. */
export const PROFILE_CREDITS_KEPT = 20

export function emptyProfile(): Profile {
  return { version: 1, points: 0, earned: 0, nodes: [], credits: [], runs: 0 }
}

// ---------------------------------------------------------------------------
// Achat, échange, oubli
// ---------------------------------------------------------------------------

/**
 * Peut-on cliquer sur ce nœud ? 'ok' : achetable et payable ; 'swap' : l'autre côté de sa fourche est acheté, l'échange
 * est gratuit (même rang, même coût) ; 'owned' : déjà acheté ; 'locked' : aucun nœud du rang inférieur de sa branche ;
 * 'points' : pas assez de points ; 'unknown' : nœud inconnu.
 */
export type BuyCheck = 'ok' | 'swap' | 'owned' | 'locked' | 'points' | 'unknown'

const ownsTier = (nodes: readonly string[], branch: TreeBranch, tier: number) =>
  nodes.some((id) => {
    const n = treeNode(id)
    return n?.branch === branch && n.tier === tier
  })

export function canBuyNode(profile: Pick<Profile, 'nodes' | 'points'>, nodeId: string): BuyCheck {
  const node = treeNode(nodeId)
  if (!node) return 'unknown'
  if (profile.nodes.includes(nodeId)) return 'owned'
  const partner = forkPartner(node)
  if (partner && profile.nodes.includes(partner.id)) return node.cost - partner.cost > profile.points ? 'points' : 'swap'
  if (node.tier > 1 && !ownsTier(profile.nodes, node.branch, node.tier - 1)) return 'locked'
  return node.cost > profile.points ? 'points' : 'ok'
}

/**
 * Achète le nœud, ou l'échange avec l'autre côté de sa fourche (sans frais ; les nœuds au-dessus restent valides,
 * puisqu'ils demandent « un nœud du rang inférieur », quel qu'il soit). Refus : le même profil (même référence).
 */
export function buyNode(profile: Profile, nodeId: string): Profile {
  const check = canBuyNode(profile, nodeId)
  const node = treeNode(nodeId)
  if (!node) return profile
  if (check === 'ok') return { ...profile, nodes: [...profile.nodes, nodeId], points: profile.points - node.cost }
  const partner = forkPartner(node)
  if (check !== 'swap' || !partner) return profile
  return {
    ...profile,
    nodes: profile.nodes.map((id) => (id === partner.id ? nodeId : id)),
    points: profile.points - (node.cost - partner.cost),
  }
}

/** Oubli de tout l'arbre, gratuit et sans limite : tous les points reviennent. */
export function resetTree(profile: Profile): Profile {
  if (!profile.nodes.length && profile.points === profile.earned) return profile
  return { ...profile, nodes: [], points: profile.earned }
}

/** Ce que l'écran de l'arbre peut demander au profil. */
export type TreeEdit = { type: 'buy'; nodeId: string } | { type: 'reset' }

/** Refus d'une modification : combat en cours, ou la raison de canBuyNode. */
export type TreeEditRefusal = 'combat' | Exclude<BuyCheck, 'ok' | 'swap'>

/** L'arbre se modifie hors combat seulement (run en mémoire ou sauvegardée sur l'écran 'combat' : lecture seule). */
export function treeEditable(run: Pick<RunState, 'screen'> | null | undefined): boolean {
  return run?.screen !== 'combat'
}

/**
 * Applique une modification de l'arbre au profil, refusée pendant un combat. Le magasin enregistre ensuite le profil
 * et envoie `{ type: 'setTree', nodes: profile.nodes }` à la run en cours (effet au prochain combat).
 */
export function editTree(
  profile: Profile,
  run: Pick<RunState, 'screen'> | null | undefined,
  edit: TreeEdit,
): { profile: Profile; refused?: TreeEditRefusal } {
  if (!treeEditable(run)) return { profile, refused: 'combat' }
  if (edit.type === 'reset') return { profile: resetTree(profile) }
  const check = canBuyNode(profile, edit.nodeId)
  if (check !== 'ok' && check !== 'swap') return { profile, refused: check }
  return { profile: buyNode(profile, edit.nodeId) }
}

// ---------------------------------------------------------------------------
// Versement des points
// ---------------------------------------------------------------------------

const keep = (credits: ProfileCredit[]) => credits.slice(-PROFILE_CREDITS_KEPT)

/**
 * Verse au profil les points gagnés par la run qui ne l'ont pas encore été. Idempotent : appliqué deux fois au même
 * état, il verse une fois ; un état plus ancien de la run (moins de points) ne reprend rien ; une autre run (autre id)
 * verse ses propres points. Le magasin l'appelle à chaque changement de la run, avant de l'écrire. `known` : points de
 * cette run déjà versés à la connaissance de l'appelant (l'onglet qui la garde en mémoire) ; ils comptent même quand
 * un autre onglet a fait sortir ce versement des PROFILE_CREDITS_KEPT gardés, pour ne jamais verser deux fois.
 */
export function creditRun(profile: Profile, run: Pick<RunState, 'id' | 'treePoints'>, known = 0): Profile {
  const total = Math.max(0, Math.floor(run.treePoints))
  const i = profile.credits.findIndex((c) => c.runId === run.id)
  const already = Math.max(i >= 0 ? profile.credits[i].points : 0, known)
  const delta = total - already
  if (delta <= 0) return profile
  const entry: ProfileCredit = { ...(i >= 0 ? profile.credits[i] : { runId: run.id }), points: total }
  return {
    ...profile,
    points: profile.points + delta,
    earned: profile.earned + delta,
    credits: keep([...profile.credits.filter((_, j) => j !== i), entry]),
  }
}

/** Fin de run (victoire ou défaite) : points versés, puis la run comptée une fois dans Profile.runs. */
export function closeRunInProfile(profile: Profile, run: Pick<RunState, 'id' | 'treePoints' | 'screen'>, known = 0): Profile {
  if (run.screen !== 'victory' && run.screen !== 'defeat') return profile
  const credited = creditRun(profile, run, known)
  const i = credited.credits.findIndex((c) => c.runId === run.id)
  if (i >= 0 && credited.credits[i].closed) return credited
  const entry: ProfileCredit = { ...(i >= 0 ? credited.credits[i] : { runId: run.id, points: 0 }), closed: true }
  return {
    ...credited,
    credits: keep([...credited.credits.filter((_, j) => j !== i), entry]),
    runs: credited.runs + 1,
  }
}

// ---------------------------------------------------------------------------
// Réparation (lecture d'un profil abîmé) : jamais d'exception, jamais de points perdus
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>
const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
/** Entier ≥ 0, sinon 0. */
const count = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : 0)

function repairCredits(raw: Obj): ProfileCredit[] {
  // Forme du document de conception (un seul versement) acceptée aussi.
  const list = Array.isArray(raw.credits) ? raw.credits : isObject(raw.credit) ? [raw.credit] : []
  const byRun = new Map<string, ProfileCredit>()
  for (const c of list) {
    if (!isObject(c) || typeof c.runId !== 'string' || !c.runId) continue
    byRun.delete(c.runId)
    byRun.set(c.runId, { runId: c.runId, points: count(c.points), ...(c.closed === true ? { closed: true as const } : {}) })
  }
  return keep([...byRun.values()])
}

/**
 * Profil lisible depuis n'importe quelle donnée : objet absent ou illisible → profil vide ; nombres non entiers ou
 * négatifs → 0 ; nœuds inconnus ou en double retirés ; earned relevé au moins à points + coût des nœuds (on ne perd
 * jamais de points) ; allocation invalide, ou points + coût ≠ earned (coûts changés par une vague suivante) → oubli
 * complet (nodes vide, points = earned). Pas de points rétroactifs : un profil neuf part de zéro.
 */
export function repairProfile(raw: unknown): Profile {
  if (!isObject(raw)) return emptyProfile()
  const known = new Set(treeNodes().map((n) => n.id))
  const nodes = Array.isArray(raw.nodes)
    ? [...new Set(raw.nodes.filter((id): id is string => typeof id === 'string' && known.has(id)))]
    : []
  let points = count(raw.points)
  const cost = allocationCost(nodes)
  const earned = Math.max(count(raw.earned), points + cost)
  let kept = nodes
  if (!isValidAllocation(nodes) || points + cost !== earned) {
    kept = []
    points = earned
  }
  return { version: 1, points, earned, nodes: kept, credits: repairCredits(raw), runs: count(raw.runs) }
}

/** Profil enregistré, réparé ; jamais d'exception (stockage absent, donnée illisible : profil vide). */
export function loadProfile(): Profile {
  try {
    return repairProfile(readJson(PROFILE_KEY))
  } catch {
    return emptyProfile()
  }
}

/** Enregistre le profil (accès protégé : en cas d'échec, la partie continue). */
export function saveProfile(profile: Profile): void {
  writeJson(PROFILE_KEY, profile)
}

// ---------------------------------------------------------------------------
// Vues de l'arbre pour l'interface (version du héros affiché)
// ---------------------------------------------------------------------------

/**
 * État d'un jeton : acheté ; achetable ; trop cher ; verrouillé (rang inférieur manquant) ; côté non pris d'une
 * fourche dont l'autre est acheté (échange gratuit).
 */
export type NodeState = 'owned' | 'available' | 'expensive' | 'locked' | 'swap'

export interface TreeNodeView {
  id: string
  branch: TreeBranch
  tier: number
  /** Fourche : côté 'a' ou 'b' (ordre des données) ; absent : nœud seul à son rang. */
  side?: 'a' | 'b'
  /** L'autre nœud de la fourche. */
  pair?: string
  cost: number
  /** Nom, texte et glyphe de la version du héros affiché ; `{pouvoir N}` remplacé par le nom de son pouvoir. */
  name: string
  text: string
  /** Nom d'icône : 'pouvoir-1' / 'pouvoir-2' deviennent le glyphe du pouvoir du héros ('power-<id>'). */
  glyph: string
  state: NodeState
  check: BuyCheck
  /** Ligne d'état de l'infobulle : « Coût 3 », « Acheté », « Il manque 2 points »… */
  status: string
  /** Discipline, Transcendance : pouvoir du héros amélioré (texte amélioré : describePower(def, true), ton 'up'). */
  upgradesPower?: string
  /** Cartes (identifiants) que le nœud met dans les pools. */
  unlocks: string[]
}

export interface TreeBranchView {
  branch: TreeBranch
  /** Force, Armure, Chance, Pouvoirs ; la branche Héros porte le nom du héros affiché. */
  name: string
  /** En-tête : glyphe de la branche (Pouvoirs : celui du pouvoir 1 du héros ; Héros : aucun, teinte du héros). */
  glyph?: string
  /** Nœuds par rang croissant (rang 1 en premier), les deux côtés d'une fourche à la suite. */
  nodes: TreeNodeView[]
}

export interface TreeView {
  heroId: HeroId
  /** Points à dépenser, gagnés en tout, dépensés. */
  points: number
  earned: number
  spent: number
  branches: TreeBranchView[]
}

const BRANCHES: { branch: TreeBranch; name: string; glyph?: string }[] = [
  { branch: 'force', name: 'Force', glyph: 'effect-force' },
  { branch: 'armure', name: 'Armure', glyph: 'effect-armure' },
  { branch: 'chance', name: 'Chance', glyph: 'effect-chance' },
  { branch: 'pouvoirs', name: 'Pouvoirs' },
  { branch: 'heros', name: 'Héros' },
]

/** Glyphe du pouvoir de l'emplacement donné du héros (`power-<id>`), sinon le nom générique. */
function powerGlyph(heroId: HeroId, glyph: string): string {
  const slot = glyph === 'pouvoir-1' ? 0 : glyph === 'pouvoir-2' ? 1 : null
  if (slot === null) return glyph
  const content = getContent()
  const id = content.heroes[heroId]?.powers?.[slot]
  return (id && content.powers?.[id]?.glyph) || glyph
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

function nodeView(profile: Profile, heroId: HeroId, node: TreeNodeDef): TreeNodeView {
  const content = getContent()
  const version = nodeVersion(node, heroId)
  const partner = forkPartner(node)
  const check = canBuyNode(profile, node.id)
  const state: NodeState =
    check === 'owned' ? 'owned' : check === 'swap' ? 'swap' : check === 'locked' ? 'locked' : check === 'points' ? 'expensive' : 'available'
  const status =
    check === 'owned'
      ? 'Acheté'
      : check === 'swap' && partner
        ? `Échanger avec ${nodeVersion(partner, heroId).name} (gratuit)`
        : check === 'locked'
          ? `Prends d’abord un nœud du rang ${node.tier - 1}`
          : check === 'points'
            ? `Il manque ${plural(Math.max(1, node.cost - profile.points), 'point')}`
            : `Coût ${node.cost}`
  const powerIds = content.heroes[heroId]?.powers ?? []
  const upgraded = version.upgradePower ? powerIds[version.upgradePower - 1] : undefined
  const sideOf = partner ? (treeNodes().indexOf(node) < treeNodes().indexOf(partner) ? 'a' : 'b') : undefined
  return {
    id: node.id,
    branch: node.branch,
    tier: node.tier,
    ...(sideOf ? { side: sideOf, pair: partner!.id } : {}),
    cost: node.cost,
    name: version.name,
    text: nodeText(node, heroId),
    glyph: powerGlyph(heroId, version.glyph),
    state,
    check,
    status,
    ...(upgraded && content.powers?.[upgraded] ? { upgradesPower: upgraded } : {}),
    unlocks: Object.values(content.cards)
      .filter((c) => c.unlock === node.id)
      .map((c) => c.id),
  }
}

/** L'arbre tel que l'écran le montre pour ce héros : une colonne par branche, chaque nœud avec son état. */
export function treeView(profile: Profile, heroId: HeroId): TreeView {
  const hero = getContent().heroes[heroId]
  const nodes = treeNodes()
  const branches = BRANCHES.map(({ branch, name, glyph }) => ({
    branch,
    name: branch === 'heros' ? (hero?.name ?? name) : name,
    ...(branch === 'pouvoirs' ? { glyph: powerGlyph(heroId, 'pouvoir-1') } : glyph ? { glyph } : {}),
    nodes: nodes
      .filter((n) => n.branch === branch)
      .sort((a, b) => a.tier - b.tier)
      .map((n) => nodeView(profile, heroId, n)),
  })).filter((b) => b.nodes.length)
  return { heroId, points: profile.points, earned: profile.earned, spent: profile.earned - profile.points, branches }
}
