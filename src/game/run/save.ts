// Sauvegarde locale (REGLES §7.12). Tout accès à localStorage est protégé : en cas de problème, on ignore.
// Run v2 (`cardshero.run.v2`) ; une run v1 trouvée au chargement est migrée, écrite en v2, puis effacée.
import { RULES } from '../config'
import { getContent } from '../content'
import { NODE_KINDS } from '../types'
import type { HeroId, RunState } from '../types'
import { syncRun } from './state'
import { readJson, writeJson } from './storage'
import { isValidAllocation } from './tree'

export const RUN_KEY = 'cardshero.run.v2'
/** Sauvegarde de la vague précédente : lue une fois pour la migration, puis effacée. */
export const RUN_KEY_V1 = 'cardshero.run.v1'
export const HISTORY_KEY = 'cardshero.history.v1'
export const HISTORY_LIMIT = 50

export interface RunRecord {
  heroId: HeroId
  outcome: 'victory' | 'defeat'
  act: number
  level: number
  floors: number
  at: number
  /** Points d'arbre gagnés dans la run (absent : run d'avant l'arbre). */
  points?: number
}

type Obj = Record<string, unknown>

const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const nums = (o: Obj, keys: string[]) => keys.every((k) => isNum(o[k]))
const listOf = (v: unknown, ok: (x: unknown) => boolean) => Array.isArray(v) && v.every(ok)
/** Identifiant connu d'un registre du contenu (absent permis si `optional`). */
const known = (v: unknown, registry: Obj, optional = false) => (optional && v === undefined) || (isStr(v) && v in registry)
const numRecord = (v: unknown) => isObject(v) && Object.values(v).every(isNum)
const optionalBool = (v: unknown) => v === undefined || typeof v === 'boolean'

const SCREENS: readonly string[] = [
  'map', 'combat', 'reward', 'levelup', 'shop', 'event', 'rest', 'treasure', 'cardSelect', 'actComplete', 'victory', 'defeat',
]

const STAT_KEYS = ['combatsWon', 'elitesWon', 'bossesWon', 'damageDealt', 'damageTaken', 'cardsPlayed', 'floorsClimbed']

function isCard(v: unknown): boolean {
  const c = getContent()
  return isObject(v) && isStr(v.uid) && known(v.defId, c.cards) && typeof v.upgraded === 'boolean' && known(v.mod, c.cardMods, true)
}

function isPassive(v: unknown): boolean {
  return isObject(v) && isStr(v.id) && Array.isArray(v.modifiers) && Array.isArray(v.triggers)
}

function isEnemy(v: unknown): boolean {
  return (
    isObject(v) &&
    isStr(v.uid) &&
    known(v.defId, getContent().enemies) &&
    nums(v, ['hp', 'maxHp', 'block', 'phase', 'cursor']) &&
    numRecord(v.statuses) &&
    typeof v.alive === 'boolean' &&
    listOf(v.history, isStr) &&
    (v.intent === null || isStr(v.intent))
  )
}

/** Pouvoir équipé en combat : pouvoir connu du contenu, délai et attente numériques. */
function isPowerState(v: unknown): boolean {
  const powers = getContent().powers ?? {}
  return isObject(v) && known(v.id, powers) && typeof v.upgraded === 'boolean' && nums(v, ['cooldown', 'wait'])
}

function isCombat(v: unknown): boolean {
  const c = getContent()
  if (!isObject(v) || !isObject(v.player)) return false
  return (
    ['combat', 'elite', 'boss'].includes(v.kind as string) &&
    ['player', 'enemy', 'won', 'lost'].includes(v.phase as string) &&
    nums(v, ['rngState', 'turn', 'energy', 'maxEnergy', 'cardsPlayedThisTurn', 'xpEarned', 'nextUid', 'luck']) &&
    [1, 2, 3].includes(v.act as number) &&
    listOf(v.powers, isPowerState) &&
    (v.powers as unknown[]).length <= RULES.powerSlots &&
    nums(v.player, ['hp', 'maxHp', 'block']) &&
    numRecord(v.player.statuses) &&
    known(v.player.heroId, c.heroes) &&
    listOf(v.enemies, isEnemy) &&
    ['drawPile', 'hand', 'discardPile', 'exhaustPile'].every((k) => listOf(v[k], isCard)) &&
    listOf(v.sources, isPassive) &&
    numRecord(v.counters) &&
    numRecord(v.stats) &&
    known(v.placeId, c.places, true)
  )
}

function isMapNode(v: unknown): boolean {
  const c = getContent()
  return (
    isObject(v) &&
    isStr(v.id) &&
    nums(v, ['row', 'x']) &&
    (NODE_KINDS as readonly unknown[]).includes(v.kind) &&
    listOf(v.next, isStr) &&
    known(v.placeId, c.places, true) &&
    (v.encounterId === undefined || c.encounters.some((e) => e.id === v.encounterId)) &&
    known(v.eventId, c.events, true)
  )
}

/** Données propres à l'écran courant : ce que l'écran lit doit exister et être cohérent avec le contenu. */
function screenData(v: Obj, version: 1 | 2): boolean {
  const c = getContent()
  const cards = (x: unknown) => listOf(x, (id) => known(id, c.cards))
  const r = v.reward
  const shop = v.shop
  switch (v.screen) {
    case 'combat':
      return isCombat(v.combat)
    case 'reward':
      return isObject(r) && nums(r, ['gold', 'xp']) && cards(r.cardChoices) && known(r.relicId, c.relics, true) && optionalBool(r.lucky)
    case 'levelup':
      // v1 : les trois améliorations proposées. v2 : plus de choix, seulement les niveaux à montrer.
      return version === 2 || listOf(v.upgradeChoices, (id) => known(id, c.upgrades))
    case 'shop':
      return (
        isObject(shop) &&
        listOf(shop.cards, (x) => isObject(x) && known(x.cardId, c.cards) && isNum(x.price) && optionalBool(x.lucky)) &&
        (shop.relic === null || (isObject(shop.relic) && known(shop.relic.relicId, c.relics))) &&
        isNum(shop.removePrice)
      )
    case 'event': {
      // Le choix fait et son texte de résultat sont affichés tels quels : un texte, jamais un objet.
      const e = v.event
      return (
        isObject(e) &&
        known(e.eventId, c.events) &&
        (e.chosen === null || e.chosen === undefined || isNum(e.chosen)) &&
        (e.result === undefined || isStr(e.result)) &&
        optionalBool(e.won) &&
        (e.relics === undefined || listOf(e.relics, (id) => known(id, c.relics))) &&
        (e.cards === undefined || listOf(e.cards, isStr)) &&
        (e.fight === undefined || (isStr(e.fight) && c.encounters.some((x) => x.id === e.fight)))
      )
    }
    case 'cardSelect':
      return (
        isObject(v.cardSelect) &&
        ['remove', 'upgrade'].includes(v.cardSelect.purpose as string) &&
        (v.cardSelect.forgeBonus === undefined || isNum(v.cardSelect.forgeBonus))
      )
    case 'treasure':
      // Sans relique disponible, le trésor est vide (null).
      return v.treasure === null || (isObject(v.treasure) && known(v.treasure.relicId, c.relics))
    default:
      return true
  }
}

/**
 * Combat sauvegardé avant les pouvoirs, la Chance et les lieux par acte (sans act, luck ni powers) : complété comme à
 * la migration de la vague Ashenvale (acte de la run, Chance de base du héros, emplacement 1 non amélioré et prêt).
 * Les sources du lieu déjà copiées dans le combat restent celles de l'ancien lieu jusqu'à la fin de ce combat.
 * Toute autre donnée est rendue telle quelle (la validation décide ensuite).
 */
export function withCombatDefaults(v: unknown): unknown {
  if (!isObject(v) || !isObject(v.combat)) return v
  const combat = v.combat
  const player = combat.player
  if (!isObject(player) || ('act' in combat && 'luck' in combat && 'powers' in combat)) return v
  const c = getContent()
  const hero = isStr(player.heroId) ? c.heroes[player.heroId as HeroId] : undefined
  const slot1 = hero?.powers?.[0]
  const def = slot1 ? c.powers?.[slot1] : undefined
  const powers = def ? [{ id: def.id, upgraded: false, cooldown: Math.max(RULES.minPowerCooldown, def.cooldown), wait: 0 }] : []
  return {
    ...v,
    combat: {
      ...combat,
      act: 'act' in combat ? combat.act : v.act,
      luck: 'luck' in combat ? combat.luck : (hero?.luck ?? 0),
      powers: 'powers' in combat ? combat.powers : powers,
    },
  }
}

/** Forme commune aux deux versions : carte, deck, reliques, nœud courant, écran et ses données. */
function commonShape(v: Obj, version: 1 | 2): boolean {
  const c = getContent()
  const map = v.map
  if (!isObject(map) || !listOf(map.nodes, isMapNode) || !isNum(map.rows)) return false
  const ids = new Set((map.nodes as Obj[]).map((n) => n.id))
  return (
    nums(v, ['seed', 'rngState', 'maxEnergy', 'gold', 'xp', 'level', 'pendingLevelUps', 'removals', 'nextUid']) &&
    known(v.heroId, c.heroes) &&
    c.acts.some((a) => a.id === v.act) &&
    SCREENS.includes(v.screen as string) &&
    listOf(v.deck, isCard) &&
    listOf(v.upgrades, (id) => known(id, c.upgrades)) &&
    listOf(v.relics, (id) => known(id, c.relics)) &&
    (v.nodeId === null || ids.has(v.nodeId)) &&
    listOf(v.visited, (id) => ids.has(id)) &&
    (map.nodes as Obj[]).every((n) => (n.next as unknown[]).every((id) => ids.has(id))) &&
    numRecord(v.stats) &&
    screenData(v, version)
  )
}

/** Run v1 (vague précédente) utilisable : l'ancien validateur, gardé tel quel pour la migration. */
export function isRunStateV1(v: unknown): v is Obj {
  return isObject(v) && v.version === 1 && nums(v, ['hp', 'maxHp']) && commonShape(v, 1)
}

/**
 * Sauvegarde v2 utilisable : forme complète, identifiants connus du contenu, allocations de l'arbre valides, PV perdus
 * et PV max de base cohérents, Chance bornée, données de l'écran courant. hp et maxHp ne sont pas lus : syncRun les
 * recalcule au chargement.
 */
export function isRunState(v: unknown): v is RunState {
  if (!isObject(v) || v.version !== 2) return false
  return (
    isStr(v.id) &&
    v.id.length > 0 &&
    nums(v, ['treePoints', 'hpLost', 'baseMaxHp', 'luck']) &&
    (v.treePoints as number) >= 0 &&
    (v.hpLost as number) >= 0 &&
    (v.baseMaxHp as number) >= 1 &&
    (v.luck as number) >= 0 &&
    (v.luck as number) <= RULES.maxLuck &&
    isValidAllocation(v.tree) &&
    (v.nextTree === null || isValidAllocation(v.nextTree)) &&
    isObject(v.stats) &&
    nums(v.stats, STAT_KEYS) &&
    commonShape(v, 2)
  )
}

/**
 * Run v1 → v2 : identité `v1-<graine>`, aucun nœud en vigueur (le magasin synchronise l'allocation du profil hors
 * combat), PV max de base = PV max, PV perdus = PV max − PV, Chance 0. Les anciennes améliorations restent (leurs
 * passifs agissent par buildSources jusqu'à la fin de la run ; leurs PV max et mana max sont déjà comptés), les
 * cartes transformées aussi. Les niveaux en attente deviennent des points d'arbre (versés par le magasin) et l'écran
 * de montée de niveau s'affiche dans sa nouvelle forme.
 */
export function migrateRunV1(v1: Obj): RunState {
  const { upgradeChoices: _choices, ...rest } = v1
  const hp = v1.hp as number
  const maxHp = v1.maxHp as number
  const pending = Math.max(0, Math.floor(v1.pendingLevelUps as number))
  const run = {
    ...rest,
    version: 2,
    id: `v1-${v1.seed as number}`,
    hpLost: Math.max(0, maxHp - hp),
    baseMaxHp: Math.max(1, maxHp),
    luck: 0,
    tree: [],
    nextTree: null,
    treePoints: pending * RULES.treePointsPerLevel,
  } as unknown as RunState
  syncRun(run)
  return run
}

/**
 * Enregistre la run sous la clé unique d'avant les sauvegardes par héros ; null efface cette sauvegarde (et une
 * éventuelle sauvegarde v1 restée en place). Le jeu écrit par héros (saveHeroRun) ; loadRuns lit encore celle-ci.
 */
export function saveRun(run: RunState | null): void {
  writeJson(RUN_KEY, run)
  if (run === null) writeJson(RUN_KEY_V1, null)
}

/** Run v2 lue sous une clé : validée, PV recalculés ; null si absente, illisible ou incohérente avec le contenu. */
function readRun(key: string): RunState | null {
  try {
    const data = readJson(key)
    if (data === null) return null
    const run = withCombatDefaults(data)
    if (!isRunState(run)) return null
    syncRun(run)
    return run
  } catch {
    // Contenu non enregistré ou donnée inattendue : on ignore la sauvegarde.
    return null
  }
}

/**
 * Run sauvegardée sous la clé unique, ou null si absente, illisible, d'une autre version ou incohérente avec le
 * contenu. Ses PV sont recalculés (syncRun). Sans sauvegarde v2, une run v1 valide est migrée, écrite en v2, puis la
 * v1 est effacée.
 */
export function loadRun(): RunState | null {
  if (readJson(RUN_KEY) === null) {
    try {
      return migrateSavedV1()
    } catch {
      return null
    }
  }
  return readRun(RUN_KEY)
}

// ---------------------------------------------------------------------------
// Une sauvegarde par héros : chaque héros garde sa partie en cours ; mort, vainqueur ou jamais joué, il n'en a pas.
// ---------------------------------------------------------------------------

/** Parties en cours, une au plus par héros. */
export type HeroRuns = Partial<Record<HeroId, RunState>>

/** Clé de la sauvegarde d'un héros. */
export function heroRunKey(heroId: HeroId): string {
  return `${RUN_KEY}.${heroId}`
}

/** Enregistre la partie de son héros (remplace la précédente). */
export function saveHeroRun(run: RunState): void {
  writeJson(heroRunKey(run.heroId), run)
}

/** Efface la partie du héros : il repart de zéro. */
export function clearHeroRun(heroId: HeroId): void {
  writeJson(heroRunKey(heroId), null)
}

/**
 * Parties en cours des héros du contenu. Une sauvegarde rangée sous la clé d'un autre héros est ignorée. La sauvegarde
 * unique d'avant (v2 ou v1 migrée) rejoint son héros s'il n'a pas de partie, puis la clé unique est effacée.
 */
export function loadRuns(): HeroRuns {
  const runs: HeroRuns = {}
  for (const heroId of Object.keys(getContent().heroes) as HeroId[]) {
    const run = readRun(heroRunKey(heroId))
    if (run && run.heroId === heroId) runs[heroId] = run
  }
  const legacy = loadRun()
  if (legacy) {
    if (!runs[legacy.heroId]) {
      saveHeroRun(legacy)
      runs[legacy.heroId] = legacy
    }
    saveRun(null)
  }
  return runs
}

function migrateSavedV1(): RunState | null {
  const old = withCombatDefaults(readJson(RUN_KEY_V1))
  if (!isRunStateV1(old)) return null
  const run = migrateRunV1(old)
  if (!isRunState(run)) return null
  writeJson(RUN_KEY, run)
  writeJson(RUN_KEY_V1, null)
  return run
}

function isRecord(v: unknown): v is RunRecord {
  return (
    isObject(v) &&
    typeof v.heroId === 'string' &&
    (v.outcome === 'victory' || v.outcome === 'defeat') &&
    typeof v.act === 'number' &&
    typeof v.level === 'number' &&
    typeof v.floors === 'number' &&
    typeof v.at === 'number' &&
    (v.points === undefined || typeof v.points === 'number')
  )
}

/** Ajoute la run terminée à l'historique (les 50 dernières sont gardées), avec ses points d'arbre. */
export function recordRunEnd(run: RunState): void {
  const record: RunRecord = {
    heroId: run.heroId,
    outcome: run.screen === 'victory' ? 'victory' : 'defeat',
    act: run.act,
    level: run.level,
    floors: run.stats.floorsClimbed,
    at: Date.now(),
    points: run.treePoints,
  }
  writeJson(HISTORY_KEY, [...loadHistory(), record].slice(-HISTORY_LIMIT))
}

/** Historique, du plus ancien au plus récent. Les entrées illisibles sont ignorées. */
export function loadHistory(): RunRecord[] {
  const data = readJson(HISTORY_KEY)
  return Array.isArray(data) ? data.filter(isRecord) : []
}
