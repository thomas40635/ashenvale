import { describe, expect, it } from 'vitest'
import '../../game/data'
import { getContent } from '../../game/content'
import { plainText } from './util'
import { relicGlyph, relicKind, relicLabel, relicLines, relicSurface } from './relicLook'

const R = getContent().relics

describe('cartes de relique', () => {
  it('crème, cyan pour une relique de boss', () => {
    expect(relicSurface(R['pierre-a-aiguiser'])).toBe('creme')
    expect(relicSurface(R['sablier'])).toBe('creme')
    expect(relicSurface(R['couronne-damnee'])).toBe('cyan')
  })

  it('rang en clair', () => {
    expect(relicKind({ rarity: 'commune' })).toBe('Relique')
    expect(relicKind({ rarity: 'rare' })).toBe('Relique · rare')
    expect(relicKind({ rarity: 'boss' })).toBe('Relique de boss')
  })

  it("le texte écrit, mot pour mot, avec l'icône d'effet, les nombres et les mots-clés", () => {
    for (const relic of Object.values(R)) {
      const [line] = relicLines(relic)
      expect(plainText([line])).toBe(relic.text)
    }
    const [rage] = relicLines(R['pierre-a-aiguiser'])
    expect(rage[0]).toEqual({ t: '', tone: 'icon', icon: 'rage' })
    expect(rage).toContainEqual({ t: 'Rage', tone: 'kw', kw: 'rage' })
    expect(rage).toContainEqual({ t: '3', tone: 'num' })
  })

  it('mot-clé en minuscule reconnu, nombre signé en valeur', () => {
    const ailes = Object.values(R).find((r) => r.text.includes('armure'))!
    expect(relicLines(ailes)[0]).toContainEqual({ t: 'armure', tone: 'kw', kw: 'armure' })
    const [cle] = relicLines(R['cle-rouillee'])
    expect(cle).toContainEqual({ t: '+75', tone: 'num' })
  })

  it("icône d'une relique qui n'agit qu'à la prise : mana max, aucune pour l'or", () => {
    const braise = Object.values(R).find((r) => r.onPickup?.some((o) => o.kind === 'maxEnergy'))!
    expect(relicGlyph(braise)).toBe('mana')
    expect(relicGlyph(R['cle-rouillee'])).toBeUndefined()
  })

  it('nom accessible : nom, rang, texte', () => {
    expect(relicLabel(R['sablier'])).toBe('Sablier, Relique rare, Chaque 3e tour : +1 mana')
  })
})
