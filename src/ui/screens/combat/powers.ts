// Pouvoirs du héros à la table (pur, testé) : ce que montrent les deux boutons sous la main et ce que permet le
// geste du joueur (selection.ts). Les règles sont celles du moteur (canUsePower, powerTargets, describePower).
import { RULES } from '../../../game/config'
import { getContent } from '../../../game/content'
import { canUsePower, describePower, powerNeedsTarget, powerTargets, resolvePower } from '../../../game/engine'
import type { ArtKey, CardPalette, CombatState, TextLine } from '../../../game/types'
import { LOCKED_POWER_INLINE, powerArt, powerCostText, powerWaitText, refusalText } from '../../components/powerLook'
import type { PowerButtonState, PowerRefusal } from '../../components/powerLook'
import { powerIcon } from '../../icons/glyphs'
import type { IconName } from '../../icons/Icon'
import type { PowerContext } from './selection'
import { POWER_KEYS } from './selection'

/** Un bouton de pouvoir, tel que la table le montre. */
export interface PowerView {
  /** Indice dans CombatState.powers (0 : emplacement 1). */
  slot: number
  /** Pouvoir équipé ; absent : emplacement verrouillé. */
  id?: string
  name: string
  glyph: IconName
  /** Illustration de sa carte (pouvoir-<id>) et son ton, celui du héros ; absente : le glyphe dans le cadre. */
  art?: ArtKey
  tone: CardPalette
  state: PowerButtonState
  cost: number
  /** Le mana suffit (losanges pleins). */
  affordable: boolean
  /** Délai effectif, en tours. */
  cooldown: number
  /** Tours restants (0 : prêt). */
  wait: number
  upgraded: boolean
  /** Texte de l'effet (describePower), valeurs effectives sur la cible visée. */
  text: TextLine[]
  /** Pourquoi il ne servirait pas maintenant ; null s'il est utilisable (une cible reste à choisir au besoin). */
  refusal: PowerRefusal | null
  /** Il vise un ennemi parmi plusieurs. */
  needsTarget: boolean
  /** Ennemis sur lesquels il peut servir (pouvoir qui vise un ennemi). */
  targets: string[]
  /** Touche (« A », « Z »). */
  shortcut: string
  /** Nom accessible : nom, coût, état. */
  label: string
}

/** Refus d'un pouvoir utilisé maintenant sans cible : un pouvoir à cibler sans aucune cible utile n'a « aucun effet ». */
function refusalOf(state: CombatState, slot: number, targets: readonly string[]): PowerRefusal | null {
  const check = canUsePower(state, slot)
  if (check.ok) return null
  if (check.reason === 'target') return targets.length > 0 ? null : 'nothing'
  return check.reason
}

/** État affiché : le délai se lit toujours (même pendant le tour ennemi), puis prêt ou bloqué. */
function buttonState(wait: number, refusal: PowerRefusal | null): PowerButtonState {
  if (wait > 0) return 'cooldown'
  return refusal === null ? 'ready' : 'blocked'
}

function labelOf(name: string, cost: number, state: PowerButtonState, wait: number, refusal: PowerRefusal | null): string {
  const status = state === 'cooldown' ? powerWaitText(wait).toLowerCase() : refusal ? refusalText(refusal).toLowerCase() : 'prêt'
  return `${name}, pouvoir, ${powerCostText(cost).toLowerCase()}, ${status}`
}

/** Nom de l'emplacement verrouillé : le second pouvoir arrive avec l'arbre. */
export const LOCKED_POWER_NAME = 'Second pouvoir'

/**
 * Les boutons de la table, un par emplacement (RULES.powerSlots) : chaque pouvoir équipé, puis l'emplacement
 * verrouillé (rond en pointillé). Aucun bouton quand le combat n'a aucun pouvoir (contenu de test, très ancienne
 * sauvegarde). `targetUid` : ennemi visé ou survolé, pour les valeurs du texte.
 */
export function powerViews(state: CombatState, targetUid?: string): PowerView[] {
  if (state.powers.length === 0) return []
  const known = getContent().powers ?? {}
  const out: PowerView[] = []
  for (let slot = 0; slot < RULES.powerSlots; slot++) {
    const shortcut = POWER_KEYS[slot] ?? ''
    const power = state.powers[slot]
    const base = power ? known[power.id] : undefined
    if (!power || !base) {
      out.push({
        slot,
        name: LOCKED_POWER_NAME,
        glyph: 'pouvoir',
        tone: 'sombre',
        state: 'locked',
        cost: 0,
        affordable: false,
        cooldown: 0,
        wait: 0,
        upgraded: false,
        text: [],
        refusal: 'empty',
        needsTarget: false,
        targets: [],
        shortcut,
        label: `${LOCKED_POWER_NAME} : ${LOCKED_POWER_INLINE}`,
      })
      continue
    }
    const def = resolvePower(power.id, power.upgraded)
    const needsTarget = powerNeedsTarget(state, slot)
    const targets = needsTarget ? powerTargets(state, slot) : []
    const refusal = refusalOf(state, slot, targets)
    const shown = buttonState(power.wait, refusal)
    const name = `${def.name}${power.upgraded ? '+' : ''}`
    const art = powerArt(power.id)
    out.push({
      slot,
      id: power.id,
      name,
      glyph: powerIcon(def.glyph),
      ...(art ? { art } : {}),
      tone: getContent().heroes[def.hero]?.palette ?? 'sombre',
      state: shown,
      cost: def.cost,
      affordable: def.cost <= state.energy,
      cooldown: power.cooldown,
      wait: power.wait,
      upgraded: power.upgraded,
      text: describePower(base, power.upgraded, { state, ...(targetUid ? { targetUid } : {}) }),
      refusal,
      needsTarget,
      targets,
      shortcut,
      label: labelOf(name, def.cost, shown, power.wait, refusal),
    })
  }
  return out
}

/** Ce que la sélection sait d'un bouton (null : verrouillé). */
export function powerContext(view: PowerView | undefined): PowerContext | null {
  if (!view || view.state === 'locked') return null
  return { usable: view.state === 'ready', needsTarget: view.needsTarget, targets: view.targets }
}

/** Mana que l'aperçu allume pour ce bouton : son coût s'il peut servir à ce tour (prêt ou bloqué), sinon rien. */
export function powerSpend(view: PowerView | undefined): number {
  if (!view || view.state === 'cooldown' || view.state === 'locked') return 0
  return view.cost
}
