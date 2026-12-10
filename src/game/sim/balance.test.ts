// Garde-fous d'équilibrage (brief §14) : quelques runs du bot tactique par héros, graines fixes, contre les seuils
// ALERTS de stats.ts. Ce n'est pas une mesure (npm run sim en fait une) : le test échoue si un changement de contenu
// fait sortir une valeur de bornes larges. Résultats de référence : docs/EQUILIBRAGE.md.
// Deux profils : neuf (la première run d'un joueur, points dépensés au fil des niveaux par la liste du héros), et
// 40 points déjà dépensés par la liste (un joueur qui a progressé : chaque héros y gagne parfois).
import { beforeAll, describe, expect, it } from 'vitest'
import { RULES } from '../config'
import { CONTENT } from '../data'
import type { HeroId } from '../types'
import { playRun } from './bot'
import type { CombatReport } from './bot'
import { ALERTS, dodgyCombat, heroStats, perTurn, powerStats, summarizeRun } from './stats'
import type { RunSummary } from './stats'
import { presetProfile } from './treePolicy'

const HEROES = Object.keys(CONTENT.heroes) as HeroId[]
const SEEDS = Array.from({ length: 12 }, (_, i) => 300 + i)
/** Points du profil progressé. */
const PROGRESSED = 40

/**
 * Taux de défaite admis contre le boss de chaque acte, sur ces quelques runs (bornes larges : 12 runs par héros).
 * Profil neuf : le Nécromancien ne tue presque jamais, l'Hydre est le premier mur, le Souverain décide de la run.
 */
const BOSS_DEFEATS: Record<number, [number, number]> = { 1: [0, 0.15], 2: [0.05, 0.45], 3: [0.25, 0.8] }
/** Profil progressé : le boss de l'acte 3 reste une menace. */
const BOSS_DEFEATS_PROGRESSED: Record<number, [number, number]> = { 1: [0, 0.1], 2: [0, 0.3], 3: [0.05, 0.6] }

let reports: RunSummary[] = []
let progressed: RunSummary[] = []
let combats: CombatReport[] = []

describe('équilibrage : runs du bot tactique (graines fixes)', () => {
  beforeAll(() => {
    reports = HEROES.flatMap((heroId) => SEEDS.map((seed) => summarizeRun(playRun(heroId, seed, { bot: 'tactique' }))))
    progressed = HEROES.flatMap((heroId) =>
      SEEDS.map((seed) => summarizeRun(playRun(heroId, seed, { bot: 'tactique', profile: presetProfile(heroId, PROGRESSED) }))),
    )
    combats = [...reports, ...progressed].flatMap((r) => r.combats)
    // Une centaine de runs du bot tactique, pouvoirs compris : une à deux minutes seul, davantage sur une machine chargée.
  }, 600_000)

  it('durées, cartes par tour, mana (hors Réserve) et mains injouables sous les seuils', () => {
    for (const c of combats) {
      const label = `${c.kind} acte ${c.act} (${c.enemies.join(', ')})`
      expect(c.timeout, label).toBe(false)
      expect(c.turns, label).toBeLessThanOrEqual(ALERTS.maxCombat)
      expect(c.maxCardsInTurn, label).toBeLessThanOrEqual(ALERTS.cardsInTurn)
      expect(c.maxEnergy, label).toBeLessThanOrEqual(ALERTS.energy + 1)
      expect(c.reserveMax, label).toBeLessThanOrEqual(RULES.maxReserve)
    }
    expect(combats.filter((c) => c.turns > ALERTS.longCombat).length / combats.length).toBeLessThan(0.01)
    for (const heroId of HEROES) {
      for (const batch of [reports, progressed]) {
        expect(heroStats(heroId, batch.filter((r) => r.heroId === heroId)).deadHandRate, heroId).toBeLessThan(ALERTS.deadHands)
      }
    }
  })

  it('soins et protections (vol de vie, armure, Épines, Esquive) bornés', () => {
    for (const c of combats) {
      const label = `${c.kind} acte ${c.act} (${c.enemies.join(', ')})`
      expect(c.healed, label).toBeLessThanOrEqual(ALERTS.healPerCombat)
      expect(perTurn(c, c.blocked), label).toBeLessThanOrEqual(ALERTS.blockPerTurn)
      expect(perTurn(c, c.thorns), label).toBeLessThanOrEqual(ALERTS.thornsPerTurn)
    }
    expect(combats.filter(dodgyCombat).length / combats.length).toBeLessThanOrEqual(ALERTS.dodgyCombats)
    // Le vol de vie seul ne dépasse jamais son plafond : les soins au-delà viennent d'autres sources Éphémères ou rares.
    expect(RULES.maxLifestealPerCombat).toBeLessThanOrEqual(ALERTS.healPerCombat)
  })

  it('pouvoirs : chacun sert, jamais à chaque tour (aucun deux tours de suite sans Résurgence)', () => {
    for (const p of powerStats([...reports, ...progressed])) {
      expect(p.perCombat, p.powerId).toBeGreaterThan(0.3)
      expect(p.perCombat, p.powerId).toBeLessThan(3)
      expect(p.perTurn, p.powerId).toBeLessThan(0.5)
    }
    // Profil neuf : Résurgence n'est pas encore achetée.
    expect(reports.flatMap((r) => r.combats).every((c) => c.powerBackToBack === 0)).toBe(true)
  })

  it('chaque boss tue dans des bornes larges, cohérentes avec son acte et le profil', () => {
    for (const [batch, bounds, label] of [
      [reports, BOSS_DEFEATS, 'profil neuf'],
      [progressed, BOSS_DEFEATS_PROGRESSED, `profil de ${PROGRESSED} points`],
    ] as const) {
      const fightsOf = batch.flatMap((r) => r.combats)
      for (const act of [1, 2, 3]) {
        const fights = fightsOf.filter((c) => c.kind === 'boss' && c.act === act)
        const rate = fights.filter((c) => !c.won).length / Math.max(1, fights.length)
        const [lo, hi] = bounds[act]
        expect(fights.length, `${label} : boss de l'acte ${act} jamais atteint`).toBeGreaterThan(5)
        expect(rate, `${label} : défaites au boss de l'acte ${act}`).toBeGreaterThanOrEqual(lo)
        expect(rate, `${label} : défaites au boss de l'acte ${act}`).toBeLessThanOrEqual(hi)
      }
    }
  })

  it('profil neuf : chaque héros franchit l’acte 1 et gagne parfois ; profil progressé : chaque héros gagne et perd parfois', () => {
    for (const heroId of HEROES) {
      const first = reports.filter((r) => r.heroId === heroId)
      expect(first.filter((r) => r.act >= 2).length, heroId).toBeGreaterThanOrEqual(SEEDS.length * 0.75)
      expect(first.filter((r) => r.result === 'victory').length, heroId).toBeGreaterThan(0)
      const wins = progressed.filter((r) => r.heroId === heroId && r.result === 'victory').length
      expect(wins, heroId).toBeGreaterThan(0)
      expect(wins, heroId).toBeLessThan(SEEDS.length)
    }
  })
})
