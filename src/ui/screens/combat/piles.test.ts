import { describe, expect, it } from 'vitest'
import { CONTENT } from '../../../game/data'
import { playCard } from '../../../game/engine'
import type { CombatState, HeroId } from '../../../game/types'
import { startCombat } from './__fixtures__/combats'
import { auraBadges, everyNCounter, flashTarget, heroSource, passiveGlyph, relicList, topCard, viewerCards } from './piles'

describe('visionneuse des piles', () => {
  it('la pioche est triée : le même contenu donne le même ordre, quel que soit l’ordre de tirage', () => {
    const s = startCombat('sentinelle', ['squelette'], 4)
    const reversed: CombatState = { ...s, drawPile: [...s.drawPile].reverse() }
    const a = viewerCards(s, 'draw').map((c) => c.card.uid)
    const b = viewerCards(reversed, 'draw').map((c) => c.card.uid)
    expect(a).toEqual(b)
    expect(a).toHaveLength(s.drawPile.length)
    const types = viewerCards(s, 'draw').map((c) => c.card.type)
    expect(types).toEqual([...types].sort((x, y) => ['attaque', 'defense', 'competence', 'pouvoir'].indexOf(x) - ['attaque', 'defense', 'competence', 'pouvoir'].indexOf(y)))
  })

  it('la défausse est montrée de la plus récente à la plus ancienne, avec texte et coût effectifs', () => {
    let s = startCombat('sentinelle', ['squelette'], 4)
    const played = s.hand.slice(0, 2).map((c) => c.uid)
    for (const uid of played) s = playCard(s, uid, 'e1').state
    const discard = viewerCards(s, 'discard')
    expect(discard.map((c) => c.card.uid)).toEqual([...s.discardPile].reverse().map((c) => c.uid))
    for (const c of discard) {
      expect(c.text.length).toBeGreaterThan(0)
      expect(c.cost).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('piles face visible', () => {
  it('la défausse et les éphémères montrent leur dernière carte arrivée ; la pioche, jamais', () => {
    let s = startCombat('sentinelle', ['squelette'], 4)
    expect(topCard(s, 'discard')).toBeNull()
    expect(topCard(s, 'exhaust')).toBeNull()
    expect(topCard(s, 'draw')).toBeNull()
    for (const inst of s.hand.slice(0, 2)) {
      s = playCard(s, inst.uid, 'e1').state
      const pile = s.discardPile.some((c) => c.uid === inst.uid) ? 'discard' : 'exhaust'
      const top = topCard(s, pile)
      expect(top?.card.uid).toBe(inst.uid)
      expect(top?.text.length).toBeGreaterThan(0)
    }
  })
})

describe('passifs', () => {
  it('compteur « n/N » des passifs everyN, qui avance avec les attaques jouées', () => {
    let s = startCombat('sentinelle', ['squelette'], 4)
    const src = heroSource(s)
    expect(src?.id).toBe('hero:sentinelle')
    expect(everyNCounter(s, src!.id, src!.triggers)).toBe('0/3')
    const atk = s.hand.find((c) => c.defId === 'epee')
    if (atk) {
      s = playCard(s, atk.uid, 'e1').state
      expect(everyNCounter(s, src!.id, src!.triggers)).toBe('1/3')
    }
    const traq = startCombat('traqueuse', ['rat'], 1)
    const t = heroSource(traq)!
    expect(everyNCounter(traq, t.id, t.triggers)).toBeNull()
  })

  it('chaque héros a une pastille de passif parlante : l’icône de la première ligne de son passif', () => {
    const glyphs = (Object.keys(CONTENT.heroes) as HeroId[]).map((id) => passiveGlyph(CONTENT.heroes[id]))
    expect(glyphs).toEqual(['rage', 'saignement', 'marque', 'elementaire'])
  })

  it('qui flashe quand une source se déclenche', () => {
    expect(flashTarget('hero:ombre')).toEqual({ kind: 'passive' })
    expect(flashTarget('relic:sablier')).toEqual({ kind: 'relic', id: 'sablier' })
    // Une source par effet de lieu (`place:<id>:<i>`) : le rond de cet effet pulse ; sans rang, le panneau entier.
    expect(flashTarget('place:volcan:2')).toEqual({ kind: 'place', index: 2 })
    expect(flashTarget('place:volcan:0')).toEqual({ kind: 'place', index: 0 })
    expect(flashTarget('place:volcan')).toEqual({ kind: 'place' })
    expect(flashTarget('place:volcan:x')).toEqual({ kind: 'place' })
    // Source 'power' : une Aura posée (carte de type 'pouvoir'), pas un pouvoir du héros.
    expect(flashTarget('power:d3')).toEqual({ kind: 'aura', uid: 'd3' })
    expect(flashTarget('upgrade:robuste:1')).toBeNull()
  })

  it('Auras posées : une pastille par Aura, les copies identiques regroupées, la forge à part', () => {
    const base = startCombat('sentinelle', ['squelette'], 4)
    expect(auraBadges(base)).toEqual([])
    const powers = [
      { uid: 'p1', defId: 'bastion', upgraded: false },
      { uid: 'p2', defId: 'maitrise', upgraded: false },
      { uid: 'p3', defId: 'bastion', upgraded: false },
      { uid: 'p4', defId: 'bastion', upgraded: true },
    ]
    let s: CombatState = { ...base, hand: [...powers, ...base.hand], energy: 10 }
    for (const p of powers) s = playCard(s, p.uid).state
    const badges = auraBadges(s)
    expect(badges.map((b) => [b.key, b.name, b.glyph, b.count])).toEqual([
      ['p1', 'Bastion', 'armure', 2],
      ['p2', 'Maîtrise', 'mana', 1],
      ['p4', 'Bastion+', 'armure', 1],
    ])
    expect(badges[0].uids).toEqual(['p1', 'p3'])
    expect(badges[0].text).toBe('Début de tour : 3 armure')
    expect(badges[2].text).toBe('Début de tour : 5 armure')
    // Le déclenchement d'une copie fait flasher la pastille du groupe.
    const target = flashTarget('power:p3')
    expect(target?.kind === 'aura' && badges.find((b) => b.uids.includes(target.uid))?.key).toBe('p1')
  })

  it('reliques de la run, inconnues ignorées', () => {
    const ids = Object.keys(CONTENT.relics).slice(0, 2)
    expect(relicList([...ids, 'inconnue']).map((r) => r.id)).toEqual(ids)
  })
})
