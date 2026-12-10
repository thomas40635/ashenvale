import type { ReactNode } from 'react'
import { statusCap } from '../../game/engine/statuses'
import type { StatusId, Statuses } from '../../game/types'
import { KEYWORDS } from '../../game/keywords'
import { activeStatuses } from './combatLook'
import { EffectBadge } from './EffectBadge'
import type { BadgeForecast, EffectBadgeSize } from './EffectBadge'
import { STATUS_TONES, badgeOverflow } from './effectLook'
import { TipList, Tooltip } from './Tooltip'
import { cx } from './util'
import styles from './StatusRow.module.css'

export interface StatusRowProps {
  statuses: Statuses
  /** Taille des pastilles (défaut 'sm'). */
  size?: EffectBadgeSize
  /**
   * Pastilles posées en tête de rangée, avant les altérations, dans cet ordre (compteur du passif et Pouvoirs posés
   * du héros). Elles restent toujours visibles.
   */
  lead?: ReactNode | readonly ReactNode[]
  /**
   * Pastilles au plus dans la rangée, tête comprise. Au-delà, la dernière place montre « +N » : les altérations
   * qui n'ont pas de place, en infobulle. Défaut : aucune limite.
   */
  max?: number
  /** Rangée affichée même vide (elle garde alors sa place réservée). */
  keep?: boolean
  /** Nom accessible de la rangée (défaut « Altérations »). */
  label?: string
  /**
   * Aperçu de la carte ou du pouvoir survolé : valeur de chaque altération qui changera (0 : elle part). Une altération
   * à venir s'ajoute au bout de la rangée, sans déplacer les autres.
   */
  forecast?: Statuses
  className?: string
}

/** Nom d'une altération et ses cumuls (« Saignement 3 ») ; une altération d'un seul cumul (Écho) : son nom seul. */
function statusTitle(id: StatusId, stacks: number): string {
  return statusCap(id) <= 1 ? KEYWORDS[id].name : `${KEYWORDS[id].name} ${stacks}`
}

/** Sens de l'aperçu d'une altération : de `stacks` maintenant à `next` après le geste (absent : inchangée). */
function badgeTrend(stacks: number, next: number | undefined): BadgeForecast | undefined {
  if (next === undefined || next === stacks) return undefined
  if (stacks <= 0) return 'new'
  if (next <= 0) return 'gone'
  return next > stacks ? 'up' : 'down'
}

/**
 * Une altération en pastille ronde : icône, cumuls centrés dessous (sauf à un seul cumul), nom et définition en
 * infobulle. `next` : cumuls après le geste prévu (aperçu), montrés à la place des cumuls actuels.
 */
export function StatusBadge({ id, stacks, next, size = 'sm' }: { id: StatusId; stacks: number; next?: number; size?: EffectBadgeSize }) {
  const trend = badgeTrend(stacks, next)
  const shown = trend && trend !== 'gone' ? (next ?? stacks) : stacks
  return (
    <EffectBadge
      glyph={id}
      tone={STATUS_TONES[id]}
      value={statusCap(id) <= 1 ? undefined : shown}
      title={statusTitle(id, shown)}
      text={KEYWORDS[id].text}
      size={size}
      forecast={trend}
      focusable
    />
  )
}

/** « +N » : les altérations sans place dans la rangée, chacune avec ses cumuls et sa définition en infobulle. */
function MoreBadge({ hidden, size }: { hidden: readonly { id: StatusId; stacks: number; next?: number }[]; size: EffectBadgeSize }) {
  const items = hidden.map(({ id, stacks, next }) => ({ title: statusTitle(id, next ? next : stacks), text: KEYWORDS[id].text }))
  return (
    <Tooltip focusable content={<TipList items={items} />} className={styles.moreAnchor}>
      <span
        className={cx(styles.more, styles[size])}
        role="img"
        aria-label={`Autres altérations : ${items.map((it) => it.title).join(', ')}`}
        data-more={hidden.length}
      >
        +{hidden.length}
      </span>
    </Tooltip>
  )
}

/**
 * Pastilles d'altérations avec leurs cumuls, dans l'ordre canonique, après les pastilles de tête ; rien sans
 * altération ni tête (sauf `keep`). Avec `max`, la rangée ne s'allonge jamais au-delà : « +N » regroupe le reste.
 */
export function StatusRow({ statuses, size = 'sm', lead, max, keep = false, label = 'Altérations', forecast, className }: StatusRowProps) {
  const now = activeStatuses(statuses)
  const added = forecast ? activeStatuses(forecast).filter(({ id }) => !((statuses[id] ?? 0) > 0)) : []
  const list: { id: StatusId; stacks: number; next?: number }[] = [
    ...now.map((s) => (forecast?.[s.id] === undefined ? s : { ...s, next: forecast[s.id] })),
    ...added.map(({ id, stacks }) => ({ id, stacks: 0, next: stacks })),
  ]
  const leads = lead == null ? [] : Array.isArray(lead) ? lead : [lead]
  if (list.length === 0 && leads.length === 0 && !keep) return null
  const { shown, hidden } = badgeOverflow(list, max === undefined ? Infinity : max - leads.length)
  return (
    <ul className={cx(styles.row, className)} aria-label={label}>
      {leads.map((node, i) => (
        <li key={`lead-${i}`} className={styles.item}>
          {node}
        </li>
      ))}
      {shown.map(({ id, stacks, next }) => (
        <li key={id} className={styles.item}>
          <StatusBadge id={id} stacks={stacks} next={next} size={size} />
        </li>
      ))}
      {hidden.length > 0 ? (
        <li className={styles.item}>
          <MoreBadge hidden={hidden} size={size} />
        </li>
      ) : null}
    </ul>
  )
}
