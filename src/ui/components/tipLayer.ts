import styles from './Tooltip.module.css'

/**
 * Côté de l'ancre où se pose la bulle ; elle passe de l'autre côté (ou au-dessus) si elle n'y tient pas. À droite,
 * elle se pose après le bord droit du conteneur marqué `data-tip-edge` qui contient l'ancre (un panneau), s'il y en a.
 */
export type TipPlacement = 'top' | 'bottom' | 'right'

/** Une infobulle ouverte : son contenu (rendu par React dans `slot`) et l'élément auprès duquel elle se pose. */
export interface TipOwner {
  slot: HTMLElement
  anchor: HTMLElement | null
  placement: TipPlacement
  /** L'ancre bouge (carte qui se soulève) : la bulle la suit à chaque image. */
  track: boolean
}

/*
  Une seule bulle à l'écran, partagée par toutes les infobulles. Elle paraît en montant légèrement de son ancre et
  repart de même. Si une autre infobulle s'ouvre pendant qu'elle est encore là (ou en train de partir), elle ne
  disparaît pas : elle glisse jusqu'à la nouvelle ancre en prenant sa taille, et son contenu passe de l'ancien au
  nouveau en fondu enchaîné.
*/

const GAP = 8
const MARGIN = 8
const NUDGE = 4
/** Le glissement d'une ancre à l'autre (la durée est dans la feuille de style, classe `gliding`). */
const GLIDE_MS = 300
const IN_MS = 170
const OUT_MS = 220
/** Juste après une bulle, la suivante s'ouvre sans attendre le délai de survol. */
const WARM_MS = 350
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EASE_IN = 'cubic-bezier(0.55, 0, 0.75, 0.3)'

let shell: HTMLDivElement | null = null
/** Infobulles ouvertes, la dernière est celle qu'on voit (une bulle au clavier sous une bulle au survol). */
const open: TipOwner[] = []
let shown: TipOwner | null = null
/** Copie figée du contenu qu'on quitte : il s'efface pendant que la bulle part ou glisse. */
let ghost: HTMLElement | null = null
let ghostAnchor: HTMLElement | null = null
let state: 'hidden' | 'visible' | 'leaving' = 'hidden'
let hiddenAt = Number.NEGATIVE_INFINITY
let motion: Animation | null = null
let glideTimer = 0
let frame = 0
let side: TipPlacement = 'top'

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

const reduced = () =>
  document.documentElement.dataset.motion === 'reduced' ||
  (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)

/** Une bulle est à l'écran, ou vient de partir : la suivante s'ouvre tout de suite. */
export function tipWarm(): boolean {
  return state !== 'hidden' || now() - hiddenAt < WARM_MS
}

/** Délai de survol à attendre avant d'ouvrir une infobulle. */
export function tipDelay(delay: number): number {
  return tipWarm() ? 0 : delay
}

function ensureShell(): HTMLDivElement {
  if (shell && shell.isConnected) return shell
  shell = document.createElement('div')
  shell.className = styles.layer
  document.body.appendChild(shell)
  return shell
}

const nudge = (s: TipPlacement) =>
  s === 'right' ? `translate(-${NUDGE}px, 0)` : s === 'bottom' ? `translate(0, -${NUDGE}px)` : `translate(0, ${NUDGE}px)`

/** Pose la bulle près de l'ancre de `owner`, à la taille de son contenu. */
function place(owner: TipOwner) {
  const b = shell
  const anchor = owner.anchor
  if (!b || !anchor || !anchor.isConnected) return
  const r = anchor.getBoundingClientRect()
  const w = owner.slot.offsetWidth
  const h = owner.slot.offsetHeight
  const vw = document.documentElement.clientWidth
  const vh = document.documentElement.clientHeight
  const right =
    owner.placement === 'right' ? (anchor.closest('[data-tip-edge]') ?? anchor).getBoundingClientRect().right : r.right
  let s = owner.placement
  if (s === 'right' && right + GAP + w > vw - MARGIN) s = 'top'
  if (s === 'top' && r.top - h - GAP < MARGIN) s = 'bottom'
  else if (s === 'bottom' && r.bottom + h + GAP > vh - MARGIN) s = 'top'
  const x =
    s === 'right'
      ? right + GAP
      : Math.min(Math.max(r.left + r.width / 2 - w / 2, MARGIN), Math.max(MARGIN, vw - w - MARGIN))
  const y =
    s === 'right'
      ? Math.min(Math.max(r.top + r.height / 2 - h / 2, MARGIN), Math.max(MARGIN, vh - h - MARGIN))
      : s === 'top'
        ? r.top - h - GAP
        : r.bottom + GAP
  side = s
  // La bulle grandit depuis le point en face du centre de l'ancre.
  const origin =
    s === 'right'
      ? `0 ${Math.round(Math.min(Math.max(r.top + r.height / 2 - y, 0), h))}px`
      : `${Math.round(Math.min(Math.max(r.left + r.width / 2 - x, 0), w))}px ${s === 'top' ? '100%' : '0'}`
  b.style.left = `${x}px`
  b.style.top = `${y}px`
  b.style.width = `${w}px`
  b.style.height = `${h}px`
  b.style.transformOrigin = origin
}

function follow() {
  cancelAnimationFrame(frame)
  if (!shown?.track || state !== 'visible') return
  const loop = () => {
    if (!shown?.track || state !== 'visible') return
    place(shown)
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)
}

const onViewport = () => {
  if (shown && state === 'visible') place(shown)
}

function listen(on: boolean) {
  if (typeof window === 'undefined') return
  if (on) {
    window.addEventListener('scroll', onViewport, true)
    window.addEventListener('resize', onViewport)
  } else {
    window.removeEventListener('scroll', onViewport, true)
    window.removeEventListener('resize', onViewport)
  }
}

function dropGhost() {
  ghost?.remove()
  ghost = null
  ghostAnchor = null
}

/** Copie figée et muette d'un contenu, qu'on peut encore effacer une fois que React a vidé l'original. */
function copyOf(slot: HTMLElement): HTMLElement {
  const copy = slot.cloneNode(true) as HTMLElement
  copy.removeAttribute('id')
  copy.removeAttribute('role')
  copy.setAttribute('aria-hidden', 'true')
  return copy
}

/** Infobulle qui vient de se fermer : sa copie, prise avant que React ne vide son contenu. */
let closing: { owner: TipOwner; copy: HTMLElement } | null = null

/** Remplace dans la bulle le contenu vivant de `owner` par sa copie figée. */
function freeze(owner: TipOwner) {
  dropGhost()
  const copy = closing?.owner === owner ? closing.copy : null
  if (closing?.owner === owner) closing = null
  if (owner.slot.parentNode !== shell) return
  ghost = copy ?? copyOf(owner.slot)
  ghostAnchor = owner.anchor
  shell!.replaceChild(ghost, owner.slot)
}

/** Arrête l'animation d'entrée ou de sortie en cours en gardant l'état affiché à cet instant. */
function stopMotion(): { opacity: string; transform: string } | null {
  if (!motion || !shell) return null
  const cs = getComputedStyle(shell)
  const at = { opacity: cs.opacity, transform: cs.transform === 'none' ? 'none' : cs.transform }
  motion.cancel()
  motion = null
  return at
}

function finishHide() {
  stopMotion()
  dropGhost()
  if (shell) {
    shell.style.visibility = 'hidden'
    shell.classList.remove(styles.gliding)
  }
  window.clearTimeout(glideTimer)
  cancelAnimationFrame(frame)
  listen(false)
  state = 'hidden'
  hiddenAt = now()
}

/** Montre la bulle de `owner` : elle paraît, ou glisse depuis là où elle est. */
function present(owner: TipOwner) {
  const b = ensureShell()
  if (owner === shown && state === 'visible' && owner.slot.parentNode === b) {
    place(owner)
    follow()
    return
  }
  const calm = reduced()
  const was = state
  const fromAnchor = shown?.anchor ?? ghostAnchor
  const prev = shown

  if (prev && prev !== owner) freeze(prev)
  if (owner.slot.parentNode !== b) b.appendChild(owner.slot)
  shown = owner

  const glide = !calm && was !== 'hidden' && fromAnchor != null && fromAnchor !== owner.anchor
  const from = stopMotion()

  if (glide) {
    b.classList.add(styles.gliding)
    window.clearTimeout(glideTimer)
    glideTimer = window.setTimeout(() => shell?.classList.remove(styles.gliding), GLIDE_MS)
  } else {
    b.classList.remove(styles.gliding)
  }
  place(owner)
  b.style.visibility = 'visible'
  if (was === 'hidden') listen(true)
  state = 'visible'

  if (calm) {
    dropGhost()
  } else if (was === 'hidden') {
    dropGhost()
    motion = b.animate(
      [
        { opacity: 0, transform: `${nudge(side)} scale(0.97)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: IN_MS, easing: EASE_OUT },
    )
  } else {
    // Elle était encore là : elle reprend sa pleine opacité là où elle en était.
    if (from && (from.opacity !== '1' || from.transform !== 'none')) {
      motion = b.animate([from, { opacity: 1, transform: 'none' }], { duration: IN_MS, easing: EASE_OUT })
    }
    // Même ancre (retour sur l'info qu'on quittait) : le contenu est le même, rien à enchaîner.
    if (!glide) dropGhost()
    if (ghost) {
      const g = ghost
      g.classList.add(styles.ghost)
      g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).onfinish =
        () => {
          g.remove()
          if (ghost === g) ghost = null
        }
      owner.slot.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 60, easing: 'ease-out', fill: 'backwards' })
    }
  }
  follow()
}

/** Une infobulle s'ouvre. */
export function showTip(owner: TipOwner) {
  const i = open.indexOf(owner)
  if (i >= 0) open.splice(i, 1)
  open.push(owner)
  present(owner)
}

/** Son ancre, son côté ou son contenu ont changé. */
export function updateTip(owner: TipOwner) {
  if (owner === shown && state === 'visible') place(owner)
  follow()
}

/**
 * Une infobulle se ferme : la bulle repart, ou rejoint celle qui était ouverte dessous. Le départ attend la fin de la
 * mise à jour React en cours : une autre infobulle qui s'ouvre dans la même mise à jour (ou la même, remontée par le
 * mode strict) reprend la bulle sans qu'elle ait bougé.
 */
export function hideTip(owner: TipOwner) {
  const i = open.indexOf(owner)
  if (i >= 0) open.splice(i, 1)
  if (owner !== shown) return
  closing = { owner, copy: copyOf(owner.slot) }
  queueMicrotask(() => {
    if (owner === shown && !open.includes(owner)) leave(owner)
    if (closing?.owner === owner) closing = null
  })
}

function leave(owner: TipOwner) {
  freeze(owner)
  shown = null
  const under = open[open.length - 1]
  if (under) {
    present(under)
    return
  }
  if (reduced() || !shell) {
    finishHide()
    return
  }
  state = 'leaving'
  cancelAnimationFrame(frame)
  const from = stopMotion()
  const out = shell.animate(
    [
      { opacity: from?.opacity ?? 1, transform: from?.transform ?? 'none' },
      { opacity: 0, transform: `${nudge(side)} scale(0.97)` },
    ],
    { duration: OUT_MS, easing: EASE_IN, fill: 'forwards' },
  )
  motion = out
  out.onfinish = () => {
    if (motion === out && state === 'leaving') finishHide()
  }
}
