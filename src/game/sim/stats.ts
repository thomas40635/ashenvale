// Mesures d'équilibrage sur des runs simulées : résumés compacts (transmissibles entre processus) et rapport texte.
import { getContent } from '../content'
import { nodeVersion, treeNode } from '../run'
import type { HeroId } from '../types'
import type { CombatReport, RunReport } from './bot'

/** Une run sans son état complet. */
export interface RunSummary extends Omit<RunReport, 'run'> {
  upgrades: string[]
  relics: string[]
  deckSize: number
  maxHp: number
  hpEnd: number
  /** Campagne : rang de la run dans la suite du joueur simulé (1 = première run), et le joueur. */
  index?: number
  player?: number
}

export function summarizeRun(r: RunReport, campaign?: { index: number; player: number }): RunSummary {
  const { run, ...rest } = r
  return {
    ...rest,
    upgrades: [...run.upgrades],
    relics: [...run.relics],
    deckSize: run.deck.length,
    maxHp: run.maxHp,
    hpEnd: run.hp,
    ...(campaign ?? {}),
  }
}

/**
 * Seuils d'alerte du brief d'équilibrage, vérifiés aussi par balance.test.ts.
 * - energy : mana d'un tour, sans la part venue de la Réserve (comptée à part) ;
 * - deadHands : part des tours sans carte payable ;
 * - blockPerTurn, thornsPerTurn : dégâts absorbés par l'armure, dégâts d'Épines, par tour en moyenne sur un combat ;
 * - dodgeShare : part des coups ennemis esquivés dans un combat d'au moins dodgeMinHits coups, tolérée dans au plus
 *   dodgyCombats des combats.
 */
export const ALERTS = {
  longCombat: 20,
  maxCombat: 25,
  cardsInTurn: 15,
  energy: 6,
  healPerCombat: 30,
  deadHands: 0.05,
  blockPerTurn: 25,
  thornsPerTurn: 60,
  dodgeShare: 0.6,
  dodgeMinHits: 8,
  dodgyCombats: 0.02,
}

/** Vrai si plus de ALERTS.dodgeShare des coups ennemis du combat ont été esquivés. */
export const dodgyCombat = (c: CombatReport) => c.enemyHits >= ALERTS.dodgeMinHits && c.dodged / c.enemyHits > ALERTS.dodgeShare
/** Moyenne par tour du joueur d'une mesure du combat. */
export const perTurn = (c: CombatReport, value: number) => value / Math.max(1, c.playerTurns)

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const f1 = (n: number) => n.toFixed(1)
const f2 = (n: number) => n.toFixed(2)
const pct = (n: number) => `${(n * 100).toFixed(1)} %`
function quantile(xs: number[], q: number): number {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}

export const hpLost = (c: CombatReport) => c.hpBefore - c.hpAfter
/** Étage global atteint (1 à 24). */
export const globalFloor = (r: RunSummary) => (r.act - 1) * 8 + r.floor
/** Part des runs gagnées. */
export const winRate = (reports: Pick<RunSummary, 'result'>[]) =>
  reports.length ? reports.filter((r) => r.result === 'victory').length / reports.length : 0

function enemyNames(ids: string[]): string {
  const enemies = getContent().enemies
  return ids.map((id) => enemies[id]?.name ?? id).join(', ')
}

const encounterKey = (c: CombatReport) => `a${c.act} ${c.kind.padEnd(6)} ${enemyNames(c.enemies)}`

function combatLine(label: string, list: CombatReport[]): string {
  const turns = list.map((c) => c.turns)
  const lost = list.filter((c) => !c.won).length
  return (
    `  ${label.padEnd(58)} n=${String(list.length).padStart(4)}  tours ${f1(avg(turns)).padStart(4)} (p90 ${quantile(turns, 0.9)}, max ${Math.max(0, ...turns)})` +
    `  PV −${f1(avg(list.map(hpLost))).padStart(4)} (p90 ${quantile(list.map(hpLost), 0.9)})  défaites ${lost}`
  )
}

export interface HeroStats {
  heroId: HeroId
  runs: number
  wins: number
  winRate: number
  deathFloor: number
  levelEnd: number
  levelsGained: number
  levelByAct: number[]
  deadHandRate: number
  /** Part des runs qui franchissent l'acte 1, l'acte 2, l'acte 3 (victoire). */
  crossed: number[]
  /** Points d'arbre gagnés par run. */
  points: number
}

/** Vrai si la run a battu le boss de l'acte donné. */
export const crossedAct = (r: Pick<RunSummary, 'act' | 'result'>, act: number) => r.result === 'victory' || r.act > act

export function heroStats(heroId: HeroId, reports: RunSummary[]): HeroStats {
  const wins = reports.filter((r) => r.result === 'victory').length
  const combats = reports.flatMap((r) => r.combats)
  const turns = combats.reduce((s, c) => s + c.playerTurns, 0)
  return {
    heroId,
    runs: reports.length,
    wins,
    winRate: reports.length ? wins / reports.length : 0,
    deathFloor: avg(reports.filter((r) => r.result === 'defeat').map(globalFloor)),
    levelEnd: avg(reports.map((r) => r.level)),
    levelsGained: avg(reports.filter((r) => r.result === 'victory').map((r) => r.level - 1)),
    levelByAct: [0, 1, 2].map((i) => avg(reports.filter((r) => r.levelByAct.length > i).map((r) => r.levelByAct[i]))),
    deadHandRate: turns ? combats.reduce((s, c) => s + c.deadHands, 0) / turns : 0,
    crossed: [1, 2, 3].map((act) => (reports.length ? reports.filter((r) => crossedAct(r, act)).length / reports.length : 0)),
    points: avg(reports.map((r) => r.points)),
  }
}

export interface EncounterRow {
  /** Ex. `a1 boss   Nécromancien`. */
  key: string
  n: number
  /** Part des rencontres perdues. */
  lethality: number
  turns: number
  maxTurns: number
}

/** Létalité et durée de chaque rencontre des sortes données. */
export function encounterTable(reports: RunSummary[], kinds: CombatReport['kind'][]): EncounterRow[] {
  const by = new Map<string, CombatReport[]>()
  for (const c of reports.flatMap((r) => r.combats)) {
    if (!kinds.includes(c.kind)) continue
    by.set(encounterKey(c), [...(by.get(encounterKey(c)) ?? []), c])
  }
  return [...by]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, list]) => ({
      key,
      n: list.length,
      lethality: list.filter((c) => !c.won).length / list.length,
      turns: avg(list.map((c) => c.turns)),
      maxTurns: Math.max(...list.map((c) => c.turns)),
    }))
}

/** Létalité des boss de chaque acte (part des combats de boss perdus). */
export function bossLethality(reports: RunSummary[], act: number): number {
  const fights = reports.flatMap((r) => r.combats).filter((c) => c.kind === 'boss' && c.act === act)
  return fights.length ? fights.filter((c) => !c.won).length / fights.length : 0
}

export interface PowerStats {
  powerId: string
  /** Combats où le pouvoir était équipé. */
  combats: number
  /** Utilisations par combat : tous, combats communs, élites, boss. */
  perCombat: number
  byKind: Record<CombatReport['kind'], number>
  /** Part des combats où il a servi au moins une fois ; utilisations par tour du joueur ; plus grand nombre en un combat. */
  usedShare: number
  perTurn: number
  max: number
  /** Utilisations à deux tours de suite (Résurgence seulement). */
  backToBack: number
}

/** Utilisation de chaque pouvoir, sur les combats où il était équipé. */
export function powerStats(reports: RunSummary[]): PowerStats[] {
  const combats = reports.flatMap((r) => r.combats)
  const ids = [...new Set(combats.flatMap((c) => c.powers ?? []))]
  return ids.map((powerId) => {
    const list = combats.filter((c) => c.powers?.includes(powerId))
    const uses = (c: CombatReport) => c.powerUses?.[powerId] ?? 0
    const kindAvg = (kind: CombatReport['kind']) => avg(list.filter((c) => c.kind === kind).map(uses))
    return {
      powerId,
      combats: list.length,
      perCombat: avg(list.map(uses)),
      byKind: { combat: kindAvg('combat'), elite: kindAvg('elite'), boss: kindAvg('boss') },
      usedShare: list.length ? list.filter((c) => uses(c) > 0).length / list.length : 0,
      perTurn: sum(list.map(uses)) / Math.max(1, sum(list.map((c) => c.playerTurns))),
      max: Math.max(0, ...list.map(uses)),
      backToBack: sum(list.map((c) => c.powerBackToBack ?? 0)),
    }
  })
}

/** Taux de victoire des runs qui ont pris chaque élément (cartes, nœuds, améliorations). */
function pickTable(reports: RunSummary[], items: (r: RunSummary) => string[], label: (id: string) => string, top: number): string[] {
  const base = winRate(reports)
  const counts = new Map<string, { picks: number; runs: number; wins: number }>()
  for (const r of reports) {
    const list = items(r)
    for (const id of new Set(list)) {
      const entry = counts.get(id) ?? { picks: 0, runs: 0, wins: 0 }
      entry.runs++
      if (r.result === 'victory') entry.wins++
      entry.picks += list.filter((x) => x === id).length
      counts.set(id, entry)
    }
  }
  return [...counts]
    .sort((a, b) => b[1].picks - a[1].picks)
    .slice(0, top)
    .map(([id, e]) => {
      const rate = e.wins / e.runs
      const diff = (rate - base) * 100
      return `    ${label(id).padEnd(22)} ${String(e.picks).padStart(4)} prises, ${String(e.runs).padStart(4)} runs, victoires ${pct(rate).padStart(7)} (${diff >= 0 ? '+' : ''}${diff.toFixed(0)})`
    })
}

const nodeLabel = (heroId: HeroId) => (id: string) => {
  const node = treeNode(id)
  return node ? nodeVersion(node, heroId).name : id
}

/** Rapport texte complet. */
export function report(reports: RunSummary[], options: { detail?: boolean } = {}): string[] {
  const content = getContent()
  const out: string[] = []
  const heroes = [...new Set(reports.map((r) => r.heroId))]
  const combats = reports.flatMap((r) => r.combats)

  out.push('Héros : victoires, étage moyen de mort (sur 24), niveau en fin de run et en fin d’acte, mains injouables')
  const stats = heroes.map((h) => heroStats(h, reports.filter((r) => r.heroId === h)))
  for (const s of stats) {
    const ci = 1.96 * Math.sqrt((s.winRate * (1 - s.winRate)) / Math.max(1, s.runs))
    out.push(
      `  ${s.heroId.padEnd(11)} ${String(s.wins).padStart(4)}/${s.runs} ${pct(s.winRate).padStart(7)} ±${(ci * 100).toFixed(0)}` +
        `  mort étage ${f1(s.deathFloor).padStart(4)}  niveau ${f1(s.levelEnd)} (actes ${s.levelByAct.map(f1).join(' / ')}, gagnés ${f1(s.levelsGained)} en cas de victoire)` +
        `  mains injouables ${pct(s.deadHandRate)}`,
    )
  }
  out.push('  runs qui franchissent l’acte 1 / 2 / 3')
  for (const s of stats) out.push(`  ${s.heroId.padEnd(11)} ${s.crossed.map((x) => pct(x).padStart(7)).join(' /')}`)
  if (stats.length > 1) {
    const rates = stats.map((s) => s.winRate * 100)
    const crossed = [0, 1, 2].map((i) => avg(stats.map((s) => s.crossed[i])))
    out.push(`  ${'moyenne'.padEnd(11)} ${crossed.map((x) => pct(x).padStart(7)).join(' /')}   victoires ${pct(avg(stats.map((s) => s.winRate)))}`)
    out.push(`  écart max entre héros : ${(Math.max(...rates) - Math.min(...rates)).toFixed(1)} points`)
  }

  out.push('', 'Points d’arbre : gagnés par run (victoires, défaites), profil au départ, nœuds en vigueur à la fin')
  for (const h of heroes) {
    const list = reports.filter((r) => r.heroId === h)
    const won = list.filter((r) => r.result === 'victory')
    const lost = list.filter((r) => r.result === 'defeat')
    out.push(
      `  ${h.padEnd(11)} ${f1(avg(list.map((r) => r.points)))} points par run (victoire ${f1(avg(won.map((r) => r.points)))}, défaite ${f1(avg(lost.map((r) => r.points)))})` +
        `  profil au départ ${f1(avg(list.map((r) => r.startEarned)))} points  nœuds à la fin ${f1(avg(list.map((r) => r.tree.length)))}`,
    )
  }
  out.push(`  ${'tous'.padEnd(11)} ${f1(avg(reports.map((r) => r.points)))} points par run`)

  out.push('', 'Pouvoirs : utilisations par combat (communs / élites / boss), combats où il sert, par tour, maximum, deux tours de suite')
  for (const h of heroes) {
    for (const p of powerStats(reports.filter((r) => r.heroId === h))) {
      const name = content.powers?.[p.powerId]?.name ?? p.powerId
      out.push(
        `  ${h.padEnd(11)} ${name.padEnd(15)} ${f2(p.perCombat)} par combat (${f2(p.byKind.combat)} / ${f2(p.byKind.elite)} / ${f2(p.byKind.boss)})` +
          `  sert dans ${pct(p.usedShare).padStart(7)} des combats  ${f2(p.perTurn)} par tour  max ${p.max}  de suite ${p.backToBack}  (n=${p.combats})`,
      )
    }
  }
  out.push(`  pouvoirs utilisés par combat, tous héros : ${f2(avg(combats.map((c) => sum(Object.values(c.powerUses ?? {})))))}`)

  out.push('', 'Chance : Chance du combat, coups de chance (carte en plus) par combat, rareté de la carte en plus')
  for (const h of heroes) {
    const list = reports.filter((r) => r.heroId === h).flatMap((r) => r.combats)
    const rich = list.filter((c) => c.deckRares >= 5)
    const known = sum(rich.map((c) => c.luckyKnown))
    out.push(
      `  ${h.padEnd(11)} Chance ${f1(avg(list.map((c) => c.luck)))}  coups de chance ${f2(avg(list.map((c) => c.luckyDraws)))} par combat` +
        `  au moins rare (deck de 5 rares ou plus) : ${known ? pct(sum(rich.map((c) => c.luckyRare)) / known) : '-'} (${known} cartes)`,
    )
  }
  out.push(`  coups de chance par combat, tous héros : ${f2(avg(combats.map((c) => c.luckyDraws)))}`)

  out.push('', 'Par acte et sorte de combat (tous héros)')
  for (const act of [1, 2, 3]) {
    for (const kind of ['combat', 'elite', 'boss'] as const) {
      const list = combats.filter((c) => c.act === act && c.kind === kind)
      if (list.length) out.push(combatLine(`acte ${act} ${kind}`, list))
    }
  }
  for (const h of heroes) {
    out.push(`  ${h}`)
    for (const act of [1, 2, 3]) {
      for (const kind of ['combat', 'elite', 'boss'] as const) {
        const list = reports.filter((r) => r.heroId === h).flatMap((r) => r.combats).filter((c) => c.act === act && c.kind === kind)
        if (list.length) out.push('  ' + combatLine(`acte ${act} ${kind}`, list))
      }
    }
  }

  out.push('', 'Élites et boss : létalité (rencontres perdues), tours moyens et maximum')
  for (const e of encounterTable(reports, ['elite', 'boss'])) {
    out.push(`  ${e.key.padEnd(58)} n=${String(e.n).padStart(4)}  létalité ${pct(e.lethality).padStart(7)}  tours ${f1(e.turns).padStart(4)} (max ${e.maxTurns})`)
  }

  out.push('', 'Rencontres les plus meurtrières (dernier combat des runs perdues)')
  const deaths = new Map<string, number>()
  const seenBy = new Map<string, number>()
  for (const c of combats) seenBy.set(encounterKey(c), (seenBy.get(encounterKey(c)) ?? 0) + 1)
  for (const r of reports) {
    const last = r.combats.at(-1)
    if (r.result === 'defeat' && last) deaths.set(encounterKey(last), (deaths.get(encounterKey(last)) ?? 0) + 1)
  }
  for (const [key, n] of [...deaths].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
    out.push(`  ${String(n).padStart(4)} morts  ${key}  (${pct(n / (seenBy.get(key) ?? 1))} des rencontres)`)
  }

  if (options.detail) {
    out.push('', 'Rencontres (tous héros)')
    const by = new Map<string, CombatReport[]>()
    for (const c of combats) by.set(encounterKey(c), [...(by.get(encounterKey(c)) ?? []), c])
    for (const [key, list] of [...by].sort((a, b) => a[0].localeCompare(b[0]))) out.push(combatLine(key, list))
  }

  out.push('', 'Cartes les plus prises (récompenses et marchand) et victoires des runs qui les ont prises (écart au héros)')
  for (const h of heroes) {
    out.push(`  ${h}`)
    out.push(...pickTable(reports.filter((r) => r.heroId === h), (r) => r.cardsTaken, (id) => content.cards[id]?.name ?? id, 8))
  }
  out.push('', 'Nœuds en vigueur les plus fréquents à la fin de la run et victoires associées')
  for (const h of heroes) {
    out.push(`  ${h}`)
    out.push(...pickTable(reports.filter((r) => r.heroId === h), (r) => r.tree, nodeLabel(h), 10))
  }
  if (reports.some((r) => r.upgrades.length)) {
    out.push('', 'Anciennes améliorations (runs v1) les plus prises et victoires associées')
    for (const h of heroes) {
      out.push(`  ${h}`)
      out.push(...pickTable(reports.filter((r) => r.heroId === h), (r) => r.upgrades, (id) => content.upgrades[id]?.name ?? id, 8))
    }
  }

  out.push('', 'Alertes (boucles, durées, soins)')
  const long = combats.filter((c) => c.turns > ALERTS.longCombat)
  const tooLong = combats.filter((c) => c.turns > ALERTS.maxCombat)
  const timeouts = combats.filter((c) => c.timeout)
  const loops = combats.filter((c) => c.maxCardsInTurn > ALERTS.cardsInTurn)
  const energy = combats.filter((c) => c.maxEnergy > ALERTS.energy)
  const heals = combats.map((c) => c.healed)
  out.push(`  combats > ${ALERTS.longCombat} tours : ${long.length} / ${combats.length}  (> ${ALERTS.maxCombat} : ${tooLong.length}, garde-fou de durée : ${timeouts.length})`)
  for (const c of long.slice(0, 5)) out.push(`    ${c.turns} tours : ${encounterKey(c)}`)
  out.push(`  tours à plus de ${ALERTS.cardsInTurn} cartes jouées : ${loops.length} combats (max ${Math.max(0, ...combats.map((c) => c.maxCardsInTurn))} cartes)`)
  out.push(`  mana > ${ALERTS.energy} pendant un tour (hors Réserve) : ${energy.length} combats (max ${Math.max(0, ...combats.map((c) => c.maxEnergy))})`)
  const kept = combats.filter((c) => c.reserveKept > 0)
  out.push(
    `  mana gardé par la Réserve : ${f2(avg(combats.map((c) => c.reserveKept)))} par combat, ${kept.length} combats où il sert,` +
      ` max ${Math.max(0, ...combats.map((c) => c.reserveMax))} en un tour`,
  )
  out.push(
    `  soins par combat : moyenne ${f1(avg(heals))}, p90 ${quantile(heals, 0.9)}, max ${Math.max(0, ...heals)}` +
      `  (> ${ALERTS.healPerCombat} : ${heals.filter((h) => h > ALERTS.healPerCombat).length})`,
  )
  const blocks = combats.map((c) => perTurn(c, c.blocked))
  const thorns = combats.map((c) => perTurn(c, c.thorns))
  const dodgy = combats.filter(dodgyCombat)
  out.push(
    `  armure : ${f1(avg(blocks))} dégâts absorbés par tour, p90 ${f1(quantile(blocks, 0.9))}, max ${f1(Math.max(0, ...blocks))}` +
      `  (> ${ALERTS.blockPerTurn} : ${blocks.filter((b) => b > ALERTS.blockPerTurn).length})`,
  )
  out.push(
    `  Épines : ${f1(avg(thorns))} dégâts par tour, p90 ${f1(quantile(thorns, 0.9))}, max ${f1(Math.max(0, ...thorns))}` +
      `  (> ${ALERTS.thornsPerTurn} : ${thorns.filter((t) => t > ALERTS.thornsPerTurn).length})`,
  )
  out.push(
    `  esquive : ${pct(combats.reduce((s, c) => s + c.dodged, 0) / Math.max(1, combats.reduce((s, c) => s + c.enemyHits, 0)))} des coups ennemis,` +
      ` combats à plus de ${pct(ALERTS.dodgeShare)} esquivés : ${dodgy.length} (${pct(dodgy.length / Math.max(1, combats.length))})`,
  )
  const dead = sum(combats.map((c) => c.deadHands)) / Math.max(1, sum(combats.map((c) => c.playerTurns)))
  out.push(`  mains injouables : ${pct(dead)} des tours (seuil ${pct(ALERTS.deadHands)})`)
  return out
}

/** Tranches de runs d'une campagne (document de conception §6.2). */
export const CAMPAIGN_SLICES: [number, number][] = [
  [1, 1],
  [2, 3],
  [4, 6],
  [7, 10],
  [11, 15],
  [16, 20],
]

/**
 * Rapport d'une campagne : victoires par rang de run (chaque joueur simulé enchaîne ses runs avec un profil qui
 * persiste), par tranche et par héros, points du profil au départ de chaque tranche, points gagnés par run.
 */
export function campaignReport(reports: RunSummary[]): string[] {
  const out: string[] = []
  const heroes = [...new Set(reports.map((r) => r.heroId))]
  const runs = Math.max(0, ...reports.map((r) => r.index ?? 0))
  const players = new Set(reports.map((r) => `${r.heroId}:${r.player}`)).size
  out.push(`Campagne : ${runs} runs par joueur, ${players} joueurs (${heroes.length} héros)`)
  out.push('', 'Victoires par tranche de runs (moyenne des héros, puis chaque héros), points du profil au départ de la tranche')
  const header = `  ${'runs'.padEnd(9)}${'moyenne'.padStart(9)}${'écart'.padStart(7)}${heroes.map((h) => h.slice(0, 10).padStart(12)).join('')}${'points'.padStart(9)}`
  out.push(header)
  let previous: number | null = null
  for (const [lo, hi] of CAMPAIGN_SLICES) {
    if (lo > runs) break
    const slice = reports.filter((r) => (r.index ?? 0) >= lo && (r.index ?? 0) <= hi)
    const rates = heroes.map((h) => winRate(slice.filter((r) => r.heroId === h)))
    const mean = avg(rates)
    const drop = previous !== null && mean < previous - 0.03 ? '  (baisse)' : ''
    previous = mean
    out.push(
      `  ${(lo === hi ? `${lo}` : `${lo} à ${Math.min(hi, runs)}`).padEnd(9)}${pct(mean).padStart(9)}${((Math.max(...rates) - Math.min(...rates)) * 100).toFixed(1).padStart(7)}` +
        `${rates.map((x) => pct(x).padStart(12)).join('')}${f1(avg(slice.filter((r) => r.index === lo).map((r) => r.startEarned))).padStart(9)}${drop}`,
    )
  }
  out.push('', 'Par rang de run : victoires (moyenne des héros), points du profil au départ, points gagnés dans la run')
  for (let i = 1; i <= runs; i++) {
    const at = reports.filter((r) => r.index === i)
    const rate = avg(heroes.map((h) => winRate(at.filter((r) => r.heroId === h))))
    out.push(
      `  run ${String(i).padStart(2)}  ${pct(rate).padStart(7)}  profil ${f1(avg(at.map((r) => r.startEarned))).padStart(5)} points` +
        `  gagnés ${f1(avg(at.map((r) => r.points)))}  acte 2 franchi ${pct(at.filter((r) => crossedAct(r, 2)).length / Math.max(1, at.length))}`,
    )
  }
  return out
}
