// Carte effective : définition + forge + transformation.
import { getContent } from '../content'
import type { CardDef, CardInstance, CardMod, Effect, ResolvedCard } from '../types'

function cardDef(defId: string): CardDef {
  const def = getContent().cards[defId]
  if (!def) throw new Error(`moteur : carte inconnue « ${defId} »`)
  return def
}

/** Coût de base, forge comprise (sans transformation ni modificateurs). */
export function forgedCost(inst: CardInstance): number {
  const def = cardDef(inst.defId)
  return inst.upgraded && def.upgrade.cost !== undefined ? def.upgrade.cost : def.cost
}

function applyMod(card: ResolvedCard, mod: CardMod): void {
  card.modId = mod.id
  card.modName = mod.name
  if (mod.art) card.art = mod.art
  if (mod.costDelta) card.cost = Math.max(0, card.cost + mod.costDelta)
  if (mod.element) card.element = mod.element
  if (mod.ephemeral !== undefined) card.ephemeral = mod.ephemeral
  const d = mod.damage
  card.effects = card.effects.map((e): Effect => {
    if (e.kind === 'damage' && d) {
      const out = { ...e }
      if (d.amountDelta) out.amount = Math.max(0, out.amount + d.amountDelta)
      if (d.hitsDelta) out.hits = Math.max(1, (out.hits ?? 1) + d.hitsDelta)
      if (d.pierceDelta) out.pierce = Math.max(0, (out.pierce ?? 0) + d.pierceDelta)
      if (d.lifesteal) out.lifesteal = (out.lifesteal ?? 0) + d.lifesteal
      if (d.onHit) {
        // Même altération : les cumuls s'ajoutent ; sinon celle de la transformation remplace.
        out.onHit =
          out.onHit && out.onHit.status === d.onHit.status
            ? { status: d.onHit.status, stacks: out.onHit.stacks + d.onHit.stacks }
            : { ...d.onHit }
      }
      return out
    }
    if (e.kind === 'block' && mod.blockDelta) return { ...e, amount: Math.max(0, e.amount + mod.blockDelta) }
    return e
  })
  if (mod.addEffects) card.effects.push(...structuredClone(mod.addEffects))
}

export function resolveCard(inst: CardInstance): ResolvedCard {
  const { upgrade, ...base } = structuredClone(cardDef(inst.defId))
  const card: ResolvedCard = {
    ...base,
    uid: inst.uid,
    defId: inst.defId,
    upgraded: inst.upgraded,
    element: base.element ?? 'physique',
  }
  if (inst.upgraded) {
    if (upgrade.cost !== undefined) card.cost = upgrade.cost
    if (upgrade.effects) card.effects = upgrade.effects
    if (upgrade.ephemeral !== undefined) card.ephemeral = upgrade.ephemeral
    if (upgrade.power) card.power = upgrade.power
  }
  if (inst.mod) {
    const mod = getContent().cardMods[inst.mod]
    if (mod) applyMod(card, mod)
  }
  return card
}
