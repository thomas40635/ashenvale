// Arbre de compétences dans la run (REGLES §7.7, docs/CONCEPTION-ASHENVALE.md §4.6). L'allocation en vigueur
// (RunState.tree) est traduite en ce que le moteur sait déjà recevoir : sources passives `tree:<id>`, PV max,
// pouvoirs et délai, deck du combat aux cartes transformées ou forgées. Rien de ce que l'arbre donne n'est inscrit
// dans la run : tout est relu ici au moment où on s'en sert, pour qu'un oubli suivi de la même allocation redonne
// exactement le même état. Le filtre par sorte de combat (`combatKinds`) reste de ce côté.
import { RULES } from '../config'
import { getContent } from '../content'
import type {
  CardDef,
  CardInstance,
  CombatKind,
  HeroId,
  PassiveSource,
  RunState,
  TreeGain,
  TreeNodeDef,
  TreeNodeVersion,
} from '../types'

/** Les nœuds de l'arbre, dans l'ordre d'affichage (branche, rang). */
export function treeNodes(): readonly TreeNodeDef[] {
  return getContent().tree ?? []
}

export function treeNode(id: string): TreeNodeDef | undefined {
  return treeNodes().find((n) => n.id === id)
}

/** Version du nœud pour ce héros : la version de la branche Héros remplace nom, texte, glyphe et gains de base. */
export function nodeVersion(node: TreeNodeDef, heroId: HeroId): TreeNodeVersion {
  return node.heroes?.[heroId] ?? node
}

/** Nom du pouvoir de l'emplacement `slot` (1 ou 2) du héros. */
function powerName(heroId: HeroId, slot: 1 | 2): string {
  const content = getContent()
  const id = content.heroes[heroId]?.powers?.[slot - 1]
  return (id && content.powers?.[id]?.name) || `le pouvoir ${slot}`
}

/** Texte du nœud pour ce héros : `{pouvoir 1}` et `{pouvoir 2}` deviennent les noms de ses pouvoirs. */
export function nodeText(node: TreeNodeDef, heroId: HeroId): string {
  return nodeVersion(node, heroId)
    .text.replace('{pouvoir 1}', powerName(heroId, 1))
    .replace('{pouvoir 2}', powerName(heroId, 2))
}

/** L'autre nœud du même rang de la même branche (fourche), s'il existe. */
export function forkPartner(node: TreeNodeDef): TreeNodeDef | undefined {
  return treeNodes().find((n) => n !== node && n.branch === node.branch && n.tier === node.tier)
}

/**
 * Allocation valide : identifiants connus, sans doublon ; chaque nœud de rang k > 1 a un nœud du rang k − 1 de sa
 * branche ; au plus un nœud par rang et par branche (un côté par fourche).
 */
export function isValidAllocation(nodes: unknown): nodes is string[] {
  if (!Array.isArray(nodes) || !nodes.every((id) => typeof id === 'string')) return false
  if (new Set(nodes).size !== nodes.length) return false
  const defs = nodes.map((id) => treeNode(id))
  if (defs.some((d) => !d)) return false
  const taken = new Set<string>()
  for (const d of defs as TreeNodeDef[]) {
    const key = `${d.branch}:${d.tier}`
    if (taken.has(key)) return false
    taken.add(key)
  }
  return (defs as TreeNodeDef[]).every((d) => d.tier <= 1 || taken.has(`${d.branch}:${d.tier - 1}`))
}

/** Coût total des nœuds connus de l'allocation. */
export function allocationCost(nodes: readonly string[]): number {
  return nodes.reduce((sum, id) => sum + (treeNode(id)?.cost ?? 0), 0)
}

/** Nœuds connus de l'allocation, sans doublon, dans l'ordre de l'arbre (forme gardée par la run). */
export function normalizeAllocation(nodes: readonly string[]): string[] {
  const set = new Set(nodes)
  return treeNodes()
    .filter((n) => set.has(n.id))
    .map((n) => n.id)
}

/** Même ensemble de nœuds, quel que soit l'ordre. */
export function sameAllocation(a: readonly string[], b: readonly string[]): boolean {
  const set = new Set(a)
  return set.size === new Set(b).size && b.every((id) => set.has(id))
}

// ---------------------------------------------------------------------------
// Ce que l'allocation en vigueur donne
// ---------------------------------------------------------------------------

export interface ActiveNode {
  node: TreeNodeDef
  version: TreeNodeVersion
}

type TreeRun = Pick<RunState, 'heroId' | 'tree'>

/** Nœuds d'une allocation avec la version de ce héros, dans l'ordre de l'arbre (inconnus ignorés). */
export function allocationVersions(heroId: HeroId, nodes: readonly string[]): ActiveNode[] {
  const set = new Set(nodes)
  return treeNodes()
    .filter((n) => set.has(n.id))
    .map((node) => ({ node, version: nodeVersion(node, heroId) }))
}

/** Nœuds en vigueur dans la run, avec la version de son héros. */
export function activeVersions(run: TreeRun): ActiveNode[] {
  return allocationVersions(run.heroId, run.tree)
}

/** Le gain agit-il dans ce combat ? Sans `kind` (sommes hors combat) : seulement les gains sans `combatKinds`. */
function inKind(gain: TreeGain, kind: CombatKind | undefined): boolean {
  if (!gain.combatKinds) return true
  return kind !== undefined && gain.combatKinds.includes(kind)
}

const sumOf = (run: TreeRun, value: (v: TreeNodeVersion) => number | undefined): number =>
  activeVersions(run).reduce((sum, { version }) => sum + (value(version) ?? 0), 0)

/** Une source `tree:<id>` (origine 'tree') par nœud en vigueur qui porte des modificateurs ou des déclencheurs. */
export function treeSources(run: TreeRun, kind?: CombatKind): PassiveSource[] {
  return activeVersions(run)
    .filter(({ version }) => (version.modifiers?.length || version.triggers?.length) && inKind(version, kind))
    .map(({ node, version }) => ({
      id: `tree:${node.id}`,
      name: version.name,
      origin: 'tree' as const,
      modifiers: structuredClone(version.modifiers ?? []),
      triggers: structuredClone(version.triggers ?? []),
    }))
}

/** PV max donnés par l'arbre : nœuds de PV max, plus maxHpPerBoss × boss vaincus de la run (lus en direct). */
export function treeMaxHp(run: TreeRun & { stats: Pick<RunState['stats'], 'bossesWon'> }): number {
  return sumOf(run, (v) => (v.maxHp ?? 0) + (v.maxHpPerBoss ?? 0) * run.stats.bossesWon)
}

/** Pouvoirs équipés : emplacement 1 (amélioré par Discipline), emplacement 2 avec Éveil (amélioré par Transcendance). */
export function equippedPowers(run: TreeRun): { id: string; upgraded: boolean }[] {
  const content = getContent()
  const ids = content.heroes[run.heroId]?.powers ?? []
  const versions = activeVersions(run).map((a) => a.version)
  const upgraded = (slot: 1 | 2) => versions.some((v) => v.upgradePower === slot)
  const out: { id: string; upgraded: boolean }[] = []
  if (ids[0] && content.powers?.[ids[0]]) out.push({ id: ids[0], upgraded: upgraded(1) })
  if (out.length && versions.some((v) => v.powerSlot) && ids[1] && content.powers?.[ids[1]]) {
    out.push({ id: ids[1], upgraded: upgraded(2) })
  }
  return out
}

/** Somme des cooldownDelta des nœuds qui agissent dans ce combat (le moteur applique RULES.minPowerCooldown). */
export function treeCooldownDelta(run: TreeRun, kind: CombatKind): number {
  return sumOf(run, (v) => (v.cooldownDelta && inKind(v, kind) ? v.cooldownDelta : 0))
}

/** Transformations de l'arbre : carte de départ (defId) → CardMod.id, pour le héros de la run. */
export function activeCardMods(run: TreeRun): Record<string, string> {
  const mods = getContent().cardMods
  const out: Record<string, string> = {}
  for (const { version } of activeVersions(run)) {
    const mod = version.cardMod ? mods[version.cardMod] : undefined
    if (mod) for (const defId of mod.appliesTo) out[defId] ??= mod.id
  }
  return out
}

/** Cartes (defId) comptées comme forgées en direct (Savoir-faire). */
export function activeForges(run: TreeRun): Set<string> {
  return new Set(activeVersions(run).flatMap(({ version }) => version.forgeCards ?? []))
}

function effective(inst: CardInstance, mods: Record<string, string>, forges: ReadonlySet<string>): CardInstance {
  const mod = inst.mod ?? mods[inst.defId]
  return { ...inst, upgraded: inst.upgraded || forges.has(inst.defId), ...(mod ? { mod } : {}) }
}

/**
 * Instance effective d'une carte du deck : la transformation de l'arbre si la carte n'en a pas déjà une (une ancienne
 * transformation d'une run migrée passe avant), forgée si l'arbre la compte comme forgée. Toutes les copies, celles
 * obtenues plus tard comprises (le lien se fait par defId). L'instance du deck n'est jamais modifiée.
 */
export function runCard(run: TreeRun, inst: CardInstance): CardInstance {
  return effective(inst, activeCardMods(run), activeForges(run))
}

/** Deck effectif (pour le combat, la visionneuse, les écrans de choix) : runCard sur chaque carte. */
export function effectiveDeck(run: TreeRun & Pick<RunState, 'deck'>): CardInstance[] {
  const mods = activeCardMods(run)
  const forges = activeForges(run)
  return run.deck.map((inst) => effective(inst, mods, forges))
}

/** Nœuds en vigueur : une carte qui porte `unlock` n'entre dans les pools que si son nœud en fait partie. */
export function unlockedNodes(run: Pick<RunState, 'tree'>): Set<string> {
  return new Set(run.tree)
}

/** Carte présente dans les pools (récompenses, marchand, événements) avec ces nœuds en vigueur. */
export function isCardUnlocked(card: Pick<CardDef, 'unlock'>, unlocked: ReadonlySet<string>): boolean {
  return !card.unlock || unlocked.has(card.unlock)
}

/** Cartes proposées après un combat de cette sorte : RULES.cardRewardChoices, ou plus après une élite ou un boss (Flair). */
export function rewardCardCount(run: TreeRun, kind: CombatKind): number {
  const base: number = RULES.cardRewardChoices
  if (kind === 'combat') return base
  const best = activeVersions(run).reduce((n, { version }) => Math.max(n, version.rewardCards ?? 0), base)
  return Math.min(RULES.maxCardRewardChoices, best)
}

/** Cartes forgées au hasard en plus quand le repos forge (Forgeron). */
export function restForgeBonus(run: TreeRun): number {
  return sumOf(run, (v) => v.restForgeBonus)
}

/** Or des victoires +X % (Bourse). */
export function treeGoldPct(run: TreeRun): number {
  return sumOf(run, (v) => v.goldPct)
}

/** Prix du marchand −X % (Marchandage). */
export function shopDiscountPct(run: TreeRun): number {
  return Math.min(100, sumOf(run, (v) => v.shopDiscountPct))
}

/** Cartes de plus au marchand, tirées du pool commun (Colporteur). */
export function shopExtraCards(run: TreeRun): number {
  return sumOf(run, (v) => v.shopExtraCards)
}

/** Prix payé et affiché au marchand : prix tiré, Marchandage compris (arrondi au plus proche). */
export function effectivePrice(run: TreeRun, price: number): number {
  const pct = shopDiscountPct(run)
  return pct > 0 ? Math.round((price * (100 - pct)) / 100) : price
}

/** Allocation que la run aura au prochain combat : celle qui attend (nextTree), sinon celle en vigueur. */
export function runTreeTarget(run: Pick<RunState, 'tree' | 'nextTree'>): string[] {
  return run.nextTree ?? run.tree
}

/** Une allocation attend le prochain combat (l'écran de l'arbre l'écrit : « Prend effet au prochain combat »). */
export function treePending(run: Pick<RunState, 'nextTree'>): boolean {
  return run.nextTree !== null
}
