import { useId, useMemo, useRef, useState } from 'react'
import type { FocusEvent, HTMLAttributes, KeyboardEvent, Ref } from 'react'
import { getContent } from '../../game/content'
import { KEYWORDS } from '../../game/keywords'
import { Illustration } from '../art'
import { CardText } from './CardText'
import { cardKeywords, cardSizeVars } from './cardLook'
import type { CardSize } from './cardLook'
import { relicKind, relicLabel, relicLines, relicSurface, relicTitleScale } from './relicLook'
import { TipBubble, TipList, Tooltip } from './Tooltip'
import { useCardTilt } from './useCardTilt'
import { cx } from './util'
import type { CssVars } from './util'
import card from './CardView.module.css'
import styles from './RelicCard.module.css'

export interface RelicCardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  relicId: string
  /** Côté du carré : 'sm', 'md', 'lg' (largeurs des cartes jouables) ou en px. */
  size?: CardSize
  /** Survol : soulèvement, inclinaison qui suit le pointeur, reflet. */
  interactive?: boolean
  /** Hors de portée (or insuffisant) : carte éteinte. */
  dimmed?: boolean
  ref?: Ref<HTMLDivElement>
}

const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`)

/**
 * Relique hors combat : une carte imprimée comme les cartes jouables (papier, cadre d'illustration, texte d'effet avec
 * icône et mots-clés), mais CARRÉE et sans coût, pour ne jamais la confondre avec une carte à jouer. Crème, liseré de
 * trame autour de l'illustration pour une rare, cyan à bordure d'accent pour une relique de boss. En combat, les
 * reliques restent de petites pastilles rondes.
 */
export function RelicCard({
  relicId,
  size = 'md',
  interactive = false,
  dimmed = false,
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
}: RelicCardProps) {
  const relic = getContent().relics[relicId]
  const lines = useMemo(() => (relic ? relicLines(relic) : []), [relic])
  const isButton = onClick != null && role === undefined
  const tilt = useCardTilt(interactive && !dimmed, onPointerMove, onPointerLeave)
  // Carte bouton : ses mots-clés ne prennent pas le focus ; leurs définitions s'affichent quand elle l'a (clavier).
  const keywords = isButton ? cardKeywords(lines) : []
  const descId = useId()
  const [focusAnchor, setFocusAnchor] = useState<HTMLElement | null>(null)
  const textBlock = useRef<HTMLDivElement>(null)
  if (!relic) return null

  const surface = relicSurface(relic)
  const boss = relic.rarity === 'boss'
  const vars: CssVars = { ...cardSizeVars(size), '--ts': relicTitleScale(relic.name), ...style }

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

  return (
    <div
      {...rest}
      ref={ref}
      role={isButton ? 'button' : role}
      tabIndex={isButton ? (tabIndex ?? 0) : tabIndex}
      aria-disabled={isButton && dimmed ? true : undefined}
      aria-label={isButton ? relicLabel(relic) : undefined}
      aria-describedby={[describedBy, keywords.length > 0 ? descId : null].filter(Boolean).join(' ') || undefined}
      lang="fr"
      className={cx(
        card.card,
        card[surface],
        styles.relic,
        relic.rarity === 'rare' && card.rare,
        interactive && card.interactive,
        dimmed && card.dimmed,
        className,
      )}
      style={vars}
      data-relic={relic.id}
      data-rarity={relic.rarity}
      onClick={onClick}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKey}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
    >
      <div className={card.face}>
        {boss ? <span className={card.dots} aria-hidden="true" /> : null}

        <div className={cx(card.head, styles.head)}>
          <Tooltip content={relicKind(relic)} delay={400} className={card.titleAnchor}>
            <span className={card.title}>{relic.name}</span>
          </Tooltip>
        </div>

        <div className={cx(card.frame, styles.frame, `tone-${surface}`)}>
          <Illustration art={relic.art} tone={surface} className={card.art} />
        </div>

        <div ref={textBlock} className={cx(card.text, styles.text)}>
          <CardText lines={lines} focusableKeywords={!isButton} />
        </div>
        {keywords.length > 0 ? (
          <span id={descId} className="sr-only">
            {keywords.map((k) => sentence(`${KEYWORDS[k].name} : ${KEYWORDS[k].text}`)).join(' ')}
          </span>
        ) : null}

        <span className={card.gloss} aria-hidden="true" />
        {boss ? <span className={card.accentBorder} aria-hidden="true" /> : null}
      </div>
      {focusAnchor ? (
        <TipBubble anchor={focusAnchor} id={`${descId}-tip`} track>
          <TipList items={keywords.map((k) => ({ title: KEYWORDS[k].name, text: KEYWORDS[k].text }))} />
        </TipBubble>
      ) : null}
    </div>
  )
}
