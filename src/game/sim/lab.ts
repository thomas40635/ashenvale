// Banc d'essai : le deck de départ de chaque héros (PV pleins, arbre vide : pouvoir 1 seul, Chance de base) contre
// chaque rencontre, joué par le bot tactique. Mesure la force brute d'un deck peu amélioré, sans la variance d'une run.
import { getContent } from '../content'
import { createCombat } from '../engine'
import { buildSources, equippedPowers, newRun } from '../run'
import type { EncounterDef, HeroId } from '../types'
import { applyCombatMove } from './bot'
import { chooseTacticalMove, resetTactics } from './tactics'

export interface LabResult {
  heroId: HeroId
  encounterId: string
  fights: number
  wins: number
  turns: number
  hpLost: number
}

/** Un combat complet joué par le bot tactique. */
export function labFight(heroId: HeroId, encounter: EncounterDef, seed: number): { won: boolean; turns: number; hpLost: number } {
  const run = newRun(heroId, seed)
  let state = createCombat({
    seed: seed * 7907 + 1,
    heroId,
    hp: run.hp,
    maxHp: run.maxHp,
    maxEnergy: run.maxEnergy,
    deck: run.deck,
    sources: buildSources(run, encounter.kind),
    enemies: [...encounter.enemies],
    kind: encounter.kind,
    luck: getContent().heroes[heroId]?.luck ?? 0,
    powers: equippedPowers(run),
    act: encounter.act,
  }).state
  resetTactics()
  for (let i = 0; i < 2000 && (state.phase === 'player' || state.phase === 'enemy'); i++) {
    const next = applyCombatMove(state, chooseTacticalMove(state)).state
    if (next === state) break
    state = next
  }
  return { won: state.phase === 'won', turns: state.turn, hpLost: run.hp - Math.max(0, state.player.hp) }
}

export function runLab(heroes: HeroId[], seeds: number, filter: (e: EncounterDef) => boolean = () => true): LabResult[] {
  const out: LabResult[] = []
  for (const heroId of heroes) {
    for (const encounter of getContent().encounters.filter(filter)) {
      const r: LabResult = { heroId, encounterId: encounter.id, fights: 0, wins: 0, turns: 0, hpLost: 0 }
      for (let seed = 1; seed <= seeds; seed++) {
        const f = labFight(heroId, encounter, seed)
        r.fights++
        if (f.won) r.wins++
        r.turns += f.turns
        r.hpLost += f.hpLost
      }
      r.turns /= r.fights
      r.hpLost /= r.fights
      out.push(r)
    }
  }
  return out
}

/** Tableau texte : une ligne par rencontre, une colonne par héros (tours, PV perdus, victoires). */
export function labReport(results: LabResult[]): string[] {
  const heroes = [...new Set(results.map((r) => r.heroId))]
  const encounters = [...new Set(results.map((r) => r.encounterId))]
  const out = [`Deck de départ, PV pleins : tours / PV perdus / victoires`, `  ${''.padEnd(24)}${heroes.map((h) => h.padEnd(22)).join('')}`]
  for (const id of encounters) {
    const cells = heroes.map((h) => {
      const r = results.find((x) => x.heroId === h && x.encounterId === id)
      return r ? `${r.turns.toFixed(1)} t  −${r.hpLost.toFixed(0)} PV  ${Math.round((100 * r.wins) / r.fights)} %`.padEnd(22) : ''.padEnd(22)
    })
    out.push(`  ${id.padEnd(24)}${cells.join('')}`)
  }
  return out
}
