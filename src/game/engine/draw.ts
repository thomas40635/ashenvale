// Pioche (§2.6) : main pleine, remélange de la défausse, plafond de pioche supplémentaire par tour.
// Pioche choisie (§2.9) : la meilleure des N premières cartes (Bonne pioche, coup de chance du début de tour).
import { RULES } from '../config'
import { shuffle } from '../rng'
import { combatLuck, compareQuality, luckyRoll } from './luck'
import { type Ctx, EXTRA_DRAW_KEY } from './util'

/** Pioche vide : la défausse est mélangée et devient la pioche. Faux si les deux sont vides. */
function refill(ctx: Ctx): boolean {
  const s = ctx.state
  if (s.drawPile.length > 0) return true
  if (s.discardPile.length === 0) return false
  s.drawPile = shuffle(s, s.discardPile)
  s.discardPile = []
  ctx.events.push({ t: 'shuffle', count: s.drawPile.length })
  return true
}

/** Une pioche de plus est-elle permise (main, plafond par tour pour une pioche due à un effet) ? */
function canDraw(ctx: Ctx, extra: boolean): boolean {
  const s = ctx.state
  if (extra && (s.counters[EXTRA_DRAW_KEY] ?? 0) >= RULES.maxExtraDrawPerTurn) return false
  return s.hand.length < RULES.maxHandSize
}

/** Pioche jusqu'à `count` cartes. `extra` : pioche due à un effet (plafonnée par tour). Renvoie le nombre piochées. */
export function drawCards(ctx: Ctx, count: number, extra: boolean): number {
  const s = ctx.state
  let drawn = 0
  for (let i = 0; i < count; i++) {
    if (!canDraw(ctx, extra) || !refill(ctx)) break
    const card = s.drawPile.shift()
    if (!card) break
    s.hand.push(card)
    ctx.events.push({ t: 'draw', uid: card.uid })
    if (extra) s.counters[EXTRA_DRAW_KEY] = (s.counters[EXTRA_DRAW_KEY] ?? 0) + 1
    drawn++
  }
  return drawn
}

/**
 * Pioche la meilleure des `among` premières cartes de la pioche (compareQuality ; à égalité, la plus proche du dessus),
 * remélangée d'abord si elle est vide ; les autres gardent leur ordre. Une pioche plus courte que `among` est comparée
 * telle quelle. `lucky` : la carte du coup de chance (événement draw marqué). Vrai si une carte a été piochée.
 */
export function drawBestCard(ctx: Ctx, among: number, extra: boolean, lucky = false): boolean {
  const s = ctx.state
  if (!canDraw(ctx, extra) || !refill(ctx)) return false
  const n = Math.min(Math.max(1, among), s.drawPile.length)
  let best = 0
  for (let i = 1; i < n; i++) if (compareQuality(s.drawPile[i], s.drawPile[best]) > 0) best = i
  const [card] = s.drawPile.splice(best, 1)
  s.hand.push(card)
  ctx.events.push(lucky ? { t: 'draw', uid: card.uid, lucky: true } : { t: 'draw', uid: card.uid })
  if (extra) s.counters[EXTRA_DRAW_KEY] = (s.counters[EXTRA_DRAW_KEY] ?? 0) + 1
  return true
}

/**
 * Coup de chance du début de tour (§2.9), juste après la pioche de la main : une carte de plus, la meilleure des
 * RULES.luckyDrawAmong premières. Pioche de début de tour (hors plafond par tour), jamais au-delà de la main pleine.
 * Aucun tirage à Chance 0, ni quand aucune carte ne peut venir.
 */
export function luckyDraw(ctx: Ctx): void {
  const s = ctx.state
  const luck = combatLuck(s)
  if (luck <= 0 || s.hand.length >= RULES.maxHandSize) return
  if (s.drawPile.length === 0 && s.discardPile.length === 0) return
  if (luckyRoll(s, luck)) drawBestCard(ctx, RULES.luckyDrawAmong, false, true)
}
