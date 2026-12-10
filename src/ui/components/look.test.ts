import { describe, expect, it } from 'vitest'
import '../../game/data'
import { getContent } from '../../game/content'
import type { IntentPreview } from '../../game/types'
import { ambianceFor } from './ambiance'
import {
  artTone,
  cardKeywords,
  cardKind,
  cardLabel,
  cardSizeVars,
  cardSurface,
  cardTitle,
  costGlyphs,
  showsElementGlyph,
  titleScale,
} from './cardLook'
import { activeStatuses, intentDetails, intentItems } from './combatLook'
import { fanLayout } from './fanLayout'
import { hyphenPoint, lineWidth, nameFactor, nameLines, portraitSizeVars, splitName } from './portraitLook'
import { keepUnits, keepUnitsLine, plainText } from './util'

describe('cartes', () => {
  it('fond selon le type, cyan pour toute légendaire', () => {
    expect(cardSurface({ type: 'attaque', rarity: 'base' })).toBe('creme')
    expect(cardSurface({ type: 'defense', rarity: 'commune' })).toBe('sombre')
    expect(cardSurface({ type: 'competence', rarity: 'rare' })).toBe('rouge')
    expect(cardSurface({ type: 'pouvoir', rarity: 'commune' })).toBe('cyan')
    expect(cardSurface({ type: 'attaque', rarity: 'legendaire' })).toBe('cyan')
    expect(cardSurface({ type: 'defense', rarity: 'legendaire' })).toBe('cyan')
  })

  it('tailles : jetons nommés ou largeur en px avec échelle', () => {
    expect(cardSizeVars()).toEqual({ '--cw': 'var(--card-w)', '--k': 1 })
    expect(cardSizeVars('sm')).toEqual({ '--cw': 'var(--card-w-sm)', '--k': 'var(--card-k-sm)' })
    expect(cardSizeVars('lg')).toEqual({ '--cw': 'var(--card-w-lg)', '--k': 'var(--card-k-lg)' })
    expect(cardSizeVars(225)).toEqual({ '--cw': '225px', '--k': 1.5 })
  })

  it('titre : suffixe de transformation, resserrement des titres longs', () => {
    expect(cardTitle({ name: 'Épée' })).toBe('Épée')
    expect(cardTitle({ name: 'Épée', modName: 'embrasée' })).toBe('Épée embrasée')
    expect(titleScale('Épée embrasée')).toBe(1.06)
    expect(titleScale('Lame vampirique')).toBe(0.92)
    expect(titleScale('Nécromancienne vampirique')).toBe(0.82)
  })

  it('losanges : un par énergie, au-delà de 5 un losange et le chiffre', () => {
    expect(costGlyphs(0)).toEqual({ diamonds: 0, label: null })
    expect(costGlyphs(2)).toEqual({ diamonds: 2, label: null })
    expect(costGlyphs(5)).toEqual({ diamonds: 5, label: null })
    expect(costGlyphs(7)).toEqual({ diamonds: 1, label: '7' })
    expect(costGlyphs(-1)).toEqual({ diamonds: 0, label: null })
  })

  it('glyphe d’élément : élément non physique ou carte transformée', () => {
    expect(showsElementGlyph({ element: 'physique' })).toBe(false)
    expect(showsElementGlyph({ element: 'feu' })).toBe(true)
    expect(showsElementGlyph({ element: 'physique', modId: 'vampirique' })).toBe(true)
  })

  it('légendaire : fond cyan, mais l’illustration garde le ton de son type', () => {
    expect(artTone({ type: 'attaque' })).toBe('creme')
    expect(artTone({ type: 'defense' })).toBe('sombre')
    expect(cardKind({ type: 'attaque', rarity: 'legendaire' })).toBe('Attaque · légendaire')
    // Le type 'pouvoir' s'affiche « Aura » : « pouvoir » désigne les pouvoirs du héros.
    expect(cardKind({ type: 'pouvoir', rarity: 'rare' })).toBe('Aura · rare')
    expect(cardKind({ type: 'defense', rarity: 'commune' })).toBe('Défense')
  })

  it('nom accessible d’une carte bouton : titre, type, coût, texte, séparés', () => {
    const text = [[{ t: '6' }, { t: ' dégâts' }], [{ t: 'Saignement', tone: 'kw' as const, kw: 'saignement' as const }, { t: ' 2' }]]
    expect(cardLabel({ type: 'attaque', rarity: 'base', upgraded: false }, 'Épée', 1, text)).toBe('Épée, Attaque, 1 mana, 6 dégâts. Saignement 2')
    // Les icônes d'effet ne se lisent pas.
    const withIcons = text.map((line, i) => [{ t: '', tone: 'icon' as const, icon: i === 0 ? ('degats' as const) : ('saignement' as const) }, ...line])
    expect(cardLabel({ type: 'attaque', rarity: 'base', upgraded: false }, 'Épée', 1, withIcons)).toBe('Épée, Attaque, 1 mana, 6 dégâts. Saignement 2')
    expect(cardLabel({ type: 'pouvoir', rarity: 'rare', upgraded: true }, 'Fureur', 0, [])).toBe('Fureur +, Aura rare, gratuite')
    expect(cardKeywords([...text, [{ t: 'Saignement', tone: 'kw', kw: 'saignement' }]])).toEqual(['saignement'])
  })

  it('espaces insécables : un nombre reste avec son unité, un petit mot avec son nombre', () => {
    const nb = String.fromCharCode(0xa0)
    expect(keepUnits('Début de tour : 3 armure')).toBe(`Début de tour : 3${nb}armure`)
    expect(keepUnits('Coût -1 (cartes à 2+)')).toBe(`Coût -1 (cartes à${nb}2+)`)
    expect(keepUnits('Soins +50 % pour tous')).toBe(`Soins +50${nb}% pour tous`)
    expect(keepUnits('Tour 2+ carte')).toBe(`Tour 2+${nb}carte`)
    const line = keepUnitsLine([{ t: 'Premier tour : ' }, { t: '8', tone: 'num' }, { t: ' armure' }])
    expect(line.map((p) => p.t)).toEqual(['Premier tour : ', '8', `${nb}armure`])
    expect(line[1]).toEqual({ t: '8', tone: 'num' })
  })

  it('texte brut pour les noms accessibles', () => {
    expect(plainText([[{ t: '3' }, { t: '×' }, { t: '2' }, { t: ' dégâts' }], [{ t: 'Brûlure' }, { t: ' 2' }]])).toBe(
      '3×2 dégâts. Brûlure 2',
    )
  })
})

describe('portraits', () => {
  it('césure à la française au plus près du milieu', () => {
    expect(splitName('Nécromancien').segments).toEqual(['Nécro-', 'mancien'])
    expect(splitName('Sentinelle').segments).toEqual(['Senti-', 'nelle'])
    expect(splitName('Gargouille').segments).toEqual(['Gar-', 'gouille'])
    expect(splitName('Traqueuse').segments).toEqual(['Tra-', 'queuse'])
    expect(splitName('Hérétique').segments).toEqual(['Héré-', 'tique'])
    expect(splitName('Squelette').segments).toEqual(['Sque-', 'lette'])
  })

  it('mots courts intacts, césure invisible (U+00AD) dans le texte', () => {
    expect(splitName('Gobelin voleur')).toEqual({ text: 'Gobelin voleur', segments: ['Gobelin', 'voleur'] })
    expect(splitName('Ombre').text).toBe('Ombre')
    expect(splitName('Nécromancien').text).toBe(`Nécro${String.fromCharCode(0xad)}mancien`)
    expect(hyphenPoint('abc')).toBe(-1)
  })

  it('taille du nom : plafonnée, plus petite pour les segments longs', () => {
    expect(nameFactor(['Rat'])).toBe(0.24)
    expect(nameFactor(['Cultiste'])).toBeCloseTo(0.158, 3)
    expect(nameFactor(splitName('Nécromancien').segments)).toBeGreaterThan(nameFactor(['Nécromancien']))
    expect(lineWidth('MI')).toBeGreaterThan(lineWidth('II'))
  })

  it('nom sur deux lignes au plus : coupé au mot ou à la césure, comme le navigateur', () => {
    const sentinelle = splitName('La Sentinelle').segments
    expect(nameLines(sentinelle, nameFactor(sentinelle))).toEqual(['La Senti-', 'nelle'])
    const souverain = splitName('Le Souverain damné').segments
    expect(nameLines(souverain, nameFactor(souverain))).toHaveLength(2)
    // À l'ancienne taille (plus long segment seulement), « La Sentinelle » passait sur trois lignes.
    expect(nameLines(sentinelle, 0.2)).toHaveLength(3)
  })

  it('tous les héros et ennemis : nom sur deux lignes au plus (DA §6)', () => {
    const { heroes, enemies } = getContent()
    const names = [...Object.values(heroes), ...Object.values(enemies)].map((x) => x.name)
    expect(names.length).toBeGreaterThan(20)
    for (const name of names) {
      const { segments } = splitName(name)
      expect(nameLines(segments, nameFactor(segments)).length, name).toBeLessThanOrEqual(2)
    }
  })

  it('tailles de portrait', () => {
    expect(portraitSizeVars()).toEqual({ '--pw': 'var(--portrait-w)', '--k': 1 })
    expect(portraitSizeVars(300)).toEqual({ '--pw': '300px', '--k': 1.5 })
  })
})

describe('combat', () => {
  it('altérations actives dans l’ordre canonique, cumuls nuls ignorés', () => {
    expect(activeStatuses({ poison: 3, force: 2, gel: 0 })).toEqual([
      { id: 'force', stacks: 2 },
      { id: 'poison', stacks: 3 },
    ])
    expect(activeStatuses({})).toEqual([])
  })

  const base: IntentPreview = { moveId: 'm', name: 'Coup', icons: ['attaque'], damage: 12 }

  it('intention d’attaque : « 12 » ou « 3×4 »', () => {
    expect(intentItems(base)).toEqual([{ icon: 'attaque', value: '12' }])
    expect(intentItems({ ...base, damage: 3, hits: 4 })).toEqual([{ icon: 'attaque', value: '3×4' }])
    expect(intentDetails({ ...base, damage: 3, hits: 4 })).toEqual(['3×4 dégâts'])
  })

  it('intentions combinées : attaque d’abord, sans doublon, chiffres utiles seulement', () => {
    const p: IntentPreview = {
      moveId: 'm',
      name: 'Rituel',
      icons: ['renfort', 'defense', 'attaque', 'defense'],
      damage: 5,
      block: 8,
      statuses: [{ status: 'force', stacks: 2, onPlayer: false }],
    }
    expect(intentItems(p)).toEqual([{ icon: 'attaque', value: '5' }, { icon: 'renfort', value: '2' }, { icon: 'defense', value: '8' }])
    expect(intentDetails(p)).toEqual(['5 dégâts', '8 armure', 'Force 2'])
  })

  it('altérations : icône et cumul (une seule sorte), sinon l’icône seule', () => {
    const malefice: IntentPreview = { moveId: 'm', name: 'Maléfice', icons: ['malediction'], statuses: [{ status: 'poison', stacks: 5, onPlayer: true }] }
    expect(intentItems(malefice)).toEqual([{ icon: 'malediction', value: '5' }])
    const decret: IntentPreview = {
      moveId: 'd',
      name: 'Décret',
      icons: ['defense', 'vol'],
      block: 20,
      statuses: [{ status: 'entrave', stacks: 1, onPlayer: true }],
    }
    expect(intentItems(decret)).toEqual([{ icon: 'defense', value: '20' }, { icon: 'vol', value: '1' }])
    const mixed: IntentPreview = {
      moveId: 'x',
      name: 'Miasme',
      icons: ['malediction'],
      statuses: [
        { status: 'poison', stacks: 2, onPlayer: true },
        { status: 'gel', stacks: 1, onPlayer: true },
      ],
    }
    expect(intentItems(mixed)).toEqual([{ icon: 'malediction' }])
  })

  it('soin, invocation et intention inconnue', () => {
    expect(intentItems({ moveId: 'h', name: 'Soin', icons: ['soin'], heal: 10 })).toEqual([{ icon: 'soin', value: '10' }])
    expect(intentItems({ moveId: 's', name: 'Appel', icons: ['invocation'], summon: 1 })).toEqual([{ icon: 'invocation' }])
    expect(intentItems({ moveId: 's', name: 'Appel', icons: ['invocation'], summon: 2 })).toEqual([{ icon: 'invocation', value: '2' }])
    expect(intentItems({ moveId: 'x', name: '?', icons: [] })).toEqual([{ icon: 'mystere' }])
    expect(intentDetails({ moveId: 'x', name: '?', icons: ['mystere'] })).toEqual(['Inconnu'])
  })

  it('altération à l’impact et vol de vie', () => {
    const bite: IntentPreview = {
      moveId: 'b',
      name: 'Morsure',
      icons: ['attaque', 'malediction', 'soin'],
      damage: 4,
      hits: 2,
      statuses: [{ status: 'brulure', stacks: 6, onPlayer: true, perHit: 3 }],
      lifesteal: 5,
    }
    expect(intentItems(bite)).toEqual([{ icon: 'attaque', value: '4×2' }, { icon: 'malediction', value: '6' }, { icon: 'soin', value: '5' }])
    expect(intentDetails(bite)).toEqual(['4×2 dégâts', 'Vol de vie 5', 'Brûlure 3 par coup'])
  })
})

describe('main en éventail', () => {
  it('symétrique, carte centrale droite, extrémités inclinées et plus basses', () => {
    const { slots, width } = fanLayout(5, { cardWidth: 100, maxWidth: 1000 })
    expect(slots).toHaveLength(5)
    expect(slots[2]).toEqual({ x: 0, y: 0, rot: 0 })
    expect(slots[0].x).toBe(-slots[4].x)
    expect(slots[0].rot).toBe(-slots[4].rot)
    expect(slots[0].rot).toBeLessThan(0)
    expect(slots[0].y).toBeGreaterThan(slots[1].y)
    expect(width).toBe(4 * 74 + 100)
  })

  it('se resserre pour tenir dans la largeur maximale', () => {
    const { width, slots } = fanLayout(10, { cardWidth: 100, maxWidth: 550 })
    expect(width).toBeLessThanOrEqual(550)
    expect(slots[1].x - slots[0].x).toBe(50)
  })

  it('cas limites', () => {
    expect(fanLayout(0, { cardWidth: 100, maxWidth: 500 })).toEqual({ slots: [], width: 0 })
    expect(fanLayout(1, { cardWidth: 100, maxWidth: 500 })).toEqual({ slots: [{ x: 0, y: 0, rot: 0 }], width: 100 })
  })
})

describe('table', () => {
  it('ambiance d’après l’illustration du lieu', () => {
    expect(ambianceFor('volcan')).toBe('volcan')
    expect(ambianceFor('cimetiere')).toBe('cimetiere')
    expect(ambianceFor('epee')).toBe('neutre')
    expect(ambianceFor(undefined)).toBe('neutre')
  })
})
