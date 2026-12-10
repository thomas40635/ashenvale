// Pouvoirs du héros, Chance et coup de chance dans le kit : glyphes, bouton, panneau de statistiques, trèfle.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { RULES } from '../../game/config'
import { CONTENT } from '../../game/data'
import { describePower } from '../../game/engine'
import type { HeroId, ResolvedCard, TextLine } from '../../game/types'
import { isIconName, powerIcon } from '../icons/glyphs'
import { ICON_NAMES, Icon, POWER_GLYPH_IDS } from '../icons/Icon'
import { CardView } from './CardView'
import { glyphTone } from './effectLook'
import { heroStatRows, luckDetail, powerRows } from './heroLook'
import { HeroStatsPanel } from './HeroStatsPanel'
import { LUCKY_TIPS } from './labels'
import { PowerButton, PowerTip } from './PowerButton'
import { LOCKED_POWER_TEXT, powerArt, powerButtonState, powerCostText, powerDelayText, powerRefill, powerWaitText, refusalText } from './powerLook'
import { StatusRow } from './StatusRow'

// Les illustrations sont écrites en parallèle : on teste le kit sans elles.
vi.mock('../art', () => ({ Illustration: () => null, ART: {} }))

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)
const count = (s: string, needle: string) => s.split(needle).length - 1

describe('glyphes des pouvoirs', () => {
  it('chaque pouvoir du jeu a son glyphe dessiné (`power-<id>`), distinct des autres', () => {
    const drawn = Object.values(CONTENT.powers).map((p) => p.glyph)
    for (const g of drawn) expect(isIconName(g), g).toBe(true)
    expect(POWER_GLYPH_IDS.map((id) => `power-${id}`).sort()).toEqual([...drawn].sort())
    const art = drawn.map((g) => html(createElement(Icon, { name: powerIcon(g) })))
    expect(new Set(art.slice(0, 6)).size).toBe(6)
  })

  it('une chose, un dessin : le pouvoir et l’altération qu’il pose partagent leur glyphe', () => {
    const icon = (name: Parameters<typeof Icon>[0]['name']) => html(createElement(Icon, { name }))
    expect(icon('power-lame-fantome')).toBe(icon('status-fantome'))
    expect(icon('power-echo')).toBe(icon('status-echo'))
    expect(icon('power-canalisation')).toBe(icon('status-reserve'))
    expect(icon('effect-fantome')).toBe(icon('status-fantome'))
  })

  it('un glyphe inconnu (contenu de test) prend l’étoile générique ; la Chance est cyan', () => {
    expect(powerIcon('power-rempart')).toBe('pouvoir')
    expect(isIconName('pouvoir')).toBe(true)
    expect(isIconName('power-inconnu')).toBe(false)
    expect(ICON_NAMES).toContain('effect-chance')
    expect(glyphTone('chance')).toBe('good')
  })
})

describe('règles d’affichage des pouvoirs', () => {
  it('état du bouton d’après le moteur ; textes courts', () => {
    expect(powerButtonState({ ok: true })).toBe('ready')
    expect(powerButtonState({ ok: false, reason: 'target' })).toBe('ready')
    expect(powerButtonState({ ok: false, reason: 'cooldown' })).toBe('cooldown')
    expect(powerButtonState({ ok: false, reason: 'energy' })).toBe('blocked')
    expect(powerButtonState({ ok: false, reason: 'nothing' })).toBe('blocked')
    expect(powerButtonState({ ok: false, reason: 'empty' })).toBe('locked')
    expect(powerButtonState(null)).toBe('locked')
    expect([powerCostText(0), powerCostText(1)]).toEqual(['Gratuit', '1 mana'])
    expect([powerDelayText(3), powerDelayText(1)]).toEqual(['Délai 3 tours', 'Délai 1 tour'])
    expect([powerWaitText(0), powerWaitText(1), powerWaitText(2)]).toEqual(['Prêt', 'Dans 1 tour', 'Dans 2 tours'])
    expect(['phase', 'empty', 'cooldown', 'energy', 'target', 'nothing'].map((r) => refusalText(r as Parameters<typeof refusalText>[0]))).toEqual([
      'Pas votre tour',
      LOCKED_POWER_TEXT,
      'Pas prêt',
      'Pas assez de mana',
      'Aucune cible',
      'Aucun effet',
    ])
  })
})

describe('PowerButton', () => {
  const base = { glyph: 'power-charge' as const, cost: 0, affordable: true, label: 'Charge, pouvoir, gratuit, prêt' }

  it('prêt : un bouton avec son raccourci, sans losange s’il est gratuit', () => {
    const out = html(createElement(PowerButton, { ...base, state: 'ready', shortcut: 'Z' }))
    expect(out).toContain('<button')
    expect(out).toContain('aria-keyshortcuts="Z"')
    expect(out).toContain('data-power-state="ready"')
    expect(out).not.toContain('aria-disabled')
    expect(count(out, 'M5 1.2 L8.8 7')).toBe(0)
  })

  it('coût : un losange par point, plein si payable, au trait sinon', () => {
    const paid = html(createElement(PowerButton, { ...base, glyph: 'power-lame-fantome', state: 'ready', cost: 1 }))
    expect(count(paid, 'M5 1.2 L8.8 7')).toBe(1)
    expect(paid).toMatch(/class="[^"]*_filled_/)
    const broke = html(createElement(PowerButton, { ...base, glyph: 'power-lame-fantome', state: 'blocked', cost: 1, affordable: false }))
    expect(broke).not.toMatch(/class="[^"]*_filled_/)
    expect(broke).toContain('aria-disabled="true"')
  })

  it('illustration : chaque pouvoir du jeu a la sienne (`pouvoir-<id>`), posée dans le cadre au ton du héros', () => {
    for (const p of Object.values(CONTENT.powers)) expect(powerArt(p.id), p.id).toBe(`pouvoir-${p.id}`)
    expect(powerArt('inconnu')).toBeUndefined()
    const out = html(createElement(PowerButton, { ...base, state: 'ready', art: 'pouvoir-charge', tone: 'rouge' }))
    expect(out).toContain('tone-rouge')
    // Sans illustration : le glyphe sur l'encre.
    expect(html(createElement(PowerButton, { ...base, state: 'ready' }))).not.toContain('tone-')
  })

  it('carte : le nom imprimé en haut ; délai : l’encre qui reste et une graduation par tour', () => {
    expect(html(createElement(PowerButton, { ...base, state: 'ready', name: 'Charge+' }))).toContain('Charge+')
    const out = html(createElement(PowerButton, { ...base, state: 'cooldown', wait: 2, cooldown: 3, width: 97 }))
    expect(out).toContain('--n:3')
    expect(out).toContain('--cw:97px')
    // Tout juste utilisé : rien de rechargé ; un cran par tour ; prêt : pleine.
    expect(powerRefill('cooldown', 3, 3)).toBe(0)
    expect(powerRefill('cooldown', 2, 3)).toBeCloseTo(1 / 3, 6)
    expect(powerRefill('cooldown', 1, 3)).toBeCloseTo(2 / 3, 6)
    expect(powerRefill('ready', 0, 3)).toBe(1)
    expect(powerRefill('blocked', 0, 0)).toBe(1)
  })

  it('délai : le grand chiffre des tours restants, sans losange ; ciblage : bouton enfoncé', () => {
    const out = html(createElement(PowerButton, { ...base, state: 'cooldown', wait: 2, cost: 1 }))
    expect(out).toContain('data-power-state="cooldown"')
    expect(out).toMatch(/>2<\/span>/)
    expect(count(out, 'M5 1.2 L8.8 7')).toBe(0)
    expect(html(createElement(PowerButton, { ...base, state: 'ready', armed: true }))).toContain('aria-pressed="true"')
  })

  it('verrouillé : un rond en pointillé focalisable, sans bouton', () => {
    const out = html(createElement(PowerButton, { ...base, state: 'locked', label: 'Second pouvoir : se débloque dans l’arbre' }))
    expect(out).not.toContain('<button')
    expect(out).toContain('data-power-state="locked"')
    expect(out).toContain('tabindex="0"')
    expect(out).toContain('role="img"')
  })

  it('infobulle : nom, effet sans soulignement de mot-clé, délai et touche, motif d’un blocage', () => {
    const def = CONTENT.powers['echo']
    const out = html(createElement(PowerTip, { name: def.name, lines: describePower(def, false), delay: 4, shortcut: 'A', note: 'Aucun effet' }))
    expect(out).toContain('Écho')
    expect(out).toContain('Double ton prochain bonus élémentaire')
    expect(out).toContain('Délai 4 tours · touche A')
    expect(out).toContain('Aucun effet')
    expect(out).not.toContain('tabindex')
  })
})

describe('panneau de statistiques : Chance et pouvoirs', () => {
  it('Chance : « 3/10 », ce qu’elle donne (au survol du nom) en valeurs calculées ; à 0, aucun coup de chance', () => {
    const rows = heroStatRows({ hp: 60, maxHp: 64, critPct: 0, mana: 3, luck: 3 })
    const luck = rows.find((r) => r.id === 'chance')
    expect(rows.map((r) => r.id)).toEqual(['pv', 'coup-double', 'mana', 'pioche', 'chance'])
    expect(luck).toMatchObject({ icon: 'effect-chance', label: 'Chance', value: `3/${RULES.maxLuck}` })
    expect(luck?.hint).toEqual([
      'Début de tour : 12 % de piocher en plus la meilleure des 3 prochaines cartes',
      'Butin : 12 % d’une 4e carte ou d’une bonne affaire, raretés relevées, paris +6 %',
    ])
    expect(luckDetail(10)[0]).toContain('40 %')
    expect(luckDetail(14)).toEqual(luckDetail(10))
    expect(luckDetail(0)).toEqual(['Aucun coup de chance.'])
    expect(heroStatRows({ hp: 1, maxHp: 1, critPct: 0, mana: 3, luck: 0 }).find((r) => r.id === 'chance')?.value).toBe(`0/${RULES.maxLuck}`)
    expect(heroStatRows({ hp: 1, maxHp: 1, critPct: 0, mana: 3 }).some((r) => r.id === 'chance')).toBe(false)
  })

  it('pouvoirs : un par emplacement, coût et délai sur la ligne ; l’emplacement vide éteint', () => {
    const hero = CONTENT.heroes.sentinelle
    const rows = powerRows(hero, [{ id: 'sang-bouillant', upgraded: false, cooldown: 4 }])
    expect(rows.map((r) => [r.icon, r.label, r.power, r.muted ?? false])).toEqual([
      ['power-sang-bouillant', 'Sang bouillant', { cost: 0, delay: 4 }, false],
      ['power-charge', 'Charge', { cost: 0, delay: 3 }, true],
    ])
    // En clair pour les lecteurs d'écran ; verrouillé : ce qui le débloque au survol du nom.
    expect(rows[0].value).toBe('Gratuit, délai 4 tours')
    expect(rows[0].hint).toBeUndefined()
    expect(rows[1].hint).toEqual([LOCKED_POWER_TEXT])
    // Amélioré : « + » et délai amélioré.
    const out = powerRows(hero, [{ id: 'sang-bouillant', upgraded: true }, { id: 'charge', upgraded: false }])
    expect(out.map((r) => [r.label, r.power?.delay, r.muted ?? false])).toEqual([
      ['Sang bouillant+', 3, false],
      ['Charge', 3, false],
    ])
    for (const id of Object.keys(CONTENT.heroes) as HeroId[]) expect(powerRows(CONTENT.heroes[id], [])).toHaveLength(2)
  })

  it('rendu : niveau devant l’étoile et l’XP, pouvoirs après le passif avec coût et délai sur leur ligne', () => {
    const hero = CONTENT.heroes.ombre
    const out = html(
      createElement(HeroStatsPanel, {
        open: true,
        level: 2,
        xp: 3,
        toNext: 12,
        rows: heroStatRows({ hp: 50, maxHp: 64, critPct: 0, mana: 3, luck: 2 }),
        passive: hero.passive,
        powers: powerRows(hero, [{ id: 'lame-fantome', upgraded: false, cooldown: 3 }]),
      }),
    )
    expect(out).toContain('data-stat="chance"')
    expect(out.replace(/ /g, ' ')).toContain('Début de tour : 8 % de piocher en plus la meilleure des 3 prochaines cartes')
    expect(out.indexOf(hero.passive.name)).toBeLessThan(out.indexOf('Lame fantôme'))
    // Ni nom ni « Niveau » écrit : le chiffre du niveau, l'étoile et la jauge (nommée pour les lecteurs d'écran), puis 3/12.
    expect(out).not.toContain(hero.name)
    expect(out).not.toContain('>Niveau')
    expect(out).toContain('aria-label="Niveau 2, expérience"')
    expect(out.indexOf('aria-label="Niveau 2, expérience"')).toBeLessThan(out.indexOf('>3/12<'))
    // Coût et délai en clair pour les lecteurs d'écran (espaces insécables rendus ordinaires).
    expect(out.replace(/\u00a0/g, ' ')).toContain('1 mana, délai 3 tours')
    expect(out).toContain('data-stat="pouvoir-2"')
  })
})

describe('altérations des pouvoirs et coup de chance', () => {
  it('Fantôme et Réserve avec leurs cumuls, Écho (un seul cumul) sans chiffre ; tons bénéfiques', () => {
    const out = html(createElement(StatusRow, { statuses: { fantome: 2, reserve: 3, echo: 1 }, size: 'md' }))
    expect(out).toContain('aria-label="Fantôme 2"')
    expect(out).toContain('aria-label="Réserve 3"')
    expect(out).toContain('aria-label="Écho"')
    expect(count(out, 'data-tone="good"')).toBe(3)
  })

  it('la carte d’un coup de chance porte le trèfle et le dit, son infobulle dit ce qu’il a donné', () => {
    const card: ResolvedCard = {
      id: 'tir',
      defId: 'tir',
      uid: 'c9',
      name: 'Tir',
      type: 'attaque',
      cost: 1,
      rarity: 'base',
      target: 'enemy',
      effects: [],
      element: 'physique',
      art: 'fleche',
      upgraded: false,
    }
    const text: TextLine[] = [[{ t: '6', tone: 'num' }, { t: ' dégâts' }]]
    const lucky = html(createElement(CardView, { card, text, cost: 1, lucky: true, onClick: () => {} }))
    expect(lucky).toContain('data-lucky="true"')
    expect(lucky).toContain('coup de chance"')
    // En main : la carte piochée en plus est la meilleure des 3 prochaines (décision 4), dans le nom accessible.
    const drawn = html(createElement(CardView, { card, text, cost: 1, lucky: true, luckyTip: LUCKY_TIPS.draw, onClick: () => {} }))
    expect(LUCKY_TIPS.draw).toBe('Coup de chance : la meilleure des 3 prochaines cartes')
    expect(drawn).toContain('6 dégâts, coup de chance : la meilleure des 3 prochaines cartes"')
    expect([LUCKY_TIPS.reward, LUCKY_TIPS.bargain]).toEqual(['Coup de chance : une 4e carte au choix', 'Coup de chance : bonne affaire, prix −50 %'])
    expect(html(createElement(CardView, { card, text, cost: 1 }))).not.toContain('data-lucky')
  })
})
