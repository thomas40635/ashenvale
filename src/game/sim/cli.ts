// Simulation en ligne de commande. Exemples :
//   npm run sim -- 200                        200 runs par héros, bot tactique, profil neuf (première run d'un joueur)
//   npm run sim -- 50 --bot simple            bot simple (équilibrage « plancher »)
//   npm run sim -- --runs 100 --hero ombre,traqueuse --seed 1000 --detail
//   npm run sim -- 200 1000 --profile full    arbre complet
//   npm run sim -- 20 1000 --campaign 20 --players 50    progression : 50 joueurs par héros, 20 runs chacun
// Options : --runs N (ou premier nombre), --seed N (ou second nombre, défaut 1), --bot simple|tactique,
// --hero h1,h2, --jobs N (processus en parallèle), --detail (tableau par rencontre),
// --lab [acte] (deck de départ contre chaque rencontre, sans run ; --runs = combats par rencontre),
// --out fichier.json (résumés des runs, pour des analyses à part),
// --patch fichier.ts (module chargé avant les runs, dans chaque processus : il modifie le contenu ou RULES pour un essai
// sans toucher à src/game/data).
// Profil au départ de chaque run (les points gagnés dans la run sont dépensés au fil des niveaux par la liste du héros,
// treePolicy.ts) :
//   --profile empty            profil neuf (défaut)
//   --profile full             arbre complet (toute la liste du héros)
//   --profile <N>              N points gagnés puis dépensés par la liste
//   --profile runs:<N>         le profil d'un joueur qui a déjà joué N runs de ce héros (graines à part)
//   --branch b1,b2             ces branches complètes en plus (force, armure, chance, pouvoirs, heros ; côtés de la liste)
//   --add id1,id2              ces nœuds en plus (rangs inférieurs compris : à donner aussi), achats de la liste ensuite
//   --without id1,id2          sans ces nœuds ni les rangs au-dessus dans leur branche (avec --no-spend : mesure d'un rang)
//   --tree id1,id2             allocation imposée, aucun achat pendant la run (mesure d'un nœud)
//   --no-spend                 aucun achat pendant la run
// --campaign R --players P : chaque joueur simulé enchaîne R runs d'un même héros avec un profil qui persiste ; joueur p,
// run r (à partir de 0) : graine seed + R × p + r. --runs est ignoré.
// --powers 0|1|2 : emplacements de pouvoir imposés à chaque combat (0 : aucun ; 1 : pouvoir 1 ; 2 : les deux).
// --luck N : Chance imposée, exactement N partout (héros, arbre, reliques, lieux et événements n'en donnent plus).
import { fork } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import '../data'
import { getContent } from '../content'
import { allocationCost, emptyProfile, treeNode } from '../run'
import type { HeroId, Profile, TreeBranch } from '../types'
import { playRun } from './bot'
import type { BotKind, PlayOptions } from './bot'
import { labReport, runLab } from './lab'
import { campaignReport, report, summarizeRun } from './stats'
import type { RunSummary } from './stats'
import { presetProfile, treePriority } from './treePolicy'

/** Profil au départ : neuf, complet, N points dépensés par la liste, ou celui d'un joueur après N runs. */
type ProfileSpec = { kind: 'empty' } | { kind: 'full' } | { kind: 'points'; points: number } | { kind: 'runs'; runs: number }

/** Réglages d'une mesure, transmis tels quels aux processus fils. */
interface Job {
  bot: BotKind
  profile: ProfileSpec
  branches: TreeBranch[]
  /** Nœuds ajoutés au profil (--add), en plus des branches ; nœuds retirés (--without), rangs du dessus compris. */
  add: string[]
  without: string[]
  tree: string[] | null
  spend: boolean
  powers?: 0 | 1 | 2
  luck?: number
}

/** Un lot de travail : des graines consécutives, ou des joueurs de campagne. */
type Task =
  | { heroId: HeroId; kind: 'runs'; first: number; count: number }
  | { heroId: HeroId; kind: 'campaign'; base: number; runs: number; players: number[] }

interface Args {
  runs: number
  seed: number
  heroes: HeroId[]
  jobs: number
  detail: boolean
  out: string | null
  patch: string | null
  worker: string | null
  /** Banc d'essai : 0 = toutes les rencontres, 1 à 3 = un acte. */
  lab: number | null
  campaign: number | null
  players: number
  job: Job
}

const BRANCHES: TreeBranch[] = ['force', 'armure', 'chance', 'pouvoirs', 'heros']
/** Graines des runs qui préparent un profil « après N runs » : à part des graines mesurées. */
const PREFIX_SEED_STRIDE = 100000

function parseProfile(value: string): ProfileSpec {
  if (value === 'full') return { kind: 'full' }
  const runs = /^runs:(\d+)$/.exec(value)
  if (runs) return { kind: 'runs', runs: Number(runs[1]) }
  if (/^\d+$/.test(value)) return { kind: 'points', points: Number(value) }
  return { kind: 'empty' }
}

function parseArgs(argv: string[]): Args {
  const all = Object.keys(getContent().heroes) as HeroId[]
  const args: Args = {
    runs: 20,
    seed: 1,
    heroes: all,
    jobs: Math.max(1, availableParallelism() - 1),
    detail: false,
    out: null,
    patch: null,
    worker: null,
    lab: null,
    campaign: null,
    players: 50,
    job: { bot: 'tactique', profile: { kind: 'empty' }, branches: [], add: [], without: [], tree: null, spend: true },
  }
  const numbers: number[] = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    const value = () => argv[++i] ?? ''
    if (a === '--runs') args.runs = Number(value())
    else if (a === '--seed') args.seed = Number(value())
    else if (a === '--bot') args.job.bot = value() === 'simple' ? 'simple' : 'tactique'
    else if (a === '--hero') args.heroes = value().split(',').filter((h): h is HeroId => all.includes(h as HeroId))
    else if (a === '--jobs') args.jobs = Math.max(1, Number(value()))
    else if (a === '--detail') args.detail = true
    else if (a === '--out') args.out = value()
    else if (a === '--patch') args.patch = resolve(value())
    else if (a === '--worker') args.worker = value()
    else if (a === '--job') args.job = JSON.parse(value()) as Job
    else if (a === '--lab') args.lab = /^[1-3]$/.test(argv[i + 1] ?? '') ? Number(argv[++i]) : 0
    else if (a === '--profile') args.job.profile = parseProfile(value())
    else if (a === '--branch') args.job.branches = value().split(',').filter((b): b is TreeBranch => BRANCHES.includes(b as TreeBranch))
    else if (a === '--add') args.job.add = value().split(',').filter(Boolean)
    else if (a === '--without') args.job.without = value().split(',').filter(Boolean)
    else if (a === '--tree') args.job.tree = value().split(',').filter(Boolean)
    else if (a === '--no-spend') args.job.spend = false
    else if (a === '--campaign') args.campaign = Math.max(1, Number(value()))
    else if (a === '--players') args.players = Math.max(1, Number(value()))
    else if (a === '--powers') {
      const n = Number(value())
      if (n === 0 || n === 1 || n === 2) args.job.powers = n
    } else if (a === '--luck') args.job.luck = Math.max(0, Number(value()))
    else if (/^\d+$/.test(a)) numbers.push(Number(a))
  }
  if (numbers[0] !== undefined) args.runs = numbers[0]
  if (numbers[1] !== undefined) args.seed = numbers[1]
  return args
}

/**
 * Chance imposée (mesure) : chaque héros a exactement `luck`, et plus rien d'autre n'en donne (arbre, reliques, lieux,
 * événements). Modifie le contenu en mémoire de ce processus seulement.
 */
function forceLuck(luck: number): void {
  const content = getContent()
  const noLuck = <T extends { modifiers?: { kind: string }[] }>(x: T) => {
    if (x.modifiers) x.modifiers = x.modifiers.filter((m) => m.kind !== 'luck')
  }
  for (const hero of Object.values(content.heroes)) hero.luck = luck
  for (const node of content.tree ?? []) {
    noLuck(node)
    for (const v of Object.values(node.heroes ?? {})) noLuck(v)
  }
  for (const relic of Object.values(content.relics)) noLuck(relic)
  for (const place of Object.values(content.places)) for (const fx of place.effects) noLuck(fx)
  for (const event of Object.values(content.events)) {
    for (const choice of event.choices) choice.outcomes = choice.outcomes.filter((o) => o.kind !== 'luck')
  }
}

/** Le profil sans ces nœuds ni les rangs au-dessus dans leur branche (points rendus : gagnés en moins). */
function withoutNodes(profile: Profile, ids: string[]): Profile {
  if (!ids.length) return profile
  const cut = ids.map((id) => treeNode(id)).filter((n) => n !== undefined)
  const nodes = profile.nodes.filter((id) => {
    const node = treeNode(id)
    return !node || !cut.some((c) => c.branch === node.branch && node.tier >= c.tier)
  })
  return { ...profile, nodes, earned: profile.earned - allocationCost(profile.nodes) + allocationCost(nodes) }
}

/** Profil au départ d'une run pour ce héros (hors « après N runs », préparé run par run). */
function startProfile(heroId: HeroId, job: Job): Profile {
  return withoutNodes(baseProfile(heroId, job), job.without ?? [])
}

function baseProfile(heroId: HeroId, job: Job): Profile {
  if (job.tree) return { ...emptyProfile(), nodes: [...job.tree], earned: allocationCost(job.tree) }
  const spec = job.profile
  const base = spec.kind === 'full' ? presetProfile(heroId, 'full') : spec.kind === 'points' ? presetProfile(heroId, spec.points) : emptyProfile()
  if (!job.branches.length && !job.add.length) return base
  // Branches complètes (côtés de la liste du héros) et nœuds donnés, ajoutés au profil (sans doublon, rangs dans l'ordre).
  const branch = treePriority(heroId).filter((id) => {
    const node = treeNode(id)
    return node && job.branches.includes(node.branch)
  })
  const extra = [...new Set([...branch, ...job.add])].filter((id) => treeNode(id) && !base.nodes.includes(id))
  return { ...base, nodes: [...base.nodes, ...extra], earned: base.earned + allocationCost(extra) }
}

function playOptions(job: Job, profile: Profile): PlayOptions {
  return { bot: job.bot, profile, spendPoints: job.spend && !job.tree, ...(job.powers !== undefined ? { powers: job.powers } : {}) }
}

function runBatch(heroId: HeroId, seeds: number[], job: Job): RunSummary[] {
  return seeds.map((seed) => {
    let profile = startProfile(heroId, job)
    // Profil « après N runs » : le joueur a d'abord joué N runs de ce héros, sur des graines à part.
    if (job.profile.kind === 'runs') {
      for (let k = 0; k < job.profile.runs; k++) profile = playRun(heroId, seed + PREFIX_SEED_STRIDE * (k + 1), playOptions(job, profile)).profile
    }
    return summarizeRun(playRun(heroId, seed, playOptions(job, profile)))
  })
}

/** Campagne : chaque joueur enchaîne `runs` runs, le profil de la run suivante est celui de la précédente. */
function runCampaign(heroId: HeroId, base: number, runs: number, players: number[], job: Job): RunSummary[] {
  const out: RunSummary[] = []
  for (const player of players) {
    let profile = startProfile(heroId, job)
    for (let r = 0; r < runs; r++) {
      const report = playRun(heroId, base + runs * player + r, playOptions(job, profile))
      profile = report.profile
      out.push(summarizeRun(report, { index: r + 1, player }))
    }
  }
  return out
}

function runTask(task: Task, job: Job): RunSummary[] {
  if (task.kind === 'campaign') return runCampaign(task.heroId, task.base, task.runs, task.players, job)
  return runBatch(
    task.heroId,
    Array.from({ length: task.count }, (_, k) => task.first + k),
    job,
  )
}

/** Lance un processus fils pour un lot (même chargeur TypeScript que le parent). */
function spawnTask(task: Task, job: Job, patch: string | null): Promise<RunSummary[]> {
  return new Promise((resolve, reject) => {
    const argv = ['--worker', JSON.stringify(task), '--job', JSON.stringify(job)]
    const child = fork(fileURLToPath(import.meta.url), patch ? [...argv, '--patch', patch] : argv, {
      execArgv: process.execArgv,
    })
    let result: RunSummary[] | null = null
    child.on('message', (msg) => (result = msg as RunSummary[]))
    child.on('error', reject)
    child.on('exit', (code) => (code === 0 && result ? resolve(result) : reject(new Error(`lot ${task.heroId} : code ${code}`))))
  })
}

function describeJob(args: Args): string {
  const job = args.job
  const spec = job.profile
  const profile = job.tree
    ? `allocation imposée (${job.tree.join(', ')})`
    : spec.kind === 'full'
      ? 'arbre complet'
      : spec.kind === 'points'
        ? `profil de ${spec.points} points`
        : spec.kind === 'runs'
          ? `profil après ${spec.runs} runs`
          : 'profil neuf'
  const parts = [`bot ${job.bot}`, profile]
  if (job.branches.length) parts.push(`branches ${job.branches.join(', ')} complètes`)
  if (job.add.length) parts.push(`nœuds ${job.add.join(', ')} en plus`)
  if (job.without.length) parts.push(`sans ${job.without.join(', ')} ni les rangs au-dessus`)
  if (!job.spend && !job.tree) parts.push('aucun achat')
  if (job.powers !== undefined) parts.push(`${job.powers} emplacement${job.powers > 1 ? 's' : ''} de pouvoir imposé${job.powers > 1 ? 's' : ''}`)
  if (job.luck !== undefined) parts.push(`Chance imposée ${job.luck}`)
  return parts.join(', ')
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  if (args.patch) await import(pathToFileURL(args.patch).href)
  if (args.job.luck !== undefined) forceLuck(args.job.luck)
  if (args.worker) {
    process.send?.(runTask(JSON.parse(args.worker) as Task, args.job))
    return
  }
  const started = Date.now()
  if (args.lab !== null) {
    const act = args.lab
    for (const line of labReport(runLab(args.heroes, args.runs, (e) => !act || e.act === act))) console.log(line)
    console.log(`\n${((Date.now() - started) / 1000).toFixed(0)} s`)
    return
  }
  const tasks: Task[] = []
  if (args.campaign !== null) {
    const runs = args.campaign
    const chunk = Math.max(1, Math.ceil((args.players * args.heroes.length) / (args.jobs * 3)))
    for (const heroId of args.heroes) {
      for (let p = 0; p < args.players; p += chunk) {
        const players = Array.from({ length: Math.min(chunk, args.players - p) }, (_, k) => p + k)
        tasks.push({ heroId, kind: 'campaign', base: args.seed, runs, players })
      }
    }
  } else {
    const chunk = Math.max(5, Math.ceil((args.runs * args.heroes.length) / (args.jobs * 3)))
    for (const heroId of args.heroes) {
      for (let k = 0; k < args.runs; k += chunk) tasks.push({ heroId, kind: 'runs', first: args.seed + k, count: Math.min(chunk, args.runs - k) })
    }
  }
  const results: RunSummary[][] = new Array(tasks.length)
  if (args.jobs <= 1) {
    tasks.forEach((t, i) => (results[i] = runTask(t, args.job)))
  } else {
    let next = 0
    const lane = async () => {
      while (next < tasks.length) {
        const i = next++
        results[i] = await spawnTask(tasks[i], args.job, args.patch)
      }
    }
    await Promise.all(Array.from({ length: Math.min(args.jobs, tasks.length) }, lane))
  }
  const reports = results.flat()
  const seconds = ((Date.now() - started) / 1000).toFixed(0)
  if (args.campaign !== null) {
    const last = args.seed + args.campaign * args.players - 1
    console.log(`${describeJob(args)} ; campagne, graines ${args.seed} à ${last}, ${args.patch ? `essai ${args.patch}, ` : ''}${seconds} s\n`)
    for (const line of campaignReport(reports)) console.log(line)
    if (args.detail) for (const line of ['', ...report(reports, { detail: true })]) console.log(line)
  } else {
    console.log(
      `${describeJob(args)} ; ${args.runs} runs par héros, graines ${args.seed} à ${args.seed + args.runs - 1}, ` +
        (args.patch ? `essai ${args.patch}, ` : '') +
        `${seconds} s\n`,
    )
    for (const line of report(reports, { detail: args.detail })) console.log(line)
  }
  if (args.out) writeFileSync(args.out, JSON.stringify(reports))
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
