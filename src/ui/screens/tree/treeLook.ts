// Règles pures de l'écran de l'arbre (testées) : teinte des branches, placement des jetons dans la zone sûre, traits
// entre les rangs, navigation au clavier, textes courts (points, oubli), pouvoir montré par un nœud Pouvoirs et
// onglets des pages de l'arbre.
import { getContent } from '../../../game/content'
import { describePower, resolvePower } from '../../../game/engine'
import { nodeVersion, treeNode } from '../../../game/run'
import type { TreeNodeView, TreeView } from '../../../game/run'
import type { CardPalette, HeroId, TextLine, TreeBranch } from '../../../game/types'
import type { EffectTone } from '../../components/effectLook'
import { powerIcon } from '../../icons/glyphs'
import type { IconName } from '../../icons/Icon'
import { STAGE } from '../../stage'

// ---------------------------------------------------------------------------
// Teintes
// ---------------------------------------------------------------------------

/** Teinte d'une branche : Force corail, Armure anthracite, Chance cyan, Pouvoirs crème, Héros la teinte de sa carte. */
export function branchPalette(branch: TreeBranch, heroPalette: CardPalette): CardPalette {
  switch (branch) {
    case 'force':
      return 'rouge'
    case 'armure':
      return 'sombre'
    case 'chance':
      return 'cyan'
    case 'pouvoirs':
      return 'creme'
    case 'heros':
      return heroPalette
  }
}

/** Ton du jeton d'une teinte : liseré et icône d'un nœud cerclé, aplat d'un nœud acheté (EffectDisc). */
export const PALETTE_TONES: Record<CardPalette, EffectTone> = { creme: 'neutral', sombre: 'sombre', rouge: 'bad', cyan: 'good' }

/** Icône d'un nœud ou d'un en-tête : son glyphe s'il est dessiné, sinon l'étoile générique des pouvoirs. */
export function nodeIcon(glyph: string): IconName {
  return powerIcon(glyph)
}

// ---------------------------------------------------------------------------
// Placement : en px logiques de la zone sûre (1600 × 900), repris des jetons de tokens.css (testé)
// ---------------------------------------------------------------------------

/** Diamètre d'un jeton (tokens.css : --tree-node, égal à --effect-badge-xl). */
export const TREE_NODE = 48
/** Grille (tokens.css : --tree-col, --tree-fork, --tree-row, --tree-bottom, --tree-head). */
export const TREE_GRID = { col: 280, fork: 46, row: 104, bottom: 730, head: 126 } as const
/** Écart entre le bout d'un trait et le jeton (tokens.css : --tree-line-gap). */
export const TREE_LINE_GAP = 6
/** Bas de la pastille de coût sous le centre d'un jeton (à cheval sur son bord, tokens.css : --tree-cost-h). */
export const TREE_COST_DROP = TREE_NODE / 2 + 8
/** Jonction des traits d'une fourche, au-dessous du rang qu'elle ouvre. */
const JUNCTION_DROP = 60

export interface TreeSpot {
  id: string
  branch: TreeBranch
  tier: number
  x: number
  y: number
  side?: 'a' | 'b'
}

export interface TreeColumn {
  branch: TreeBranch
  x: number
}

/** Trait fermé (rang du dessous pas encore pris), ouvert (rang du dessus achetable) ou acheté (les deux bouts pris). */
export type TreeLineState = 'idle' | 'open' | 'owned'

export interface TreeLine {
  key: string
  branch: TreeBranch
  d: string
  state: TreeLineState
}

export interface TreeLayout {
  columns: TreeColumn[]
  spots: TreeSpot[]
  lines: TreeLine[]
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** y du centre des jetons d'un rang : rang 1 en bas, un pas de --tree-row par rang. */
export function tierY(tier: number): number {
  return TREE_GRID.bottom - (tier - 1) * TREE_GRID.row
}

/** x du centre de la colonne i parmi n, centrées dans la zone sûre. */
export function columnX(i: number, n: number): number {
  return STAGE.width / 2 + (i - (n - 1) / 2) * TREE_GRID.col
}

interface Pt {
  x: number
  y: number
}

/** Point à `dist` de `from`, vers `to`. */
function toward(from: Pt, to: Pt, dist: number): Pt {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const len = Math.hypot(dx, dy) || 1
  return { x: from.x + (dx * dist) / len, y: from.y + (dy * dist) / len }
}

const seg = (a: Pt, b: Pt) => `M${r1(a.x)} ${r1(a.y)} L${r1(b.x)} ${r1(b.y)}`

/** Bout bas d'un trait qui part du haut d'un jeton (vers `to`). */
const fromTop = (spot: Pt, to: Pt) => toward(spot, to, TREE_NODE / 2 + TREE_LINE_GAP)

/**
 * Bout haut d'un trait qui arrive sous un jeton (depuis `from`) : à la verticale, sous la pastille de coût ; en
 * diagonale (fourche), à côté d'elle.
 */
function intoBottom(spot: Pt, from: Pt): Pt {
  if (Math.abs(from.x - spot.x) < 1) return { x: spot.x, y: spot.y + TREE_COST_DROP + TREE_LINE_GAP }
  return toward(spot, from, TREE_NODE / 2 + TREE_LINE_GAP + 4)
}

const owned = (n: TreeNodeView) => n.state === 'owned'

/**
 * Jetons et traits de l'arbre : une colonne par branche, les deux côtés d'une fourche de part et d'autre de l'axe ;
 * chaque rang relié au rang du dessous. Deux nœuds seuls : un trait droit. Une fourche (en haut ou en bas) : un Y (ou
 * un Y renversé) dont la jonction est sur l'axe de la colonne, sous le rang du dessus.
 */
export function treeLayout(view: TreeView): TreeLayout {
  const n = view.branches.length
  const columns: TreeColumn[] = []
  const spots: TreeSpot[] = []
  const lines: TreeLine[] = []
  view.branches.forEach((b, i) => {
    const x = columnX(i, n)
    columns.push({ branch: b.branch, x })
    const byTier = new Map<number, TreeNodeView[]>()
    for (const node of b.nodes) byTier.set(node.tier, [...(byTier.get(node.tier) ?? []), node])
    const at = new Map<string, Pt>()
    for (const node of b.nodes) {
      const dx = node.side === 'a' ? -TREE_GRID.fork : node.side === 'b' ? TREE_GRID.fork : 0
      const spot: TreeSpot = {
        id: node.id,
        branch: b.branch,
        tier: node.tier,
        x: x + dx,
        y: tierY(node.tier),
        ...(node.side ? { side: node.side } : {}),
      }
      spots.push(spot)
      at.set(node.id, spot)
    }
    const tiers = [...byTier.keys()].sort((p, q) => p - q)
    for (const tier of tiers) {
      const lower = byTier.get(tier - 1)
      const upper = byTier.get(tier)
      if (!lower || !upper) continue
      const open = lower.some(owned)
      const upState = (u: TreeNodeView): TreeLineState => (open && owned(u) ? 'owned' : open ? 'open' : 'idle')
      const key = (a: string, z: string) => `${b.branch}:${a}>${z}`
      if (lower.length === 1 && upper.length === 1) {
        const l = at.get(lower[0].id)!
        const u = at.get(upper[0].id)!
        lines.push({ key: key(lower[0].id, upper[0].id), branch: b.branch, d: seg(fromTop(l, u), intoBottom(u, l)), state: upState(upper[0]) })
        continue
      }
      const junction: Pt = { x, y: tierY(tier) + JUNCTION_DROP }
      for (const l of lower) {
        const p = at.get(l.id)!
        lines.push({ key: key(l.id, 'j'), branch: b.branch, d: seg(fromTop(p, junction), junction), state: owned(l) ? 'owned' : 'idle' })
      }
      for (const u of upper) {
        const p = at.get(u.id)!
        lines.push({ key: key('j', u.id), branch: b.branch, d: seg(junction, intoBottom(p, junction)), state: upState(u) })
      }
    }
  })
  return { columns, spots, lines }
}

// ---------------------------------------------------------------------------
// Navigation au clavier
// ---------------------------------------------------------------------------

export type TreeDirection = 'up' | 'down' | 'left' | 'right'

const KEY_DIRECTIONS: Record<string, TreeDirection> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

/** Direction d'une flèche du clavier, sinon null. */
export function keyDirection(key: string): TreeDirection | null {
  return KEY_DIRECTIONS[key] ?? null
}

/**
 * Nœud voisin dans une direction. Haut et bas restent dans la branche (rang voisin, côté le plus proche, le côté
 * gauche à égalité) ; gauche et droite passent à l'autre côté d'une fourche, puis à la colonne voisine, au même rang
 * de préférence. Null au bord de l'arbre.
 */
export function neighborNode(spots: readonly TreeSpot[], fromId: string, dir: TreeDirection): string | null {
  const from = spots.find((s) => s.id === fromId)
  if (!from) return null
  const vertical = dir === 'up' || dir === 'down'
  const candidates = spots.filter((s) => {
    if (s.id === from.id) return false
    if (vertical && s.branch !== from.branch) return false
    switch (dir) {
      case 'up':
        return s.y < from.y - 1
      case 'down':
        return s.y > from.y + 1
      case 'left':
        return s.x < from.x - 1
      case 'right':
        return s.x > from.x + 1
    }
  })
  let best: TreeSpot | null = null
  let bestScore = Infinity
  for (const s of candidates) {
    const dx = Math.abs(s.x - from.x)
    const dy = Math.abs(s.y - from.y)
    const score = vertical ? dy * 4 + dx : dx + dy * 3
    if (score < bestScore - 1e-6 || (Math.abs(score - bestScore) <= 1e-6 && best && s.x < best.x)) {
      best = s
      bestScore = score
    }
  }
  return best?.id ?? null
}

/** Nœud qui prend le focus à l'ouverture : le premier achetable (ordre des branches), sinon le premier de l'arbre. */
export function entryNode(view: TreeView): string | null {
  const all = view.branches.flatMap((b) => b.nodes)
  return (all.find((n) => n.state === 'available') ?? all[0])?.id ?? null
}

// ---------------------------------------------------------------------------
// Textes
// ---------------------------------------------------------------------------

/** « 1 point », « 12 points ». */
export function pointsText(n: number): string {
  return `${n} point${Math.abs(n) > 1 ? 's' : ''}`
}

/** Points gagnés (montée de niveau, fin de run) : « +1 point d'arbre », « +5 points d'arbre ». */
export function pointsGainText(points: number): string {
  return points === 1 ? '+1 point d’arbre' : `+${points} points d’arbre`
}

/** Nom accessible d'un accès à l'arbre : « Arbre de compétences, 3 points à dépenser ». */
export function treeAccessLabel(points: number): string {
  return points > 0 ? `Arbre de compétences, ${pointsText(points)} à dépenser` : 'Arbre de compétences'
}

/** Question de l'oubli, en une ligne : « Rendre les 23 points ? ». */
export function resetQuestion(spent: number): string {
  return spent === 1 ? 'Rendre le point ?' : `Rendre les ${spent} points ?`
}

/** Ligne lue par les lecteurs d'écran après un achat ou un échange réussi. */
export function boughtText(node: Pick<TreeNodeView, 'name' | 'check'>, partnerName?: string): string {
  return node.check === 'swap' && partnerName ? `${node.name} à la place de ${partnerName}` : `${node.name} acheté`
}

/** Nom accessible d'un jeton : nom, effet, puis la ligne d'état (« Coût 3 », « Acheté »…). */
export function nodeLabel(node: Pick<TreeNodeView, 'name' | 'text' | 'status'>): string {
  return `${node.name} : ${node.text}. ${node.status}`
}

// ---------------------------------------------------------------------------
// Pages de l'arbre : des onglets en bas de l'écran. Affichage seulement pour l'instant : la page 1 porte tout l'arbre,
// les suivantes n'ont pas encore de nœuds (débloquées, elles restent « À venir »).
// ---------------------------------------------------------------------------

export interface TreePageDef {
  /** Numéro écrit sur l'onglet. */
  label: string
  /** Points à dépenser dans la page précédente pour la débloquer (0 : ouverte d'emblée). */
  unlock: number
  /** Faux tant que la page n'a pas d'arbre. */
  built: boolean
}

export const TREE_PAGES: readonly TreePageDef[] = [
  { label: '1', unlock: 0, built: true },
  { label: '2', unlock: 50, built: false },
  { label: '3', unlock: 50, built: false },
]

/**
 * Ouverte (son arbre s'affiche), à venir (débloquée mais encore vide), prochaine à débloquer (la précédente est
 * ouverte : sa progression se voit), verrouillée (la précédente ne l'est pas encore).
 */
export type TreePageState = 'open' | 'soon' | 'next' | 'locked'

export interface TreePageView {
  index: number
  label: string
  state: TreePageState
  /** Points dépensés dans la page précédente, plafonnés au seuil (0 pour la page 1). */
  progress: number
  /** Seuil de la page (0 pour la page 1). */
  unlock: number
  /** Numéro de la page précédente, absent pour la première. */
  previous?: string
}

/**
 * Onglets des pages : `spent[i]` points dépensés dans la page i. Une page se débloque quand la précédente est
 * débloquée et que son seuil y a été dépensé ; seule la première page verrouillée montre sa progression.
 */
export function treePages(spent: readonly number[], pages: readonly TreePageDef[] = TREE_PAGES): TreePageView[] {
  const out: TreePageView[] = []
  pages.forEach((page, i) => {
    const prev = out[i - 1]
    const prevUnlocked = !prev || prev.state === 'open' || prev.state === 'soon'
    const before = i === 0 ? 0 : (spent[i - 1] ?? 0)
    const unlocked = i === 0 || (prevUnlocked && before >= page.unlock)
    const state: TreePageState = unlocked ? (page.built ? 'open' : 'soon') : prevUnlocked ? 'next' : 'locked'
    out.push({
      index: i,
      label: page.label,
      state,
      progress: i === 0 ? 0 : Math.min(before, page.unlock),
      unlock: i === 0 ? 0 : page.unlock,
      ...(i > 0 ? { previous: pages[i - 1].label } : {}),
    })
  })
  return out
}

/** Condition d'une page : « Se débloque après 50 points dépensés en page 1 ». Vide pour la page 1. */
export function pageUnlockText(page: TreePageView): string {
  return page.previous ? `Se débloque après ${pointsText(page.unlock)} dépensés en page ${page.previous}` : ''
}

/** Ligne d'état d'un onglet : « 12 / 50 », « Débloque d'abord la page 2 », « À venir », « Page affichée ». */
export function pageStatusText(page: TreePageView): string {
  switch (page.state) {
    case 'open':
      return 'Page affichée'
    case 'soon':
      return 'À venir'
    case 'next':
      return `${page.progress} / ${page.unlock}`
    case 'locked':
      return `Débloque d’abord la page ${page.previous}`
  }
}

/**
 * Nom accessible d'un onglet (et ligne lue au clic sur une page fermée) : « Page 1 », « Page 2, à venir »,
 * « Page 2, verrouillée : se débloque après 50 points dépensés en page 1 (12 / 50) », « Page 3, verrouillée :
 * débloque d'abord la page 2 ».
 */
export function pageLabel(page: TreePageView): string {
  const name = `Page ${page.label}`
  switch (page.state) {
    case 'open':
      return name
    case 'soon':
      return `${name}, à venir`
    case 'next': {
      const unlock = pageUnlockText(page)
      return `${name}, verrouillée : ${unlock.charAt(0).toLowerCase()}${unlock.slice(1)} (${pageStatusText(page)})`
    }
    case 'locked':
      return `${name}, verrouillée : débloque d’abord la page ${page.previous}`
  }
}

// ---------------------------------------------------------------------------
// Pouvoir montré par un nœud de la branche Pouvoirs
// ---------------------------------------------------------------------------

export interface NodePower {
  name: string
  icon: IconName
  /** Texte généré, version donnée par le nœud ; les chiffres en ton 'up' quand l'amélioration change l'effet. */
  lines: TextLine[]
  cost: number
  cooldown: number
  upgraded: boolean
  /** Ce que l'amélioration change (tout faux pour Éveil, qui débloque le pouvoir tel quel). */
  changed: { effects: boolean; cost: boolean; cooldown: boolean }
}

/**
 * Pouvoir qu'un nœud donne au héros affiché : Éveil, son second pouvoir tel quel ; Discipline et Transcendance, la
 * version améliorée de leur pouvoir (describePower(def, true)), ce qui change en ton 'up'. Null pour les autres nœuds.
 */
export function nodePower(node: Pick<TreeNodeView, 'id' | 'upgradesPower'>, heroId: HeroId): NodePower | null {
  const content = getContent()
  const def = treeNode(node.id)
  const slot = def && nodeVersion(def, heroId).powerSlot ? content.heroes[heroId]?.powers?.[1] : undefined
  const id = node.upgradesPower ?? slot
  const power = id ? content.powers?.[id] : undefined
  if (!id || !power) return null
  const upgraded = Boolean(node.upgradesPower)
  const base = resolvePower(id, false)
  const shown = resolvePower(id, upgraded)
  const effects = upgraded && JSON.stringify(base.effects) !== JSON.stringify(shown.effects)
  const raise = (line: TextLine): TextLine => line.map((p) => (p.tone === 'num' ? { ...p, tone: 'up' as const } : p))
  const lines = describePower(power, upgraded).map((line) => (effects ? raise(line) : line))
  return {
    name: power.name,
    icon: nodeIcon(power.glyph),
    lines,
    cost: shown.cost,
    cooldown: shown.cooldown,
    upgraded,
    changed: { effects, cost: upgraded && base.cost !== shown.cost, cooldown: upgraded && base.cooldown !== shown.cooldown },
  }
}
