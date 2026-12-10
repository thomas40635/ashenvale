// Icônes d'effet du vrai contenu : chaque ligne d'effet commence par exactement une icône (partie 'icon', texte vide).
// Exceptions documentées (docs/DIRECTION_ARTISTIQUE.md, §10) : une ligne faite d'un seul mot-clé (Éphémère,
// Injouable) et le texte libre d'une carte n'en ont pas.
import { describe, expect, it } from 'vitest'
import { describeCard, describeEffects, describePassive, describePower, resolveCard } from '../engine'
import type { CardInstance, EnemyMove, TextLine } from '../types'
import { CONTENT } from './index'

const C = CONTENT

/** Ligne d'un mot-clé seul : une propriété de la carte, pas un effet. */
const keywordOnly = (line: TextLine) =>
  line.length === 1 && line[0].tone === 'kw' && (line[0].kw === 'ephemere' || line[0].kw === 'injouable')

function check(line: TextLine, where: string, freeText?: string) {
  const icons = line.filter((p) => p.tone === 'icon')
  if (keywordOnly(line) || (freeText !== undefined && line.length === 1 && line[0].t === freeText)) {
    expect(icons, where).toHaveLength(0)
    return
  }
  expect(icons, where).toHaveLength(1)
  expect(line[0], where).toBe(icons[0])
  expect(icons[0].t, where).toBe('')
  expect(icons[0].icon, where).toBeTruthy()
}

/** Toutes les versions d'une carte : de base, forgée, et chaque transformation qui la vise, forgée ou non. */
function versions(defId: string): CardInstance[] {
  const mods = Object.values(C.cardMods).filter((m) => m.appliesTo.includes(defId))
  return [false, true].flatMap((upgraded) => [
    { uid: 'c', defId, upgraded },
    ...mods.map((m) => ({ uid: 'c', defId, upgraded, mod: m.id })),
  ])
}

describe('icônes d’effet (vrai contenu)', () => {
  it('74 cartes, forgées, transformées, forgées et transformées : une icône en tête de chaque ligne d’effet', () => {
    const cards = Object.values(C.cards)
    expect(cards).toHaveLength(74)
    let lines = 0
    let transformed = 0
    for (const def of cards) {
      for (const inst of versions(def.id)) {
        if (inst.mod) transformed++
        const card = resolveCard(inst)
        const text = describeCard(card)
        expect(text.length, def.id).toBeGreaterThan(0)
        text.forEach((line, i) => check(line, `${def.id}${inst.upgraded ? '+' : ''} ${inst.mod ?? ''}, ligne ${i + 1}`, card.text))
        lines += text.length
      }
    }
    // Chaque transformation, de base et forgée, sur chacune des cartes qu'elle vise.
    expect(transformed).toBe(2 * Object.values(C.cardMods).reduce((n, m) => n + m.appliesTo.length, 0))
    expect(lines).toBeGreaterThan(2 * cards.length)
  })

  it('passifs des héros, reliques, améliorations, lieux et coups ennemis : une icône en tête de chaque ligne', () => {
    const passives = [
      ...Object.values(C.heroes).map((h) => ({ id: h.id, modifiers: h.passive.modifiers, triggers: h.passive.triggers })),
      ...Object.values(C.relics),
      ...Object.values(C.upgrades),
      ...Object.values(C.places).flatMap((p) => p.effects.map((fx, i) => ({ id: `${p.id}:${i}`, ...fx }))),
    ]
    for (const p of passives) {
      describePassive(p.modifiers, p.triggers).forEach((line, i) => check(line, `${p.id}, ligne ${i + 1}`))
    }
    for (const e of Object.values(C.enemies)) {
      const moves: EnemyMove[] = [...e.moves, ...(e.phases ?? []).flatMap((ph) => ph.moves)]
      for (const m of moves) describeEffects(m.effects).forEach((line, i) => check(line, `${e.id} ${m.id}, ligne ${i + 1}`))
    }
    for (const p of Object.values(C.powers)) {
      for (const upgraded of [false, true]) {
        describePower(p, upgraded).forEach((line, i) => check(line, `pouvoir ${p.id}${upgraded ? '+' : ''}, ligne ${i + 1}`))
      }
    }
  })
})
