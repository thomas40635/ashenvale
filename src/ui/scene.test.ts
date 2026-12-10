import { describe, expect, it } from 'vitest'
import '../game/data'
import { getContent } from '../game/content'
import { newRun } from '../game/run'
import type { RunState } from '../game/types'
import { STAGE, STAGE_16_9 } from './stage'
import { ambienceFor, roman, safeArea, screenKey, stageScale, stageSize, tableAmbiance, themeFor } from './scene'

const base = (): RunState => newRun('sentinelle', 11)

describe('stageScale', () => {
  it('fait tenir 1600×900 dans la fenêtre, sans défilement', () => {
    expect(stageScale(1600, 900)).toBe(1)
    expect(stageScale(800, 900)).toBe(0.5)
    expect(stageScale(1600, 450)).toBe(0.5)
    expect(stageScale(3200, 1800)).toBe(2)
    const s = stageScale(1280, 1000)
    expect(1600 * s).toBeLessThanOrEqual(1280)
    expect(900 * s).toBeLessThanOrEqual(1000)
  })
  it('valeur sûre pour une fenêtre vide', () => {
    expect(stageScale(0, 0)).toBe(1)
  })
})

describe('stageSize : la surface remplit la fenêtre', () => {
  // Fenêtres vérifiées à la main : [largeur, hauteur, surface logique attendue, échelle]
  const cases: [number, number, number, number, number][] = [
    [1600, 900, 1600, 900, 1],
    [1440, 900, 1600, 1000, 0.9],
    [1280, 800, 1600, 1000, 0.8],
    [1920, 1080, 1600, 900, 1.2],
    [1920, 1200, 1600, 1000, 1.2],
    [2560, 1080, 2133.34, 900, 1.2],
    [1024, 768, 1600, 1200, 0.64],
  ]

  it.each(cases)('%i × %i : surface %f × %f à l’échelle %f', (vw, vh, w, h, s) => {
    const size = stageSize(vw, vh)
    expect(size.scale).toBeCloseTo(s, 10)
    expect(size.width).toBeCloseTo(w, 2)
    expect(size.height).toBeCloseTo(h, 2)
  })

  it('aucune bande : la surface affichée couvre la fenêtre, sans la dépasser de plus d’un centième de px logique', () => {
    for (const [vw, vh] of [...cases.map(([w, h]) => [w, h]), [1366, 768], [3440, 1440], [1000, 1000], [2560, 1600], [801, 599]]) {
      const { width, height, scale } = stageSize(vw, vh)
      expect(width * scale, `${vw}×${vh}`).toBeGreaterThanOrEqual(vw - 1e-9)
      expect(height * scale, `${vw}×${vh}`).toBeGreaterThanOrEqual(vh - 1e-9)
      expect(width * scale - vw, `${vw}×${vh}`).toBeLessThan(0.01 * scale + 1e-9)
      expect(height * scale - vh, `${vw}×${vh}`).toBeLessThan(0.01 * scale + 1e-9)
    }
  })

  it('jamais moins que la zone sûre ; une seule dimension grandit (l’autre vaut 1600 ou 900)', () => {
    for (const [vw, vh] of [[1440, 900], [2560, 1080], [1024, 768], [700, 1400], [4000, 900]]) {
      const { width, height } = stageSize(vw, vh)
      expect(width).toBeGreaterThanOrEqual(STAGE.width)
      expect(height).toBeGreaterThanOrEqual(STAGE.height)
      expect(width === STAGE.width || height === STAGE.height, `${vw}×${vh}`).toBe(true)
    }
  })

  it('zone sûre : 1600 × 900 centrée dans la surface', () => {
    expect(stageSize(1440, 900).safe).toEqual({ left: 0, top: 50, width: 1600, height: 900 })
    expect(stageSize(1024, 768).safe).toEqual({ left: 0, top: 150, width: 1600, height: 900 })
    expect(stageSize(1920, 1080).safe).toEqual({ left: 0, top: 0, width: 1600, height: 900 })
    const wide = stageSize(2560, 1080)
    expect(wide.safe.left).toBeCloseTo(266.67, 2)
    expect(wide.safe.top).toBe(0)
    expect(wide.safe.left * 2 + wide.safe.width).toBeCloseTo(wide.width, 6)
    expect(safeArea(1700, 1000)).toEqual({ left: 50, top: 50, width: 1600, height: 900 })
    expect(safeArea(1200, 800)).toEqual({ left: 0, top: 0, width: 1600, height: 900 })
  })

  it('fenêtre vide ou invalide : la scène 16:9 à l’échelle 1', () => {
    expect(stageSize(0, 0)).toEqual(STAGE_16_9)
    expect(stageSize(Number.NaN, 900)).toEqual(STAGE_16_9)
    expect(stageSize(-5, -5)).toEqual(STAGE_16_9)
  })
})

describe('écran et ambiances', () => {
  it('clé d’écran : accueil sans run, écran de la run sinon', () => {
    expect(screenKey(null)).toBe('title')
    expect(screenKey(base())).toBe('map')
  })

  it('nappe sonore selon l’écran, boss compris', () => {
    const run = base()
    expect(ambienceFor(null)).toBe('titre')
    expect(ambienceFor(run)).toBe('carte')
    expect(ambienceFor({ ...run, screen: 'rest' })).toBe('repos')
    const combat = { kind: 'combat' } as NonNullable<RunState['combat']>
    expect(ambienceFor({ ...run, screen: 'combat', combat })).toBe('combat')
    expect(ambienceFor({ ...run, screen: 'combat', combat: { ...combat, kind: 'boss' } })).toBe('boss')
    const forge = { purpose: 'upgrade', returnTo: 'map', cancelTo: 'rest', cancellable: true } as const
    expect(ambienceFor({ ...run, screen: 'cardSelect', cardSelect: forge })).toBe('repos')
  })

  it('thème principal hors des étapes : accueil, carte, fin d’acte, victoire, défaite ; jamais dans une étape', () => {
    const run = base()
    expect(themeFor(null)).toBe(true)
    for (const screen of ['map', 'actComplete', 'victory', 'defeat'] as const) expect(themeFor({ ...run, screen }), screen).toBe(true)
    for (const screen of ['combat', 'reward', 'levelup', 'event', 'rest', 'treasure', 'shop', 'cardSelect'] as const)
      expect(themeFor({ ...run, screen }), screen).toBe(false)
  })

  it('table : teinte du lieu du nœud courant en combat et en récompense', () => {
    const run = base()
    const node = run.map.nodes.find((n) => n.placeId)
    if (!node?.placeId) throw new Error('aucun lieu')
    const art = getContent().places[node.placeId].art
    expect(tableAmbiance({ ...run, nodeId: node.id, screen: 'reward' })).toBe(art)
    expect(tableAmbiance(run)).toBe('neutre')
    expect(tableAmbiance(null)).toBe('neutre')
    expect(tableAmbiance({ ...run, screen: 'rest' })).toBe('volcan')
  })

  it('chiffres romains des actes', () => {
    expect([1, 2, 3].map(roman)).toEqual(['I', 'II', 'III'])
  })
})
