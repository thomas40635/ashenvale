import { describe, expect, it } from 'vitest'
import { CONTENT } from '../../../game/data'
import { endTurn, livingEnemies, playCard, usePower } from '../../../game/engine'
import type { CombatState, HeroId } from '../../../game/types'
import { ICON_NAMES } from '../../icons/Icon'
import { startCombat } from './__fixtures__/combats'
import { LOCKED_POWER_NAME, powerContext, powerSpend, powerViews } from './powers'

/** Combat réel avec les deux pouvoirs du héros (ou seulement le premier). */
function withPowers(hero: HeroId, enemies: string[], both = true, seed = 3): CombatState {
  const ids = CONTENT.heroes[hero].powers
  const powers = (both ? ids : ids.slice(0, 1)).map((id) => ({ id, upgraded: false }))
  return startCombat(hero, enemies, seed, { powers })
}

const plain = (view: { text: { t: string }[][] }) => view.text.map((l) => l.map((p) => p.t).join('')).join(' / ')

describe('boutons des pouvoirs (vrai contenu, vrai moteur)', () => {
  it('un bouton par emplacement : le pouvoir 1, puis le rond en pointillé tant que le second n’est pas donné', () => {
    const s = withPowers('sentinelle', ['squelette'], false)
    const views = powerViews(s)
    expect(views.map((v) => [v.slot, v.state, v.shortcut])).toEqual([
      [0, 'blocked', 'A'],
      [1, 'locked', 'Z'],
    ])
    expect(views[0]).toMatchObject({ id: 'sang-bouillant', name: 'Sang bouillant', cost: 0, cooldown: 4, wait: 0, refusal: 'nothing' })
    expect(views[1]).toMatchObject({ name: LOCKED_POWER_NAME, glyph: 'pouvoir', refusal: 'empty' })
    expect(views[1].label).toBe('Second pouvoir : se débloque dans l’arbre (Éveil)')
    // Sans aucun pouvoir (contenu de test, très ancienne sauvegarde) : aucun bouton.
    expect(powerViews(startCombat('sentinelle', ['squelette'], 3))).toEqual([])
  })

  it('chaque pouvoir du jeu a un glyphe dessiné et un texte', () => {
    for (const hero of Object.keys(CONTENT.heroes) as HeroId[]) {
      for (const v of powerViews(withPowers(hero, ['squelette', 'rat']))) {
        expect(ICON_NAMES, `${hero} ${v.name}`).toContain(v.glyph)
        expect(v.glyph, v.name).not.toBe('pouvoir')
        expect(v.text.length, v.name).toBeGreaterThan(0)
      }
    }
  })

  it('Sang bouillant : bloqué sans Rage (« aucun effet »), prêt avec, texte avant et après ; utilisé : délai', () => {
    const base = withPowers('sentinelle', ['squelette'])
    const raged: CombatState = { ...base, player: { ...base.player, statuses: { rage: 4 } } }
    const [ready] = powerViews(raged)
    expect(ready.state).toBe('ready')
    expect(ready.label).toBe('Sang bouillant, pouvoir, gratuit, prêt')
    expect(plain(ready)).toBe('Double ta Rage (4 → 8)')
    const used = usePower(raged, 0).state
    const [cooling] = powerViews(used)
    expect(cooling).toMatchObject({ state: 'cooldown', wait: 4, refusal: 'cooldown' })
    expect(cooling.label).toBe('Sang bouillant, pouvoir, gratuit, dans 4 tours')
    // Le délai se lit aussi pendant le tour ennemi (le moteur répondrait « pas votre tour »).
    const enemyPhase: CombatState = { ...used, phase: 'enemy' }
    expect(powerViews(enemyPhase)[0].state).toBe('cooldown')
    expect(powerViews({ ...raged, phase: 'enemy' })[0]).toMatchObject({ state: 'blocked', refusal: 'phase' })
  })

  it('le délai baisse d’un tour à chaque tour du joueur ; prêt, il redevient utilisable', () => {
    const base = withPowers('sentinelle', ['gargouille'], true, 4)
    let s = usePower({ ...base, player: { ...base.player, statuses: { rage: 2 } } }, 0).state
    expect(powerViews(s)[0].wait).toBe(4)
    s = endTurn(s).state
    expect(powerViews(s)[0]).toMatchObject({ state: 'cooldown', wait: 3 })
  })

  it('Lame fantôme coûte 1 mana : losange plein si payable, « pas assez de mana » sinon', () => {
    const s = withPowers('ombre', ['squelette'])
    const [lame] = powerViews(s)
    expect(lame).toMatchObject({ id: 'lame-fantome', cost: 1, affordable: true, state: 'ready' })
    const broke = powerViews({ ...s, energy: 0 })[0]
    expect(broke).toMatchObject({ affordable: false, state: 'blocked', refusal: 'energy' })
    expect(broke.label).toBe('Lame fantôme, pouvoir, 1 mana, pas assez de mana')
    // Aperçu du mana : son coût, sauf pendant le délai.
    expect(powerSpend(lame)).toBe(1)
    expect(powerSpend(powerViews(usePower(s, 0).state)[0])).toBe(0)
    expect(powerSpend(undefined)).toBe(0)
  })

  it('Charge vise un ennemi parmi plusieurs ; sans armure, « aucun effet » ; avec, tous les ennemis sont visables', () => {
    const s = withPowers('sentinelle', ['squelette', 'rat'])
    const charge = powerViews(s)[1]
    expect(charge).toMatchObject({ id: 'charge', needsTarget: true, state: 'blocked', refusal: 'nothing' })
    const armored: CombatState = { ...s, player: { ...s.player, block: 7 } }
    const ready = powerViews(armored)[1]
    expect(ready).toMatchObject({ state: 'ready', refusal: null, needsTarget: true })
    expect(ready.targets).toEqual(livingEnemies(armored).map((e) => e.uid))
    expect(powerContext(ready)).toEqual({ usable: true, needsTarget: true, targets: ready.targets })
    // Le texte suit l'ennemi visé : l'armure du moment devient des dégâts.
    expect(plain(powerViews(armored, 'e1')[1])).toMatch(/^Perds ton armure, inflige \d+ dégâts$/)
  })

  it('Mise à mort : seuls les ennemis marqués sont visables ; aucun marqué, « aucun effet »', () => {
    const s = withPowers('traqueuse', ['squelette', 'rat'])
    expect(powerViews(s)[1]).toMatchObject({ id: 'mise-a-mort', state: 'blocked', refusal: 'nothing', targets: [] })
    const marked: CombatState = { ...s, enemies: s.enemies.map((e, i) => (i === 1 ? { ...e, statuses: { marque: 3 } } : e)) }
    const view = powerViews(marked, 'e2')[1]
    expect(view.targets).toEqual(['e2'])
    expect(view.state).toBe('ready')
    expect(plain(view)).toBe('Retire la Marque de la cible : elle perd 3 PV')
  })

  it('Récupération : la dernière Attaque défaussée, nommée dans le texte', () => {
    const s = withPowers('traqueuse', ['squelette'], true, 5)
    expect(powerViews(s)[0]).toMatchObject({ id: 'recuperation', state: 'blocked', refusal: 'nothing' })
    const tir = s.hand.find((c) => c.defId === 'tir')
    expect(tir).toBeDefined()
    if (!tir) return
    const played = playCard(s, tir.uid, s.enemies[0].uid).state
    const view = powerViews(played)[0]
    expect(view.state).toBe('ready')
    expect(plain(view)).toBe('Reprends Tir en main')
  })

  it('verrouillé ou absent : la sélection n’en sait rien ; un pouvoir amélioré garde son « + »', () => {
    expect(powerContext(undefined)).toBeNull()
    const s = withPowers('heretique', ['squelette'], false)
    expect(powerContext(powerViews(s)[1])).toBeNull()
    const up = startCombat('heretique', ['squelette'], 3, { powers: [{ id: 'echo', upgraded: true }] })
    expect(powerViews(up)[0]).toMatchObject({ name: 'Écho+', cooldown: 3, upgraded: true })
  })
})
