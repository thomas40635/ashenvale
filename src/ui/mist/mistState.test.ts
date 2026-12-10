import { afterEach, describe, expect, it } from 'vitest'
import {
  MIST_DEPTH,
  MIST_MS,
  MIST_STEP,
  advanceWisps,
  approach,
  getMist,
  makeWisps,
  mistDuration,
  mistEase,
  mistIn,
  mistOut,
  mistReveal,
  mistVeil,
  mistWalk,
  projectWisp,
  resetMist,
  seeded,
  spawnWisp,
  stepBob,
  subscribeMist,
  wispEdge,
  wispFade,
} from './mistState'
import { fogShapeAlpha } from './mistSprites'

// Lecture du fichier de jetons (environnement node) ; import dynamique : les types node ne sont pas ceux de l'appli.
const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { readFileSync: (path: URL, encoding: 'utf8') => string }
const tokens = fs.readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8')
const token = (name: string): string => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)
  return m ? m[1].trim() : ''
}

const ASPECT = 16 / 9

afterEach(() => resetMist())

describe('brume entre les lieux : ordres', () => {
  it('s’installe puis se dissipe ; un ordre répété ne relance rien', () => {
    const seen: number[] = []
    const stop = subscribeMist(() => seen.push(getMist().level))
    mistIn(900)
    mistIn(400)
    expect(getMist()).toMatchObject({ level: 1, ms: 900 })
    mistOut(1500)
    mistOut(10)
    expect(getMist()).toMatchObject({ level: 0, ms: 1500 })
    expect(seen).toEqual([1, 0])
    stop()
    mistIn(100)
    expect(seen).toEqual([1, 0])
  })

  it('voile du menu : la même brume, posée sans marcher ; on en part épaisse, il se garde en se dissipant', () => {
    mistVeil(1500)
    mistVeil(10)
    expect(getMist()).toMatchObject({ level: 1, veil: true, ms: 1500, seq: 1 })
    mistIn(900)
    expect(getMist()).toMatchObject({ level: 1, veil: false, ms: 900, seq: 2 })
    mistVeil(1500)
    mistOut(1500)
    expect(getMist()).toMatchObject({ level: 0, veil: true, seq: 4 })
    mistVeil(1500)
    expect(getMist()).toMatchObject({ level: 1, veil: true, seq: 5 })
  })

  it('on se remet en marche (la carte se baisse) sans toucher à l’épaisseur ; une marche nulle ne compte pas', () => {
    mistIn(900)
    const before = getMist()
    let calls = 0
    const stop = subscribeMist(() => calls++)
    mistWalk(680)
    mistWalk(0)
    stop()
    expect(calls).toBe(1)
    expect(getMist()).toMatchObject({ level: 1, seq: before.seq, walk: before.walk + 1, walkMs: 680 })
  })

  it('durées : à la vitesse du réglage, nulles en animations réduites', () => {
    expect(mistDuration(900, 1, false)).toBe(900)
    expect(mistDuration(900, 2, false)).toBe(450)
    expect(mistDuration(900, 1.5, true)).toBe(0)
    expect(mistDuration(900, 0, false)).toBe(900)
  })

  it('les durées sont celles des jetons', () => {
    expect(token('--mist-in')).toBe(`${MIST_MS.in}ms`)
    expect(token('--mist-out')).toBe(`${MIST_MS.out}ms`)
  })

  it('couches : la brume couvre la main du combat, la carte se tient devant elle, la barre globale au-dessus', () => {
    const z = (name: string) => Number(token(name))
    expect(z('--z-mist')).toBeGreaterThan(z('--z-combat-flight'))
    expect(z('--z-over-mist')).toBeGreaterThan(z('--z-mist'))
    expect(z('--z-topbar')).toBeGreaterThan(z('--z-over-mist'))
    // Les visionneuses et le tampon du combat passent toujours devant la barre globale.
    expect(z('--z-combat-viewer')).toBeGreaterThan(z('--z-topbar'))
  })

  it('courbe douce, de 0 à 1', () => {
    expect(mistEase(0)).toBeCloseTo(0)
    expect(mistEase(1)).toBeCloseTo(1)
    expect(mistEase(0.5)).toBeCloseTo(0.5)
    expect(mistEase(2)).toBeCloseTo(1)
  })

  it('les bords d’abord en s’installant, le centre d’abord en se dissipant ; levée, rien ; épaisse, tout', () => {
    for (const edge of [0, 0.5, 1]) {
      expect(mistReveal(0, edge)).toBe(0)
      expect(mistReveal(1, edge)).toBe(1)
    }
    let last = -1
    for (let l = 0; l <= 1.0001; l += 0.05) {
      expect(mistReveal(l, 1)).toBeGreaterThanOrEqual(mistReveal(l, 0))
      expect(mistReveal(l, 0.5)).toBeGreaterThanOrEqual(last)
      last = mistReveal(l, 0.5)
    }
    expect(mistReveal(0.5, 1)).toBeGreaterThan(mistReveal(0.5, 0) + 0.3)
  })
})

describe('brume entre les lieux : on la traverse', () => {
  it('même graine, même brume ; toutes les nappes entre le proche et le lointain', () => {
    const wisps = makeWisps()
    expect(makeWisps()).toEqual(wisps)
    expect(makeWisps(34, 8)).not.toEqual(wisps)
    for (const w of wisps) {
      expect(w.z).toBeGreaterThanOrEqual(MIST_DEPTH.near)
      expect(w.z).toBeLessThanOrEqual(MIST_DEPTH.far)
    }
    expect(wisps.some((w) => w.light)).toBe(true)
    expect(wisps.some((w) => !w.light)).toBe(true)
  })

  it('une nappe qui approche grandit et s’écarte du centre (on avance vers elle)', () => {
    const w = { ...spawnWisp(seeded(3), 2, ASPECT), x: 0.6, y: -0.4 }
    const far = projectWisp(w, ASPECT)
    const near = projectWisp({ ...w, z: 0.8 }, ASPECT)
    expect(near.ry).toBeGreaterThan(far.ry * 2)
    expect(near.rx).toBeGreaterThan(far.rx * 2)
    expect(near.x - 0.5).toBeGreaterThan(far.x - 0.5)
    expect(near.y - 0.5).toBeLessThan(far.y - 0.5)
    // Sur l'axe du regard, elle reste au centre.
    const axis = projectWisp({ ...w, x: 0, y: 0 }, ASPECT)
    expect(axis.x).toBeCloseTo(0.5)
    expect(axis.y).toBeCloseTo(0.5)
    expect(wispEdge(axis)).toBe(0)
    expect(wispEdge({ x: 0, y: 0 })).toBe(1)
  })

  it('elle naît au loin, s’efface en nous dépassant, se voit entre les deux', () => {
    expect(wispFade(MIST_DEPTH.far)).toBe(0)
    expect(wispFade(MIST_DEPTH.near)).toBe(0)
    expect(wispFade((MIST_DEPTH.near + MIST_DEPTH.far) / 2)).toBe(1)
  })

  it('en avançant, les nappes approchent ; celles qui nous dépassent ou sortent du champ renaissent au loin', () => {
    const rand = seeded(5)
    const wisps = makeWisps(34, 5)
    const before = wisps.map((w) => ({ ...w }))
    advanceWisps(wisps, 0.1, 0, ASPECT, rand)
    for (let i = 0; i < wisps.length; i++) {
      const reborn = wisps[i].z > before[i].z
      if (reborn) expect(wisps[i].z).toBeGreaterThanOrEqual(MIST_DEPTH.far)
      else expect(wisps[i].z).toBeCloseTo(before[i].z - 0.1)
    }
    // Une nappe qui nous dépasse renaît, et dans le champ.
    const passing = [{ ...before[0], z: MIST_DEPTH.near + 0.01, x: 0, y: 0 }]
    advanceWisps(passing, 0.05, 0, ASPECT, rand)
    expect(passing[0].z).toBeGreaterThanOrEqual(MIST_DEPTH.far)
    const p = projectWisp(passing[0], ASPECT)
    expect(p.x).toBeGreaterThan(-0.1)
    expect(p.x).toBeLessThan(1.1)
    // Longue marche : la brume ne s'épuise pas, toutes les nappes restent entre le proche et le lointain.
    for (let i = 0; i < 400; i++) advanceWisps(wisps, 0.03, 0.002, ASPECT, rand)
    expect(wisps).toHaveLength(34)
    for (const w of wisps) {
      expect(w.z).toBeGreaterThanOrEqual(MIST_DEPTH.near)
      expect(w.z).toBeLessThanOrEqual(MIST_DEPTH.far + 0.5)
    }
  })

  it('on se met en marche et on s’arrête en douceur, sans dépasser l’allure voulue', () => {
    let pace = 0.1
    const seen: number[] = []
    for (let i = 0; i < 30; i++) {
      pace = approach(pace, 1.8, 1 / 60, 0.28)
      seen.push(pace)
    }
    expect(seen.every((v, i) => v <= 1.8 && (i === 0 || v > seen[i - 1]))).toBe(true)
    expect(seen[seen.length - 1]).toBeGreaterThan(1.5)
    expect(approach(1, 0, 0, 0.5)).toBe(1)
    expect(approach(1, 0, 0.1, 0)).toBe(0)
  })

  it('le pas balance la vue en marchant, pas à l’arrêt', () => {
    for (const phase of [0, 0.7, 1.6, 2.9]) expect(stepBob(phase, 0)).toBeCloseTo(0)
    const swing = [0, 0.4, 0.8, 1.2, 1.57].map((phase) => stepBob(phase, 1))
    expect(Math.max(...swing) - Math.min(...swing)).toBeCloseTo(MIST_STEP.bob, 3)
  })
})

describe('brume entre les lieux : dessins des nappes', () => {
  it('nuls au bord du carré, pleins au cœur, effilochés, et stables', () => {
    const n = 48
    const a = fogShapeAlpha(n, 11)
    expect(fogShapeAlpha(n, 11)).toEqual(a)
    expect(fogShapeAlpha(n, 18)).not.toEqual(a)
    for (const k of [0, n - 1, n * (n - 1), n * n - 1]) expect(a[k]).toBe(0)
    const ring = []
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(i - n / 2, j - n / 2) < n * 0.25) ring.push(a[j * n + i])
    expect(Math.max(...ring)).toBeGreaterThan(0.5)
    // Effilochée : au cœur même, l'opacité varie (une tache lisse ne ferait pas sentir qu'on avance).
    expect(Math.max(...ring) - Math.min(...ring)).toBeGreaterThan(0.2)
    for (const v of a) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
  })
})
