import { describe, expect, it } from 'vitest'
import '../../../game/data'
import { getContent } from '../../../game/content'
import { resolveCard } from '../../../game/engine'
import type { CardType, Effect } from '../../../game/types'
import { effectSide, playAim } from './aim'

const card = (effects: Effect[], type: CardType = 'competence') => ({ type, effects })
const real = (defId: string) => resolveCard({ uid: 'c', defId, upgraded: false })

describe('destination d’une carte jouée', () => {
  it('une carte qui agit sur le héros file vers lui : armure, altération sur soi, pioche, mana, soin', () => {
    for (const effects of [
      [{ kind: 'block', amount: 5 }],
      [{ kind: 'status', status: 'rage', stacks: 4, target: 'self' }],
      [{ kind: 'draw', amount: 2 }],
      [{ kind: 'energy', amount: 1 }],
      [{ kind: 'heal', amount: 6 }],
    ] satisfies Effect[][]) {
      expect(playAim(card(effects)).to, JSON.stringify(effects)).toEqual({ kind: 'hero' })
    }
  })

  it('une attaque sur une cible file vers elle ; sur tous les ennemis ou au hasard, vers leur ligne', () => {
    expect(playAim(card([{ kind: 'damage', amount: 6, target: 'target' }], 'attaque'), 'e2').to).toEqual({ kind: 'target', uid: 'e2' })
    expect(playAim(card([{ kind: 'damage', amount: 5, target: 'allEnemies' }], 'attaque')).to).toEqual({ kind: 'enemies' })
    expect(playAim(card([{ kind: 'damage', amount: 2, hits: 3, target: 'randomEnemy' }], 'attaque')).to).toEqual({ kind: 'enemies' })
    expect(playAim(card([{ kind: 'status', status: 'poison', stacks: 3, target: 'allEnemies' }])).to).toEqual({ kind: 'enemies' })
  })

  it('carte mixte : elle file vers sa cible, sa part sur le héros s’y anime (gerbe seulement si rien d’autre ne la montre)', () => {
    const shieldBash = playAim(card([{ kind: 'block', amount: 5 }, { kind: 'damage', amount: 5, target: 'target' }], 'attaque'), 'e1')
    expect(shieldBash).toEqual({ to: { kind: 'target', uid: 'e1' }, heroBurst: false })
    const strikeAndDraw = playAim(card([{ kind: 'damage', amount: 6, target: 'target' }, { kind: 'draw', amount: 1 }], 'attaque'), 'e1')
    expect(strikeAndDraw).toEqual({ to: { kind: 'target', uid: 'e1' }, heroBurst: true })
    // Armure et gel sur tous : la ligne des ennemis ; l'armure a sa propre gerbe sur le héros.
    expect(playAim(card([{ kind: 'block', amount: 6 }, { kind: 'status', status: 'gel', stacks: 1, target: 'allEnemies' }]))).toEqual({
      to: { kind: 'enemies' },
      heroBurst: false,
    })
  })

  it('gerbe sur le héros : pioche seule, mana, Pouvoir ; jamais pour une attaque pure', () => {
    expect(playAim(card([{ kind: 'draw', amount: 2 }])).heroBurst).toBe(true)
    expect(playAim(card([{ kind: 'energy', amount: 2 }])).heroBurst).toBe(true)
    expect(playAim(card([], 'pouvoir'))).toEqual({ to: { kind: 'hero' }, heroBurst: true })
    expect(playAim(card([{ kind: 'block', amount: 5 }])).heroBurst).toBe(false)
    expect(playAim(card([{ kind: 'damage', amount: 6, target: 'target' }], 'attaque'), 'e1').heroBurst).toBe(false)
  })

  it('sans cible connue, un effet ciblé ne retient pas la carte : elle va au héros si le reste agit sur lui', () => {
    expect(playAim(card([{ kind: 'elementProc' }, { kind: 'draw', amount: 1 }])).to).toEqual({ kind: 'hero' })
    expect(playAim(card([{ kind: 'elementProc' }]), 'e3').to).toEqual({ kind: 'target', uid: 'e3' })
  })

  it('pouvoir du héros (sans type de carte) : même règle, sa traînée va où ses effets agissent', () => {
    expect(playAim({ effects: [{ kind: 'blockToDamage' }] }, 'e1')).toEqual({ to: { kind: 'target', uid: 'e1' }, heroBurst: false })
    expect(playAim({ effects: [{ kind: 'detonate', status: 'marque', perStack: 1 }] }, 'e2').to).toEqual({ kind: 'target', uid: 'e2' })
    // Sang bouillant pose sa Rage comme une altération : son icône s'anime déjà sur le héros.
    expect(playAim({ effects: [{ kind: 'multiplyStatus', status: 'rage', factor: 2 }] })).toEqual({ to: { kind: 'hero' }, heroBurst: false })
    expect(playAim({ effects: [{ kind: 'status', status: 'fantome', stacks: 2, target: 'self' }] })).toEqual({ to: { kind: 'hero' }, heroBurst: false })
    // Récupération : rien d'autre ne la montre sur le héros (la carte revient de la défausse).
    expect(playAim({ effects: [{ kind: 'recall', cardType: 'attaque' }] })).toEqual({ to: { kind: 'hero' }, heroBurst: true })
    for (const def of Object.values(getContent().powers)) {
      const aim = playAim(def, def.target === 'enemy' ? 'e1' : undefined)
      expect(aim.to.kind, def.id).toBe(def.target === 'enemy' ? 'target' : 'hero')
    }
  })

  it('côtés des effets', () => {
    expect(effectSide({ kind: 'loseHp', amount: 3, target: 'self' })).toBe('self')
    expect(effectSide({ kind: 'block', amount: 3, target: 'allAllies' })).toBe('self')
    expect(effectSide({ kind: 'addCard', cardId: 'epee', to: 'hand' })).toBe('self')
    expect(effectSide({ kind: 'summon', enemyId: 'rat', count: 1 })).toBe('none')
  })

  it('vrai contenu : les cartes de départ de la Sentinelle', () => {
    expect(playAim(real('epee'), 'e1').to).toEqual({ kind: 'target', uid: 'e1' })
    expect(playAim(real('bouclier')).to).toEqual({ kind: 'hero' })
    expect(playAim(real('rage')).to).toEqual({ kind: 'hero' })
    expect(playAim(real('parade')).to).toEqual({ kind: 'hero' })
    expect(playAim(real('tourbillon')).to).toEqual({ kind: 'enemies' })
    // Toute carte du jeu a une destination, et une carte sans cible ni effet offensif va au héros.
    for (const def of Object.values(getContent().cards)) {
      const aim = playAim(real(def.id), def.target === 'enemy' ? 'e1' : undefined)
      if (def.target === 'none' && !def.effects.some((e) => ['enemies', 'target'].includes(effectSide(e)))) expect(aim.to, def.id).toEqual({ kind: 'hero' })
    }
  })
})
