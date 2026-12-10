// Pouvoirs montrés au choix du héros (testé) : l'emplacement 1, et l'emplacement 2 s'il est débloqué par l'arbre du
// profil (Éveil), chacun dans la version que l'arbre donnera à la run (Discipline, Transcendance).
import { getContent } from '../../../game/content'
import { describePower, resolvePower } from '../../../game/engine'
import { equippedPowers } from '../../../game/run'
import type { HeroId, TextLine } from '../../../game/types'
import { powerIcon } from '../../icons/glyphs'
import type { IconName } from '../../icons/Icon'

export interface HeroPowerSlot {
  slot: 1 | 2
  id: string
  name: string
  icon: IconName
  /** Texte généré (describePower), version de l'arbre du profil. */
  lines: TextLine[]
  upgraded: boolean
  cost: number
  cooldown: number
  /** Emplacement 2 sans Éveil : un rond en pointillé, le nom du pouvoir en infobulle. */
  locked: boolean
}

/** Les deux emplacements du héros avec l'allocation donnée (celle du profil : la prochaine run en partira). */
export function heroPowerSlots(heroId: HeroId, nodes: readonly string[]): HeroPowerSlot[] {
  const content = getContent()
  const ids = content.heroes[heroId]?.powers ?? []
  const equipped = equippedPowers({ heroId, tree: [...nodes] })
  const slots: HeroPowerSlot[] = []
  ids.slice(0, 2).forEach((id, i) => {
    const def = content.powers?.[id]
    if (!def) return
    const on = equipped.find((p) => p.id === id)
    const upgraded = on?.upgraded ?? false
    const resolved = resolvePower(id, upgraded)
    slots.push({
      slot: i === 0 ? 1 : 2,
      id,
      name: def.name,
      icon: powerIcon(def.glyph),
      lines: describePower(def, upgraded),
      upgraded,
      cost: resolved.cost,
      cooldown: resolved.cooldown,
      locked: !on,
    })
  })
  return slots
}
