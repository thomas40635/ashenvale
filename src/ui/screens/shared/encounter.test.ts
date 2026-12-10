import { describe, expect, it } from 'vitest'
import '../../../game/data'
import { getContent } from '../../../game/content'
import { DECOR_LOOKS, PLACE_LOOKS, placeLook } from '../../backdrop/looks'
import { DEFAULT_EVENT_DECOR, EVENT_DECORS, HOSTS, KIND_DECORS, encounterTitle, eventDecor } from './encounter'

describe('rencontres hors combat', () => {
  it('chaque événement du jeu a un décor attitré, qui a une illustration animée', () => {
    for (const id of Object.keys(getContent().events)) {
      expect(EVENT_DECORS[id], id).toBeTruthy()
      expect(placeLook(eventDecor(id)), id).not.toBeNull()
    }
  })

  it('les décors du marchand, du trésor, du repos et le décor par défaut existent', () => {
    for (const key of [...Object.values(KIND_DECORS), DEFAULT_EVENT_DECOR]) expect(placeLook(key), key).not.toBeNull()
    expect(eventDecor('inconnu')).toBe(DEFAULT_EVENT_DECOR)
  })

  it('les décors suivent les réglages des lieux : une ou deux lumières, valeurs dans les bornes, couleurs en jetons', () => {
    for (const [key, look] of Object.entries(DECOR_LOOKS)) {
      expect(PLACE_LOOKS[key], `${key} ne masque pas un lieu de combat`).toBeUndefined()
      expect(look.image, key).toBeTruthy()
      expect(look.lights.length, key).toBeGreaterThanOrEqual(1)
      expect(look.lights.length, key).toBeLessThanOrEqual(2)
      for (const v of [look.vanish[0], look.vanish[1], look.fog.density, look.particles.density]) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
      for (const c of [look.particles.color, ...look.lights.map((l) => l.color)]) expect(c.startsWith('--'), key).toBe(true)
    }
  })

  it('le titre du coin haut gauche dit la nature de la rencontre, comme la carte d’acte', () => {
    expect(encounterTitle('evenement')).toBe('Événement')
    expect(encounterTitle('marchand')).toBe('Marchand')
    expect(encounterTitle('tresor')).toBe('Trésor')
    expect(encounterTitle('repos')).toBe('Repos')
  })

  it('chaque hôte a un nom et une phrase courte', () => {
    for (const host of Object.values(HOSTS)) {
      expect(host.name.length).toBeGreaterThan(0)
      expect(host.text.length).toBeLessThanOrEqual(90)
    }
  })
})
