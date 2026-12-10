import { describe, expect, it } from 'vitest'
import '../../game/data'
import { getContent } from '../../game/content'
import type { HeroId } from '../../game/types'
import { buildScene, resolveScene, sceneList } from './scenes'
import type { Act } from './scenes'

const SCREENS: Record<string, string> = {
  carte: 'map',
  repos: 'rest',
  tresor: 'treasure',
  marchand: 'shop',
  evenement: 'event',
  combat: 'combat',
  elite: 'combat',
  boss: 'combat',
}

describe('planche des écrans', () => {
  it('chaque scène de chaque acte s’ouvre sur son écran, pour chaque héros', () => {
    for (const act of [1, 2, 3] as Act[]) {
      const scenes = sceneList(act)
      expect(new Set(scenes.map((s) => s.id)).size, `acte ${act}`).toBe(scenes.length)
      for (const hero of Object.keys(getContent().heroes) as HeroId[]) {
        for (const s of scenes) {
          const run = buildScene(s.id, hero, act)
          const label = `${hero} acte ${act} ${s.id}`
          expect(run, label).not.toBeNull()
          expect(run?.act, label).toBe(act)
          expect(run?.screen, label).toBe(SCREENS[s.id.split(':')[0]])
          // PV entamés, cohérents avec les PV perdus (sinon le premier soin ou la première perte les ferait sauter).
          if (run) expect(run.hp + run.hpLost, label).toBe(run.maxHp)
          if (run) expect(run.hp, label).toBeLessThan(run.maxHp)
        }
      }
    }
  })

  it('tous les événements, et les combats de l’acte : un par lieu, ses élites et son boss', () => {
    const content = getContent()
    const scenes = sceneList(2)
    expect(scenes.filter((s) => s.group === 'Événements')).toHaveLength(Object.keys(content.events).length)
    const places = content.acts.find((a) => a.id === 2)?.places ?? []
    expect(scenes.filter((s) => s.id.startsWith('combat:')).map((s) => s.id.slice(7))).toEqual(places)
    expect(scenes.some((s) => s.id.startsWith('boss:'))).toBe(true)
    expect(buildScene('combat:boss', 'sentinelle', 2)).toBeNull()
    expect(buildScene('inconnue', 'sentinelle', 1)).toBeNull()
  })

  it('changer d’acte garde la nature de la scène', () => {
    const act3 = sceneList(3)
    expect(resolveScene(act3, 'repos')).toBe('repos')
    // La bibliothèque n'est pas un lieu de l'acte 3 : le premier combat de l'acte.
    expect(resolveScene(act3, 'combat:bibliotheque')).toBe(act3.find((s) => s.id.startsWith('combat:'))?.id)
    expect(resolveScene(act3, 'boss:a1-necromancien')).toBe('boss:a3-souverain')
  })

  it('rien n’est sauvegardé : la sauvegarde du joueur reste intacte', () => {
    const before = globalThis.localStorage?.getItem('cardshero.run.v2') ?? null
    buildScene('marchand', 'sentinelle', 1)
    expect(globalThis.localStorage?.getItem('cardshero.run.v2') ?? null).toBe(before)
  })
})
