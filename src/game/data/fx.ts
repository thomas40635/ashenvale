// Raccourcis d'écriture des effets, pour garder les fichiers de données lisibles.
import type { Effect, EffectTarget, StatusId } from '../types'

export type DamageEffect = Extract<Effect, { kind: 'damage' }>

/** Coup d'attaque. Cible par défaut : 'target'. */
export const dmg = (amount: number, more: Partial<Omit<DamageEffect, 'kind' | 'amount'>> = {}): DamageEffect => ({
  kind: 'damage',
  amount,
  target: 'target',
  ...more,
})

export const block = (amount: number, target?: 'self' | 'allAllies'): Effect =>
  target ? { kind: 'block', amount, target } : { kind: 'block', amount }

export const heal = (amount: number): Effect => ({ kind: 'heal', amount })

/** Altération. Cible par défaut : 'target'. */
export const status = (id: StatusId, stacks: number, target: EffectTarget = 'target'): Effect => ({
  kind: 'status',
  status: id,
  stacks,
  target,
})

/** Altération sur soi. */
export const self = (id: StatusId, stacks: number): Effect => status(id, stacks, 'self')

export const draw = (amount: number): Effect => ({ kind: 'draw', amount })
export const energy = (amount: number): Effect => ({ kind: 'energy', amount })
export const xp = (amount: number): Effect => ({ kind: 'xp', amount })
export const loseHp = (amount: number, target: EffectTarget = 'self'): Effect => ({ kind: 'loseHp', amount, target })
export const summon = (enemyId: string, count = 1): Effect => ({ kind: 'summon', enemyId, count })

/** Pioche la meilleure des `among` prochaines cartes (rang de qualité). */
export const drawBest = (among: number): Effect => ({ kind: 'drawBest', among })
/** Pari à pct % (relevé par la Chance) : les effets de `success`, sinon ceux de `failure`. */
export const gamble = (pct: number, success: Effect[], failure: Effect[]): Effect => ({ kind: 'gamble', pct, success, failure })
