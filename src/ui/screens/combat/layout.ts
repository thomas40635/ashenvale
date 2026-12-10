// Géométrie de la table de combat (pure, testée), en px logiques de la zone sûre 1600 × 900 (la racine de l'écran).
// Toutes les positions des éléments animés en dérivent : les vols de cartes n'ont rien à mesurer.
// Les ennemis et la main restent centrés dans la zone sûre. Le héros, les piles, la fin du tour et la rangée du mana
// s'ancrent aux bords de la surface (Stage.tsx) : leur position dépend du débord de la surface (Bleed).
import type { EnemyTier } from '../../../game/types'
import { fanLayout } from '../../components/fanLayout'
import { STAGE, TOPBAR_ZONE } from '../../stage'
import type { PileName } from './piles'

export interface Point {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Débord de la surface autour de la zone sûre, de chaque côté (useStageSize().safe.left et .top) : nul en 16:9,
 * vertical dans une fenêtre plus haute (16:10, 4:3), horizontal dans une fenêtre plus large.
 */
export interface Bleed {
  x: number
  y: number
}

export const NO_BLEED: Bleed = { x: 0, y: 0 }

/** Marge des éléments ancrés aux bords de la surface : égale aux jetons --hud-side et --hud-bottom (vérifié par les tests). */
export const EDGE = 16

/** Bord gauche, bord droit et bas utiles de la surface (marges comprises), en coordonnées de la zone sûre. */
const leftEdge = (b: Bleed) => EDGE - b.x
const rightEdge = (b: Bleed) => STAGE.width + b.x - EDGE
const bottomEdge = (b: Bleed) => STAGE.height + b.y - EDGE

/** Proportion des cartes et des portraits (63 × 88). */
export const CARD_RATIO = 88 / 63

/** Largeur de rendu d'une carte de la main à pleine taille (survol, ciblage). */
export const CARD_W = 200
export const CARD_H = CARD_W * CARD_RATIO

/**
 * Rangée sous la main, ancrée en bas de la surface : le compteur de mana au centre.
 * `clear` : écart entre le bas des cartes au repos et le haut de la rangée (les coins des cartes inclinées descendent
 * un peu plus bas que leur centre ; les tests vérifient qu'aucune ne touche le mana).
 */
export const BOTTOM_ROW = { height: 56, clear: 10 } as const

export const HAND = {
  /** Centre horizontal de la main. */
  x: STAGE.width / 2,
  /** Bas des cartes au repos, en 16:9 (il suit le bas de la surface) : juste au-dessus de la rangée du mana. */
  bottom: STAGE.height - EDGE - BOTTOM_ROW.height - BOTTOM_ROW.clear,
  /** Échelle d'une carte au repos dans l'éventail. */
  rest: 0.72,
  /** Échelle d'une carte en vol. */
  flight: 0.62,
  maxWidth: 780,
  /** Inclinaison 3D des cartes au repos (degrés). */
  tilt: 12,
  /** Soulèvement d'une carte choisie (ciblage, clavier). */
  selectY: -26,
  /** Au-dessus de cette ligne (en 16:9, elle suit la main), une carte relâchée est jouée (glisser-déposer). */
  playLine: STAGE.height - EDGE - BOTTOM_ROW.height - BOTTOM_ROW.clear - 248,
} as const

/** Point d'ancrage de la main (centre du bas des cartes au repos) : la main suit le bas de la surface. */
export function handBase(b: Bleed = NO_BLEED): Point {
  return { x: HAND.x, y: HAND.bottom + b.y }
}

/** Ligne de jeu du glisser-déposer, qui suit la main. */
export function playLine(b: Bleed = NO_BLEED): number {
  return HAND.playLine + b.y
}

/**
 * Compteur de mana sous la main : sa zone, centrée sur l'axe de la main. Le chiffre et les losanges du max s'y centrent
 * ensemble (EnergyPips en rangée) ; un losange en plus (mana bonus, manque d'une carte trop chère) déborde à droite
 * sans rien déplacer. numberW et pipsW réservent la place d'un chiffre à deux rangs et de cinq losanges.
 */
export const MANA = { numberW: 40, pipsW: 96, gap: 12 } as const
// gap égale le jeton --sp-3 (écart entre le chiffre et les losanges, EnergyPips en rangée).

export function manaBox(b: Bleed = NO_BLEED): Rect {
  const width = MANA.numberW + MANA.gap + MANA.pipsW
  return { x: HAND.x - width / 2, y: bottomEdge(b) - BOTTOM_ROW.height, width, height: BOTTOM_ROW.height }
}

/** Largeurs des portraits : doivent égaler les jetons --portrait-w-lg / --portrait-w / --portrait-w-sm. */
export const PORTRAIT_W = { lg: 270, md: 200, sm: 140 } as const
export type PortraitTierSize = keyof typeof PORTRAIT_W

export const ENEMY_ROW = {
  x: STAGE.width / 2,
  /** Bas des cartes de portrait : les ennemis se tiennent sur la même ligne. */
  ground: 440,
  gap: 30,
  maxWidth: 1340,
  /** Hauteur réservée à l'intention au-dessus d'un portrait de largeur 200 (proportionnelle). */
  intentH: 44,
  /** Rotation maximale (degrés) des portraits des extrémités, tournés vers le centre. */
  tilt: 7,
} as const

/**
 * Zone du héros, au coin bas gauche de la surface : rangée de pastilles, carte du héros, cercles de vie. La largeur
 * égale le jeton --hero-w (la carte, de la taille d'un ennemi commun) ; `gap` et `badgesH` égalent les jetons
 * --hero-gap et --hero-badges-h (écart entre deux rangs et entre deux cercles, hauteur de la rangée de pastilles).
 */
export const HERO = { width: 200, gap: 8, badgesH: 44 } as const
export const HERO_H = HERO.width * CARD_RATIO
/** Cercles de vie sous la carte (PV, armure, emplacement à venir) : trois, écarts compris, sur la largeur de la carte. */
export const HERO_VITALS = 3
export const HERO_VITAL = (HERO.width - (HERO_VITALS - 1) * HERO.gap) / HERO_VITALS

/**
 * Rangée de pastilles au-dessus de la carte du héros (passif, Pouvoirs posés, altérations) : elle part du bord gauche
 * de la zone et peut la dépasser à droite, sur la table vide, jusqu'à `max` pastilles ; au-delà, « +N » regroupe le
 * reste.
 * `slot` : encombrement d'une grande pastille (rond de 34 px, sa valeur centrée dessous est moins large que lui,
 * écart de 8 px : jetons --effect-badge-lg et --sp-2). Les tests vérifient que la rangée pleine s'arrête avant la
 * carte la plus à gauche de la main.
 */
export const HERO_BADGES = { max: 8, slot: 42 } as const

/** Coin bas gauche de la zone du héros (marges comprises). */
export function heroAnchor(b: Bleed = NO_BLEED): { x: number; bottom: number } {
  return { x: leftEdge(b), bottom: bottomEdge(b) }
}

/** Carte du héros, au-dessus des cercles de vie. */
export function heroCardBox(b: Bleed = NO_BLEED): Rect {
  const bottom = bottomEdge(b) - HERO_VITAL - HERO.gap
  return { x: leftEdge(b), y: bottom - HERO_H, width: HERO.width, height: HERO_H }
}

/** Rangée de pastilles du héros, au-dessus de sa carte (sa largeur : `max` pastilles). */
export function heroBadgesBox(b: Bleed = NO_BLEED): Rect {
  const card = heroCardBox(b)
  return { x: card.x, y: card.y - HERO.gap - HERO.badgesH, width: HERO_BADGES.max * HERO_BADGES.slot, height: HERO.badgesH }
}

/**
 * Cartes des deux pouvoirs du héros (PowerBar : nom, coût en losanges, glyphe, délai qui se recharge), l'une sous
 * l'autre à droite de la carte du héros : à elles deux, écart compris, elles ont sa hauteur. L'emplacement 1 (touche A)
 * en haut, l'emplacement 2 (touche Z) en bas. Réservées : rien d'autre ne s'y pose.
 */
export const POWERS = { count: 2, gap: 8 } as const
export const POWER_H = (HERO_H - POWERS.gap * (POWERS.count - 1)) / POWERS.count
export const POWER_W = POWER_H / CARD_RATIO

export function powerSlots(b: Bleed = NO_BLEED): Rect[] {
  const card = heroCardBox(b)
  const x = card.x + card.width + POWERS.gap
  return Array.from({ length: POWERS.count }, (_, i) => ({ x, y: card.y + i * (POWER_H + POWERS.gap), width: POWER_W, height: POWER_H }))
}

/** Piles au coin bas droit, de gauche à droite : pioche (dos), défausse et éphémères (faces visibles). */
export const PILE_W = 72
export const PILE_H = PILE_W * CARD_RATIO
/** Écart entre deux piles : le compteur de chaque pile déborde à droite. */
export const PILE_GAP = 24
export const PILE_ORDER: readonly PileName[] = ['draw', 'discard', 'exhaust']

/** Coin haut gauche d'une pile. */
export function pileBox(pile: PileName, b: Bleed = NO_BLEED): Point {
  const fromRight = PILE_ORDER.length - 1 - PILE_ORDER.indexOf(pile)
  return { x: rightEdge(b) - PILE_W - fromRight * (PILE_W + PILE_GAP), y: bottomEdge(b) - PILE_H }
}

export function pileCenter(pile: PileName, b: Bleed = NO_BLEED): Point {
  const p = pileBox(pile, b)
  return { x: p.x + PILE_W / 2, y: p.y + PILE_H / 2 }
}

/** Largeur des trois piles, de la gauche de la pioche à la droite des éphémères. */
export const PILES_W = PILE_ORDER.length * PILE_W + (PILE_ORDER.length - 1) * PILE_GAP

/**
 * Bouton de fin de tour : au-dessus des piles, de toute leur largeur (distances aux bords de la zone sûre).
 */
export function endButtonAnchor(b: Bleed = NO_BLEED): { right: number; bottom: number; width: number } {
  return { right: STAGE.width - rightEdge(b), bottom: STAGE.height - (pileBox('exhaust', b).y - EDGE), width: PILES_W }
}

/** Centre de la table (ancre 'center' de la mise en scène). */
export const TABLE_CENTER: Point = { x: STAGE.width / 2, y: 330 }

// ---------------------------------------------------------------------------
// Ennemis
// ---------------------------------------------------------------------------

/** Taille du portrait selon le rang : boss grand, élite et commun moyens, invocation petite. */
export function tierSize(tier: EnemyTier): PortraitTierSize {
  if (tier === 'boss') return 'lg'
  if (tier === 'invocation') return 'sm'
  return 'md'
}

export interface EnemySlot {
  uid: string
  /** Centre horizontal. */
  cx: number
  /** Largeur du portrait (px), passée telle quelle à Portrait. */
  width: number
  cardH: number
  /** Haut du bloc portrait (intention comprise). */
  top: number
  /** Haut de la carte du portrait. */
  cardTop: number
  /** Rotation Y (degrés) vers le centre : légère perspective. */
  tilt: number
}

/** Ennemis en ligne centrée, posés sur la même ligne de sol ; resserrés si la ligne dépasse la largeur permise. */
export function enemyPlacement(list: readonly { uid: string; tier: EnemyTier }[]): EnemySlot[] {
  const n = list.length
  if (n === 0) return []
  const widths = list.map((e) => PORTRAIT_W[tierSize(e.tier)])
  const raw = widths.reduce((a, b) => a + b, 0) + ENEMY_ROW.gap * (n - 1)
  const k = raw > ENEMY_ROW.maxWidth ? ENEMY_ROW.maxWidth / raw : 1
  const r = (v: number) => Math.round(v * 100) / 100
  let cursor = ENEMY_ROW.x - (raw * k) / 2
  const half = ENEMY_ROW.maxWidth / 2
  return list.map((e, i) => {
    const width = r(widths[i] * k)
    const cx = cursor + width / 2
    cursor += width + ENEMY_ROW.gap * k
    const cardH = width * CARD_RATIO
    const cardTop = ENEMY_ROW.ground - cardH
    const intent = (ENEMY_ROW.intentH + 8) * (width / PORTRAIT_W.md)
    const t = Math.max(-1, Math.min(1, (ENEMY_ROW.x - cx) / half))
    return { uid: e.uid, cx: r(cx), width, cardH: r(cardH), top: r(cardTop - intent), cardTop: r(cardTop), tilt: r(t * ENEMY_ROW.tilt) || 0 }
  })
}

export function slotCenter(slot: EnemySlot): Point {
  return { x: slot.cx, y: slot.cardTop + slot.cardH / 2 }
}

/** Centre de la ligne des ennemis (cartes jouées sur tous les ennemis ou au hasard) ; le centre de la table sans ennemi. */
export function rowCenter(slots: readonly EnemySlot[]): Point {
  if (slots.length === 0) return TABLE_CENTER
  const centers = slots.map(slotCenter)
  return { x: centers.reduce((s, p) => s + p.x, 0) / centers.length, y: centers.reduce((s, p) => s + p.y, 0) / centers.length }
}

/** Vrai si un emplacement empiète sur la zone de la barre globale (en haut à droite). */
export function overlapsTopbar(slot: EnemySlot): boolean {
  return slot.cx + slot.width / 2 > STAGE.width - TOPBAR_ZONE.width && slot.top < TOPBAR_ZONE.height
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export interface HandSlot {
  /** Décalage horizontal depuis HAND.x. */
  x: number
  /** Décalage vertical du bas de la carte depuis le bas de la main. */
  y: number
  rot: number
  scale: number
  z: number
  lifted: boolean
}

/** Le texte des cartes au repos reste au moins à cette distance (px) au-dessus du bas de la scène. */
export const HAND_TEXT_MARGIN = 8
/** Retrait du texte dans la face d'une carte, en fraction de sa largeur (CardView : marges de 0,62 em et 0,55 em). */
const TEXT_INSET = { x: 0.054, y: 0.048 }

/**
 * Point le plus bas du texte d'une carte au repos (coin extérieur du bloc de texte), sous le bas de la main :
 * la descente de l'arc plus ce qu'ajoute la rotation autour du bas de la carte.
 */
export function restTextDrop(slot: { y: number; rot: number }, width = CARD_W * HAND.rest): number {
  const a = (Math.abs(slot.rot) * Math.PI) / 180
  return slot.y + width * (0.5 - TEXT_INSET.x) * Math.sin(a) - width * TEXT_INSET.y * Math.cos(a)
}

/**
 * Bord bas d'une carte au repos (rotation autour du milieu de son bas) : ses deux coins, en décalage depuis le centre
 * du bas de la main. Sert à vérifier que la main laisse libre la rangée du mana et des pouvoirs.
 */
export function restBottomEdge(slot: { x: number; y: number; rot: number; scale: number }): [Point, Point] {
  const a = (slot.rot * Math.PI) / 180
  const half = (CARD_W * slot.scale) / 2
  return [
    { x: slot.x - half * Math.cos(a), y: slot.y - half * Math.sin(a) },
    { x: slot.x + half * Math.cos(a), y: slot.y + half * Math.sin(a) },
  ]
}

/**
 * Éventail de la main. La carte survolée ou choisie se redresse à pleine taille (échelle 1, depuis le bas :
 * le pointeur reste dessus) et ses voisines s'écartent un peu. Une main large (cartes des bords plus basses et plus
 * inclinées) remonte juste assez pour que le texte de ses cartes reste lisible au-dessus du bas de la scène.
 */
export function handSlots(count: number, hovered: number | null = null, selected: number | null = null): HandSlot[] {
  const w = CARD_W * HAND.rest
  const { slots } = fanLayout(count, { cardWidth: w, maxWidth: HAND.maxWidth })
  const step = slots.length > 1 ? slots[1].x - slots[0].x : w
  const focus = selected ?? hovered
  const spread = Math.round(Math.min(36, Math.max(0, CARD_W * 0.55 - step)))
  const lowest = Math.max(0, ...slots.map((s) => restTextDrop(s, w)))
  const raise = Math.max(0, Math.ceil(HAND.bottom + lowest - (STAGE.height - HAND_TEXT_MARGIN)))
  return slots.map((s, i) => {
    const isSelected = i === selected
    const lifted = isSelected || i === hovered
    const push = focus === null || i === focus ? 0 : i < focus ? -spread : spread
    return {
      x: s.x + push,
      y: isSelected ? HAND.selectY : lifted ? 0 : s.y - raise,
      rot: lifted ? 0 : s.rot,
      scale: lifted ? 1 : HAND.rest,
      z: isSelected ? 200 : lifted ? 150 : i + 1,
      lifted,
    }
  })
}

/** Décalage (x, y) d'une carte de la main dont le CENTRE visuel doit être en `p`, à l'échelle `scale`. */
export function handOffset(p: Point, scale: number, b: Bleed = NO_BLEED): Point {
  const base = handBase(b)
  return { x: p.x - base.x, y: p.y - base.y + (CARD_H * scale) / 2 }
}

/** Centre visuel d'une carte de la main. */
export function handCardCenter(slot: HandSlot, b: Bleed = NO_BLEED): Point {
  const base = handBase(b)
  return { x: base.x + slot.x, y: base.y + slot.y - (CARD_H * slot.scale) / 2 }
}

/** Haut-centre d'une carte de la main : départ du trait de ciblage. */
export function handCardTop(slot: HandSlot, b: Bleed = NO_BLEED): Point {
  const base = handBase(b)
  return { x: base.x + slot.x, y: base.y + slot.y - CARD_H * slot.scale }
}
