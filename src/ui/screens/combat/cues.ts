// Correspondance événement → mise en scène (pure, testée). Chaque événement devient une liste d'indications
// (effet, son, état visuel) que l'écran exécute : l'écran ne décide rien, il joue ce qui est décrit ici.
import type { CombatEvent, Element, HitKind, StatusId } from '../../../game/types'
import type { SfxName } from '../../audio/sfx'
import type { FxBurstKind, FxNumberTone } from '../../fx'

/** Où jouer un effet : un combattant (centre de son portrait), la barre d'XP, le mana, le centre de la table. */
export type Anchor = { uid: string } | 'xp' | 'energy' | 'center'

/**
 * Gain d'un combattant (héros ou ennemi), joué sur sa carte : armure, un double balayage blanc très rapide du bas vers
 * le haut ; Rage, le même en rouge ; soin, un fond rouge uni qui apparaît puis s'efface.
 */
export type PulseLook = 'armure' | 'rage' | 'soin'

/** Ce que devient une carte qui quitte la main. */
export type ExitReason = 'discard' | 'exhaust' | 'play' | 'fade'

export type Cue =
  | { k: 'sfx'; name: SfxName }
  | { k: 'impact'; uid: string; hit: { element: Element; amount: number; blocked: number; crit: boolean; dodged: boolean; kind: HitKind } }
  | { k: 'number'; at: Anchor; text: string; tone: FxNumberTone }
  | { k: 'burst'; at: Anchor; kind: FxBurstKind }
  | { k: 'pulse'; uid: string; look: PulseLook }
  | { k: 'status'; uid: string; status: StatusId; delta: number }
  | { k: 'shake'; strength: 'light' | 'heavy' }
  | { k: 'flash'; tone: 'hit' | 'heal' | 'level' }
  /** État 'hit' du portrait. */
  | { k: 'struck'; uid: string }
  /** L'ennemi s'élance vers le héros (attaque) ou pulse (autre action). */
  | { k: 'lunge'; uid: string; attack: boolean }
  | { k: 'acting'; uid: string }
  | { k: 'intentFlip'; uid: string }
  /** Pastille de passif, relique ou lieu qui flashe. */
  | { k: 'sourceFlash'; sourceId: string }
  | { k: 'energyPulse' }
  | { k: 'dying'; uid: string }
  | { k: 'summoned'; uid: string }
  /** Carte jouée : vole vers sa cible (ou le centre), puis vers la défausse ou se consume. */
  | { k: 'flight'; uid: string; targetUid?: string; end: 'discard' | 'exhaust' | 'none' }
  /** Une carte quitte la main (à poser AVANT de retirer la carte de l'état affiché). */
  | { k: 'exit'; uid: string; reason: ExitReason }
  /** La carte en vol termine sa course. */
  | { k: 'land'; uid: string }
  | { k: 'created'; uid: string }
  | { k: 'shuffle'; count: number }
  /** Pouvoir utilisé : son bouton s'allume, une traînée file vers ce qu'il touche (aim.ts). */
  | { k: 'power'; slot: number; powerId: string; targetUid?: string }
  /** Pouvoir de nouveau prêt (son bouton fait lui-même son éclat). */
  | { k: 'powerReady'; slot: number }
  /** Carte piochée par un coup de chance : elle porte le trèfle tant qu'elle est en main. */
  | { k: 'lucky'; uid: string }
  /** Carte reprise de la défausse (Récupération) : elle arrive de la défausse (à poser AVANT de l'ajouter à la main). */
  | { k: 'recalled'; uid: string }

export interface CueContext {
  reduced: boolean
  /** Événements de l'étape : la fin du vol d'une carte jouée se lit plus loin dans l'étape. */
  events: readonly CombatEvent[]
  index: number
  playerUid: string
}

/** Au-delà de cette perte de PV, la scène tremble fort. */
export const HEAVY_HIT = 15
const LOUD_HIT = 12

const ELEMENT_SFX: Partial<Record<Element, SfxName>> = {
  feu: 'fire',
  glace: 'ice',
  foudre: 'shock',
  poison: 'poison',
}

/** Son d'un coup : double, lourd, élémentaire, bloqué, ou simple. */
export function hitSfx(ev: Extract<CombatEvent, { t: 'hit' }>): SfxName {
  if (ev.crit) return 'crit'
  if (ev.amount >= LOUD_HIT) return 'hitHeavy'
  const element = ELEMENT_SFX[ev.element]
  if (element) return element
  if (ev.amount === 0 && ev.blocked > 0) return 'block'
  return 'hit'
}

/** Fin du vol d'une carte jouée : sa défausse ou ses éphémères, plus loin dans l'étape. */
export function flightEnd(events: readonly CombatEvent[], from: number, uid: string): 'discard' | 'exhaust' | 'none' {
  for (let i = from + 1; i < events.length; i++) {
    const e = events[i]
    if (e.t === 'discard' && e.uid === uid) return 'discard'
    if (e.t === 'exhaust' && e.uid === uid) return 'exhaust'
  }
  return 'none'
}

/** La carte vient-elle d'être jouée dans cette étape (elle est alors en vol, pas dans la main) ? */
function playedEarlier(events: readonly CombatEvent[], index: number, uid: string): boolean {
  for (let i = index - 1; i >= 0; i--) {
    const e = events[i]
    if (e.t === 'play' && e.uid === uid) return true
    if (e.t === 'draw' && e.uid === uid) return false
  }
  return false
}

export function cuesFor(ev: CombatEvent, ctx: CueContext): Cue[] {
  const { reduced } = ctx
  switch (ev.t) {
    case 'play': {
      if (reduced) return [{ k: 'exit', uid: ev.uid, reason: 'fade' }, { k: 'sfx', name: 'play' }]
      const end = flightEnd(ctx.events, ctx.index, ev.uid)
      return [
        { k: 'exit', uid: ev.uid, reason: 'play' },
        { k: 'flight', uid: ev.uid, ...(ev.targetUid ? { targetUid: ev.targetUid } : {}), end },
        { k: 'sfx', name: 'play' },
      ]
    }
    case 'hit': {
      if (ev.dodged) return [{ k: 'number', at: { uid: ev.target }, text: 'ESQUIVE', tone: 'dodge' }, { k: 'sfx', name: 'dodge' }]
      const out: Cue[] = [
        {
          k: 'impact',
          uid: ev.target,
          hit: { element: ev.element, amount: ev.amount, blocked: ev.blocked, crit: ev.crit, dodged: false, kind: ev.kind },
        },
        { k: 'sfx', name: hitSfx(ev) },
      ]
      if (ev.amount > 0 || ev.blocked > 0) out.push({ k: 'struck', uid: ev.target })
      if (!reduced) {
        if (ev.amount > HEAVY_HIT) out.push({ k: 'shake', strength: 'heavy' })
        else if (ev.target === ctx.playerUid && ev.kind === 'attack' && ev.amount > 0) out.push({ k: 'shake', strength: 'light' })
      }
      return out
    }
    case 'block':
      // Armure perdue (Charge la convertit en dégâts) : la jauge se vide, le coup qui suit a sa propre mise en scène.
      if (ev.amount <= 0) return []
      return [{ k: 'pulse', uid: ev.target, look: 'armure' }, { k: 'sfx', name: 'block' }]
    case 'heal':
      return [
        { k: 'pulse', uid: ev.target, look: 'soin' },
        { k: 'number', at: { uid: ev.target }, text: `+${ev.amount}`, tone: 'heal' },
        { k: 'sfx', name: 'heal' },
      ]
    case 'status':
      if (ev.delta <= 0) return []
      return [
        ...(ev.status === 'rage' ? [{ k: 'pulse', uid: ev.target, look: 'rage' } as const] : []),
        { k: 'status', uid: ev.target, status: ev.status, delta: ev.delta },
        { k: 'sfx', name: 'status' },
      ]
    case 'energy':
      return [{ k: 'energyPulse' }]
    case 'xp':
      return [{ k: 'burst', at: 'xp', kind: 'xp' }, { k: 'sfx', name: 'xp' }]
    case 'draw':
      if (ev.lucky) return [{ k: 'lucky', uid: ev.uid }, { k: 'sfx', name: 'draw' }, { k: 'sfx', name: 'lucky' }]
      return [{ k: 'sfx', name: 'draw' }]
    case 'recall':
      return [{ k: 'recalled', uid: ev.uid }, { k: 'sfx', name: 'draw' }]
    case 'power':
      return [{ k: 'power', slot: ev.slot, powerId: ev.powerId, ...(ev.targetUid ? { targetUid: ev.targetUid } : {}) }, { k: 'sfx', name: 'power' }]
    case 'powerReady':
      return [{ k: 'powerReady', slot: ev.slot }, { k: 'sfx', name: 'powerReady' }]
    case 'gamble':
      // Pari d'une carte (Coup de dés) : l'issue en mot tamponné sur le héros.
      return ev.won
        ? [{ k: 'number', at: { uid: ctx.playerUid }, text: 'GAGNÉ', tone: 'xp' }, { k: 'sfx', name: 'lucky' }]
        : [{ k: 'number', at: { uid: ctx.playerUid }, text: 'PERDU', tone: 'dodge' }]
    case 'discard':
      if (playedEarlier(ctx.events, ctx.index, ev.uid)) return [{ k: 'land', uid: ev.uid }]
      return [{ k: 'exit', uid: ev.uid, reason: reduced ? 'fade' : 'discard' }]
    case 'exhaust':
      if (playedEarlier(ctx.events, ctx.index, ev.uid)) return [{ k: 'land', uid: ev.uid }]
      return [{ k: 'exit', uid: ev.uid, reason: reduced ? 'fade' : 'exhaust' }]
    case 'shuffle':
      return reduced ? [{ k: 'sfx', name: 'shuffle' }] : [{ k: 'shuffle', count: ev.count }, { k: 'sfx', name: 'shuffle' }]
    case 'cardCreated':
      return [{ k: 'created', uid: ev.uid }]
    case 'move':
      return [{ k: 'lunge', uid: ev.uid, attack: ev.icons.includes('attaque') }]
    case 'enemyTurn':
      return [{ k: 'acting', uid: ev.uid }, { k: 'sfx', name: 'enemyTurn' }]
    case 'summon':
      return [{ k: 'summoned', uid: ev.uid }, { k: 'sfx', name: 'select' }]
    case 'death':
      if (ev.uid === ctx.playerUid) return [{ k: 'burst', at: { uid: ev.uid }, kind: 'death' }]
      return [{ k: 'dying', uid: ev.uid }, { k: 'burst', at: { uid: ev.uid }, kind: 'death' }, { k: 'sfx', name: 'death' }]
    case 'trigger':
      return [{ k: 'sourceFlash', sourceId: ev.sourceId }]
    case 'phaseChange':
      return reduced
        ? [{ k: 'struck', uid: ev.uid }, { k: 'sfx', name: 'hitHeavy' }]
        : [{ k: 'flash', tone: 'hit' }, { k: 'shake', strength: 'heavy' }, { k: 'struck', uid: ev.uid }, { k: 'sfx', name: 'hitHeavy' }]
    case 'intent':
      return ev.moveId ? [{ k: 'intentFlip', uid: ev.uid }] : []
    case 'turnStart':
      return [{ k: 'sfx', name: 'turn' }]
    default:
      return []
  }
}

/**
 * Les indications à exécuter avant d'appliquer l'événement à l'état affiché (la carte jouée est encore dans la main ;
 * une carte créée, reprise ou piochée par chance doit connaître son origine avant d'apparaître).
 */
export function isPreCue(c: Cue): boolean {
  return c.k === 'exit' || c.k === 'flight' || c.k === 'created' || c.k === 'recalled' || c.k === 'lucky'
}
