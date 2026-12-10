// Faux moteur pour les tests de la run : un CombatState minimal construit depuis le CombatSetup.
import { getContent } from '../../content'
import type { CardInstance, CombatSetup, CombatState, ResolvedCard, Step } from '../../types'

export function fakeCombat(setup: CombatSetup): CombatState {
  return {
    kind: setup.kind,
    rngState: setup.seed,
    turn: 1,
    phase: 'player',
    player: {
      uid: 'player',
      name: setup.heroId,
      hp: setup.hp,
      maxHp: setup.maxHp,
      block: 0,
      statuses: {},
      side: 'player',
      heroId: setup.heroId,
    },
    enemies: setup.enemies.map((defId, i) => ({
      uid: `e${i + 1}`,
      name: defId,
      hp: 10,
      maxHp: 10,
      block: 0,
      statuses: {},
      side: 'enemy',
      defId,
      tier: 'commun',
      alive: true,
      leader: false,
      phase: -1,
      cursor: 0,
      history: [],
      intent: null,
    })),
    energy: setup.maxEnergy,
    maxEnergy: setup.maxEnergy,
    drawPile: structuredClone(setup.deck),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    ...(setup.placeId ? { placeId: setup.placeId } : {}),
    act: setup.act ?? 1,
    luck: setup.luck ?? 0,
    powers: (setup.powers ?? []).map((p) => ({ ...p, cooldown: 3, wait: 0 })),
    sources: structuredClone(setup.sources),
    counters: {},
    cardsPlayedThisTurn: 0,
    xpEarned: 0,
    nextUid: 1,
    stats: { damageDealt: 0, damageTaken: 0, cardsPlayed: 0, turns: 1 },
  }
}

export function fakeCreateCombat(setup: CombatSetup): Step {
  return { state: fakeCombat(setup), events: [] }
}

export function fakeResolveCard(inst: CardInstance): ResolvedCard {
  const def = getContent().cards[inst.defId]
  return {
    id: def.id,
    name: def.name,
    type: def.type,
    cost: def.cost,
    rarity: def.rarity,
    target: def.target,
    effects: def.effects,
    art: def.art,
    uid: inst.uid,
    defId: inst.defId,
    upgraded: inst.upgraded,
    element: def.element ?? 'physique',
    ...(inst.mod ? { modId: inst.mod } : {}),
  }
}
