// Bots de simulation : jouent une run complète avec le vrai moteur et la vraie run, sans interface.
// - 'simple' (par défaut, équilibrage « plancher ») : en combat, au début de son tour, chaque pouvoir prêt et payable
//   qui a une prise (un débutant qui appuie sur les boutons), puis les cartes payables par priorité Attaque > Défense >
//   autres, les attaques sur l'ennemi le plus faible ; ailleurs, toujours la première option, soin au repos.
// - 'tactique' (joueur correct) : recherche de la meilleure suite de coups du tour, pouvoirs compris (tactics.ts), et
//   choix de run heuristiques (strategy.ts).
// Les deux dépensent leurs points d'arbre dès qu'ils en ont, hors combat, par la liste de leur héros (treePolicy.ts).
// Le mode « explorateur » choisit au hasard parmi les actions valides (achats, retraits, forges compris) :
// il sert à couvrir les écrans que le bot simple ne visite pas.
import { RULES } from '../config'
import { getContent } from '../content'
// usePower du moteur n'est pas un crochet React : renommé pour la lecture (et pour la règle des crochets).
import {
  RESERVE_TURN_KEY,
  usePower as applyPower,
  canPlayCard,
  canUsePower,
  combatLuck,
  endTurn,
  livingEnemies,
  playCard,
  powerTargets,
  resolveCard,
  resolvePower,
} from '../engine'
import { EXTRA_DRAW_KEY } from '../engine/util'
import { pick, rand, seedState } from '../rng'
import type { HasRng } from '../rng'
import {
  activeVersions,
  availableNodes,
  closeRunInProfile,
  creditRun,
  currentNode,
  effectiveDeck,
  emptyProfile,
  eventChoiceAvailable,
  newRun,
  runReducer,
  selectableCards,
  treeEditable,
} from '../run'
import { treeCooldownDelta } from '../run/tree'
import type { CardType, CombatEvent, CombatState, HeroId, PowerState, Profile, RunAction, RunState, Step } from '../types'
import { chooseStrategicAction } from './strategy'
import { chooseTacticalMove, resetTactics } from './tactics'
import { spendTreePoints } from './treePolicy'

export type BotKind = 'simple' | 'tactique'

/** Coup de combat : une carte, un pouvoir (slot : indice dans CombatState.powers) ou la fin du tour. */
export type CombatMove =
  | { type: 'play'; uid: string; targetUid?: string }
  | { type: 'power'; slot: number; targetUid?: string }
  | { type: 'end' }

/** Une action du bot : une action de run, ou un coup de combat (suivi d'un combatUpdate). */
export type BotAction = { on: 'run'; action: RunAction } | { on: 'combat'; move: CombatMove }

export interface CombatReport {
  kind: CombatState['kind']
  act: 1 | 2 | 3
  enemies: string[]
  turns: number
  won: boolean
  /** Défaite par le garde-fou RULES.maxTurns (et non par la mort du héros). */
  timeout: boolean
  hpBefore: number
  hpAfter: number
  /** Niveau du héros au début du combat. */
  level: number
  /** PV rendus au héros pendant le combat. */
  healed: number
  /** Tours du joueur commencés, et ceux sans aucune carte payable en main. */
  playerTurns: number
  deadHands: number
  /**
   * Plus grand nombre de cartes jouées en un tour ; plus grand mana disponible pendant un tour, sans la part venue de
   * la Réserve (comptée à part : reserveKept, reserveMax).
   */
  maxCardsInTurn: number
  maxEnergy: number
  /** Protections du héros : dégâts ennemis absorbés par l'armure, coups ennemis esquivés, dégâts d'Épines infligés. */
  blocked: number
  dodged: number
  thorns: number
  /** Coups d'attaque ennemis reçus (esquivés compris). */
  enemyHits: number
  /** Pouvoirs équipés pendant ce combat (identifiants, dans l'ordre des emplacements). */
  powers: string[]
  /** Utilisations de chaque pouvoir équipé (identifiant → nombre, 0 compris). */
  powerUses: Record<string, number>
  /** Un même pouvoir utilisé à deux tours de suite (possible seulement avec resetPowers : Résurgence). */
  powerBackToBack: number
  /** Chance effective du combat (lieu compris). */
  luck: number
  /**
   * Coups de chance du début de tour (une carte de plus). Au tour 1, déduit de la taille de la main (la carte n'est pas
   * connue) ; ensuite lu dans les événements : luckyKnown cartes connues, dont luckyRare au moins rares.
   */
  luckyDraws: number
  luckyKnown: number
  luckyRare: number
  /** Cartes rares ou légendaires du deck au début du combat. */
  deckRares: number
  /** Mana venu de la Réserve : total sur le combat, plus grande part en un tour. */
  reserveKept: number
  reserveMax: number
}

export interface RunReport {
  heroId: HeroId
  seed: number
  result: 'victory' | 'defeat'
  act: 1 | 2 | 3
  /** Étage atteint dans l'acte (1 = première rangée). */
  floor: number
  level: number
  actions: number
  combats: CombatReport[]
  /** Niveau à la fin de chaque acte terminé. */
  levelByAct: number[]
  /** Cartes ajoutées au deck par choix (récompenses, marchand), dans l'ordre. */
  cardsTaken: string[]
  run: RunState
  /** Profil après la run : points versés, achats de la liste du héros, run comptée. */
  profile: Profile
  /** Points d'arbre gagnés dans la run (niveaux), points gagnés en tout par le profil au départ. */
  points: number
  startEarned: number
  /** Nœuds en vigueur à la fin de la run. */
  tree: string[]
}

export class BotError extends Error {}

export interface PlayOptions {
  maxActions?: number
  /** Bot utilisé (défaut 'simple'). Ignoré en mode explorateur. */
  bot?: BotKind
  /** Choix aléatoires parmi les actions valides (graine du bot, distincte de celle de la run). */
  explore?: boolean
  /** Appelé avant chaque action, avec l'état qui va être passé aux fonctions du jeu. */
  before?: (run: RunState, action: BotAction, index: number) => void
  /** Appelé après chaque action acceptée. */
  after?: (prev: RunState, next: RunState, action: BotAction, index: number) => void
  /**
   * Profil du joueur au départ (défaut : profil vide, la première run d'un joueur). Les points gagnés à chaque niveau
   * sont versés, puis dépensés hors combat par la liste du héros (treePolicy.ts) ; les achats passent par setTree et
   * prennent effet au combat suivant, comme pour le joueur.
   */
  profile?: Profile
  /** Faux : aucun achat dans l'arbre (le profil reçoit quand même les points). Défaut vrai. */
  spendPoints?: boolean
  /**
   * Mesure : emplacements de pouvoir imposés à chaque combat, quel que soit l'arbre (0 : aucun pouvoir ; 1 : le pouvoir
   * 1 seul ; 2 : les deux). Amélioration et délai suivent l'arbre en vigueur. Absent : ce que la run donne.
   */
  powers?: 0 | 1 | 2
}

const TYPE_RANK: Record<CardType, number> = { attaque: 0, defense: 1, competence: 2, pouvoir: 2 }

/**
 * Pouvoir du bot simple : au début de son tour (aucune carte jouée), le premier pouvoir prêt et payable qui a une prise,
 * sur l'ennemi le plus faible s'il y sert, sinon sur le premier ennemi où il sert.
 */
function simplePower(state: CombatState, weakest: string | undefined): CombatMove | null {
  if (state.cardsPlayedThisTurn > 0) return null
  for (let slot = 0; slot < state.powers.length; slot++) {
    if (state.powers[slot].wait > 0) continue
    // Pouvoir qui vise un ennemi : ses cibles valides ; sinon aucune, et la vérification se fait sans cible.
    const targets = powerTargets(state, slot)
    if (targets.length) return { type: 'power', slot, targetUid: weakest && targets.includes(weakest) ? weakest : targets[0] }
    if (canUsePower(state, slot).ok) return { type: 'power', slot }
  }
  return null
}

/** Coup de combat du bot simple sur l'état donné (phase 'player'). */
export function chooseCombatMove(state: CombatState): CombatMove {
  const enemies = livingEnemies(state)
  const weakest = enemies.reduce<(typeof enemies)[number] | undefined>(
    (best, e) => (!best || e.hp + e.block < best.hp + best.block ? e : best),
    undefined,
  )
  const power = simplePower(state, weakest?.uid)
  if (power) return power
  let best: { uid: string; rank: number; enemy: boolean } | undefined
  for (const inst of state.hand) {
    if (!canPlayCard(state, inst.uid, weakest?.uid).ok) continue
    const card = resolveCard(inst)
    const rank = TYPE_RANK[card.type]
    if (!best || rank < best.rank) best = { uid: inst.uid, rank, enemy: card.target === 'enemy' }
  }
  if (!best) return { type: 'end' }
  return best.enemy && weakest ? { type: 'play', uid: best.uid, targetUid: weakest.uid } : { type: 'play', uid: best.uid }
}

export function applyCombatMove(state: CombatState, move: CombatMove): Step {
  if (move.type === 'play') return playCard(state, move.uid, move.targetUid)
  if (move.type === 'power') return applyPower(state, move.slot, move.targetUid)
  return endTurn(state)
}

/** Action de run du bot sur l'écran courant (hors combat en cours). */
export function chooseRunAction(run: RunState): RunAction {
  switch (run.screen) {
    case 'map': {
      const next = availableNodes(run)
      if (!next.length) throw new BotError(`aucun nœud disponible (nœud ${run.nodeId})`)
      return { type: 'selectNode', nodeId: next[0] }
    }
    case 'combat':
      return { type: 'combatFinish' }
    case 'reward':
      return { type: 'pickCardReward', cardId: run.reward?.cardChoices[0] ?? null }
    case 'levelup':
      return { type: 'closeLevelUp' }
    case 'shop':
      return { type: 'leaveShop' }
    case 'rest':
      return { type: 'rest', choice: 'heal' }
    case 'event': {
      const event = run.event
      if (!event || event.chosen !== null) return { type: 'eventContinue' }
      const count = getContent().events[event.eventId]?.choices.length ?? 0
      for (let i = 0; i < count; i++) if (eventChoiceAvailable(run, i)) return { type: 'eventChoice', index: i }
      return { type: 'eventContinue' }
    }
    case 'cardSelect': {
      const uid = selectableCards(run)[0]
      if (uid) return { type: 'selectCard', uid }
      return { type: 'cancelCardSelect' }
    }
    case 'treasure':
      return run.treasure && !run.treasure.taken ? { type: 'takeTreasure' } : { type: 'leaveTreasure' }
    case 'actComplete':
      return { type: 'nextAct' }
    case 'victory':
    case 'defeat':
      throw new BotError('run terminée')
  }
}

/** Prochaine action du bot. */
export function chooseAction(run: RunState, bot: BotKind = 'simple'): BotAction {
  const combat = run.screen === 'combat' ? run.combat : null
  if (combat && (combat.phase === 'player' || combat.phase === 'enemy')) {
    if (combat.phase === 'enemy') throw new BotError('combat bloqué en phase ennemie')
    return { on: 'combat', move: bot === 'tactique' ? chooseTacticalMove(combat) : chooseCombatMove(combat) }
  }
  const action = bot === 'tactique' ? chooseStrategicAction(run) : null
  return { on: 'run', action: action ?? chooseRunAction(run) }
}

/** Coup de combat aléatoire : une carte ou un pouvoir utilisable au hasard sur une cible au hasard, ou fin de tour. */
export function randomCombatMove(state: CombatState, rng: HasRng): CombatMove {
  const enemies = livingEnemies(state)
  const options: CombatMove[] = []
  for (const inst of state.hand) {
    const target = enemies.length ? pick(rng, enemies).uid : undefined
    if (!canPlayCard(state, inst.uid, target).ok) continue
    options.push(target ? { type: 'play', uid: inst.uid, targetUid: target } : { type: 'play', uid: inst.uid })
  }
  state.powers.forEach((_, slot) => {
    const targets = powerTargets(state, slot)
    if (targets.length) options.push({ type: 'power', slot, targetUid: pick(rng, targets) })
    else if (canUsePower(state, slot).ok) options.push({ type: 'power', slot })
  })
  return !options.length || rand(rng) < 0.15 ? { type: 'end' } : pick(rng, options)
}

/** Action de run aléatoire parmi les actions valides de l'écran courant. */
export function randomRunAction(run: RunState, rng: HasRng): RunAction {
  const options: RunAction[] = []
  switch (run.screen) {
    case 'map':
      for (const nodeId of availableNodes(run)) options.push({ type: 'selectNode', nodeId })
      break
    case 'reward':
      options.push({ type: 'pickCardReward', cardId: null })
      for (const cardId of run.reward?.cardChoices ?? []) options.push({ type: 'pickCardReward', cardId })
      break
    case 'levelup':
      options.push({ type: 'closeLevelUp' })
      break
    case 'shop': {
      const shop = run.shop
      options.push({ type: 'leaveShop' })
      shop?.cards.forEach((c, index) => {
        if (!c.sold && run.gold >= c.price) options.push({ type: 'shopBuyCard', index })
      })
      if (shop?.relic && !shop.relic.sold && run.gold >= shop.relic.price) options.push({ type: 'shopBuyRelic' })
      if (shop && !shop.removeUsed && run.gold >= shop.removePrice) options.push({ type: 'shopRemoveCard' })
      break
    }
    case 'rest':
      options.push({ type: 'rest', choice: 'heal' })
      if (effectiveDeck(run).some((c) => !c.upgraded)) options.push({ type: 'rest', choice: 'forge' })
      break
    case 'cardSelect':
      for (const uid of selectableCards(run)) options.push({ type: 'selectCard', uid })
      if (run.cardSelect?.cancellable) options.push({ type: 'cancelCardSelect' })
      break
    case 'event': {
      const event = run.event
      const count = event ? (getContent().events[event.eventId]?.choices.length ?? 0) : 0
      for (let i = 0; i < count; i++) if (eventChoiceAvailable(run, i)) options.push({ type: 'eventChoice', index: i })
      if (!options.length) options.push({ type: 'eventContinue' })
      break
    }
    default:
      return chooseRunAction(run)
  }
  return pick(rng, options)
}

function randomAction(run: RunState, rng: HasRng): BotAction {
  const action = chooseAction(run)
  if (action.on === 'combat') return { on: 'combat', move: randomCombatMove(run.combat!, rng) }
  return { on: 'run', action: randomRunAction(run, rng) }
}

/** Applique une action ; lève BotError si le jeu la refuse (le bot serait bloqué). */
export function applyAction(run: RunState, action: BotAction): RunState {
  return applyActionDetailed(run, action).run
}

/** Comme applyAction, avec les événements de combat produits. */
export function applyActionDetailed(run: RunState, action: BotAction): { run: RunState; events: CombatEvent[] } {
  if (action.on === 'run') {
    const next = runReducer(run, action.action)
    if (next === run) throw new BotError(`action refusée : ${JSON.stringify(action.action)} (écran ${run.screen})`)
    return { run: next, events: [] }
  }
  const combat = run.combat
  if (!combat) throw new BotError('aucun combat en cours')
  const step = applyCombatMove(combat, action.move)
  if (action.move.type !== 'end' && step.state === combat) {
    throw new BotError(`${action.move.type === 'play' ? 'carte' : 'pouvoir'} refusé : ${JSON.stringify(action.move)}`)
  }
  if (step.state.phase === 'enemy') throw new BotError('fin de tour bloquée en phase ennemie')
  const next = runReducer(run, { type: 'combatUpdate', combat: step.state })
  if (next === run) throw new BotError('combatUpdate refusé')
  return { run: next, events: step.events }
}

/** Vrai si au moins une carte de la main est payable et jouable. */
function hasPlayableCard(state: CombatState): boolean {
  const target = livingEnemies(state)[0]?.uid
  return state.hand.some((c) => canPlayCard(state, c.uid, target).ok)
}

/**
 * Emplacements de pouvoir imposés (mesure) : les `slots` premiers pouvoirs du héros, prêts, améliorés et raccourcis
 * comme l'arbre en vigueur le ferait (Discipline, Transcendance, délai des boss). Nouvel objet : l'état reçu ne change pas.
 */
function forcePowers(run: RunState, slots: 0 | 1 | 2): RunState {
  const combat = run.combat
  if (!combat) return run
  const ids = (getContent().heroes[run.heroId]?.powers ?? []).slice(0, slots)
  const versions = activeVersions(run).map((a) => a.version)
  const delta = treeCooldownDelta(run, combat.kind)
  const powers: PowerState[] = ids.map((id, i) => {
    const upgraded = versions.some((v) => v.upgradePower === i + 1)
    const cooldown = Math.max(RULES.minPowerCooldown, resolvePower(id, upgraded).cooldown + delta)
    return { id, upgraded, cooldown, wait: 0 }
  })
  return { ...run, combat: { ...combat, powers } }
}

const isRare = (rarity: string) => rarity === 'rare' || rarity === 'legendaire'

/** Joue une run complète jusqu'à la victoire ou la défaite. */
export function playRun(heroId: HeroId, seed: number, options: PlayOptions = {}): RunReport {
  const maxActions = options.maxActions ?? 3000
  const bot = options.bot ?? 'simple'
  const rng: HasRng = { rngState: seedState(seed * 7919 + 17) }
  const spend = options.spendPoints ?? true
  let profile = options.profile ?? emptyProfile()
  const startEarned = profile.earned
  if (spend) profile = spendTreePoints(profile, heroId)
  let unspent = false
  let run = newRun(heroId, seed, { id: `sim-${heroId}-${seed}`, tree: profile.nodes })
  const combats: CombatReport[] = []
  const levelByAct: number[] = []
  const cardsTaken: string[] = []
  let open: CombatReport | null = null
  let lastTurn = 0
  /** Dernier tour d'utilisation de chaque pouvoir (deux tours de suite : powerBackToBack). */
  let usedOn: Record<string, number> = {}
  resetTactics()

  for (let i = 0; i < maxActions; i++) {
    if (run.screen === 'victory' || run.screen === 'defeat') {
      const node = currentNode(run)
      if (run.screen === 'victory') levelByAct.push(run.level)
      return {
        heroId,
        seed,
        result: run.screen,
        act: run.act,
        floor: node ? node.row + 1 : 0,
        level: run.level,
        actions: i,
        combats,
        levelByAct,
        cardsTaken,
        run,
        profile: closeRunInProfile(profile, run),
        points: run.treePoints,
        startEarned,
        tree: [...run.tree],
      }
    }
    const action = options.explore ? randomAction(run, rng) : chooseAction(run, bot)
    options.before?.(run, action, i)
    const prev = run
    const result = applyActionDetailed(run, action)
    run = result.run
    options.after?.(prev, run, action, i)
    // Points des niveaux gagnés versés au profil, puis dépensés hors combat (effet au combat suivant). Un achat ne
    // devient possible qu'avec des points de plus : la liste n'est relue qu'après un versement.
    const credited = creditRun(profile, run)
    if (credited !== profile) {
      profile = credited
      unspent = true
    }
    if (spend && unspent && treeEditable(run)) {
      unspent = false
      const bought = spendTreePoints(profile, heroId)
      if (bought !== profile) {
        profile = bought
        run = runReducer(run, { type: 'setTree', nodes: profile.nodes })
      }
    }

    if (action.on === 'run') {
      const a = action.action
      if (a.type === 'pickCardReward' && a.cardId) cardsTaken.push(a.cardId)
      if (a.type === 'shopBuyCard') cardsTaken.push(prev.shop?.cards[a.index]?.cardId ?? '?')
      if (a.type === 'nextAct') levelByAct.push(prev.level)
    }

    // Suivi des combats (ouverture, tours, fin).
    if (!open && run.combat) {
      if (options.powers !== undefined) run = forcePowers(run, options.powers)
      const c = run.combat!
      // Coup de chance du tour 1 (créé avec le combat, sans événement visible ici) : la main a une carte de plus que la
      // pioche du tour et les pioches des déclencheurs de début de tour (compteur du tour).
      const opening = Math.min(RULES.handSize, c.hand.length + c.drawPile.length + c.discardPile.length)
      const luckyFirst = Math.max(0, Math.min(1, c.hand.length - opening - (c.counters[EXTRA_DRAW_KEY] ?? 0)))
      open = {
        kind: c.kind,
        act: run.act,
        enemies: c.enemies.map((e) => e.defId),
        turns: 0,
        won: false,
        timeout: false,
        hpBefore: prev.hp,
        hpAfter: run.hp,
        level: run.level,
        healed: 0,
        playerTurns: 0,
        deadHands: 0,
        maxCardsInTurn: 0,
        maxEnergy: 0,
        blocked: 0,
        dodged: 0,
        thorns: 0,
        enemyHits: 0,
        powers: c.powers.map((p) => p.id),
        powerUses: Object.fromEntries(c.powers.map((p) => [p.id, 0])),
        powerBackToBack: 0,
        luck: combatLuck(c),
        luckyDraws: luckyFirst,
        luckyKnown: 0,
        luckyRare: 0,
        deckRares: run.deck.filter((inst) => isRare(resolveCard(inst).rarity)).length,
        reserveKept: 0,
        reserveMax: 0,
      }
      lastTurn = 0
      usedOn = {}
    }
    if (open && run.combat) {
      const c = run.combat
      if (c.turn > RULES.maxTurns + 1) throw new BotError(`combat au-delà de ${RULES.maxTurns} tours`)
      open.turns = Math.min(c.turn, RULES.maxTurns)
      open.won = c.phase === 'won'
      open.timeout = c.phase === 'lost' && c.player.hp > 0
      open.hpAfter = c.player.hp
      for (const e of result.events) {
        if (e.t === 'heal' && e.target === 'player') open.healed += e.amount
        else if (e.t === 'hit' && e.target === 'player' && e.kind === 'attack') {
          open.enemyHits++
          open.blocked += e.blocked
          if (e.dodged) open.dodged++
        } else if (e.t === 'hit' && e.kind === 'thorns' && e.target !== 'player') open.thorns += e.amount + e.blocked
        else if (e.t === 'power') {
          open.powerUses[e.powerId] = (open.powerUses[e.powerId] ?? 0) + 1
          if (usedOn[e.powerId] === c.turn - 1) open.powerBackToBack++
          usedOn[e.powerId] = c.turn
        } else if (e.t === 'draw' && e.lucky) {
          open.luckyDraws++
          const inst = c.hand.find((h) => h.uid === e.uid)
          if (inst) {
            open.luckyKnown++
            if (isRare(resolveCard(inst).rarity)) open.luckyRare++
          }
        }
      }
      if (c.phase === 'player') {
        const reserve = c.counters[RESERVE_TURN_KEY] ?? 0
        if (c.turn !== lastTurn) {
          lastTurn = c.turn
          open.playerTurns++
          if (!hasPlayableCard(c)) open.deadHands++
          open.reserveKept += reserve
          open.reserveMax = Math.max(open.reserveMax, reserve)
        }
        open.maxCardsInTurn = Math.max(open.maxCardsInTurn, c.cardsPlayedThisTurn)
        open.maxEnergy = Math.max(open.maxEnergy, c.energy - reserve)
      }
    }
    if (open && !run.combat) {
      combats.push(open)
      open = null
    }
  }
  throw new BotError(`run non terminée après ${maxActions} actions (écran ${run.screen})`)
}
