// Règles pures de la zone du héros (testées) : losanges du mana avec l'aperçu d'une carte, lignes du panneau de
// statistiques (Chance et pouvoirs compris).
import { RULES } from '../../game/config'
import { getContent } from '../../game/content'
import { resolvePower } from '../../game/engine'
import type { HeroDef, PassiveSource } from '../../game/types'
import { powerIcon } from '../icons/glyphs'
import type { IconName } from '../icons/Icon'
import { LOCKED_POWER_TEXT, powerCostText, powerDelayText } from './powerLook'

/** État d'un losange : plein, vide, dépensé par la carte survolée, manquant pour la payer. */
export type PipState = 'full' | 'empty' | 'spend' | 'missing'

export interface Pip {
  state: PipState
  /** Au-delà du mana max : mana gagné en plus, ou manque d'une carte plus chère que le max. */
  extra: boolean
}

/**
 * Un losange par point de mana, au moins autant que le max. Avec `spend` (coût effectif de la carte survolée ou
 * choisie), les derniers losanges pleins sont marqués dépensés ; si le mana ne suffit pas, tous les pleins le sont
 * et les manquants suivent, au besoin au-delà du max. Les losanges ne changent jamais de place : un manquant
 * s'ajoute à droite.
 */
export function manaPips(current: number, max: number, spend = 0): Pip[] {
  const cur = Math.max(0, Math.floor(current))
  const cap = Math.max(0, Math.floor(max))
  const cost = Math.max(0, Math.floor(spend))
  const paid = Math.min(cost, cur)
  const missing = cost - paid
  const total = Math.max(cap, cur + missing)
  return Array.from({ length: total }, (_, i): Pip => {
    let state: PipState = i < cur ? 'full' : 'empty'
    if (i < cur && i >= cur - paid) state = 'spend'
    else if (i >= cur && i < cur + missing) state = 'missing'
    return { state, extra: i >= cap }
  })
}

/** Chance de coup double du joueur (%) : la somme des modificateurs de ses passifs, plafonnée (REGLES §5). */
export function critPct(sources: readonly PassiveSource[]): number {
  let pct = 0
  for (const s of sources) for (const m of s.modifiers) if (m.kind === 'critChance') pct += m.pct
  return Math.min(RULES.maxCritPct, Math.max(0, pct))
}

/** Une ligne du panneau de statistiques : icône, nom, valeur (ou coût et délai d'un pouvoir). */
export interface HeroStatRow {
  id: string
  icon: IconName
  label: string
  value: string
  /** Ligne d'un pouvoir : coût en mana et délai en tours, à la place de la valeur, sur la même ligne. */
  power?: { cost: number; delay: number }
  /** Détail montré seulement au survol du nom, dans une bulle (Chance : ce qu'elle donne ; pouvoir verrouillé). */
  hint?: string[]
  /** Ligne éteinte : emplacement de pouvoir encore verrouillé. */
  muted?: boolean
}

export interface HeroStatsInput {
  hp: number
  maxHp: number
  /** En combat seulement : armure du moment. */
  block?: number
  /** En combat seulement : cumuls de Force. */
  force?: number
  critPct: number
  /** Mana au début de chaque tour (mana max). */
  mana: number
  /** Cartes piochées au début de chaque tour. */
  draw?: number
  /** Chance effective (combatLuck en combat, Chance de la run sinon). Absente : pas de ligne. */
  luck?: number
}

/** Chance bornée à [0, RULES.maxLuck], entière. */
const clampLuck = (luck: number) => Math.max(0, Math.min(RULES.maxLuck, Math.round(luck)))

/** Détail de la ligne Chance à 0 : aucun tirage n'a lieu (REGLES §2.9). */
export const NO_LUCK_TEXT = 'Aucun coup de chance.'

/**
 * Détail de la ligne Chance, valeurs calculées, chaînes du document de conception (§1.6) : le coup de chance du début
 * de tour (la meilleure des 3 prochaines cartes, décision 4), puis le butin et les paris (« Début de tour : 12 % de
 * piocher en plus la meilleure des 3 prochaines cartes », « Butin : 12 % d’une 4e carte ou d’une bonne affaire,
 * raretés relevées, paris +6 % »). À 0 : « Aucun coup de chance. ». Le panneau est lui-même l'infobulle du héros : ces
 * lignes suivent la ligne « Chance 3/10 ».
 */
export function luckDetail(luck: number): string[] {
  const l = clampLuck(luck)
  if (l === 0) return [NO_LUCK_TEXT]
  const pct = l * RULES.luckRollPct
  return [
    `Début de tour : ${pct} % de piocher en plus la meilleure des ${RULES.luckyDrawAmong} prochaines cartes`,
    `Butin : ${pct} % d’une ${RULES.maxCardRewardChoices}e carte ou d’une bonne affaire, raretés relevées, paris +${l * RULES.luckGamblePts} %`,
  ]
}

/** Lignes du panneau, dans un ordre fixe ; l'armure et la Force n'existent qu'en combat, la Chance quand on la donne. */
export function heroStatRows({ hp, maxHp, block, force, critPct: crit, mana, draw = RULES.handSize, luck }: HeroStatsInput): HeroStatRow[] {
  const rows: HeroStatRow[] = [{ id: 'pv', icon: 'coeur', label: 'PV', value: `${Math.max(0, hp)}/${maxHp}` }]
  if (block !== undefined) rows.push({ id: 'armure', icon: 'effect-armure', label: 'Armure', value: String(Math.max(0, block)) })
  if (force !== undefined) rows.push({ id: 'force', icon: 'effect-force', label: 'Force', value: String(force) })
  rows.push(
    { id: 'coup-double', icon: 'effect-coup-double', label: 'Coup double', value: `${crit} %` },
    { id: 'mana', icon: 'effect-mana', label: 'Mana par tour', value: String(mana) },
    { id: 'pioche', icon: 'effect-pioche', label: 'Cartes par tour', value: String(draw) },
  )
  if (luck !== undefined) {
    const l = clampLuck(luck)
    rows.push({ id: 'chance', icon: 'effect-chance', label: 'Chance', value: `${l}/${RULES.maxLuck}`, hint: luckDetail(l) })
  }
  return rows
}

/** Un pouvoir équipé, en combat (PowerState) ou hors combat (emplacement de la run). */
export interface PowerRowInput {
  id: string
  upgraded: boolean
  /** Délai effectif (combat : PowerState.cooldown). Absent : celui de la définition, amélioration comprise. */
  cooldown?: number
}

/**
 * Une ligne par emplacement de pouvoir (RULES.powerSlots), dans l'ordre, tout sur une ligne : glyphe, nom (« + » s'il
 * est amélioré), coût en mana et délai en tours. L'état en combat se lit sur la carte du pouvoir, pas ici. Un
 * emplacement vide est une ligne éteinte : le pouvoir du héros qui l'occupera, « Se débloque dans l'arbre » au survol
 * de son nom. Pouvoirs inconnus ignorés.
 */
export function powerRows(hero: Pick<HeroDef, 'powers'> | undefined, slots: readonly PowerRowInput[]): HeroStatRow[] {
  const powers = getContent().powers ?? {}
  const rows: HeroStatRow[] = []
  for (let i = 0; i < RULES.powerSlots; i++) {
    const slot = slots[i]
    const id = `pouvoir-${i + 1}`
    if (slot && powers[slot.id]) {
      const def = resolvePower(slot.id, slot.upgraded)
      rows.push({
        id,
        icon: powerIcon(def.glyph),
        label: `${def.name}${slot.upgraded ? '+' : ''}`,
        value: powerSummary(def.cost, slot.cooldown ?? def.cooldown),
        power: { cost: def.cost, delay: slot.cooldown ?? def.cooldown },
      })
      continue
    }
    const next = hero?.powers?.[i]
    const def = next ? powers[next] : undefined
    if (!def) continue
    rows.push({
      id,
      icon: powerIcon(def.glyph),
      label: def.name,
      value: powerSummary(def.cost, def.cooldown),
      power: { cost: def.cost, delay: def.cooldown },
      hint: [LOCKED_POWER_TEXT],
      muted: true,
    })
  }
  return rows
}

/** Coût et délai en clair (« Gratuit, délai 4 tours ») : ce que lisent les lecteurs d'écran à la place des symboles. */
function powerSummary(cost: number, delay: number): string {
  const d = powerDelayText(delay)
  return `${powerCostText(cost)}, ${d.charAt(0).toLowerCase()}${d.slice(1)}`
}
