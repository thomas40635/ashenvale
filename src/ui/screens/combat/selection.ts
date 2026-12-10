// Choix d'une carte ou d'un pouvoir, ciblage et clavier (pur, testé). L'écran traduit ses gestes (clic, touche,
// survol) en appels à ces fonctions, qui rendent la nouvelle sélection et ce qu'il faut faire.

export interface Selection {
  /** Carte choisie (levée au-dessus de la main). */
  card: string | null
  /**
   * Pouvoir armé (indice de son emplacement) : il vise un ennemi parmi plusieurs, le trait part de son bouton.
   * Absent : aucun pouvoir armé (une carte choisie n'en a jamais).
   */
  power?: number
  /** La carte choisie (ou le pouvoir armé) vise un ennemi parmi plusieurs : trait d'encre, ennemis en évidence. */
  targeting: boolean
  /** Ennemi visé. */
  aim: string | null
  /** Origine de la visée : le pointeur la perd en quittant l'ennemi, le clavier la garde. */
  aimBy: 'pointer' | 'key' | null
}

export const NO_SELECTION: Selection = { card: null, targeting: false, aim: null, aimBy: null }

export type Outcome =
  | { type: 'none' }
  | { type: 'select' }
  | { type: 'play'; uid: string; target?: string }
  /** Carte non jouable : elle tremble. */
  | { type: 'reject'; uid: string }
  /** Pouvoir utilisé (sur l'ennemi visé, ou sans cible). */
  | { type: 'power'; slot: number; target?: string }
  /** Pouvoir refusé (délai, mana, aucune prise, emplacement verrouillé) : son bouton tremble. */
  | { type: 'powerReject'; slot: number }

/** Un pouvoir du héros, vu par la sélection. */
export interface PowerContext {
  /** Prêt et utilisable maintenant (une cible manquante ne compte pas : elle se choisit ensuite). */
  usable: boolean
  /** Il vise un ennemi parmi plusieurs. */
  needsTarget: boolean
  /** Ennemis sur lesquels il peut servir, de gauche à droite (les seuls visables). */
  targets: readonly string[]
}

export interface HandContext {
  /** Cartes de la main, dans l'ordre. */
  hand: readonly string[]
  /** Payable et jouable (une cible manquante ne compte pas : elle se choisit ensuite). */
  playable: (uid: string) => boolean
  needsTarget: (uid: string) => boolean
  /** Ennemis ciblables, de gauche à droite. */
  targets: readonly string[]
  /** Ennemi sous le pointeur. */
  hovered: string | null
  /** Pouvoir d'un emplacement (null : emplacement vide ou verrouillé). Absent : aucun pouvoir à la table. */
  power?: (slot: number) => PowerContext | null
}

export interface Result {
  selection: Selection
  outcome: Outcome
}

const keep = (selection: Selection): Result => ({ selection, outcome: { type: 'none' } })

/** Ennemis visables : ceux où le pouvoir armé peut servir, sinon tous les ennemis vivants (carte). */
export function targetsOf(sel: Selection, ctx: HandContext): readonly string[] {
  if (sel.power !== undefined) return ctx.power?.(sel.power)?.targets ?? []
  return ctx.targets
}

/**
 * Plus rien à jouer : aucune carte jouable (gratuites comprises) et aucun pouvoir prêt. La fin du tour s'allume (à
 * l'écran de vérifier que c'est le tour du joueur et que rien ne s'anime).
 */
export function nothingLeft(ctx: HandContext): boolean {
  if (ctx.hand.some((uid) => ctx.playable(uid))) return false
  return !POWER_KEYS.some((_, slot) => ctx.power?.(slot)?.usable)
}

/** Élément suivant (ou précédent) d'une liste circulaire ; le premier (ou le dernier) si current est absent. */
export function cycle<T>(list: readonly T[], current: T | null, dir: 1 | -1): T | null {
  if (list.length === 0) return null
  const i = current === null ? -1 : list.indexOf(current)
  if (i < 0) return dir > 0 ? list[0] : list[list.length - 1]
  return list[(i + dir + list.length) % list.length]
}

/** Geste qui désigne une carte : clic de souris, touche, toucher (écran tactile). */
export type Via = 'click' | 'key' | 'touch'

/**
 * Une carte est désignée. Au clic : jouée aussitôt si elle ne vise personne, sinon ciblage (re-cliquer annule).
 * Au clavier : choisie (Entrée joue, la même touche aussi) ; en ciblage, l'ennemi visé par défaut est le premier.
 * Au toucher : un premier appui lève la carte (on peut la lire), un second la joue ; une carte à cibler vise ensuite.
 */
export function pick(sel: Selection, uid: string, via: Via, ctx: HandContext): Result {
  if (!ctx.hand.includes(uid)) return keep(sel)
  if (!ctx.playable(uid)) return { selection: sel.card === uid ? NO_SELECTION : sel, outcome: { type: 'reject', uid } }
  const targeted = ctx.needsTarget(uid)
  if (sel.card === uid) {
    if (via === 'click' || (via === 'touch' && targeted)) return { selection: NO_SELECTION, outcome: { type: 'none' } }
    return confirm(sel, ctx)
  }
  if (!targeted) {
    if (via === 'click') return { selection: NO_SELECTION, outcome: { type: 'play', uid } }
    return { selection: { card: uid, targeting: false, aim: null, aimBy: null }, outcome: { type: 'select' } }
  }
  if (via === 'key') {
    const kept = sel.aim && ctx.targets.includes(sel.aim) ? sel.aim : null
    const aim = kept ?? (ctx.hovered && ctx.targets.includes(ctx.hovered) ? ctx.hovered : (ctx.targets[0] ?? null))
    return { selection: { card: uid, targeting: true, aim, aimBy: aim ? 'key' : null }, outcome: { type: 'select' } }
  }
  const aim = ctx.hovered && ctx.targets.includes(ctx.hovered) ? ctx.hovered : null
  return { selection: { card: uid, targeting: true, aim, aimBy: aim ? 'pointer' : null }, outcome: { type: 'select' } }
}

/**
 * Une carte de la main est activée : clic, toucher, ou Entrée / Espace sur la carte qui a le focus.
 * Au clavier, la carte choisie (levée) ou le pouvoir armé passe avant la carte qui a le focus : Entrée les joue
 * toujours. Sans choix, la carte focalisée se joue, ou vise d'office le premier ennemi.
 */
export function activate(sel: Selection, uid: string, via: Via, ctx: HandContext): Result {
  if (via !== 'key') return pick(sel, uid, via, ctx)
  if (sel.card || sel.power !== undefined) return confirm(sel, ctx)
  return pick(sel, uid, ctx.needsTarget(uid) ? 'key' : 'click', ctx)
}

/**
 * Un pouvoir est désigné : clic ou toucher sur son bouton, touche A ou Z, Entrée sur le bouton focalisé. Comme un clic
 * sur une carte : utilisé aussitôt s'il ne vise personne, sinon armé pour viser (le même geste au clic l'annule, au
 * clavier il confirme). Au clavier, l'ennemi visé d'office est celui sous le pointeur, sinon le premier où il sert.
 * Refusé (délai, mana, aucune prise, verrouillé) : son bouton tremble, la sélection en cours reste.
 */
export function pickPower(sel: Selection, slot: number, via: Via, ctx: HandContext): Result {
  const p = ctx.power?.(slot)
  if (!p || !p.usable) return { selection: sel.power === slot ? NO_SELECTION : sel, outcome: { type: 'powerReject', slot } }
  if (sel.power === slot) {
    if (via === 'key') return confirm(sel, ctx)
    return { selection: NO_SELECTION, outcome: { type: 'none' } }
  }
  if (!p.needsTarget) return { selection: NO_SELECTION, outcome: { type: 'power', slot } }
  const hovered = ctx.hovered && p.targets.includes(ctx.hovered) ? ctx.hovered : null
  if (via === 'key') {
    const kept = sel.aim && p.targets.includes(sel.aim) ? sel.aim : null
    const aim = kept ?? hovered ?? p.targets[0] ?? null
    return { selection: { card: null, power: slot, targeting: true, aim, aimBy: aim ? 'key' : null }, outcome: { type: 'select' } }
  }
  return { selection: { card: null, power: slot, targeting: true, aim: hovered, aimBy: hovered ? 'pointer' : null }, outcome: { type: 'select' } }
}

/** Le focus clavier passe sur une autre carte de la main : la carte choisie le suit (ou le choix s'annule). */
export function focusCard(sel: Selection, uid: string, ctx: HandContext): Selection {
  if (!sel.card || sel.card === uid) return sel
  if (!ctx.hand.includes(uid) || !ctx.playable(uid)) return NO_SELECTION
  return pick(sel, uid, 'key', ctx).selection
}

/** Entrée : joue la carte choisie, ou utilise le pouvoir armé (sur l'ennemi visé en ciblage). */
export function confirm(sel: Selection, ctx: HandContext): Result {
  if (sel.power !== undefined) {
    const slot = sel.power
    const p = ctx.power?.(slot)
    if (!p || !p.usable) return { selection: NO_SELECTION, outcome: { type: 'powerReject', slot } }
    if (!sel.targeting || !p.needsTarget) return { selection: NO_SELECTION, outcome: { type: 'power', slot } }
    if (!sel.aim || !p.targets.includes(sel.aim)) return keep(sel)
    return { selection: NO_SELECTION, outcome: { type: 'power', slot, target: sel.aim } }
  }
  if (!sel.card || !ctx.hand.includes(sel.card)) return keep(NO_SELECTION)
  if (!ctx.playable(sel.card)) return { selection: NO_SELECTION, outcome: { type: 'reject', uid: sel.card } }
  if (!sel.targeting) return { selection: NO_SELECTION, outcome: { type: 'play', uid: sel.card } }
  if (!sel.aim || !ctx.targets.includes(sel.aim)) return keep(sel)
  return { selection: NO_SELECTION, outcome: { type: 'play', uid: sel.card, target: sel.aim } }
}

/** Tab / flèches en ciblage : ennemi suivant ou précédent (pour un pouvoir, parmi ceux où il sert). */
export function aimNext(sel: Selection, dir: 1 | -1, ctx: HandContext): Selection {
  if (!sel.targeting) return sel
  const aim = cycle(targetsOf(sel, ctx), sel.aim, dir)
  return { ...sel, aim, aimBy: aim ? 'key' : null }
}

/** Flèches hors ciblage, une carte étant choisie : carte jouable suivante ou précédente. */
export function cardNext(sel: Selection, dir: 1 | -1, ctx: HandContext): Selection {
  const playable = ctx.hand.filter((uid) => ctx.playable(uid))
  const next = cycle(playable, sel.card, dir)
  if (!next) return sel
  return pick(NO_SELECTION, next, 'key', ctx).selection
}

/** Flèches (ou Tab en ciblage) : ennemi suivant en ciblage, sinon carte jouable suivante. */
export function navigate(sel: Selection, dir: 1 | -1, ctx: HandContext): Selection {
  if (sel.targeting) return aimNext(sel, dir, ctx)
  return sel.card ? cardNext(sel, dir, ctx) : sel
}

/** Le pointeur entre sur un ennemi (uid) ou le quitte (null). */
export function pointerAim(sel: Selection, uid: string | null, ctx: HandContext): Selection {
  if (!sel.targeting) return sel
  if (uid && targetsOf(sel, ctx).includes(uid)) return { ...sel, aim: uid, aimBy: 'pointer' }
  if (uid === null && sel.aimBy === 'pointer') return { ...sel, aim: null, aimBy: null }
  return sel
}

/** La main, le mana, les délais ou les ennemis ont changé : la sélection reste valide ou s'annule. */
export function reconcile(sel: Selection, ctx: HandContext): Selection {
  if (sel.power !== undefined) {
    const p = ctx.power?.(sel.power)
    if (!p || !p.usable) return NO_SELECTION
    if (!p.needsTarget) return sel.targeting ? { ...sel, targeting: false, aim: null, aimBy: null } : sel
    if (sel.aim && !p.targets.includes(sel.aim)) return { ...sel, targeting: true, aim: null, aimBy: null }
    return sel.targeting ? sel : { ...sel, targeting: true }
  }
  if (!sel.card) return sel
  if (!ctx.hand.includes(sel.card) || !ctx.playable(sel.card)) return NO_SELECTION
  const targeting = ctx.needsTarget(sel.card)
  if (!targeting) return sel.targeting ? { card: sel.card, targeting: false, aim: null, aimBy: null } : sel
  if (sel.aim && !ctx.targets.includes(sel.aim)) return { ...sel, targeting, aim: null, aimBy: null }
  return sel.targeting === targeting ? sel : { ...sel, targeting }
}

// ---------------------------------------------------------------------------
// Clavier
// ---------------------------------------------------------------------------

export interface KeyLike {
  key: string
  code: string
  shiftKey?: boolean
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
}

export type KeyCommand =
  | { type: 'pick'; index: number }
  | { type: 'aim'; dir: 1 | -1 }
  | { type: 'card'; dir: 1 | -1 }
  | { type: 'confirm' }
  | { type: 'cancel' }
  | { type: 'endTurn' }
  /** Pouvoir désigné : touche A ou Z, clic ou toucher sur son bouton. */
  | { type: 'power'; slot: number; via: Via }

/** Touches des pouvoirs, par emplacement : lues sur la lettre (e.key), les mêmes en AZERTY et en QWERTY. */
export const POWER_KEYS = ['A', 'Z'] as const

/** Rang de carte d'une touche chiffre (1 à 9, puis 0 pour la dixième), d'après la touche physique (AZERTY compris). */
export function digitIndex(code: string): number | null {
  const m = /^(?:Digit|Numpad)(\d)$/.exec(code)
  if (!m) return null
  const d = Number(m[1])
  return d === 0 ? 9 : d - 1
}

/**
 * 1 à 0 choisit une carte, A et Z désignent un pouvoir, Tab et flèches changent de cible (ou de carte), Entrée joue,
 * Échap annule, E finit le tour. Les lettres sont lues sur e.key : les mêmes en AZERTY et en QWERTY.
 * `queued` : des gestes attendent la fin d'une animation ; Entrée, Échap et les flèches comptent alors comme si
 * une carte était choisie (elle le sera quand la file sera rejouée).
 * null : la touche n'est pas pour l'écran de combat (elle garde son comportement normal).
 */
export function keyCommand(e: KeyLike, sel: Selection, queued = false): KeyCommand | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  const index = digitIndex(e.code)
  if (index !== null) return { type: 'pick', index }
  const chosen = sel.card !== null || sel.power !== undefined || queued
  const slot = POWER_KEYS.indexOf(e.key.toUpperCase() as (typeof POWER_KEYS)[number])
  if (slot >= 0) return { type: 'power', slot, via: 'key' }
  switch (e.key) {
    case 'e':
    case 'E':
      return { type: 'endTurn' }
    case 'Escape':
      return chosen ? { type: 'cancel' } : null
    case 'Enter':
      return chosen ? { type: 'confirm' } : null
    case 'Tab':
      return sel.targeting ? { type: 'aim', dir: e.shiftKey ? -1 : 1 } : null
    case 'ArrowRight':
    case 'ArrowDown':
      return sel.targeting ? { type: 'aim', dir: 1 } : chosen ? { type: 'card', dir: 1 } : null
    case 'ArrowLeft':
    case 'ArrowUp':
      return sel.targeting ? { type: 'aim', dir: -1 } : chosen ? { type: 'card', dir: -1 } : null
    default:
      return null
  }
}

// ---------------------------------------------------------------------------
// Gestes pendant une animation
// ---------------------------------------------------------------------------

/**
 * Geste du joueur : une commande du clavier (dont un pouvoir désigné, au clavier comme au clic sur son bouton), ou une
 * carte activée (clic, toucher, Entrée sur la carte focalisée).
 */
export type Command = KeyCommand | { type: 'activate'; uid: string; via: Via }

/** Gestes gardés au plus pendant une animation : au-delà, les plus anciens tombent. */
export const QUEUE_MAX = 4

/**
 * Un geste arrive pendant une animation : il attend la fin de l'animation, puis la file est rejouée dans l'ordre.
 * Échap vide la file.
 */
export function enqueue(queue: readonly Command[], cmd: Command, max = QUEUE_MAX): Command[] {
  if (cmd.type === 'cancel') return []
  return [...queue, cmd].slice(-max)
}
