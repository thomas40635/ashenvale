import type { HTMLAttributes, KeyboardEvent, ReactNode, Ref } from 'react'
import type { ArtKey, CardPalette, EnemyTier } from '../../game/types'
import { Illustration } from '../art'
import { PAINTED_ART } from '../art/paintedArt'
import { nameFactor, portraitSizeVars, splitName } from './portraitLook'
import type { PortraitSize } from './portraitLook'
import { UI_STAMP } from './UiDefs'
import { cx } from './util'
import type { CssVars } from './util'
import styles from './Portrait.module.css'

export type PortraitState = 'idle' | 'targetable' | 'targeted' | 'hit' | 'dead'

export interface PortraitProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  name: string
  art: ArtKey
  palette: CardPalette
  size?: PortraitSize
  state?: PortraitState
  /** Au-dessus de la carte (intention de l'ennemi). */
  top?: ReactNode
  /** Sous la carte (PV, armure, altérations). */
  bottom?: ReactNode
  /** Surimpressions posées sur la carte (chiffres de dégâts, effets). */
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
  /** Élément de la carte seule (sans intention ni PV) : point d'impact des effets. */
  cardRef?: Ref<HTMLDivElement>
  /** Nom accessible de la carte (défaut : name), ex. avec PV et intention. */
  label?: string
  /** Identifiant d'une description de la carte (panneau de statistiques du héros), posé sur la carte elle-même. */
  describedBy?: string
  /** Rang d'un ennemi, lu dans le contour : simple (commun, invocation, et les héros), travaillé (élite), épique (boss). */
  rank?: EnemyTier
}

/** Ornements du contour d'une élite (losanges) ou d'un boss (étoiles à pointe rouge), aux quatre coins du cadre. */
function RankCorners({ rank }: { rank: 'elite' | 'boss' }) {
  const shape =
    rank === 'elite' ? (
      <svg viewBox="-6 -6 12 12">
        <path d="M0 -5L5 0L0 5L-5 0Z" />
      </svg>
    ) : (
      <svg viewBox="-12 -12 24 24">
        <path d="M0 -11L2.6 -2.6L11 0L2.6 2.6L0 11L-2.6 2.6L-11 0L-2.6 -2.6Z" />
        <circle r="2.4" className={styles.markHeart} />
      </svg>
    )
  return (
    <>
      {[styles.tl, styles.tr, styles.bl, styles.br].map((corner) => (
        <span key={corner} className={cx(styles.mark, corner)}>
          {shape}
        </span>
      ))}
    </>
  )
}

/** Sceau d'un boss, à cheval sur le haut du cadre : l'œil rouge de la marque sur un disque d'encre. */
function BossSeal() {
  return (
    <span className={styles.seal} aria-hidden="true">
      <svg viewBox="-12 -12 24 24">
        <circle r="10.6" className={styles.sealDisc} />
        <path d="M-7 0Q0 -6.6 7 0Q0 6.6 -7 0Z" className={styles.sealEye} />
        <circle r="2.3" className={styles.sealPupil} />
      </svg>
    </span>
  )
}

/** Grande carte affiche d'un héros ou d'un ennemi : nom géant tamponné en bas, visuel peint ou créature qui déborde du cadre. */
export function Portrait({
  name,
  art,
  palette,
  size = 'md',
  state = 'idle',
  top,
  bottom,
  children,
  ref,
  cardRef,
  label,
  describedBy,
  rank,
  className,
  style,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  ...rest
}: PortraitProps) {
  const { text, segments } = splitName(name)
  // Visuel peint : l'image remplit le cadre, comme la carte source ; sinon le dessin à l'encre déborde du cadre.
  const picture = PAINTED_ART[art]?.card
  const ranked = rank === 'elite' || rank === 'boss' ? rank : null
  const isButton = onClick != null && role === undefined && state !== 'dead'
  const vars: CssVars = { ...portraitSizeVars(size), '--nf': nameFactor(segments), ...style }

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
      className={cx(styles.portrait, styles[palette], picture && styles.painted, ranked && styles[ranked], styles[state], className)}
      style={vars}
      data-state={state}
    >
      {top != null ? <div className={styles.top}>{top}</div> : null}
      <div
        ref={cardRef}
        className={styles.card}
        role={isButton ? 'button' : (role ?? 'group')}
        tabIndex={isButton ? (tabIndex ?? 0) : tabIndex}
        aria-label={label ?? name}
        aria-describedby={describedBy}
        aria-pressed={isButton ? state === 'targeted' : undefined}
        aria-disabled={state === 'dead' ? true : undefined}
        onClick={state === 'dead' ? undefined : onClick}
        onKeyDown={handleKey}
      >
        <div className={styles.shake}>
          <div className={styles.clip}>
            {picture ? (
              <img src={picture} alt="" className={styles.picture} draggable={false} decoding="async" />
            ) : (
              <span className={styles.dots} aria-hidden="true" />
            )}
            <span className={styles.frame} aria-hidden="true">
              {ranked ? <RankCorners rank={ranked} /> : null}
            </span>
            {picture ? null : (
              <div className={cx(styles.art, `tone-${palette}`)}>
                <Illustration art={art} tone={palette} className={styles.svg} />
              </div>
            )}
            {/* Boss : un reflet blanc traverse lentement la carte, fondu dans l'image */}
            {ranked === 'boss' ? <span className={styles.sheen} aria-hidden="true" /> : null}
          </div>
          {ranked === 'boss' ? <BossSeal /> : null}
          <span className={styles.name} lang="fr" aria-hidden="true" style={{ filter: `url(#${UI_STAMP})` }}>
            {text}
          </span>
          <span className={styles.flash} aria-hidden="true" />
          {/* Gain en combat (armure, Rage, soin) : bandes qui balaient la carte ou fond qui s'efface, joués par l'écran */}
          <span className={styles.pulse} data-pulse aria-hidden="true">
            <span className={styles.pulseBand} data-pulse-band />
            <span className={styles.pulseFill} data-pulse-fill />
          </span>
        </div>
        {children != null ? <div className={styles.overlay}>{children}</div> : null}
      </div>
      {bottom != null ? <div className={styles.bottom}>{bottom}</div> : null}
    </div>
  )
}
