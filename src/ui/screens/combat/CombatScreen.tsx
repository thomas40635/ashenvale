// Écran de combat : la table, les cartes, des chiffres et des icônes. Les détails passent en infobulle.
// Chaque action appelle le moteur et anime ses étapes une à une (useDirector) ; ce fichier relie les gestes
// du joueur (clic, glisser, clavier) et la mise en scène (cues.ts) aux composants du kit.
import { AnimatePresence, MotionConfig, animate, useMotionValue, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { RULES } from '../../../game/config'
import { getContent } from '../../../game/content'
import { xpProgress } from '../../../game/run'
import {
  canPlayCard,
  combatLuck,
  describeCard,
  findCard,
  getCardCost,
  needsTarget,
  previewIntent,
  resolveCard,
  resolvePower,
} from '../../../game/engine'
import type { CombatEvent, CombatState, Effect, Element, RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { PlaceBackdrop } from '../../backdrop/PlaceBackdrop'
import { parseDuration } from '../../fx/tokens'
import type { PlaceBackdropHandle } from '../../backdrop/PlaceBackdrop'
import { Button, CardView, EnergyPips, Pile, TipBody, Tooltip } from '../../components'
import { critPct, heroStatRows, powerRows } from '../../components/heroLook'
import { refusalText } from '../../components/powerLook'
import { useFx } from '../../fx'
import type { FxPoint } from '../../fx'
import { effectiveReduced } from '../../settings'
import type { Settings } from '../../settings'
import { STAGE, useStageSize } from '../../stage'
import { SafeArea } from '../../Stage.tsx'
import { focusEntry, usedKeyboard } from '../shared/focus'
import { playAim } from './aim'
import { TIMED_OUT, announceStep, targetLabel } from './announce'
import { backdropImpulse } from './backdropCues'
import { cuesFor, isPreCue } from './cues'
import type { Anchor, Cue, CueContext, ExitReason, PulseLook } from './cues'
import { clientCenter, keysBlocked, localCenter, ownsKey, toClient, toLocal, useRegistry } from './dom'
import { EnemyRow } from './EnemyRow'
import type { EnemyView } from './EnemyRow'
import type { FlowStep } from './flow'
import { Hand } from './Hand'
import { openingLucky } from './luck'
import type { HandCard } from './Hand'
import { HeroCorner } from './HeroCorner'
import {
  HAND,
  PILE_ORDER,
  PILE_W,
  TABLE_CENTER,
  endButtonAnchor,
  enemyPlacement,
  handCardTop,
  handSlots,
  heroAnchor,
  manaBox,
  pileBox,
  playLine,
  powerSlots,
  rowCenter,
  slotCenter,
} from './layout'
import type { Bleed, Point } from './layout'
import { DragGhost, FlightLayer, ShuffleLayer, Stamp } from './Overlays'
import type { FlightCard, GhostCard } from './Overlays'
import { PileViewer } from './PileViewer'
import {
  PILE_LABELS,
  auraBadges,
  costView,
  everyNCounter,
  flashTarget,
  heroSource,
  passiveGlyph,
  pileCards,
  relicList,
  topCard,
  viewerCards,
} from './piles'
import type { FlashTarget, PileName } from './piles'
import { PowerBar } from './PowerBar'
import { powerContext, powerSpend, powerViews } from './powers'
import {
  NO_SELECTION,
  activate,
  confirm,
  enqueue,
  focusCard,
  keyCommand,
  navigate,
  nothingLeft,
  pick,
  pickPower,
  pointerAim,
  reconcile,
  targetsOf,
} from './selection'
import type { Command, HandContext, Result, Selection } from './selection'
import { useForecast } from './forecast'
import type { ForecastSubject } from './forecast'
import { TargetLine } from './TargetLine'
import { DEFAULT_PACE, readPace, scaled } from './timeline'
import type { Pace, Tempo } from './timeline'
import { TopLeft } from './TopLeft'
import { useDirector } from './useDirector'
import type { DirectorHooks } from './useDirector'
import styles from './CombatScreen.module.css'

export interface CombatScreenProps {
  /** run.screen vaut 'combat' et run.combat n'est pas null. */
  run: RunState
  dispatch: (action: RunAction) => void
  settings: Settings
}

/** Monté une fois par combat : l'état initial est lu au montage, puis l'écran pilote lui-même le combat. */
export function CombatScreen({ run, dispatch, settings }: CombatScreenProps) {
  const combat = run.combat
  const [initial] = useState(combat)
  if (!initial) return null
  return <CombatTable initial={initial} run={run} dispatch={dispatch} settings={settings} />
}

interface DragState {
  uid: string
  start: Point
  active: boolean
  mode: 'ghost' | 'target' | null
}

/**
 * Traînée d'un pouvoir, de son bouton vers ce qu'il touche : un coup porté laisse l'éclat physique, une propagation de
 * Poison la fumée verte, le reste (altération sur soi, carte reprise) les losanges cyan.
 */
function powerTrail(effects: readonly Effect[]): Element {
  for (const e of effects) {
    if (e.kind === 'blockToDamage' || e.kind === 'detonate' || e.kind === 'damage') return 'physique'
    if (e.kind === 'spreadStatus' && e.statuses[0] === 'poison') return 'poison'
  }
  return 'arcane'
}

const NOOP_HOOKS: DirectorHooks = {
  before() {},
  after() {},
  stepEnd() {},
  persist() {},
  finish: () => Promise.resolve(),
}

/** Durée de l'entrée dans un lieu (--place-enter), en ms à vitesse ×1 : celle du décor qui entre. */
function placeEnterMs(): number {
  if (typeof document === 'undefined') return 2400
  return parseDuration(getComputedStyle(document.documentElement).getPropertyValue('--place-enter')) ?? 2400
}

function CombatTable({ initial, run, dispatch, settings }: CombatScreenProps & { initial: CombatState }) {
  const fx = useFx()
  const osReduced = useReducedMotion() ?? false
  const reduced = effectiveReduced(settings, osReduced)
  const root = useRef<HTMLDivElement>(null)
  /** Lieu en fond : il réagit aux coups, aux morts, aux effets du lieu, et se quitte à la fin du combat. */
  const backdrop = useRef<PlaceBackdropHandle>(null)
  const { bind, get } = useRegistry()
  // Débord de la surface autour de la zone sûre : le héros, les piles et la rangée du mana suivent ses bords.
  const { safe } = useStageSize()
  const bleed: Bleed = { x: safe.left, y: safe.top }

  const tempo = useRef<Tempo>({ speed: settings.speed, reduced })
  const pace = useRef<Pace>(DEFAULT_PACE)
  const [paceShown, setPaceShown] = useState<Pace>(DEFAULT_PACE)
  const fxRef = useRef(fx)
  const dispatchRef = useRef(dispatch)
  const mounted = useRef(true)
  useLayoutEffect(() => {
    tempo.current = { speed: settings.speed, reduced }
    fxRef.current = fx
    dispatchRef.current = dispatch
  })
  useLayoutEffect(() => {
    pace.current = readPace((name) => getComputedStyle(document.documentElement).getPropertyValue(name))
    setPaceShown(pace.current)
  }, [])
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // États visuels passagers (pilotés par la mise en scène).
  const [struck, setStruck] = useState<Record<string, boolean>>({})
  const [dying, setDying] = useState<Record<string, true>>({})
  const [acting, setActing] = useState<string | null>(null)
  const [exitReasons, setExitReasons] = useState<Record<string, ExitReason>>({})
  const [created, setCreated] = useState<Record<string, true>>({})
  /** Cartes reprises de la défausse ce tour (Récupération) : elles arrivent de la défausse. */
  const [recalled, setRecalled] = useState<Record<string, true>>({})
  /** Cartes piochées par un coup de chance ce tour, tant qu'elles sont en main : le trèfle (tour 1 : luck.ts). */
  const [lucky, setLucky] = useState<Record<string, true>>(() => {
    const first = openingLucky(initial)
    return first ? { [first]: true } : {}
  })
  const [flight, setFlight] = useState<FlightCard | null>(null)
  const [shuffle, setShuffle] = useState({ tick: 0, count: 0 })
  const [stamp, setStamp] = useState<'won' | 'lost' | null>(null)
  const [message, setMessage] = useState('')
  const [dealing, setDealing] = useState(true)
  /**
   * Arrivée dans le lieu : les ennemis présents viennent de loin pendant que le décor entre (arrival.ts), à la même
   * allure que lui (--place-enter, à la vitesse du réglage) ; null en animations réduites et une fois arrivé.
   */
  const [arrival, setArrival] = useState<number | null>(() => (reduced ? null : placeEnterMs() / (settings.speed || 1) / 1000))
  const flights = useRef(0)
  const strikeTimers = useRef(new Map<string, number>())

  // Gestes du joueur.
  const [rawSel, setSel] = useState<Selection>(NO_SELECTION)
  const [hoverCard, setHoverCard] = useState<string | null>(null)
  const [hoverEnemy, setHoverEnemy] = useState<string | null>(null)
  /** Bouton de pouvoir survolé ou focalisé (aperçu du mana). */
  const [hoverPower, setHoverPower] = useState<number | null>(null)
  const [viewer, setViewer] = useState<PileName | null>(null)
  const [ghost, setGhost] = useState<GhostCard | null>(null)
  const [ghostArmed, setGhostArmed] = useState(false)
  const ghostX = useMotionValue(0)
  const ghostY = useMotionValue(0)
  const pointer = useRef<Point>({ x: HAND.x, y: HAND.playLine })
  /** Dernier geste au clavier : après une étape, le focus perdu (carte jouée) revient sur la main. */
  const keyboardUser = useRef(usedKeyboard())
  /** Type du dernier pointeur posé sur une carte : au toucher, un premier appui lève la carte sans la jouer. */
  const pointerKind = useRef('mouse')
  /** Gestes donnés pendant l'animation d'une carte, rejoués à sa fin. */
  const queue = useRef<Command[]>([])
  /** Phase ennemie en cours (depuis la fin du tour jusqu'à la fin des animations). */
  const enemyTurn = useRef(false)
  const drag = useRef<DragState | null>(null)
  const dragListeners = useRef<AbortController | null>(null)
  const suppressClick = useRef(false)
  const dropPoint = useRef<Point | null>(null)

  const hooks = useRef<DirectorHooks>(NOOP_HOOKS)
  const director = useDirector(initial, hooks, tempo, pace)
  const { view, busy } = director

  const local = useCallback((x: number, y: number) => toLocal(root.current, x, y), [])
  const readPointer = useCallback(() => pointer.current, [])

  // ---------------------------------------------------------------------------
  // Ce que montre la table
  // ---------------------------------------------------------------------------

  const content = getContent()
  const hero = content.heroes[view.player.heroId]
  const place = view.placeId ? content.places[view.placeId] : undefined
  const heroSrc = heroSource(view)
  const relics = relicList(run.relics).map((relic) => ({
    relic,
    counter: everyNCounter(view, `relic:${relic.id}`, relic.triggers),
  }))
  const progress = xpProgress(run)

  const shownEnemies = view.enemies.filter((e) => e.alive || dying[e.uid])
  const placement = enemyPlacement(shownEnemies.map((e) => ({ uid: e.uid, tier: e.tier })))
  const enemyViews: EnemyView[] = shownEnemies.map((e, i) => ({
    enemy: e,
    slot: placement[i],
    preview: e.alive ? previewIntent(view, e.uid) : null,
    dying: Boolean(dying[e.uid]),
    struck: Boolean(struck[e.uid]),
    acting: acting === e.uid,
  }))
  const targets = enemyViews.filter((v) => v.enemy.alive && !v.dying).map((v) => v.enemy.uid)

  const textTarget = rawSel.targeting ? (rawSel.aim ?? undefined) : (hoverEnemy ?? undefined)
  // Pouvoirs du héros : leur texte suit l'ennemi visé ou survolé, comme celui des cartes.
  const powers = powerViews(view, textTarget)
  const handCards: HandCard[] = view.hand.map((inst) => {
    const card = resolveCard(inst)
    const check = canPlayCard(view, inst.uid)
    const { cost, costTone } = costView(view, card)
    return {
      uid: inst.uid,
      card,
      text: describeCard(card, { state: view, ...(textTarget ? { targetUid: textTarget } : {}) }),
      cost,
      ...(costTone ? { costTone } : {}),
      affordable: cost <= view.energy,
      playable: check.ok || check.reason === 'target',
    }
  })
  const playable = new Set(handCards.filter((c) => c.playable).map((c) => c.uid))

  const ctx: HandContext = {
    hand: view.hand.map((c) => c.uid),
    playable: (uid) => playable.has(uid),
    needsTarget: (uid) => needsTarget(view, uid),
    targets,
    hovered: hoverEnemy,
    power: (slot) => powerContext(powers[slot]),
  }

  // La main, le mana ou les ennemis ont changé : la sélection reste valide ou s'annule (une étape la vide de toute façon).
  const sel = reconcile(rawSel, ctx)
  const armed = sel.power

  // Aperçu du mana : la carte survolée (ou focalisée), sinon le pouvoir survolé, sinon la carte choisie ou le pouvoir
  // armé ; rien pendant une animation.
  const cardSpend = (uid: string | null) => {
    const c = uid ? handCards.find((h) => h.uid === uid) : undefined
    return c && !c.card.unplayable ? c.cost : 0
  }
  const spend = busy
    ? 0
    : hoverCard
      ? cardSpend(hoverCard)
      : hoverPower !== null
        ? powerSpend(powers[hoverPower])
        : sel.card
          ? cardSpend(sel.card)
          : armed !== undefined
            ? powerSpend(powers[armed])
            : 0

  // Aperçu des effets sur les jauges : la carte glissée, la carte choisie ou le pouvoir armé sur l'ennemi visé, sinon la
  // carte puis le pouvoir survolés, sinon la carte choisie ; rien pendant une animation (forecast.ts).
  const subject: ForecastSubject | null = busy
    ? null
    : ghost
      ? { kind: 'card', uid: ghost.uid }
      : sel.targeting && sel.card
        ? { kind: 'card', uid: sel.card, target: sel.aim }
        : sel.targeting && armed !== undefined
          ? { kind: 'power', slot: armed, target: sel.aim }
          : hoverCard
            ? { kind: 'card', uid: hoverCard }
            : hoverPower !== null
              ? { kind: 'power', slot: hoverPower }
              : sel.card
                ? { kind: 'card', uid: sel.card }
                : null
  const forecast = useForecast(view, subject)

  const stats = heroStatRows({
    hp: view.player.hp,
    maxHp: view.player.maxHp,
    block: view.player.block,
    force: view.player.statuses.force ?? 0,
    critPct: critPct(view.sources),
    mana: view.maxEnergy,
    luck: combatLuck(view),
  })
  const powerStats = powerRows(hero, view.powers)

  // ---------------------------------------------------------------------------
  // Mise en scène : exécution des indications de cues.ts
  // ---------------------------------------------------------------------------

  const anchorPoint = (a: Anchor): FxPoint | null => {
    if (a === 'center') {
      const r = root.current?.getBoundingClientRect()
      return r ? { x: r.left + r.width / 2, y: r.top + r.height * (TABLE_CENTER.y / STAGE.height) } : null
    }
    // L'XP n'a plus de barre sur la table (elle est dans le panneau du héros) : ses étincelles vont à la carte du héros.
    const el = a === 'xp' ? get(`portrait:${view.player.uid}`) : a === 'energy' ? get('energy') : get(`portrait:${a.uid}`)
    return el ? clientCenter(el) : null
  }

  const pop = (el: HTMLElement | null, scale: number, ms: number) => {
    if (!el) return
    const duration = scaled(ms, tempo.current) / 1000
    if (tempo.current.reduced) void animate(el, { opacity: [1, 0.55, 1] }, { duration })
    else void animate(el, { scale: [1, scale, 1], filter: ['brightness(1)', 'brightness(1.7)', 'brightness(1)'] }, { duration })
  }

  /** Élément qui flashe quand une source se déclenche (piles.ts : flashTarget). */
  const flashElement = (target: NonNullable<FlashTarget>, state: CombatState): HTMLElement | null => {
    switch (target.kind) {
      case 'passive':
        return get('passive')
      case 'relic':
        return get(`relic:${target.id}`)
      case 'place':
        // Le rond de l'effet qui se déclenche ; une source de lieu sans rang (ancienne sauvegarde) : le panneau.
        return (target.index !== undefined ? get(`place:${target.index}`) : null) ?? get('place')
      case 'aura': {
        // La pastille qui regroupe les copies de cette Aura (auraBadges, sur l'état de l'étape).
        const badge = auraBadges(state).find((b) => b.uids.includes(target.uid))
        return badge ? get(`aura:${badge.key}`) : null
      }
    }
  }

  const strike = (uid: string) => {
    setStruck((s) => (s[uid] ? { ...s, [uid]: false } : s))
    window.clearTimeout(strikeTimers.current.get(uid))
    strikeTimers.current.delete(uid)
    const ms = scaled(pace.current.hit, tempo.current, 200)
    // Le retour au repos part après la remise à vrai : onglet masqué, les images sont suspendues mais pas les minuteries.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setStruck((s) => ({ ...s, [uid]: true }))
        window.clearTimeout(strikeTimers.current.get(uid))
        strikeTimers.current.set(
          uid,
          window.setTimeout(() => setStruck((s) => ({ ...s, [uid]: false })), ms),
        )
      }),
    )
  }

  const lunge = (uid: string, attack: boolean) => {
    const el = get(`lunge:${uid}`)
    if (!el) return
    const p = pace.current
    if (tempo.current.reduced) {
      void animate(el, { opacity: [1, 0.6, 1] }, { duration: scaled(p.fast, tempo.current) / 1000 })
      return
    }
    const duration = scaled(p.flight, tempo.current) / 1000
    if (!attack || uid === view.player.uid) {
      void animate(el, { scale: [1, 1.07, 1] }, { duration })
      return
    }
    const from = localCenter(root.current, el)
    const heroEl = get(`portrait:${view.player.uid}`)
    const to = heroEl ? localCenter(root.current, heroEl) : from
    const dx = to.x - from.x
    const dy = to.y - from.y
    const len = Math.hypot(dx, dy) || 1
    const k = Math.min(70, len * 0.18) / len
    void animate(el, { x: [0, dx * k, 0], y: [0, dy * k, 0], scale: [1, 1.05, 1] }, { duration, times: [0, 0.38, 1], ease: 'easeOut' })
  }

  /**
   * Gain sur la carte d'un combattant (cues.ts, PulseLook) : armure, deux bandes blanches filent très vite du bas vers le
   * haut ; Rage, les mêmes en rouge ; soin, un fond rouge uni apparaît puis s'efface. Animations réduites : aucune bande,
   * la carte se teinte brièvement à la place.
   */
  const pulseOn = (uid: string, look: PulseLook) => {
    const layer = get(`portrait:${uid}`)?.querySelector<HTMLElement>('[data-pulse]')
    if (!layer) return
    const band = layer.querySelector<HTMLElement>('[data-pulse-band]')
    const fill = layer.querySelector<HTMLElement>('[data-pulse-fill]')
    const t = tempo.current
    layer.dataset.look = look
    if (look === 'soin' || t.reduced) {
      if (!fill) return
      const peak = look === 'soin' ? 0.72 : 0.3
      void animate(fill, { opacity: [0, peak, 0] }, { duration: scaled(look === 'soin' ? 750 : 400, t) / 1000, times: [0, 0.22, 1], ease: 'easeOut' })
      return
    }
    if (!band) return
    // La bande (45 % de la carte) part sous la carte et sort par le haut : 100 % / 45 % + 100 % de sa hauteur.
    void animate(band, { y: ['0%', '-322%'] }, { duration: scaled(190, t) / 1000, repeat: 1, repeatDelay: scaled(40, t) / 1000, ease: 'easeIn' })
  }

  const flipIntent = (uid: string) => {
    const el = get(`intent:${uid}`)
    if (!el) return
    const duration = scaled(pace.current.move, tempo.current) / 1000
    if (tempo.current.reduced) void animate(el, { opacity: [0, 1] }, { duration })
    else void animate(el, { transformPerspective: 300, rotateX: [92, 0], opacity: [0.3, 1] }, { duration, ease: 'easeOut' })
  }

  const startFlight = (uid: string, targetUid: string | undefined, end: FlightCard['end'], state: CombatState, final: CombatState) => {
    const inst = state.hand.find((c) => c.uid === uid) ?? findCard(final, uid)
    if (!inst) return
    const card = resolveCard(inst)
    const index = state.hand.findIndex((c) => c.uid === uid)
    const live = latest.current
    const hi = live.hoverCard ? state.hand.findIndex((c) => c.uid === live.hoverCard) : -1
    const si = live.sel.card ? state.hand.findIndex((c) => c.uid === live.sel.card) : -1
    const slot = index >= 0 ? handSlots(state.hand.length, hi >= 0 ? hi : null, si >= 0 ? si : null)[index] : null
    const el = get(`card:${uid}`)
    const drop = dropPoint.current
    dropPoint.current = null
    const fromPoint = drop ?? (el ? localCenter(root.current, el) : { x: HAND.x, y: playLine(live.bleed) })
    // Destination (aim.ts) : la cible, la ligne des ennemis ; une carte qui agit sur le héros file droit sur sa pile
    // (son armure, sa Rage, son soin se jouent sur la carte du héros), une Aura s'installe encore sur lui.
    const aim = playAim(card, targetUid)
    const heroEl = get(`portrait:${state.player.uid}`)
    const at = (target: HTMLElement | null): Point | null => (target ? localCenter(root.current, target) : null)
    const to =
      aim.to.kind === 'target'
        ? at(get(`portrait:${aim.to.uid}`))
        : aim.to.kind === 'enemies'
          ? rowCenter(live.enemySlots)
          : at(heroEl)
    flights.current += 1
    setFlight({
      key: `${uid}-${flights.current}`,
      uid,
      card,
      text: describeCard(card, { state, ...(targetUid ? { targetUid } : {}) }),
      cost: getCardCost(state, uid),
      from: { ...fromPoint, scale: drop ? 0.8 : (slot?.scale ?? HAND.rest), rot: drop ? 0 : (slot?.rot ?? 0) },
      to: to ?? TABLE_CENTER,
      end,
      direct: aim.to.kind === 'hero' && end !== 'none',
    })
    // Part de la carte sur le héros que rien d'autre ne montre (pioche, mana, Pouvoir) : une gerbe sur lui à l'arrivée.
    if (aim.heroBurst && !tempo.current.reduced) {
      window.setTimeout(() => {
        if (mounted.current && heroEl?.isConnected) fxRef.current.burst(clientCenter(heroEl), 'buff')
      }, scaled(pace.current.flight, tempo.current))
    }
  }

  /**
   * Pouvoir utilisé : sa carte s'allume (un léger rebond : elle touche la carte du héros de près), puis une traînée
   * file d'elle vers ce qu'elle touche (aim.ts : sa cible, la ligne des ennemis ou le héros), avec une gerbe sur le
   * héros quand rien d'autre n'y montre son effet. Ses effets (coups, altérations, carte reprise) suivent avec leur
   * propre mise en scène. Animations réduites : la carte seule.
   */
  const showPowerUse = (slot: number, powerId: string, targetUid: string | undefined, state: CombatState, final: CombatState) => {
    const place = get(`power:${slot}`)
    pop(place, 1.06, pace.current.move)
    if (tempo.current.reduced || !place) return
    const from = clientCenter(place)
    fxRef.current.burst(from, 'power')
    const owned = final.powers[slot] ?? state.powers[slot]
    const effects = resolvePower(powerId, owned?.upgraded ?? false).effects
    const aim = playAim({ effects }, targetUid)
    const heroEl = get(`portrait:${state.player.uid}`)
    let to: FxPoint | null = null
    if (aim.to.kind === 'target') {
      const el = get(`portrait:${aim.to.uid}`)
      to = el ? clientCenter(el) : null
    } else if (aim.to.kind === 'enemies') to = toClient(root.current, rowCenter(latest.current.enemySlots))
    else to = heroEl ? clientCenter(heroEl) : null
    if (!to) return
    void fxRef.current.projectile(from, to, powerTrail(effects)).then(() => {
      if (aim.heroBurst && mounted.current && heroEl?.isConnected) fxRef.current.burst(clientCenter(heroEl), 'buff')
    })
  }

  const runCue = (cue: Cue, state: CombatState, final: CombatState) => {
    const f = fxRef.current
    const t = tempo.current
    const reaction = backdropImpulse(cue, state.player.uid)
    // Une invocation n'est pas encore sur la table : son onde part du centre de la rangée des ennemis.
    if (reaction) backdrop.current?.impulse(reaction, 'uid' in reaction ? (anchorPoint({ uid: reaction.uid }) ?? anchorPoint('center')) : null)
    switch (cue.k) {
      case 'sfx':
        playSfx(cue.name)
        return
      case 'impact': {
        const p = anchorPoint({ uid: cue.uid })
        if (p) f.impact(p, cue.hit)
        return
      }
      case 'number': {
        const p = anchorPoint(cue.at)
        if (p) f.number(p, cue.text, cue.tone)
        return
      }
      case 'burst': {
        const p = anchorPoint(cue.at)
        if (p) f.burst(p, cue.kind)
        return
      }
      case 'pulse':
        pulseOn(cue.uid, cue.look)
        return
      case 'status': {
        const p = anchorPoint({ uid: cue.uid })
        if (p) f.status(p, cue.status, cue.delta)
        return
      }
      case 'shake':
        if (!t.reduced) f.shake(cue.strength)
        return
      case 'flash':
        if (!t.reduced) f.flash(cue.tone)
        return
      case 'struck':
        strike(cue.uid)
        return
      case 'lunge':
        lunge(cue.uid, cue.attack)
        return
      case 'acting':
        setActing(cue.uid)
        return
      case 'intentFlip':
        flipIntent(cue.uid)
        return
      case 'sourceFlash': {
        const target = flashTarget(cue.sourceId)
        if (!target) return
        // Effet du lieu : son rond pulse, rien en animations réduites (le texte du lieu dit déjà l'effet).
        if (target.kind === 'place') {
          if (!t.reduced) pop(flashElement(target, state), target.index !== undefined ? 1.4 : 1.04, pace.current.move * 1.4)
          return
        }
        pop(flashElement(target, state), 1.35, pace.current.move * 1.4)
        return
      }
      case 'power':
        showPowerUse(cue.slot, cue.powerId, cue.targetUid, state, final)
        return
      case 'powerReady':
        // Le bouton fait lui-même son éclat (PowerButton), aucun en animations réduites.
        return
      case 'lucky':
        setLucky((l) => (l[cue.uid] ? l : { ...l, [cue.uid]: true }))
        // Une fois la carte posée dans la main : un anneau cyan et quelques éclats sur elle (son trèfle reste).
        if (!t.reduced) {
          window.setTimeout(() => {
            const el = get(`card:${cue.uid}`)
            if (mounted.current && el?.isConnected) fxRef.current.burst(clientCenter(el), 'lucky')
          }, scaled(pace.current.move, t))
        }
        return
      case 'recalled':
        setRecalled((r) => (r[cue.uid] ? r : { ...r, [cue.uid]: true }))
        return
      case 'energyPulse':
        pop(get('energy'), 1.14, pace.current.move)
        return
      case 'dying':
        setDying((d) => ({ ...d, [cue.uid]: true }))
        window.setTimeout(
          () =>
            setDying((d) => {
              const { [cue.uid]: _gone, ...rest } = d
              return rest
            }),
          scaled(pace.current.death, t) + scaled(pace.current.beat, t),
        )
        return
      case 'summoned':
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const p = anchorPoint({ uid: cue.uid })
            if (p) fxRef.current.burst(p, 'summon')
          }),
        )
        return
      case 'flight':
        startFlight(cue.uid, cue.targetUid, cue.end, state, final)
        return
      case 'exit':
        setExitReasons((r) => (r[cue.uid] === cue.reason ? r : { ...r, [cue.uid]: cue.reason }))
        return
      case 'land':
        setFlight((fl) => (fl && fl.uid === cue.uid ? null : fl))
        return
      case 'created':
        setCreated((c) => ({ ...c, [cue.uid]: true }))
        return
      case 'shuffle':
        setShuffle((s) => ({ tick: s.tick + 1, count: cue.count }))
        return
    }
  }

  const pending = useRef<Cue[]>([])
  const hooksImpl: DirectorHooks = {
    before(ev: CombatEvent, state: CombatState, c: CueContext, final: CombatState) {
      // Nouveau tour : les trèfles et les origines des cartes reprises du tour précédent tombent.
      if (ev.t === 'turnStart') {
        setLucky((l) => (Object.keys(l).length ? {} : l))
        setRecalled((r) => (Object.keys(r).length ? {} : r))
      }
      // Une carte qui quitte la main perd son trèfle (elle peut revenir dans le même tour, piochée ou reprise).
      if ((ev.t === 'play' || ev.t === 'discard' || ev.t === 'exhaust') && latest.current.lucky[ev.uid]) {
        const gone = ev.uid
        setLucky((l) => {
          const { [gone]: _left, ...rest } = l
          return rest
        })
      }
      const cues = cuesFor(ev, c)
      pending.current = cues.filter((q) => !isPreCue(q))
      for (const q of cues) if (isPreCue(q)) runCue(q, state, final)
    },
    after(_ev: CombatEvent, state: CombatState, _c: CueContext, final: CombatState) {
      const cues = pending.current
      pending.current = []
      for (const q of cues) runCue(q, state, final)
    },
    stepEnd(step: FlowStep) {
      setSel(NO_SELECTION)
      setActing(null)
      setFlight(null)
      setDealing(false)
      const said = announceStep(step.events, step.state)
      if (said) setMessage(said)
      if (keyboardUser.current) {
        const first = step.state.hand[0]
        // Vérifié à l'image suivante : une carte choisie entre-temps (file de gestes) a déjà reçu le focus.
        requestAnimationFrame(() => {
          if (document.activeElement && document.activeElement !== document.body) return
          const el = first ? get(`face:${first.uid}`) : root.current?.querySelector<HTMLElement>('[aria-keyshortcuts="E"]')
          el?.focus({ preventScroll: true })
        })
      }
    },
    persist(state: CombatState) {
      if (mounted.current) dispatchRef.current({ type: 'combatUpdate', combat: state })
    },
    async finish(state: CombatState, wait: (ms: number) => Promise<void>) {
      const won = state.phase === 'won'
      setSel(NO_SELECTION)
      // Sans cela, la carte qui garde le focus clavier laisse sa bulle de mots-clés ouverte au-dessus du tampon.
      const active = document.activeElement
      if (active instanceof HTMLElement && root.current?.contains(active)) active.blur()
      setStamp(won ? 'won' : 'lost')
      setMessage(won ? 'Victoire' : state.timedOut ? TIMED_OUT : 'Défaite')
      backdrop.current?.leave(won ? 'won' : 'lost')
      playSfx(won ? 'victory' : 'defeat')
      if (!tempo.current.reduced) fxRef.current.flash(won ? 'level' : 'hit')
      await wait(Math.max(700, scaled(pace.current.stamp, { speed: tempo.current.speed, reduced: false })))
      if (mounted.current) dispatchRef.current({ type: 'combatFinish' })
    },
  }
  useLayoutEffect(() => {
    hooks.current = hooksImpl
  })

  // Une seule arrivée, au montage : ensuite, un ennemi qui apparaît (invocation) arrive sur place.
  const arrivalAtMount = useRef(arrival)
  useEffect(() => {
    const s = arrivalAtMount.current
    if (s === null) return
    const id = window.setTimeout(() => setArrival(null), s * 1000 + 100)
    return () => window.clearTimeout(id)
  }, [])

  // Première donne : les cartes arrivent l'une après l'autre, puis la main se règle normalement.
  useEffect(() => {
    const id = window.setTimeout(() => setDealing(false), (initial.hand.length * DEFAULT_PACE.beat) / 2 + DEFAULT_PACE.move * 2)
    return () => window.clearTimeout(id)
  }, [initial])

  // ---------------------------------------------------------------------------
  // Gestes
  // ---------------------------------------------------------------------------

  const reject = (uid: string) => {
    playSfx('click')
    const el = get(`face:${uid}`)
    if (el && !tempo.current.reduced) void animate(el, { x: [0, -7, 7, -5, 5, 0] }, { duration: scaled(pace.current.move * 1.4, tempo.current) / 1000 })
    const check = canPlayCard(latest.current.view, uid)
    if (!check.ok && check.reason === 'energy') {
      pop(get('energy'), 1.14, pace.current.move)
      setMessage('Pas assez de mana')
    } else if (!check.ok && check.reason === 'unplayable') setMessage('Carte injouable')
  }

  /**
   * Pouvoir refusé : son bouton tremble (rien en animations réduites), le motif est annoncé et posé au-dessus de lui
   * (« Pas prêt », « Pas assez de mana », « Aucun effet ») ; le mana pulse s'il manque.
   */
  const rejectPower = (slot: number) => {
    playSfx('click')
    const p = latest.current.powers[slot]
    const reason = p?.refusal ?? (p?.state === 'cooldown' ? 'cooldown' : 'empty')
    const text = refusalText(reason)
    setMessage(text)
    if (reason === 'energy') pop(get('energy'), 1.14, pace.current.move)
    const place = get(`power:${slot}`)
    if (!place) return
    if (!tempo.current.reduced) void animate(place, { x: [0, -6, 6, -4, 4, 0] }, { duration: scaled(pace.current.move * 1.4, tempo.current) / 1000 })
    // Le mot part du bouton et monte (chiffres flottants) : il ne s'attarde pas sur les cartes de la main.
    fxRef.current.number(clientCenter(place), text.toUpperCase(), 'refus')
  }

  /** Applique un résultat de selection.ts ; vrai si une carte ou un pouvoir part (une animation commence). */
  const apply = (r: Result): boolean => {
    setSel(r.selection)
    const o = r.outcome
    if (o.type === 'play') {
      if (director.play(o.uid, o.target)) {
        setHoverCard(null)
        return true
      }
      dropPoint.current = null
    } else if (o.type === 'power') {
      if (director.power(o.slot, o.target)) return true
      rejectPower(o.slot)
    } else if (o.type === 'reject') reject(o.uid)
    else if (o.type === 'powerReject') rejectPower(o.slot)
    else if (o.type === 'select') {
      playSfx('select')
      const { aim, aimBy, targeting } = r.selection
      if (targeting) setMessage(aim && aimBy === 'key' ? `Cible : ${targetLabel(latest.current.view, aim)}` : 'Choisissez une cible')
    }
    return false
  }

  /** Fin du tour ; vrai si la phase ennemie commence. Les gestes en attente sont oubliés. */
  const endTurn = (): boolean => {
    if (director.isBusy() || director.real.current.phase !== 'player') return false
    queue.current = []
    setSel(NO_SELECTION)
    playSfx('click')
    enemyTurn.current = director.endTurn()
    return enemyTurn.current
  }

  /**
   * Exécute un geste à partir de la sélection s. Rend la nouvelle sélection, ou null si une animation commence
   * (la suite de la file attend sa fin).
   */
  const perform = (cmd: Command, s: Selection): Selection | null => {
    const live = latest.current
    const settle = (r: Result) => (live.apply(r) ? null : r.selection)
    switch (cmd.type) {
      case 'pick': {
        const uid = live.ctx.hand[cmd.index]
        return uid ? settle(pick(s, uid, 'key', live.ctx)) : s
      }
      case 'activate':
        return settle(activate(s, cmd.uid, cmd.via, live.ctx))
      case 'aim':
      case 'card': {
        const next = navigate(s, cmd.dir, live.ctx)
        setSel(next)
        if (next.targeting && next.aim && next.aim !== s.aim) setMessage(`Cible : ${targetLabel(live.view, next.aim)}`)
        return next
      }
      case 'confirm':
        return settle(confirm(s, live.ctx))
      case 'cancel':
        setSel(NO_SELECTION)
        return NO_SELECTION
      case 'endTurn':
        return live.endTurn() ? null : s
      case 'power':
        return settle(pickPower(s, cmd.slot, cmd.via, live.ctx))
    }
  }

  /**
   * Un geste du joueur (clavier, clic, toucher). Pendant l'animation d'une carte, il attend sa fin au lieu d'être
   * perdu ; pendant la phase ennemie, il est ignoré (le joueur découvre d'abord sa nouvelle main).
   */
  const command = (cmd: Command) => {
    if (!director.isBusy()) {
      perform(cmd, latest.current.sel)
      return
    }
    if (enemyTurn.current || director.real.current.phase !== 'player') return
    queue.current = enqueue(queue.current, cmd)
    if (cmd.type === 'cancel') setSel(NO_SELECTION)
  }

  const onCardClick = (uid: string, keyboard: boolean) => {
    if (suppressClick.current) return
    command({ type: 'activate', uid, via: keyboard ? 'key' : pointerKind.current === 'touch' ? 'touch' : 'click' })
  }

  const onEnemyPick = (uid: string) => {
    if (busy || (!sel.card && sel.power === undefined) || !sel.targeting) return
    apply(confirm({ ...sel, aim: uid, aimBy: 'pointer' }, ctx))
  }

  /** Clic sur un bouton de pouvoir, ou Entrée / Espace sur le bouton focalisé. */
  const onPowerActivate = (slot: number, keyboard: boolean) => {
    if (suppressClick.current) return
    command({ type: 'power', slot, via: keyboard ? 'key' : pointerKind.current === 'touch' ? 'touch' : 'click' })
  }

  const onPowerPreview = (slot: number | null) => {
    setHoverPower(slot)
    if (slot !== null && !busy) playSfx('hover')
  }

  const onEnemyHover = (uid: string | null) => {
    setHoverEnemy(uid)
    setSel((s) => pointerAim(s, uid, latest.current.ctx))
  }

  const onCardHover = (uid: string | null) => {
    setHoverCard(uid)
    if (uid && !busy) playSfx('hover')
  }

  /**
   * Le focus clavier quitte la main pour un autre contrôle (fin du tour, pile) : la carte choisie est reposée, et
   * Entrée revient à ce contrôle. Focus perdu (carte jouée) ou passé à une autre carte : rien ne change.
   */
  const onCardBlur = (next: EventTarget | null) => {
    onCardHover(null)
    const live = latest.current
    if (!keyboardUser.current || !live.sel.card || live.sel.targeting || !(next instanceof Element)) return
    if (next.closest('[data-card]')) return
    setSel(NO_SELECTION)
  }

  /** Focus clavier sur une carte : elle se lève comme au survol, et la carte choisie la suit. */
  const onCardFocus = (uid: string) => {
    onCardHover(uid)
    if (!keyboardUser.current) return
    const live = latest.current
    const next = focusCard(live.sel, uid, live.ctx)
    if (next !== live.sel) setSel(next)
  }

  const openViewer = (pile: PileName) => {
    if (busy || pileCards(view, pile).length === 0) return
    setSel(NO_SELECTION)
    playSfx('click')
    setViewer(pile)
  }

  // Dernières valeurs, lues par les écouteurs posés sur la fenêtre (clavier, glisser-déposer) et par la file.
  const enemySlots = enemyViews.filter((v) => v.enemy.alive && !v.dying).map((v) => v.slot)
  const latest = useRef({ view, sel, ctx, busy, viewer, stamp, hoverCard, bleed, enemySlots, powers, lucky, apply, endTurn, perform, command })
  useLayoutEffect(() => {
    latest.current = { view, sel, ctx, busy, viewer, stamp, hoverCard, bleed, enemySlots, powers, lucky, apply, endTurn, perform, command }
  })

  // Fin de l'animation : les gestes gardés sont rejoués dans l'ordre, sur la main et les ennemis à jour.
  useEffect(() => {
    if (busy) return
    enemyTurn.current = false
    let s = latest.current.sel
    while (queue.current.length > 0) {
      const [cmd, ...rest] = queue.current
      queue.current = rest
      const next = latest.current.perform(cmd, s)
      if (next === null) return
      s = next
    }
  }, [busy])

  // Au clavier, le focus suit la carte choisie (chiffre, flèches) : Entrée et Espace visent toujours la carte levée.
  useLayoutEffect(() => {
    if (!keyboardUser.current || !sel.card) return
    const el = get(`face:${sel.card}`)
    if (el && document.activeElement !== el) el.focus({ preventScroll: true })
  }, [sel.card, get])

  // De même pour un pouvoir armé au clavier (A, Z) : son bouton prend le focus, son infobulle donne l'effet sur la
  // cible visée.
  useLayoutEffect(() => {
    if (!keyboardUser.current || armed === undefined) return
    const el = get(`power:${armed}`)?.querySelector('button')
    if (el && document.activeElement !== el) el.focus({ preventScroll: true })
  }, [armed, get])

  // Arrivée au clavier : le focus se pose sur la première carte (ou sur la fin du tour).
  useEffect(() => {
    const first = initial.hand[0]
    focusEntry(first ? get(`face:${first.uid}`) : root.current?.querySelector<HTMLElement>('[aria-keyshortcuts="E"]'))
  }, [initial, get])

  const onDragMove = useCallback(
    (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      const p = local(e.clientX, e.clientY)
      const live = latest.current
      if (!d.active) {
        if (Math.hypot(p.x - d.start.x, p.y - d.start.y) < 14 || p.y > d.start.y - 10) return
        if (live.busy || !live.ctx.playable(d.uid)) {
          drag.current = null
          return
        }
        d.active = true
        if (live.ctx.needsTarget(d.uid)) {
          d.mode = 'target'
          setSel(pick(NO_SELECTION, d.uid, 'click', live.ctx).selection)
        } else {
          d.mode = 'ghost'
          const inst = live.view.hand.find((c) => c.uid === d.uid)
          if (!inst) return
          const card = resolveCard(inst)
          setSel(NO_SELECTION)
          setGhost({ uid: d.uid, card, text: describeCard(card, { state: live.view }), cost: getCardCost(live.view, d.uid) })
        }
      }
      if (d.mode === 'ghost') {
        ghostX.set(p.x)
        ghostY.set(p.y)
        setGhostArmed(p.y < playLine(live.bleed))
      }
    },
    [ghostX, ghostY, local],
  )

  const onDragUp = useCallback(
    (e: PointerEvent) => {
      dragListeners.current?.abort()
      dragListeners.current = null
      const d = drag.current
      drag.current = null
      if (!d?.active) return
      suppressClick.current = true
      window.setTimeout(() => {
        suppressClick.current = false
      }, 0)
      const live = latest.current
      const p = local(e.clientX, e.clientY)
      if (d.mode === 'ghost') {
        setGhost(null)
        setGhostArmed(false)
        if (e.type === 'pointerup' && p.y < playLine(live.bleed)) {
          dropPoint.current = p
          live.apply({ selection: NO_SELECTION, outcome: { type: 'play', uid: d.uid } })
        }
        return
      }
      const hit = e.type === 'pointerup' ? document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-enemy]') : null
      const uid = hit?.getAttribute('data-enemy') ?? null
      if (uid && live.ctx.targets.includes(uid)) live.apply(confirm({ card: d.uid, targeting: true, aim: uid, aimBy: 'pointer' }, live.ctx))
      else setSel(NO_SELECTION)
    },
    [local],
  )

  useEffect(() => () => dragListeners.current?.abort(), [])

  const onCardPointerDown = (uid: string, e: ReactPointerEvent<HTMLDivElement>) => {
    pointerKind.current = e.pointerType
    if (busy || e.button !== 0 || view.phase !== 'player') return
    drag.current = { uid, start: local(e.clientX, e.clientY), active: false, mode: null }
    // Un seul jeu d'écouteurs par geste, retirés ensemble au relâchement (pointerup ou pointercancel).
    dragListeners.current?.abort()
    const listeners = new AbortController()
    dragListeners.current = listeners
    window.addEventListener('pointermove', onDragMove, { signal: listeners.signal })
    window.addEventListener('pointerup', onDragUp, { signal: listeners.signal })
    window.addEventListener('pointercancel', onDragUp, { signal: listeners.signal })
  }

  // Clavier : 1 à 0, Tab / flèches, Entrée, Échap, E.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      keyboardUser.current = true
      const live = latest.current
      if (e.defaultPrevented || live.stamp) return
      if (live.viewer) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setViewer(null)
        }
        return
      }
      if (keysBlocked(root.current) || ownsKey(e.target, e.key)) return
      const cmd = keyCommand(e, live.sel, queue.current.length > 0)
      if (!cmd) return
      e.preventDefault()
      live.command(cmd)
    }
    // Une carte choisie (ou un choix en attente) : Entrée lui revient, même si le focus est sur une autre carte de la
    // main ou sur la fin du tour. Écoute en capture, avant que la carte ou le bouton focalisé ne s'active lui-même.
    const onEnter = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const live = latest.current
      if (live.stamp || live.viewer || keysBlocked(root.current)) return
      if (!live.sel.card && live.sel.power === undefined && queue.current.length === 0) return
      const t = e.target
      if (!(t instanceof Element) || !root.current?.contains(t) || !t.closest('[data-card], [data-power], [aria-keyshortcuts="E"]')) return
      keyboardUser.current = true
      e.preventDefault()
      e.stopPropagation()
      live.command({ type: 'confirm' })
    }
    const onPointer = () => {
      keyboardUser.current = false
    }
    window.addEventListener('keydown', onEnter, true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer, true)
    return () => {
      window.removeEventListener('keydown', onEnter, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])

  // Un clic sur la table (hors cartes, ennemis et boutons) annule le choix et les gestes en attente.
  const onRootClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) return
    if (e.target instanceof Element && e.target.closest('[data-card], [data-enemy], button')) return
    queue.current = []
    if (sel.card || sel.power !== undefined) setSel(NO_SELECTION)
  }

  const onContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    queue.current = []
    if (!sel.card && sel.power === undefined) return
    e.preventDefault()
    setSel(NO_SELECTION)
  }

  // ---------------------------------------------------------------------------
  // Rendu
  // ---------------------------------------------------------------------------

  // Trait de ciblage : du haut de la carte levée, ou du haut du bouton du pouvoir armé.
  const selIndex = sel.card && sel.targeting ? view.hand.findIndex((c) => c.uid === sel.card) : -1
  const armedSlot = armed !== undefined && sel.targeting ? powerSlots(bleed)[armed] : undefined
  const lineFrom =
    selIndex >= 0
      ? handCardTop(handSlots(view.hand.length, null, selIndex)[selIndex], bleed)
      : armedSlot
        ? { x: armedSlot.x + armedSlot.width / 2, y: armedSlot.y }
        : null
  const aimed = sel.aim ? enemyViews.find((v) => v.enemy.uid === sel.aim) : undefined
  const lineTo = aimed ? slotCenter(aimed.slot) : null

  const t = { speed: settings.speed, reduced }
  const moveS = scaled(paceShown.move, t) / 1000
  const isPlayerTurn = view.phase === 'player'
  // Plus rien à jouer pendant le tour du joueur, hors animation : la fin du tour s'allume.
  const idle = isPlayerTurn && !busy && nothingLeft(ctx)
  const mana = manaBox(bleed)
  const endAnchor = endButtonAnchor(bleed)

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
      {/* Table en coordonnées 1600 × 900 (layout.ts) : dans la zone sûre, centrée dans la surface (Stage.tsx). */}
      <SafeArea>
        <div
          ref={root}
          className={styles.screen}
          style={{ width: STAGE.width, height: STAGE.height }}
          data-busy={busy || undefined}
          data-targeting={sel.targeting || undefined}
          onPointerMove={(e) => {
            pointer.current = local(e.clientX, e.clientY)
          }}
          onClick={onRootClick}
          onContextMenu={onContextMenu}
        >
          {/* Toute la surface, sous la table : un clic ou un clic droit sur la table hors de la zone sûre (fenêtre
              large ou haute) annule aussi le choix. */}
          <PlaceBackdrop ref={backdrop} art={place?.art} reduced={reduced} speed={settings.speed} />
          <div className={styles.catcher} aria-hidden="true" />
          <TopLeft place={place} act={view.act} relics={relics} bind={bind} />

          <EnemyRow
            enemies={forecast ? enemyViews.map((v) => ({ ...v, forecast: forecast.enemies[v.enemy.uid] })) : enemyViews}
            targeting={sel.targeting}
            targetable={armed !== undefined ? targetsOf(sel, ctx) : undefined}
            aim={sel.aim}
            tempo={t}
            pace={paceShown}
            bind={bind}
            onPick={onEnemyPick}
            onHover={onEnemyHover}
            arrival={arrival}
          />

          {hero ? (
            <HeroCorner
              player={view.player}
              hero={hero}
              struck={Boolean(struck[view.player.uid])}
              anchor={heroAnchor(bleed)}
              xp={{ level: progress.level, xp: progress.xp + view.xpEarned, toNext: progress.toNext }}
              stats={stats}
              powers={powerStats}
              counter={heroSrc ? everyNCounter(view, heroSrc.id, heroSrc.triggers) : null}
              glyph={passiveGlyph(hero)}
              auras={auraBadges(view)}
              quiet={Boolean(ghost) || sel.targeting}
              forecast={forecast?.player}
              bind={bind}
            />
          ) : null}

          {/* Piles au coin bas droit : pioche face cachée, défausse et éphémères face visible (leur dernière carte). */}
          {PILE_ORDER.map((pile) => {
            const box = pileBox(pile, bleed)
            const top = topCard(view, pile)
            return (
              <div key={pile} className={styles.pile} style={{ left: box.x, top: box.y }}>
                <Pile
                  ref={bind(`pile:${pile}`)}
                  count={pileCards(view, pile).length}
                  label={PILE_LABELS[pile]}
                  width={PILE_W}
                  face={top ? <CardView card={top.card} text={top.text} cost={top.cost} costTone={top.costTone} size={PILE_W} /> : undefined}
                  onClick={() => openViewer(pile)}
                />
              </div>
            )
          })}

          <div className={styles.endTurn} style={{ right: endAnchor.right, bottom: endAnchor.bottom, width: endAnchor.width }}>
            {view.turn >= RULES.enrageTurn ? (
              <Tooltip
                focusable
                content={
                  <TipBody title="Le temps presse">
                    Chaque ennemi gagne Force {RULES.enrageForce} par round. Après le tour {RULES.maxTurns}, le combat est
                    perdu.
                  </TipBody>
                }
                className={styles.turnLimit}
              >
                Tour {view.turn}/{RULES.maxTurns}
              </Tooltip>
            ) : null}
            <Tooltip content={<TipBody>Raccourci : E</TipBody>} className={styles.endTip}>
              <Button
                variant="primary"
                size="lg"
                icon="sablier"
                className={styles.endButton}
                disabled={!isPlayerTurn}
                aria-disabled={busy || undefined}
                aria-keyshortcuts="E"
                data-idle={idle || undefined}
                onClick={() => command({ type: 'endTurn' })}
              >
                Fin du tour
              </Button>
            </Tooltip>
          </div>

          {/* Mana centré sous la main (layout.ts : manaBox) ; les pouvoirs du héros, en cartes à droite de la sienne
              (powerSlots). */}
          <div className={styles.mana} style={{ left: mana.x, top: mana.y, width: mana.width, height: mana.height }}>
            <span ref={bind('energy')} className={styles.energyPulse}>
              <EnergyPips current={view.energy} max={view.maxEnergy} orientation="row" spend={spend} />
            </span>
          </div>
          <PowerBar powers={powers} armed={armed} bleed={bleed} bind={bind} onActivate={onPowerActivate} onPreview={onPowerPreview} />

          <Hand
            cards={handCards}
            hovered={hoverCard}
            selected={sel.card}
            hidden={ghost?.uid ?? null}
            exitReasons={exitReasons}
            created={created}
            recalled={recalled}
            lucky={lucky}
            dealing={dealing}
            bleed={bleed}
            tempo={t}
            pace={paceShown}
            bind={bind}
            onHover={onCardHover}
            onCardFocus={onCardFocus}
            onCardBlur={onCardBlur}
            onCardClick={onCardClick}
            onCardPointerDown={onCardPointerDown}
          />

          {lineFrom ? <TargetLine from={lineFrom} to={lineTo} pointer={readPointer} toLocal={local} /> : null}

          <ShuffleLayer tick={shuffle.tick} count={shuffle.count} moveS={moveS} bleed={bleed} />
          <FlightLayer flight={flight} flightS={scaled(paceShown.flight, t) / 1000} moveS={moveS} bleed={bleed} />
          <DragGhost ghost={ghost} x={ghostX} y={ghostY} armed={ghostArmed} />

          <AnimatePresence>
            {viewer ? (
              <PileViewer key={viewer} pile={viewer} cards={viewerCards(view, viewer)} fade={moveS * 0.6} onClose={() => setViewer(null)} />
            ) : null}
          </AnimatePresence>

          <Stamp outcome={stamp} inS={moveS} />

          <p className="sr-only" role="status" aria-live="polite">
            {message}
          </p>
        </div>
      </SafeArea>
    </MotionConfig>
  )
}
