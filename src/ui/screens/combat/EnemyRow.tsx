// Ennemis en ligne : intention au-dessus, PV / armure / altérations dessous ; légère perspective vers le centre. En
// arrivant dans le lieu, ceux qui sont là viennent de loin vers nous (arrival.ts).
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { getContent } from '../../../game/content'
import type { EnemyState, IntentPreview } from '../../../game/types'
import { Icon } from '../../icons/Icon'
import { IntentChip, Portrait, Vitals, cx, intentDetails } from '../../components'
import type { PortraitState, VitalsForecast } from '../../components'
import { arrivalKeyframes } from './arrival'
import type { Binder } from './dom'
import type { EnemySlot } from './layout'
import { EASE_OUT, scaled } from './timeline'
import type { Pace, Tempo } from './timeline'
import styles from './CombatScreen.module.css'

export interface EnemyView {
  enemy: EnemyState
  slot: EnemySlot
  preview: IntentPreview | null
  dying: boolean
  struck: boolean
  acting: boolean
  /** Aperçu de la carte ou du pouvoir survolé sur cet ennemi (forecast.ts) : jauges, crâne si le coup le tue. */
  forecast?: VitalsForecast | null
}

export interface EnemyRowProps {
  enemies: EnemyView[]
  targeting: boolean
  /** Ennemis visables en ciblage (un pouvoir ne vise que ceux où il sert). Absent : tous les vivants. */
  targetable?: readonly string[]
  aim: string | null
  tempo: Tempo
  pace: Pace
  bind: Binder
  onPick: (uid: string) => void
  onHover: (uid: string | null) => void
  /** Arrivée dans le lieu en cours : durée du trajet des ennemis, en secondes ; null une fois arrivé (invocations). */
  arrival?: number | null
}

const TIER_LABELS: Record<EnemyState['tier'], string | null> = { commun: null, elite: 'Élite', boss: 'Boss', invocation: 'Invocation' }

function portraitState(v: EnemyView, targeting: boolean, aim: string | null): PortraitState {
  if (v.dying || !v.enemy.alive) return 'dead'
  if (v.struck) return 'hit'
  if (targeting && aim === v.enemy.uid) return 'targeted'
  if (targeting) return 'targetable'
  return 'idle'
}

/** Nom affiché à l'oreille : rang parmi les homonymes (« Squelette 2 »). */
function spokenName(e: EnemyState, all: readonly EnemyView[]): string {
  const same = all.filter((v) => v.enemy.name === e.name)
  return same.length > 1 ? `${e.name} ${same.findIndex((v) => v.enemy.uid === e.uid) + 1}` : e.name
}

/** Nom accessible : nom, PV, armure, intention. */
function enemyLabel(e: EnemyState, name: string, preview: IntentPreview | null): string {
  const parts = [name, `${e.hp} PV sur ${e.maxHp}`]
  if (e.block > 0) parts.push(`armure ${e.block}`)
  if (preview) parts.push(`intention : ${preview.name}, ${intentDetails(preview).join(', ')}`)
  return parts.join(', ')
}

/**
 * Trajet d'arrivée d'un ennemi présent quand on entre dans le lieu (`dx` : écart de son centre au centre de la rangée) ;
 * aucun pour un ennemi venu ensuite. Fixé à l'apparition de l'ennemi : le combat qui se joue ne le relance pas.
 */
function Approach({ dx, duration, children }: { dx: number | null; duration: number; children: ReactNode }) {
  const [frames] = useState(() => (dx === null ? null : arrivalKeyframes(dx)))
  if (!frames) return children
  return (
    <motion.div
      className={styles.approach}
      initial={{ x: frames.x[0], y: frames.y[0], scale: frames.scale[0], opacity: frames.opacity[0] }}
      animate={{ x: frames.x, y: frames.y, scale: frames.scale, opacity: frames.opacity }}
      transition={{ duration, times: frames.times, ease: 'linear' }}
    >
      {children}
    </motion.div>
  )
}

/** Fêlure qui se dessine sur un portrait vaincu. */
function Crack({ duration }: { duration: number }) {
  return (
    <svg className={styles.crack} viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <motion.path
        d="M58 0 L50 22 L60 38 L44 58 L55 74 L40 96 L52 112 L45 140"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration, ease: EASE_OUT }}
      />
    </svg>
  )
}

export function EnemyRow({ enemies, targeting, targetable, aim, tempo, pace, bind, onPick, onHover, arrival = null }: EnemyRowProps) {
  const move = scaled(pace.move, tempo) / 1000
  const death = scaled(pace.death, tempo) / 1000
  const content = getContent()
  const center = enemies.length > 0 ? enemies.reduce((sum, v) => sum + v.slot.cx, 0) / enemies.length : 0
  return (
    <div className={styles.enemies}>
      <AnimatePresence>
        {enemies.map((v) => {
          const { enemy: e, slot, preview } = v
          const def = content.enemies[e.defId]
          const left = slot.cx - slot.width / 2
          // Un ennemi où le pouvoir armé ne servirait pas reste au repos : ni mis en évidence, ni cliquable.
          const aimable = targeting && (targetable?.includes(e.uid) ?? true)
          const state = portraitState(v, aimable, aim)
          const canTarget = aimable && e.alive && !v.dying
          const tier = TIER_LABELS[e.tier]
          const spoken = spokenName(e, enemies)
          return (
            <motion.div
              key={e.uid}
              className={cx(styles.enemy, v.acting && styles.acting)}
              data-enemy={e.uid}
              style={{ width: slot.width }}
              // En arrivant, le trajet (Approach) fait l'entrée ; sinon (invocation), l'ennemi apparaît sur place.
              initial={arrival !== null ? false : { x: left, top: slot.top, y: -16, opacity: 0, scale: 0.72, rotateY: slot.tilt }}
              animate={{ x: left, top: slot.top, y: v.acting ? -8 : 0, opacity: 1, scale: 1, rotateY: slot.tilt }}
              exit={{ opacity: 0, y: 14, transition: { duration: death * 0.6 } }}
              transition={{ duration: move, ease: EASE_OUT }}
              onPointerEnter={(ev) => {
                if (ev.pointerType !== 'touch') onHover(e.uid)
              }}
              onPointerLeave={() => onHover(null)}
            >
              <Approach dx={arrival !== null ? slot.cx - center : null} duration={arrival ?? 0}>
                <div ref={bind(`lunge:${e.uid}`)} className={styles.lunge}>
                  <Portrait
                    cardRef={bind(`portrait:${e.uid}`)}
                    name={e.name}
                    label={enemyLabel(e, spoken, preview)}
                    art={def?.art ?? 'oeil'}
                    palette={def?.palette ?? 'sombre'}
                    rank={def?.tier}
                    size={slot.width}
                    state={state}
                    onClick={canTarget ? () => onPick(e.uid) : undefined}
                    top={
                      <div className={cx(styles.intentBox, aimable && aim === e.uid && styles.intentAimed)}>
                        <span ref={bind(`intent:${e.uid}`)} className={styles.intentFlip}>
                          {e.alive && !v.dying ? <IntentChip intent={preview} owner={tier ? `${e.name} · ${tier}` : e.name} /> : null}
                        </span>
                      </div>
                    }
                    bottom={
                      // Altérations en grandes pastilles, du style exact de celles du héros au-dessus de sa carte.
                      <Vitals hp={e.hp} maxHp={e.maxHp} block={e.block} statuses={e.statuses} badgeSize="lg" forecast={v.forecast} />
                    }
                  >
                    {v.dying ? (
                      <Crack duration={death * 0.5} />
                    ) : v.forecast?.dies ? (
                      <Icon name="crane" className={styles.lethal} />
                    ) : null}
                  </Portrait>
                </div>
              </Approach>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
