import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode, Ref } from 'react'
import type { ArtKey, TextLine } from '../../game/types'
import { Illustration } from '../art'
import type { ArtTone } from '../art'
import { PAINTED_ART } from '../art/paintedArt'
import { Icon } from '../icons/Icon'
import type { IconName } from '../icons/Icon'
import { cardSizeVars } from './cardLook'
import { CardText } from './CardText'
import { powerDelayText, powerRefill } from './powerLook'
import type { PowerButtonState } from './powerLook'
import { TipBody, TipBubble } from './Tooltip'
import { tipDelay } from './tipLayer'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './PowerButton.module.css'

export interface PowerButtonProps {
  /** Glyphe du pouvoir (powerIcon), dans le cadre quand il n'a pas d'illustration. Sans effet si verrouillé. */
  glyph: IconName
  /** Illustration de la carte (powerArt), dans le cadre à la place du glyphe. */
  art?: ArtKey
  /** Ton de l'illustration : celui du héros. Défaut : sombre. */
  tone?: ArtTone
  state: PowerButtonState
  /** Coût en mana : un losange par point sous le nom, rien pour un pouvoir gratuit. */
  cost: number
  /** Losanges pleins : le mana suffit. */
  affordable: boolean
  /** Tours restants pendant le délai : grand chiffre au centre de la carte. */
  wait?: number
  /** Délai complet, en tours : une graduation par tour, la crème remonte d'un cran à chaque tour. */
  cooldown?: number
  /** Nom imprimé en haut de la carte (« Charge+ »). */
  name?: string
  /** Ciblage en cours depuis ce bouton : liseré blanc, carte soulevée. */
  armed?: boolean
  /** Contenu de l'infobulle (PowerTip). */
  tip?: ReactNode
  /** Nom accessible (nom, état ; le texte de l'effet est dans l'infobulle). */
  label: string
  /** Raccourci clavier (« A », « Z »), exposé par aria-keyshortcuts. */
  shortcut?: string
  /** Largeur de la carte en px. Défaut : le jeton --power-card-w. */
  width?: number
  /** Clic, ou Entrée / Espace sur le bouton focalisé (keyboard). */
  onActivate?: (keyboard: boolean) => void
  /** Survol ou focus : aperçu du mana dépensé (comme une carte), ou fin de l'aperçu. */
  onPreview?: (on: boolean) => void
  className?: string
}

/** Délai d'apparition de l'infobulle au survol, en ms (celui des infobulles). */
const HOVER_DELAY = 120

/**
 * Infobulle du bouton, posée à sa droite : au survol (après un court délai) et au focus clavier. Sa propre bulle
 * plutôt qu'un Tooltip : en ciblage, Échap revient à la table (il annule la visée) au lieu de fermer la bulle.
 */
function useTip(armed: boolean) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const hide = () => {
    window.clearTimeout(timer.current)
    setOpen(false)
  }
  return {
    open,
    anchor,
    setAnchor,
    handlers: {
      onPointerEnter: (e: { pointerType: string }) => {
        if (e.pointerType === 'touch') return
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setOpen(true), tipDelay(HOVER_DELAY))
      },
      onPointerLeave: hide,
      onFocus: (e: { currentTarget: Element }) => {
        // Seulement au clavier : un clic ne laisse pas la bulle ouverte une fois le pointeur parti.
        if (e.currentTarget.matches(':focus-visible')) setOpen(true)
      },
      onBlur: hide,
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || !open || armed) return
        e.preventDefault()
        e.stopPropagation()
        hide()
      },
    },
  }
}

function Diamond({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 10 14" className={cx(styles.diamond, filled && styles.filled)} aria-hidden="true" focusable="false">
      <path d="M5 1.2 L8.8 7 L5 12.8 L1.2 7 Z" />
    </svg>
  )
}

/**
 * Le délai vient de se terminer (la carte repasse de l'encre à la crème) : `tick` change à chaque retour, à utiliser
 * comme key pour rejouer l'éclat.
 */
function useReadyFlash(cooling: boolean): number {
  const [prev, setPrev] = useState(cooling)
  const [tick, setTick] = useState(0)
  if (cooling !== prev) {
    setPrev(cooling)
    if (!cooling) setTick((t) => t + 1)
  }
  return tick
}

interface PrintProps {
  name?: string
  glyph: IconName
  art?: ArtKey
  tone: ArtTone
  diamonds: number
  affordable: boolean
  /** Posé dans le cadre, avec le glyphe (recharge, graduations, tours restants). */
  children?: ReactNode
}

/** Face imprimée de la carte : nom, losanges du coût, glyphe dans son cadre. */
function Print({ name, glyph, art, tone, diamonds, affordable, children }: PrintProps) {
  return (
    <>
      {name ? <span className={styles.title}>{name}</span> : null}
      <span className={styles.cost}>
        {Array.from({ length: diamonds }, (_, i) => (
          <Diamond key={i} filled={affordable} />
        ))}
      </span>
      <span className={cx(styles.frame, art && styles.artFrame, art && `tone-${tone}`)}>
        {art ? (
          <Illustration art={art} tone={tone} className={cx(styles.art, PAINTED_ART[art] && styles.paintedArt)} />
        ) : (
          <Icon name={glyph} className={styles.glyph} />
        )}
        {children}
      </span>
    </>
  )
}

/**
 * Bouton d'un pouvoir du héros : une carte imprimée, comme celles de la main. Prêt : crème, nom, coût en losanges
 * (pleins si payable), son illustration dans le cadre, au ton du héros (sans illustration : le glyphe sur l'encre). Bloqué (mana, aucune prise) : éteint comme une carte injouable.
 * Utilisé : l'encre recouvre la carte du haut vers le bas, imprimée en sombre (nom et glyphe gris, sans coût), et le
 * grand chiffre dit les tours restants ; à chaque tour, la crème remonte d'un cran dans le cadre (une graduation par
 * tour sur ses bords) ; au retour, l'encre se retire vers le haut, la carte rebondit, un reflet la traverse et un
 * anneau cyan s'ouvre (rien de cela en animations réduites). Emplacement verrouillé : une carte en pointillé. Effet et délai en infobulle, à droite.
 */
export function PowerButton({
  glyph,
  art,
  tone = 'sombre',
  state,
  cost,
  affordable,
  wait = 0,
  cooldown = 0,
  name,
  armed = false,
  tip,
  label,
  shortcut,
  width,
  onActivate,
  onPreview,
  className,
}: PowerButtonProps) {
  const flash = useReadyFlash(state === 'cooldown')
  const tipId = useId()
  const bubble = useTip(armed)
  const size: CssVars | undefined = width ? cardSizeVars(width) : undefined
  const shown = bubble.open && tip != null ? (
    <TipBubble anchor={bubble.anchor} id={tipId} placement="right">
      {tip}
    </TipBubble>
  ) : null
  const describedBy = shown ? tipId : undefined
  if (state === 'locked') {
    return (
      <span className={cx(styles.anchor, className)}>
        <span
          ref={bubble.setAnchor}
          className={styles.locked}
          style={size}
          role="img"
          tabIndex={0}
          aria-label={label}
          aria-describedby={describedBy}
          data-power-state="locked"
          {...bubble.handlers}
        />
        {shown}
      </span>
    )
  }
  const diamonds = Math.max(0, Math.min(3, Math.floor(cost)))
  const cooling = state === 'cooldown'
  const vars: CssVars = { ...size, '--fill': powerRefill(state, wait, cooldown), '--n': Math.max(1, cooldown) }
  const ref: Ref<HTMLButtonElement> = bubble.setAnchor
  return (
    <span className={cx(styles.anchor, className)}>
      <button
        ref={ref}
        type="button"
        className={cx(styles.button, styles[state], armed && styles.armed)}
        style={vars}
        aria-label={label}
        aria-describedby={describedBy}
        aria-keyshortcuts={shortcut}
        aria-disabled={state !== 'ready' || undefined}
        aria-pressed={armed}
        data-power-state={state}
        onClick={(e) => onActivate?.(e.detail === 0)}
        onPointerEnter={(e) => {
          bubble.handlers.onPointerEnter(e)
          if (e.pointerType !== 'touch') onPreview?.(true)
        }}
        onPointerLeave={() => {
          bubble.handlers.onPointerLeave()
          onPreview?.(false)
        }}
        onPointerDown={(e) => {
          // À la souris, un clic referme la bulle (elle ne reste pas sur ce que le clic fait apparaître).
          if (e.pointerType !== 'touch') bubble.handlers.onPointerLeave()
        }}
        onFocus={(e) => {
          bubble.handlers.onFocus(e)
          onPreview?.(true)
        }}
        onBlur={() => {
          bubble.handlers.onBlur()
          onPreview?.(false)
        }}
        onKeyDown={bubble.handlers.onKeyDown}
      >
        {/* Au retour (flash), la carte rebondit : deux animations identiques, alternées à chaque retour pour la rejouer. */}
        <span className={cx(styles.card, flash > 0 && (flash % 2 ? styles.bounceA : styles.bounceB))} aria-hidden="true">
          <span className={styles.face}>
            <Print name={name} glyph={glyph} art={art} tone={tone} diamonds={cooling ? 0 : diamonds} affordable={affordable} />
          </span>
          {/* La même carte imprimée en sombre (illustration au ton sombre, quel que soit le héros ; sans coût : il ne
              compte qu'une fois prêt), qui recouvre la crème pendant le délai ; dans son cadre, la crème qui remonte,
              les graduations et les tours restants. */}
          <span className={cx(styles.face, styles.ink)}>
            <Print name={name} glyph={glyph} art={art} tone="sombre" diamonds={0} affordable={false}>
              {cooling ? (
                <>
                  <span className={styles.refill} />
                  <span className={styles.ticks} />
                  <span className={styles.wait}>{Math.max(1, wait)}</span>
                </>
              ) : null}
            </Print>
          </span>
          {flash > 0 ? <span key={flash} className={styles.shine} /> : null}
        </span>
        {flash > 0 ? <span key={flash} className={styles.flash} aria-hidden="true" /> : null}
      </button>
      {shown}
    </span>
  )
}

/** Texte d'un pouvoir dans une infobulle d'encre : mots-clés sans soulignement (la bulle ne se survole pas). */
function plainKeywords(lines: TextLine[]): TextLine[] {
  return lines.map((line) => line.map((p) => (p.tone === 'kw' ? { t: p.t } : p)))
}

export interface PowerTipProps {
  name: string
  /** Texte généré (describePower), valeurs effectives en combat. */
  lines: TextLine[]
  /** Délai effectif en tours. */
  delay: number
  /** Raccourci clavier. */
  shortcut?: string
  /** Pourquoi il ne sert pas maintenant (« Aucun effet », « Pas assez de mana »). */
  note?: string
}

/** Infobulle d'un pouvoir : nom en capitales, effet (valeurs effectives), délai et raccourci, motif d'un blocage. */
export function PowerTip({ name, lines, delay, shortcut, note }: PowerTipProps) {
  const foot = shortcut ? `${powerDelayText(delay)} · touche ${shortcut}` : powerDelayText(delay)
  return (
    <TipBody title={name}>
      <span className={styles.tipText}>
        <CardText lines={plainKeywords(lines)} focusableKeywords={false} />
      </span>
      <span className={styles.tipFoot}>{foot}</span>
      {note ? <span className={styles.tipNote}>{note}</span> : null}
    </TipBody>
  )
}
