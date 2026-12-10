// Règles pures d'affichage du combat (testées) : altérations actives, intention ennemie.
import type { IntentIcon, IntentPreview, StatusId, Statuses } from '../../game/types'
import { STATUS_IDS } from '../../game/types'
import { INTENT_LABELS, KEYWORDS } from '../../game/keywords'

/** Altérations actives dans l'ordre canonique (STATUS_IDS), cumuls nuls ignorés. */
export function activeStatuses(statuses: Statuses): { id: StatusId; stacks: number }[] {
  return STATUS_IDS.flatMap((id) => {
    const stacks = statuses[id] ?? 0
    return stacks > 0 ? [{ id, stacks }] : []
  })
}

export interface IntentItem {
  icon: IntentIcon
  /** Chiffre affiché à côté de l'icône (« 12 », « 3×4 »), absent s'il n'apporte rien. */
  value?: string
}

type IntentStatus = NonNullable<IntentPreview['statuses']>[number]

/** Cumul d'altérations d'une seule sorte (« 5 » pour Poison 5) ; rien si plusieurs sortes se mêlent (voir l'infobulle). */
function stackValue(list: readonly IntentStatus[]): string | undefined {
  if (list.length === 0 || new Set(list.map((s) => s.status)).size > 1) return undefined
  return String(list.reduce((sum, s) => sum + s.stacks, 0))
}

/** Icônes et chiffres d'une intention, sans doublon, attaque en premier. */
export function intentItems(p: IntentPreview): IntentItem[] {
  const statuses = p.statuses ?? []
  const icons = [...new Set(p.icons.length > 0 ? p.icons : (['mystere'] as IntentIcon[]))]
  icons.sort((a, b) => (a === 'attaque' ? -1 : b === 'attaque' ? 1 : 0))
  return icons.map((icon): IntentItem => {
    switch (icon) {
      case 'attaque': {
        if (p.damage == null) return { icon }
        const hits = p.hits ?? 1
        return { icon, value: hits > 1 ? `${p.damage}×${hits}` : String(p.damage) }
      }
      case 'defense':
        return p.block ? { icon, value: String(p.block) } : { icon }
      case 'soin': {
        // Soin direct, sinon vol de vie (rendu seulement si un coup fait perdre des PV).
        const heal = p.heal ?? p.lifesteal
        return heal ? { icon, value: String(heal) } : { icon }
      }
      case 'invocation':
        return p.summon && p.summon > 1 ? { icon, value: String(p.summon) } : { icon }
      case 'vol':
      case 'malediction':
      case 'renfort': {
        // Vol : Entrave sur le joueur ; malédiction : les autres altérations sur lui ; renfort : sur l'ennemi ou ses alliés.
        const mine = statuses.filter((s) =>
          icon === 'renfort' ? !s.onPlayer : s.onPlayer && (icon === 'vol') === (s.status === 'entrave'),
        )
        const value = stackValue(mine)
        return value ? { icon, value } : { icon }
      }
      default:
        return { icon }
    }
  })
}

/** Détail d'une intention en clair (infobulle et nom accessible), sans le nom du coup. */
export function intentDetails(p: IntentPreview): string[] {
  const out: string[] = []
  if (p.damage != null) {
    const hits = p.hits ?? 1
    out.push(hits > 1 ? `${p.damage}×${hits} dégâts` : `${p.damage} dégâts`)
  }
  if (p.block) out.push(`${p.block} armure`)
  if (p.heal) out.push(`Soin ${p.heal}`)
  if (p.lifesteal) out.push(`Vol de vie ${p.lifesteal}`)
  if (p.summon) out.push(p.summon > 1 ? `Invocation ×${p.summon}` : 'Invocation')
  // Altération à l'impact : cumuls posés par coup qui porte.
  for (const s of p.statuses ?? []) {
    out.push(s.perHit != null ? `${KEYWORDS[s.status].name} ${s.perHit} par coup` : `${KEYWORDS[s.status].name} ${s.stacks}`)
  }
  if (out.length === 0) out.push(p.icons.map((i) => INTENT_LABELS[i]).join(', ') || INTENT_LABELS.mystere)
  return out
}
