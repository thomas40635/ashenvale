import { describe, expect, it } from 'vitest'
import type { EnemyTier } from '../../../game/types'
import { STAGE } from '../../stage'
import {
  BOTTOM_ROW,
  CARD_W,
  EDGE,
  ENEMY_ROW,
  HAND,
  HAND_TEXT_MARGIN,
  HERO,
  HERO_BADGES,
  HERO_VITAL,
  HERO_VITALS,
  HERO_H,
  MANA,
  NO_BLEED,
  PILE_H,
  PILE_ORDER,
  PILE_W,
  PILES_W,
  PORTRAIT_W,
  POWERS,
  POWER_H,
  POWER_W,
  endButtonAnchor,
  enemyPlacement,
  handBase,
  handCardCenter,
  handOffset,
  handSlots,
  heroAnchor,
  heroBadgesBox,
  heroCardBox,
  manaBox,
  overlapsTopbar,
  pileBox,
  pileCenter,
  playLine,
  powerSlots,
  restBottomEdge,
  restTextDrop,
  rowCenter,
  slotCenter,
  tierSize,
} from './layout'

// Lecture du fichier de jetons (environnement node) ; import dynamique : les types node ne sont pas ceux de l'appli.
const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { readFileSync: (path: URL, encoding: 'utf8') => string }
const tokens = fs.readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8')
const token = (name: string): string => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)
  const v = m ? m[1].trim() : ''
  const ref = /^var\((--[\w-]+)\)$/.exec(v)
  return ref ? token(ref[1]) : v
}

const row = (...tiers: EnemyTier[]) => enemyPlacement(tiers.map((tier, i) => ({ uid: `e${i + 1}`, tier })))

/** Point le plus bas du bord bas des cartes au repos au-dessus de l'intervalle [a, b] (coordonnées de la zone sûre). */
function lowestOver(count: number, a: number, b: number): number {
  let low = -Infinity
  for (const s of handSlots(count)) {
    const [p, q] = restBottomEdge(s).map((pt) => ({ x: HAND.x + pt.x, y: HAND.bottom + pt.y }))
    for (let x = Math.max(a, Math.min(p.x, q.x)); x <= Math.min(b, Math.max(p.x, q.x)); x += 0.5) {
      low = Math.max(low, p.y + ((x - p.x) / (q.x - p.x)) * (q.y - p.y))
    }
  }
  return low
}

/** Haut d'un rond inscrit dans `r` à l'abscisse x. */
describe('placement des ennemis', () => {
  it('taille selon le rang', () => {
    expect(tierSize('boss')).toBe('lg')
    expect(tierSize('elite')).toBe('md')
    expect(tierSize('commun')).toBe('md')
    expect(tierSize('invocation')).toBe('sm')
  })

  it('un ennemi seul est centré ; tous posés sur la même ligne de sol', () => {
    const [a] = row('commun')
    expect(a.cx).toBe(ENEMY_ROW.x)
    expect(a.tilt).toBe(0)
    for (const s of row('boss', 'invocation', 'commun')) expect(s.cardTop + s.cardH).toBeCloseTo(ENEMY_ROW.ground, 1)
  })

  it('ligne centrée, sans chevauchement, tournée vers le centre', () => {
    const slots = row('commun', 'elite', 'commun')
    expect((slots[0].cx + slots[2].cx) / 2).toBeCloseTo(ENEMY_ROW.x, 1)
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].cx - slots[i].width / 2).toBeGreaterThanOrEqual(slots[i - 1].cx + slots[i - 1].width / 2)
    }
    expect(slots[0].tilt).toBeGreaterThan(0)
    expect(slots[2].tilt).toBeLessThan(0)
  })

  it('jusqu’à cinq ennemis tiennent dans la largeur permise, sans toucher la barre globale', () => {
    const worst = row('boss', 'boss', 'elite', 'elite', 'elite')
    const left = worst[0].cx - worst[0].width / 2
    const right = worst[4].cx + worst[4].width / 2
    expect(right - left).toBeLessThanOrEqual(ENEMY_ROW.maxWidth + 0.5)
    expect(left).toBeGreaterThanOrEqual(0)
    expect(right).toBeLessThanOrEqual(STAGE.width)
    // Hydre : boss au milieu de ses têtes.
    for (const s of row('invocation', 'boss', 'invocation', 'invocation', 'invocation')) expect(overlapsTopbar(s)).toBe(false)
    for (const s of row('elite', 'elite', 'elite', 'elite', 'elite')) expect(overlapsTopbar(s)).toBe(false)
  })

  it('les largeurs suivent le rang (avant resserrement)', () => {
    const [boss, inv] = row('boss', 'invocation')
    expect(boss.width).toBe(PORTRAIT_W.lg)
    expect(inv.width).toBe(PORTRAIT_W.sm)
    expect(slotCenter(boss).y).toBeCloseTo(ENEMY_ROW.ground - boss.cardH / 2, 5)
  })

  it('centre de la ligne : la moyenne des centres (cartes sur tous les ennemis)', () => {
    const slots = row('commun', 'commun', 'commun')
    expect(rowCenter(slots).x).toBeCloseTo(ENEMY_ROW.x, 5)
    expect(rowCenter(slots).y).toBeCloseTo(slotCenter(slots[0]).y, 5)
    expect(rowCenter([])).toEqual({ x: STAGE.width / 2, y: expect.any(Number) })
  })
})

describe('main en éventail', () => {
  it('cartes au repos réduites ; la carte survolée se redresse à pleine taille sans bouger son bas', () => {
    const rest = handSlots(5)
    expect(rest.every((s) => s.scale === HAND.rest && !s.lifted)).toBe(true)
    const hover = handSlots(5, 2)
    expect(hover[2]).toMatchObject({ scale: 1, rot: 0, y: 0, lifted: true })
    expect(hover[2].z).toBeGreaterThan(Math.max(...hover.filter((_, i) => i !== 2).map((s) => s.z)))
  })

  it('les voisines s’écartent dans une main serrée ; la carte choisie se soulève plus haut', () => {
    const tight = handSlots(10)
    const hover = handSlots(10, 4)
    expect(hover[3].x).toBeLessThan(tight[3].x)
    expect(hover[5].x).toBeGreaterThan(tight[5].x)
    const sel = handSlots(10, null, 4)
    expect(sel[4].y).toBe(HAND.selectY)
    expect(sel[4].y).toBeLessThan(hover[4].y)
  })

  it('au repos, le texte des cartes des bords reste au-dessus du bas de la scène (1 à 10 cartes)', () => {
    for (let n = 1; n <= 10; n++) {
      for (const s of handSlots(n)) {
        expect(HAND.bottom + restTextDrop(s), `${n} cartes`).toBeLessThanOrEqual(STAGE.height - HAND_TEXT_MARGIN)
      }
    }
    // Une petite main ne bouge pas.
    expect(handSlots(1)[0].y).toBe(0)
  })

  it('la main tient entre les cartes des pouvoirs et la pioche, même la carte du bord survolée', () => {
    const half = (CARD_W * HAND.rest) / 2
    const rest = handSlots(10)
    const powers = powerSlots()[0]
    expect(HAND.x + rest[0].x - half).toBeGreaterThan(powers.x + powers.width + EDGE)
    expect(HAND.x + rest[9].x + half).toBeLessThan(pileBox('draw').x)
    expect(HAND.x + handSlots(10, 0)[0].x - CARD_W / 2).toBeGreaterThan(powers.x + powers.width)
    const hovered = handSlots(10, 9)[9]
    expect(HAND.x + hovered.x + CARD_W / 2).toBeLessThan(pileBox('draw').x)
  })

  it('la rangée pleine des pastilles du héros s’arrête avant la carte la plus à gauche de la main (1 à 10 cartes)', () => {
    const end = heroAnchor().x + HERO_BADGES.max * HERO_BADGES.slot
    expect(end).toBeGreaterThan(heroAnchor().x + HERO.width)
    for (let n = 1; n <= 10; n++) {
      const [left] = restBottomEdge(handSlots(n)[0])
      expect(end + EDGE, `${n} cartes`).toBeLessThan(HAND.x + left.x)
    }
    expect(token('--effect-badge-lg')).toBe('34px')
    expect(token('--sp-2')).toBe('8px')
  })

  it('décalage d’une carte vers un point : son centre y arrive, quel que soit le débord de la surface', () => {
    for (const bleed of [NO_BLEED, { x: 0, y: 50 }, { x: 120, y: 0 }]) {
      const target = pileCenter('draw', bleed)
      const off = handOffset(target, 0.3, bleed)
      const c = handCardCenter({ x: off.x, y: off.y, rot: 0, scale: 0.3, z: 0, lifted: false }, bleed)
      expect(c.x).toBeCloseTo(target.x, 5)
      expect(c.y).toBeCloseTo(target.y, 5)
    }
  })

  it('main vide', () => {
    expect(handSlots(0)).toEqual([])
  })
})

describe('rangée du bas : mana ; cartes des pouvoirs', () => {
  it('le mana est centré sous la main, dans la rangée du bas, au-dessus de la marge', () => {
    const mana = manaBox()
    expect(mana.y + mana.height).toBe(STAGE.height - EDGE)
    expect(mana.y).toBeGreaterThan(HAND.bottom)
    expect(mana.x + mana.width / 2).toBe(HAND.x)
  })

  it('deux cartes de pouvoir l’une sous l’autre à droite de la carte du héros : à elles deux, écart compris, sa hauteur', () => {
    const slots = powerSlots()
    const card = heroCardBox()
    expect(slots).toHaveLength(POWERS.count)
    expect(card.height).toBeCloseTo(HERO.width * (88 / 63), 6)
    expect(card.y + card.height).toBeCloseTo(STAGE.height - EDGE - HERO_VITAL - HERO.gap, 6)
    for (const s of slots) {
      expect(s.x).toBe(card.x + card.width + POWERS.gap)
      expect(s.width).toBeCloseTo(POWER_W, 6)
      expect(s.height).toBeCloseTo(POWER_H, 6)
      expect(s.height / s.width).toBeCloseTo(88 / 63, 6)
    }
    expect(slots[0].y).toBeCloseTo(card.y, 6)
    expect(slots[1].y - (slots[0].y + slots[0].height)).toBeCloseTo(POWERS.gap, 6)
    expect(slots[1].y + slots[1].height).toBeCloseTo(card.y + card.height, 6)
    expect(slots[0].height * 2 + POWERS.gap).toBeCloseTo(HERO_H, 6)
  })

  it('sous la carte du héros, trois cercles de vie égaux qui font à eux trois sa largeur ; les pouvoirs restent au-dessus', () => {
    expect(HERO_VITALS * HERO_VITAL + (HERO_VITALS - 1) * HERO.gap).toBeCloseTo(HERO.width, 6)
    const card = heroCardBox()
    expect(card.y + card.height + HERO.gap + HERO_VITAL).toBeCloseTo(STAGE.height - EDGE, 6)
    const [, last] = powerSlots()
    expect(last.y + last.height + HERO.gap + HERO_VITAL).toBeCloseTo(STAGE.height - EDGE, 6)
  })

  it('les pastilles du héros au-dessus de sa carte, à un écart d’elle', () => {
    const card = heroCardBox()
    const row = heroBadgesBox()
    expect(row.x).toBe(card.x)
    expect(row.y + row.height + HERO.gap).toBeCloseTo(card.y, 6)
  })

  it('les cartes au repos ne touchent pas le compteur de mana (1 à 10 cartes)', () => {
    const mana = manaBox()
    for (let n = 1; n <= 10; n++) {
      expect(lowestOver(n, mana.x, mana.x + mana.width), `${n} cartes`).toBeLessThan(mana.y)
    }
    expect(BOTTOM_ROW.clear).toBeGreaterThan(0)
  })

  it('la ligne de jeu du glisser-déposer reste au-dessus des cartes au repos', () => {
    const restTop = HAND.bottom - CARD_W * HAND.rest * (88 / 63)
    expect(playLine()).toBeLessThan(restTop)
  })
})

describe('ancrage aux bords de la surface', () => {
  it('marge des bords : celle des jetons --hud-side et --hud-bottom', () => {
    expect(token('--hud-side')).toBe(`${EDGE}px`)
    expect(token('--hud-bottom')).toBe(`${EDGE}px`)
    expect(token('--hero-w')).toBe(`${HERO.width}px`)
    expect(token('--hero-gap')).toBe(`${HERO.gap}px`)
    expect(token('--hero-badges-h')).toBe(`${HERO.badgesH}px`)
    expect(token('--combat-pile-w')).toBe(`${PILE_W}px`)
    expect(token('--sp-3')).toBe(`${MANA.gap}px`)
  })

  it('en 16:9, tout tient dans la zone sûre : héros en bas à gauche, piles en bas à droite, dans l’ordre pioche, défausse, éphémères', () => {
    expect(heroAnchor()).toEqual({ x: EDGE, bottom: STAGE.height - EDGE })
    const xs = PILE_ORDER.map((p) => pileBox(p).x)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    expect(pileBox('exhaust').x + PILE_W).toBe(STAGE.width - EDGE)
    expect(pileBox('draw').y + PILE_H).toBe(STAGE.height - EDGE)
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(PILE_W)
    const end = endButtonAnchor()
    expect(end.right).toBe(EDGE)
    expect(STAGE.height - end.bottom).toBeLessThan(pileBox('exhaust').y)
    // De toute la largeur des trois piles.
    expect(end.width).toBe(PILES_W)
    expect(STAGE.width - end.right - end.width).toBe(pileBox('draw').x)
  })

  it('fenêtre plus haute ou plus large : les éléments ancrés suivent les bords, la main suit le bas, les ennemis ne bougent pas', () => {
    const tall = { x: 0, y: 50 }
    expect(pileBox('discard', tall).y - pileBox('discard').y).toBe(50)
    expect(heroAnchor(tall).bottom - heroAnchor().bottom).toBe(50)
    expect(powerSlots(tall)[0].y - powerSlots()[0].y).toBe(50)
    expect(handBase(tall).y - handBase().y).toBe(50)
    expect(playLine(tall) - playLine()).toBe(50)
    expect(manaBox(tall).y - manaBox().y).toBe(50)
    const wide = { x: 120, y: 0 }
    expect(heroAnchor(wide).x).toBe(EDGE - 120)
    expect(powerSlots(wide)[1].x - powerSlots()[1].x).toBe(-120)
    expect(pileBox('exhaust', wide).x - pileBox('exhaust').x).toBe(120)
    expect(endButtonAnchor(wide).right).toBe(EDGE - 120)
    expect(handBase(wide)).toEqual(handBase())
    expect(manaBox(wide)).toEqual(manaBox())
  })
})
