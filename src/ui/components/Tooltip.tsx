import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useEscape } from '../overlays/escape'
import { cx, keepUnits } from './util'
import styles from './Tooltip.module.css'
import { hideTip, showTip, tipDelay, updateTip } from './tipLayer'
import type { TipOwner, TipPlacement } from './tipLayer'

export interface TooltipProps {
  /** Contenu de l'infobulle. Rien n'est affiché s'il est vide. */
  content: ReactNode
  children: ReactNode
  placement?: TipPlacement
  /**
   * L'ancre prend elle-même le focus clavier (icône, chiffre, mot-clé).
   * À laisser à false quand l'enfant est déjà focalisable (bouton).
   */
  focusable?: boolean
  /** Délai d'apparition au survol, en ms. */
  delay?: number
  className?: string
  /** Bulle coupée : elle ne s'arme pas au survol et se referme si elle était ouverte. */
  disabled?: boolean
  /**
   * Échap ferme la bulle et la couche du dessous dans le même appui (fenêtre qui se ferme d'un Échap, comme l'écran de
   * l'arbre). Sans lui, une bulle ouverte au clavier se ferme d'abord, seule.
   */
  passEscape?: boolean
}

export type { TipPlacement } from './tipLayer'

const isEmpty = (content: ReactNode) => content == null || content === false || content === ''

export interface TipBubbleProps {
  /** Élément auprès duquel la bulle se pose. */
  anchor: HTMLElement | null
  id: string
  placement?: TipPlacement
  /** L'ancre bouge (carte qui se soulève) : la bulle la suit à chaque image. */
  track?: boolean
  children: ReactNode
}

const anchorKeys = new WeakMap<HTMLElement, number>()
let lastAnchorKey = 0
const keyOf = (el: HTMLElement | null) => {
  if (!el) return 0
  let k = anchorKeys.get(el)
  if (k == null) {
    k = ++lastAnchorKey
    anchorKeys.set(el, k)
  }
  return k
}

/**
 * Infobulle posée près de son ancre. Toutes les infobulles partagent une seule bulle, rendue dans document.body (jamais
 * rognée par une carte) : passer d'une info à l'autre la fait glisser de l'une à l'autre au lieu de fermer puis rouvrir.
 * Une nouvelle ancre (arbre parcouru au clavier) compte comme une autre infobulle.
 */
export function TipBubble(props: TipBubbleProps) {
  return <Bubble key={keyOf(props.anchor)} {...props} />
}

function Bubble({ anchor, id, placement = 'top', track = false, children }: TipBubbleProps) {
  // Le contenu est rendu par React dans ce conteneur, que la bulle partagée accueille.
  const [slot] = useState(() => {
    if (typeof document === 'undefined') return null
    const el = document.createElement('div')
    el.className = styles.slot
    el.setAttribute('role', 'tooltip')
    return el
  })
  // Une identité par bulle, gardée quand le mode strict démonte et remonte les effets.
  const [owner] = useState<TipOwner | null>(() => (slot ? { slot, anchor, placement, track } : null))

  useLayoutEffect(() => {
    if (!owner) return
    owner.slot.id = id
    showTip(owner)
    return () => hideTip(owner)
    // Seulement à l'ouverture et à la fermeture ; les changements passent par updateTip.
  }, [owner])

  useLayoutEffect(() => {
    if (!owner) return
    owner.slot.id = id
    owner.anchor = anchor
    owner.placement = placement
    owner.track = track
    updateTip(owner)
  }, [owner, id, anchor, placement, track, children])

  if (!slot) return null
  return createPortal(children, slot)
}

/** Infobulle au survol et au focus. Échap la ferme (avant la couche du dessous : visionneuse, combat). */
export function Tooltip({
  content,
  children,
  placement = 'top',
  focusable = false,
  delay = 120,
  className,
  disabled,
  passEscape = false,
}: TooltipProps) {
  const id = useId()
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [byFocus, setByFocus] = useState(false)
  const active = open && !disabled && !isEmpty(content)

  const show = useCallback(
    (wait: number) => {
      window.clearTimeout(timer.current)
      if (disabled) return
      if (wait <= 0) setOpen(true)
      else timer.current = window.setTimeout(() => setOpen(true), wait)
    },
    [disabled],
  )
  const hide = useCallback(() => {
    window.clearTimeout(timer.current)
    setOpen(false)
    setByFocus(false)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])
  // Coupée pendant qu'elle était armée (ciblage, mort) : elle se referme et ne revient pas d'elle-même ensuite.
  const [wasDisabled, setWasDisabled] = useState(disabled)
  if (disabled !== wasDisabled) {
    setWasDisabled(disabled)
    if (disabled) {
      setOpen(false)
      setByFocus(false)
    }
  }
  useEffect(() => {
    if (disabled) window.clearTimeout(timer.current)
  }, [disabled])
  // Ouverte au clavier : Échap la ferme d'abord, la couche du dessous ne reçoit que l'appui suivant (sauf passEscape).
  useEscape(hide, active && byFocus && !passEscape)

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      if (!passEscape) e.stopPropagation()
      hide()
    }
  }

  return (
    <span
      ref={setAnchor}
      className={cx(styles.anchor, focusable && styles.focusable, className)}
      tabIndex={focusable ? 0 : undefined}
      aria-describedby={active ? id : undefined}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') show(tipDelay(delay))
      }}
      onPointerLeave={hide}
      onPointerDown={(e) => {
        // À la souris, un clic referme la bulle (elle ne reste pas sur ce que le clic fait apparaître).
        if (e.pointerType !== 'touch') hide()
        else if (open) hide()
        else show(0)
      }}
      onFocus={() => {
        setByFocus(true)
        show(0)
      }}
      onBlur={hide}
      onKeyDown={onKeyDown}
    >
      {children}
      {active ? (
        <TipBubble anchor={anchor} id={id} placement={placement}>
          {content}
        </TipBubble>
      ) : null}
    </span>
  )
}

/** Contenu type d'une infobulle : un titre en capitales et une définition courte. */
export function TipBody({ title, children }: { title?: ReactNode; children?: ReactNode }) {
  return (
    <>
      {title != null ? <span className={styles.title}>{title}</span> : null}
      {children != null ? <span className={styles.body}>{typeof children === 'string' ? keepUnits(children) : children}</span> : null}
    </>
  )
}

/** Plusieurs définitions dans une même bulle (mots-clés d'une carte), chacune titre et texte. */
export function TipList({ items }: { items: { title: ReactNode; text: ReactNode }[] }) {
  return (
    <>
      {items.map((it, i) => (
        <span key={i} className={styles.item}>
          <TipBody title={it.title}>{it.text}</TipBody>
        </span>
      ))}
    </>
  )
}
