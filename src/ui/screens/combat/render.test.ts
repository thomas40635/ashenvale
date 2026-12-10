import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import '../../../game/data'
import { endPlayerTurn, playCard } from '../../../game/engine'
import { availableNodes, newRun, runReducer } from '../../../game/run'
import type { RunState } from '../../../game/types'
import type { Settings } from '../../settings'
import { CombatScreen } from './CombatScreen'

const settings: Settings = { animations: 'full', sound: false, speed: 1 }

function combatRun(seed = 3): RunState {
  const run = newRun('sentinelle', seed)
  return runReducer(run, { type: 'selectNode', nodeId: availableNodes(run)[0] })
}

const html = (run: RunState) => renderToStaticMarkup(createElement(CombatScreen, { run, dispatch: () => {}, settings }))
const count = (s: string, needle: string) => s.split(needle).length - 1

describe('écran de combat (rendu serveur, vrai contenu)', () => {
  it('la table : ennemis, héros, main jouable, mana, piles, bouton FIN', () => {
    const run = combatRun()
    const combat = run.combat!
    const out = html(run)
    for (const e of combat.enemies) expect(out).toContain(e.name)
    // « Fin du tour » écrit sur le bouton (un sablier devant) ; éteint tant qu'une carte se joue.
    expect(out).toContain('>Fin du tour</span>')
    expect(out).toContain('aria-keyshortcuts="E"')
    expect(out).not.toContain('data-idle')
    expect(out).toContain(`Mana ${combat.energy} sur ${combat.maxEnergy}`)
    expect(out).toContain(`Pioche : ${combat.drawPile.length} carte`)
    expect(out).toContain('Défausse : 0 carte')
    // Une carte de la main = un bouton, avec son raccourci.
    expect(count(out, 'data-card=')).toBe(combat.hand.length)
    expect(out).toContain('aria-keyshortcuts="1"')
    // Les trois piles gardent leur place, même vides (emplacement en pointillé) ; région annoncée pour les lecteurs d'écran.
    expect(out).toContain('Éphémères : 0 carte')
    expect(out).toContain('aria-live="polite"')
  })

  it('zone du héros : pastilles au-dessus de la carte, cercles PV et armure (même à 0) puis emplacement à venir dessous', () => {
    const run = combatRun()
    const { player } = run.combat!
    const out = html(run)
    expect(out).toContain('aria-label="Armure"')
    expect(out).toContain('aria-valuetext="0"')
    expect(out).toContain(`aria-valuetext="${player.hp} sur ${player.maxHp}"`)
    expect(out).toContain('aria-label="Effets du héros"')
    expect(out).toContain('data-glyph="rage"')
    // De haut en bas : pastilles, carte, PV, armure, emplacement en pointillé. Le cercle des PV ne montre que la valeur.
    const order = ['aria-label="Effets du héros"', 'aria-describedby=', 'aria-label="PV"', 'aria-label="Armure"', 'data-slot="vital"']
    const zone = out.slice(out.indexOf(order[0]))
    const at = order.map((needle) => zone.indexOf(needle))
    expect(at.every((i) => i >= 0), JSON.stringify(at)).toBe(true)
    expect(at).toEqual([...at].sort((a, b) => a - b))
    const circles = zone.slice(at[2], at[4])
    expect(circles).not.toContain(`${player.hp}/${player.maxHp}`)
    expect(circles).toContain(`>${player.hp}</span>`)
    // Le panneau est dans le document, masqué, et décrit la carte du héros ; l'XP y est, plus sous le héros.
    const panel = /<div id="([^"]+)" role="tooltip"[^>]*hidden=""/.exec(out)
    expect(panel).not.toBeNull()
    expect(out).toContain(`aria-describedby="${panel?.[1]}"`)
    for (const label of ['Niveau ', 'Armure', 'Force', 'Coup double', 'Mana par tour', 'Cartes par tour']) expect(out).toContain(label)
    expect(count(out, 'aria-label="Expérience"') + count(out, 'expérience"')).toBe(1)
  })

  it('une Aura posée laisse sa pastille sous le héros, après le passif, avec son effet en infobulle', () => {
    const run = combatRun()
    const combat = run.combat!
    expect(html(run)).not.toContain('data-seal=')
    const power = { uid: 'pw1', defId: 'bastion', upgraded: false }
    const played = playCard({ ...combat, hand: [power, ...combat.hand], energy: combat.energy + 1 }, power.uid).state
    const out = html({ ...run, combat: played })
    expect(count(out, 'data-seal="true"')).toBe(1)
    // Le type de carte 'pouvoir' s'affiche « Aura » : « pouvoir » désigne les pouvoirs du héros.
    expect(out).toContain('aria-label="Bastion, Aura : Début de tour : 3 armure"')
    const row = out.slice(out.indexOf('aria-label="Effets du héros"'))
    expect(row.indexOf('data-glyph="rage"')).toBeLessThan(row.indexOf('data-seal="true"'))
  })

  it('pouvoirs du héros : leurs boutons à gauche du mana (A, puis Z), le second en pointillé tant qu’il est verrouillé', () => {
    const run = combatRun()
    const combat = run.combat!
    const slot1 = { ...combat, powers: combat.powers.slice(0, 1) }
    const out = html({ ...run, combat: slot1 })
    expect(out).toContain('aria-label="Pouvoirs"')
    expect(count(out, 'data-power-state=')).toBe(2)
    expect(out).toContain('aria-keyshortcuts="A"')
    expect(out).toContain('data-power-state="locked"')
    expect(out).toContain('aria-label="Second pouvoir : se débloque dans l’arbre (Éveil)"')
    // Les deux emplacements donnés : deux boutons, A et Z ; le panneau dit la Chance et les pouvoirs.
    const both = html({ ...run, combat: { ...combat, powers: [combat.powers[0], { id: 'charge', upgraded: false, cooldown: 3, wait: 2 }] } })
    expect(both).toContain('aria-keyshortcuts="Z"')
    expect(both).toContain('data-power-state="cooldown"')
    expect(both).toContain('data-stat="chance"')
    expect(both).toContain('data-stat="pouvoir-2"')
    // Sans pouvoir (contenu de test, très ancienne sauvegarde) : aucun bouton.
    expect(html({ ...run, combat: { ...combat, powers: [] } })).not.toContain('data-power-state=')
  })

  it('défausse face visible : sa dernière carte en petit, sans focus ni clic à l’intérieur', () => {
    const run = combatRun()
    const combat = run.combat!
    const card = combat.hand.find((c) => c.defId === 'bouclier') ?? combat.hand[0]
    const played = playCard(combat, card.uid, combat.enemies[0]?.uid).state
    const out = html({ ...run, combat: played })
    expect(out).toContain('Défausse : 1 carte')
    expect(out).toMatch(/aria-label="Défausse : 1 carte"><span[^>]*><span[^>]*aria-hidden="true" inert=""><div[^>]*data-card-type=/)
  })

  it('le lieu : son bloc seulement s’il y a un lieu', () => {
    const run = combatRun()
    const out = html(run)
    const placeId = run.combat!.placeId
    if (placeId) expect(out).toContain(`data-place="${placeId}"`)
    const bare = html({ ...run, combat: { ...run.combat!, placeId: undefined } as RunState['combat'] })
    expect(bare).not.toContain('data-place=')
  })

  it('ancienne sauvegarde en phase ennemie : la table s’affiche sans main, sans planter', () => {
    const run = combatRun(5)
    const enemy = { ...run, combat: endPlayerTurn(run.combat!).state }
    const out = html(enemy)
    expect(count(out, 'data-card=')).toBe(0)
    expect(out).toContain('disabled=""')
  })

  it('sans combat : rien', () => {
    const run = combatRun()
    expect(html({ ...run, combat: null })).toBe('')
  })
})
