// Lancement et fin des combats (REGLES §7.3, §7.4).
import { RULES } from '../config'
import { getContent } from '../content'
import { combatLuck, createCombat, resolveCard } from '../engine'
import { rand, randInt } from '../rng'
import type { ResolvedCard, RunState } from '../types'
import { addRelic } from './outcomes'
import { LOOT_RELICS, rollCardChoices, rollRelic } from './rewards'
import { buildSources, placeXpPct } from './sources'
import { syncRun } from './state'
import {
  effectiveDeck,
  equippedPowers,
  rewardCardCount,
  treeCooldownDelta,
  treeGoldPct,
  unlockedNodes,
} from './tree'
import { boostedXp, gainXp } from './xp'

/**
 * Lance la rencontre (graine tirée du rng de la run). L'allocation du profil qui attendait (nextTree) entre en
 * vigueur ici, puis les PV sont recalculés : le combat reçoit les PV et PV max dérivés, la Chance du héros et de la
 * run, les pouvoirs équipés, le délai de l'arbre, les passifs filtrés par sorte de combat et le deck effectif (cartes
 * transformées ou forgées par l'arbre ; le deck du combat n'est jamais recopié dans la run). Faux si la rencontre
 * n'existe pas.
 */
export function startCombat(run: RunState, encounterId: string | undefined, placeId?: string): boolean {
  const content = getContent()
  const encounter = content.encounters.find((e) => e.id === encounterId)
  if (!encounter) return false
  if (run.nextTree) {
    run.tree = run.nextTree
    run.nextTree = null
  }
  syncRun(run)
  const seed = Math.floor(rand(run) * 0x7fffffff)
  const kind = encounter.kind
  const step = createCombat({
    seed,
    heroId: run.heroId,
    hp: run.hp,
    maxHp: run.maxHp,
    maxEnergy: run.maxEnergy,
    deck: effectiveDeck(run),
    sources: buildSources(run, kind),
    enemies: [...encounter.enemies],
    ...(placeId ? { placeId } : {}),
    kind,
    luck: (content.heroes[run.heroId]?.luck ?? 0) + run.luck,
    powers: equippedPowers(run),
    cooldownDelta: treeCooldownDelta(run, kind),
    act: run.act,
  })
  run.combat = step.state
  run.screen = 'combat'
  return true
}

/**
 * Fin de combat : PV perdus += PV au départ − PV à la fin (plancher 0). Défaite → 'defeat' ; victoire → boss compté,
 * XP, or (Bourse comprise), relique, cartes proposées (Chance du combat, Flair, cartes débloquées), écran 'reward'.
 */
export function finishCombat(run: RunState): boolean {
  const combat = run.combat
  if (run.screen !== 'combat' || !combat || (combat.phase !== 'won' && combat.phase !== 'lost')) return false
  run.stats.damageDealt += combat.stats.damageDealt
  run.stats.damageTaken += combat.stats.damageTaken
  run.stats.cardsPlayed += combat.stats.cardsPlayed
  run.combat = null
  // run.hp n'a pas bougé pendant le combat (allocation et PV perdus inchangés) : ce sont les PV du départ.
  const end = Math.max(0, Math.min(combat.player.hp, run.maxHp))
  run.hpLost = Math.max(0, run.hpLost + run.hp - end)

  if (combat.phase === 'lost') {
    if (combat.timedOut) run.timedOut = true
    run.screen = 'defeat'
    syncRun(run)
    return true
  }

  const kind = combat.kind
  if (kind === 'combat') run.stats.combatsWon += 1
  else if (kind === 'elite') run.stats.elitesWon += 1
  else run.stats.bossesWon += 1
  // Boss compté avant le recalcul : Robustesse lit les boss vaincus en direct.
  syncRun(run)

  // Butin avec la Chance du combat (lieu compris).
  const luck = combatLuck(combat)
  // XP calculée avant l'ajout de la relique gagnée : elle ne s'applique qu'à partir du combat suivant. Le bonus d'XP
  // 'all' du lieu compte aussi sur l'XP de victoire.
  const xp = combat.xpEarned + boostedXp(run, RULES.xpPerVictory[kind], placeXpPct(combat.sources))
  const [goldMin, goldMax] = RULES.goldPerVictory[kind]
  const gold = Math.floor(randInt(run, goldMin, goldMax) * (1 + treeGoldPct(run) / 100))
  run.gold += gold
  const relicId = kind === 'combat' ? undefined : kind === 'boss' ? rollRelic(run, run.relics, ['boss']) : rollRelic(run, run.relics, LOOT_RELICS, luck)
  if (relicId) addRelic(run, relicId)
  gainXp(run, xp)

  const { cards, lucky } = rollCardChoices(run, run.heroId, kind, {
    count: rewardCardCount(run, kind),
    luck,
    unlocked: unlockedNodes(run),
  })
  run.reward = {
    gold,
    xp,
    cardChoices: cards,
    ...(relicId ? { relicId } : {}),
    cardPicked: false,
    ...(lucky ? { lucky: true } : {}),
  }
  run.screen = 'reward'
  return true
}

/** Cartes effectives du deck (forge et transformation appliquées, celles de l'arbre en vigueur comprises). */
export function resolvedDeck(run: RunState): ResolvedCard[] {
  return effectiveDeck(run).map((c) => resolveCard(c))
}
