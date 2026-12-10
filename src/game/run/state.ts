// Démarrage d'une run (REGLES §7.1), PV de la run (§7.14) et changement d'acte (§7.11).
import { RULES } from '../config'
import { getContent } from '../content'
import { seedState } from '../rng'
import type { HeroId, RunState } from '../types'
import { generateMap } from './map'
import { isValidAllocation, normalizeAllocation, treeMaxHp } from './tree'

export const STARTING_GOLD = RULES.startGold

/** Dernier acte du contenu : son boss gagne la run. */
export function lastAct(): RunState['act'] {
  return Math.max(...getContent().acts.map((a) => a.id)) as RunState['act']
}

export interface NewRunOptions {
  /** Identité de la run (versement des points d'arbre). Défaut : `run-<graine>`. */
  id?: string
  /** Allocation de l'arbre du profil, en vigueur dès le premier combat (ignorée si elle est invalide). */
  tree?: readonly string[]
}

/** Nouvelle run : héros, deck de départ, acte 1, carte générée, allocation du profil, écran 'map'. */
export function newRun(heroId: HeroId, seed: number, options: NewRunOptions = {}): RunState {
  const hero = getContent().heroes[heroId]
  if (!hero) throw new Error(`run : héros inconnu « ${heroId} »`)
  const rng = { rngState: seedState(seed) }
  const deck = hero.startingDeck.map((defId, i) => ({ uid: `d${i + 1}`, defId, upgraded: false }))
  const map = generateMap(rng, 1)
  const tree = options.tree && isValidAllocation([...options.tree]) ? normalizeAllocation(options.tree) : []
  const run: RunState = {
    version: 2,
    id: options.id ?? `run-${seed}`,
    seed,
    rngState: rng.rngState,
    heroId,
    hp: hero.maxHp,
    maxHp: hero.maxHp,
    hpLost: 0,
    baseMaxHp: hero.maxHp,
    maxEnergy: RULES.baseEnergy,
    gold: STARTING_GOLD,
    xp: 0,
    level: 1,
    luck: 0,
    deck,
    upgrades: [],
    relics: [],
    tree,
    nextTree: null,
    treePoints: 0,
    act: 1,
    map,
    nodeId: null,
    visited: [],
    screen: 'map',
    combat: null,
    reward: null,
    pendingLevelUps: 0,
    shop: null,
    event: null,
    cardSelect: null,
    treasure: null,
    removals: 0,
    nextUid: deck.length + 1,
    stats: {
      combatsWon: 0,
      elitesWon: 0,
      bossesWon: 0,
      damageDealt: 0,
      damageTaken: 0,
      cardsPlayed: 0,
      floorsClimbed: 0,
    },
  }
  syncRun(run)
  return run
}

// ---------------------------------------------------------------------------
// PV : modèle des PV perdus (REGLES §7.14). hpLost et baseMaxHp sont la vérité ; hp et maxHp en sont dérivés.
// ---------------------------------------------------------------------------

/**
 * Recalcule les copies dérivées : PV max = baseMaxHp + arbre en vigueur (PV max des nœuds, plus maxHpPerBoss × boss
 * vaincus) ; PV = PV max − hpLost, bornés à [1, PV max] (plancher 0 sur l'écran 'defeat'). Un oubli suivi de la même
 * allocation redonne donc exactement les mêmes PV ; l'excédent de PV perdus sous un PV max réduit reste dans hpLost.
 */
export function syncRun(run: RunState): void {
  run.maxHp = Math.max(1, run.baseMaxHp + treeMaxHp(run))
  const floor = run.screen === 'defeat' ? 0 : 1
  run.hp = Math.min(run.maxHp, Math.max(floor, run.maxHp - run.hpLost))
}

/** Soin hors combat de N : retiré des PV perdus. Renvoie les PV perdus effacés. */
export function healRun(run: RunState, amount: number): number {
  const healed = Math.max(0, Math.min(Math.floor(amount), run.hpLost))
  run.hpLost -= healed
  syncRun(run)
  return healed
}

/**
 * Perte de N PV hors combat : jamais mortelle. Le plafond se lit sur les PV max sans l'arbre (baseMaxHp − 1), pour que
 * les PV perdus stockés ne dépendent pas de l'allocation en vigueur (un oubli avant la perte puis un rachat ne rendent
 * rien) : avec des nœuds de PV max, la perte laisse donc au moins 1 PV plus ceux de l'arbre.
 */
export function loseRunHp(run: RunState, amount: number): void {
  const n = Math.max(0, Math.floor(amount))
  run.hpLost = Math.min(run.hpLost + n, Math.max(run.hpLost, run.baseMaxHp - 1))
  syncRun(run)
}

/**
 * PV max de base modifiés (événement, relique) : un gain relève aussi les PV actuels d'autant (PV perdus inchangés) ;
 * une perte (plancher 1) retire autant de PV perdus, donc les PV actuels ne bougent pas s'ils tiennent sous le
 * nouveau maximum.
 */
export function changeMaxHp(run: RunState, amount: number): void {
  const before = run.baseMaxHp
  run.baseMaxHp = Math.max(1, run.baseMaxHp + Math.trunc(amount))
  const lost = before - run.baseMaxHp
  if (lost > 0) run.hpLost = Math.max(0, run.hpLost - lost)
  syncRun(run)
}

/**
 * PV rendus au changement d'acte : RULES.actHealMissingPct % des PV perdus (REGLES §7.11). Sans hpLost (aperçu à
 * partir des seuls PV), les PV manquants.
 */
export function actHealAmount(run: Pick<RunState, 'hp' | 'maxHp'> & Partial<Pick<RunState, 'hpLost'>>): number {
  const lost = run.hpLost ?? Math.max(0, run.maxHp - run.hp)
  return Math.floor((Math.max(0, lost) * RULES.actHealMissingPct) / 100)
}

/** Acte suivant : nouvelle carte, soin d'une part des PV perdus, écran 'map'. */
export function nextAct(run: RunState): boolean {
  const next = getContent()
    .acts.map((a) => a.id)
    .filter((id) => id > run.act)
    .sort((a, b) => a - b)[0]
  if (run.screen !== 'actComplete' || next === undefined) return false
  run.act = next
  run.map = generateMap(run, run.act)
  run.nodeId = null
  run.visited = []
  healRun(run, actHealAmount(run))
  run.screen = 'map'
  return true
}
