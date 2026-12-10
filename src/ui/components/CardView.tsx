import { useId, useRef, useState } from 'react'
import type { FocusEvent, HTMLAttributes, KeyboardEvent, Ref } from 'react'
import { KEYWORDS } from '../../game/keywords'
import type { ResolvedCard, TextLine } from '../../game/types'
import { Illustration } from '../art'
import { PAINTED_ART } from '../art/paintedArt'
import { Icon } from '../icons/Icon'
import { CardText } from './CardText'
import {
  artTone,
  cardKeywords,
  cardKind,
  cardLabel,
  cardSizeVars,
  cardSurface,
  cardTitle,
  costGlyphs,
  showsElementGlyph,
  titleScale,
} from './cardLook'
import type { CardSize } from './cardLook'
import { ELEMENT_LABELS } from './labels'
import { TipBubble, TipList, Tooltip } from './Tooltip'
import { useCardTilt } from './useCardTilt'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './CardView.module.css'

export interface CardViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  card: ResolvedCard
  /** Texte généré (describeCard). */
  text: TextLine[]
  /** Coût effectif. */
  cost: number
  /** 'up' : coût augmenté par le contexte, 'down' : réduit. */
  costTone?: 'up' | 'down'
  /** Losanges pleins si la carte est payable. Défaut : losanges au trait. */
  affordable?: boolean
  size?: CardSize
  selected?: boolean
  /** Injouable (mana, cible, carte injouable) : carte éteinte. */
  dimmed?: boolean
  /** Survol : soulèvement, inclinaison qui suit le pointeur, ombre qui s'allonge. */
  interactive?: boolean
  /**
   * Coup de chance (carte piochée en plus, 4e carte proposée, bonne affaire) : un trèfle dans le coin de
   * l'illustration, et un bref éclat cyan quand la carte apparaît (aucun en animations réduites).
   */
  lucky?: boolean
  /** Infobulle du trèfle, ce que le coup de chance a donné (LUCKY_TIPS). Défaut : « Coup de chance ». */
  luckyTip?: string
  ref?: Ref<HTMLDivElement>
}

function Diamond({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 10 14" className={cx(styles.diamond, filled && styles.filled)} aria-hidden="true" focusable="false">
      <path d="M5 1.2 L8.8 7 L5 12.8 L1.2 7 Z" />
    </svg>
  )
}

/** Infobulle du trèfle quand l'appelant ne dit pas ce que le coup de chance a donné. */
const LUCKY_TIP = 'Coup de chance'

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
/** Phrase terminée par un point, une seule fois (les définitions des mots-clés en ont déjà un). */
const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`)

export function CardView({
  card,
  text,
  cost,
  costTone,
  affordable = false,
  size = 'md',
  selected = false,
  dimmed = false,
  interactive = false,
  lucky = false,
  luckyTip = LUCKY_TIP,
  ref,
  className,
  style,
  onClick,
  onKeyDown,
  onPointerMove,
  onPointerLeave,
  onFocus,
  onBlur,
  role,
  tabIndex,
  'aria-describedby': describedBy,
  ...rest
}: CardViewProps) {
  const surface = cardSurface(card)
  const tone = artTone(card)
  const picture = PAINTED_ART[card.art]?.card
  const title = cardTitle(card)
  const glyphs = costGlyphs(cost)
  const isButton = onClick != null && role === undefined
  const tilts = interactive && !dimmed
  // Carte bouton : ses mots-clés ne prennent pas le focus ; leurs définitions s'affichent quand la carte l'a (clavier).
  const keywords = isButton ? cardKeywords(text) : []
  const descId = useId()
  const [focusAnchor, setFocusAnchor] = useState<HTMLElement | null>(null)
  // La bulle se pose au-dessus du texte, sur l'illustration de la carte : jamais sur ce qui est au-dessus de la carte
  // (ennemis et leurs jauges au-dessus de la main, barre d'XP au-dessus des récompenses).
  const textBlock = useRef<HTMLDivElement>(null)

  const tilt = useCardTilt(tilts, onPointerMove, onPointerLeave)

  const handleFocus = (e: FocusEvent<HTMLDivElement>) => {
    onFocus?.(e)
    const el = e.currentTarget
    if (e.target === el && keywords.length > 0 && el.matches(':focus-visible')) setFocusAnchor(textBlock.current ?? el)
  }

  const handleBlur = (e: FocusEvent<HTMLDivElement>) => {
    onBlur?.(e)
    setFocusAnchor(null)
  }

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e)
    if (!isButton || e.defaultPrevented) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      e.currentTarget.click()
    }
  }

  const vars: CssVars = { ...cardSizeVars(size), '--ts': titleScale(title), ...style }

  return (
    <div
      {...rest}
      ref={ref}
      role={isButton ? 'button' : role}
      tabIndex={isButton ? (tabIndex ?? 0) : tabIndex}
      aria-pressed={isButton ? selected : undefined}
      aria-disabled={isButton && dimmed ? true : undefined}
      aria-label={isButton ? `${cardLabel(card, title, cost, text)}${lucky ? `, ${lowerFirst(luckyTip)}` : ''}` : undefined}
      aria-describedby={[describedBy, keywords.length > 0 ? descId : null].filter(Boolean).join(' ') || undefined}
      lang="fr"
      className={cx(
        styles.card,
        styles[surface],
        card.rarity === 'legendaire' && styles.legendary,
        card.rarity === 'rare' && styles.rare,
        interactive && styles.interactive,
        selected && styles.selected,
        dimmed && styles.dimmed,
        lucky && styles.lucky,
        className,
      )}
      style={vars}
      data-card-type={card.type}
      data-rarity={card.rarity}
      data-lucky={lucky || undefined}
      onClick={onClick}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKey}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
    >
      <div className={styles.face}>
        {card.rarity === 'legendaire' ? <span className={styles.dots} aria-hidden="true" /> : null}

        <div className={styles.head}>
          <Tooltip content={cardKind(card)} delay={400} className={styles.titleAnchor}>
            <span className={styles.title}>
              {title}
              {card.upgraded ? <span className={styles.plus}>+</span> : null}
            </span>
          </Tooltip>
          {showsElementGlyph(card) ? (
            <Tooltip content={ELEMENT_LABELS[card.element]} className={styles.glyphAnchor}>
              <span className={cx(styles.glyph, styles[`el-${card.element}`])}>
                <Icon name={`element-${card.element}`} label={ELEMENT_LABELS[card.element]} />
              </span>
            </Tooltip>
          ) : null}
        </div>
        {card.upgraded ? <span className={styles.rule} aria-hidden="true" /> : null}

        <div
          className={cx(styles.cost, costTone === 'up' && styles.costUp, costTone === 'down' && styles.costDown)}
          aria-hidden="true"
        >
          {Array.from({ length: glyphs.diamonds }, (_, i) => (
            <Diamond key={i} filled={affordable} />
          ))}
          {glyphs.label ? <span className={styles.costNum}>{glyphs.label}</span> : null}
        </div>
        <span className="sr-only">{cost === 0 ? 'Gratuite' : `${cost} mana`}</span>

        <div className={cx(styles.frame, picture && styles.paintedFrame, `tone-${tone}`)}>
          {picture ? (
            <img src={picture} alt="" className={styles.painted} draggable={false} />
          ) : (
            <Illustration art={card.art} tone={tone} className={styles.art} />
          )}
          {lucky ? (
            <Tooltip content={luckyTip} className={styles.cloverAnchor}>
              <span className={styles.clover} aria-hidden="true">
                <Icon name="effect-chance" />
              </span>
            </Tooltip>
          ) : null}
        </div>

        <div ref={textBlock} className={styles.text}>
          <CardText lines={text} focusableKeywords={!isButton} />
        </div>
        {keywords.length > 0 ? (
          <span id={descId} className="sr-only">
            {keywords.map((k) => sentence(`${KEYWORDS[k].name} : ${KEYWORDS[k].text}`)).join(' ')}
          </span>
        ) : null}

        <span className={styles.gloss} aria-hidden="true" />
        {card.rarity === 'legendaire' ? <span className={styles.accentBorder} aria-hidden="true" /> : null}
      </div>
      {focusAnchor ? (
        <TipBubble anchor={focusAnchor} id={`${descId}-tip`} track>
          <TipList items={keywords.map((k) => ({ title: KEYWORDS[k].name, text: KEYWORDS[k].text }))} />
        </TipBubble>
      ) : null}
    </div>
  )
}
