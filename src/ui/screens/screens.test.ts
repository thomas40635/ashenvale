import { describe, expect, it } from 'vitest'
import '../../game/data'
import { RULES, xpToNext } from '../../game/config'
import { getContent } from '../../game/content'
import { actHealAmount, effectivePrice, eventChoiceFace, eventChoiceGamble, eventResultFace, levelUpInfo, newRun } from '../../game/run'
import type { MapNode, RunState } from '../../game/types'
import { endFigures, endPointsText } from './end/endFigures'
import { bubbleText, choiceLabel, choicePalette, missingRequirement, resultLabel } from './event/eventLook'
import { heroPowerSlots } from './heroes/heroPowers'
import { describeNode } from './map/mapLook'
import { luckyChoice } from './reward/rewardLook'
import { xpBefore, xpSteps } from './reward/xpTrack'
import { offerFace } from './shared/cards'
import { parseDuration } from './shared/motion'
import { pointsGainText } from './tree/treeLook'

describe('barre d’XP de la récompense', () => {
  it('sans niveau gagné : une seule étape', () => {
    const before = xpBefore({ level: 2, xp: 9 }, 4)
    expect(before).toEqual({ level: 2, xp: 5, toNext: xpToNext(2) })
    expect(xpSteps(before, { level: 2, xp: 9, toNext: xpToNext(2) })).toHaveLength(1)
  })

  it('niveau gagné : le niveau précédent se remplit en entier, puis la position finale', () => {
    const need1 = xpToNext(1)
    const before = xpBefore({ level: 2, xp: 3 }, 5)
    expect(before).toEqual({ level: 1, xp: need1 - 2, toNext: need1 })
    const steps = xpSteps(before, { level: 2, xp: 3, toNext: xpToNext(2) })
    expect(steps).toEqual([
      { level: 1, xp: need1, toNext: need1 },
      { level: 2, xp: 3, toNext: xpToNext(2) },
    ])
  })

  it('jamais sous zéro ni sous le niveau 1', () => {
    expect(xpBefore({ level: 1, xp: 2 }, 50)).toEqual({ level: 1, xp: 0, toNext: xpToNext(1) })
  })
})

describe('événements', () => {
  const run = newRun('sentinelle', 1)
  const choiceOf = (eventId: string, label: string) => getContent().events[eventId].choices.findIndex((c) => c.label === label)

  it('carte de choix : gain, prix, risque écrits depuis les issues, la probabilité d’un pari sur ses lignes', () => {
    expect(eventChoiceFace(run, 'puits', choiceOf('puits', 'Plonger'))).toEqual([
      { kind: 'gain', text: '+70 or', pct: 50 },
      { kind: 'risque', text: '−8 PV', pct: 50 },
    ])
    expect(eventChoiceFace(run, 'fontaine', choiceOf('fontaine', 'Faire un vœu'))).toEqual([
      { kind: 'gain', text: 'Chance +1' },
      { kind: 'prix', text: '−25 or' },
    ])
    expect(eventChoiceFace(run, 'autel-sanglant', 0)).toEqual([
      { kind: 'gain', text: 'Relique' },
      { kind: 'prix', text: '−8 PV' },
    ])
    // Un combat est un risque ; les forges au hasard se regroupent ; une carte précise est nommée.
    expect(eventChoiceFace(run, 'os-et-or', 0)).toEqual([
      { kind: 'gain', text: 'Relique' },
      { kind: 'risque', text: 'Un combat' },
    ])
    expect(eventChoiceFace(run, 'miroir', choiceOf('miroir', 'Le contempler'))).toEqual([
      { kind: 'gain', text: 'Forger 2 cartes au hasard' },
      { kind: 'prix', text: '−5 PV max' },
    ])
  })

  it('recto de la carte retournée : ce qui est tombé, au passé (gagné, perdu, la suite)', () => {
    const at = (eventId: string, extra: Partial<NonNullable<RunState['event']>> = {}): RunState => ({
      ...run,
      event: { eventId, chosen: 0, ...extra },
    })
    expect(eventResultFace(at('autel-sanglant'))).toEqual([
      { kind: 'gagne', text: 'Relique' },
      { kind: 'perdu', text: '−8 PV' },
    ])
    // Un pari : seule l'issue tombée s'écrit.
    expect(eventResultFace(at('puits', { won: true }))).toEqual([{ kind: 'gagne', text: '+70 or' }])
    expect(eventResultFace(at('puits', { won: false }))).toEqual([{ kind: 'perdu', text: '−8 PV' }])
    expect(eventResultFace(at('os-et-or'))).toEqual([
      { kind: 'gagne', text: 'Relique' },
      { kind: 'suite', text: 'Un combat' },
    ])
    expect(eventResultFace(at('miroir'))).toEqual([
      { kind: 'gagne', text: '2 cartes forgées' },
      { kind: 'perdu', text: '−5 PV max' },
    ])
    // Avant le choix, ou pour « Partir » : rien.
    expect(eventResultFace(at('puits', { chosen: null }))).toEqual([])
    expect(eventResultFace(at('puits', { chosen: 1 }))).toEqual([])
    expect(resultLabel('Forcer', [{ kind: 'perdu', text: '−10 PV' }], false)).toBe('Forcer. Raté. Perdu : −10 PV')
    expect(resultLabel('Lire', [{ kind: 'gagne', text: '+8 XP' }], undefined)).toBe('Lire. Gagné : +8 XP')
  })

  it('la Chance relève la réussite et abaisse le risque, signalés (trèfle)', () => {
    const lucky: RunState = { ...run, luck: 3 }
    const gamble = eventChoiceGamble(lucky, 'puits', 0)
    expect(gamble && gamble.pct > gamble.base).toBe(true)
    const [gain, risk] = eventChoiceFace(lucky, 'puits', 0)
    expect(gain).toEqual({ kind: 'gain', text: '+70 or', pct: gamble?.pct, luck: true })
    expect(risk).toEqual({ kind: 'risque', text: '−8 PV', pct: 100 - (gamble?.pct ?? 0), luck: true })
  })

  it('carte sombre pour un choix à risque, nom accessible complet, guillemets pour un personnage', () => {
    const plonger = eventChoiceFace(run, 'puits', 0)
    expect(choicePalette(plonger)).toBe('sombre')
    expect(choicePalette(eventChoiceFace(run, 'fontaine', 0))).toBe('creme')
    expect(choiceLabel('Plonger', plonger, null)).toBe('Plonger. Gain : +70 or, 50 % de chances. Risque : −8 PV, 50 % de chances')
    expect(choiceLabel('Faire un vœu', eventChoiceFace(run, 'fontaine', 0), 'Il faut 25 or')).toBe(
      'Faire un vœu. Gain : Chance +1. Prix : −25 or. Il faut 25 or',
    )
    expect(bubbleText('personnage', 'Rien n’est gratuit.')).toBe('«\u202fRien n’est gratuit.\u202f»')
    expect(bubbleText('lieu', 'Une eau claire.')).toBe('Une eau claire.')
    expect(bubbleText(undefined, 'Une eau claire.')).toBe('Une eau claire.')
  })

  it('condition manquante en clair', () => {
    expect(missingRequirement({ requires: { gold: 40 } }, { gold: 10, hp: 50 })).toBe('Il faut 40 or')
    expect(missingRequirement({ requires: { gold: 40, hp: 20 } }, { gold: 10, hp: 5 })).toBe('Il faut 40 or et 20 PV')
    expect(missingRequirement({ requires: { gold: 40 } }, { gold: 40, hp: 5 })).toBeNull()
    expect(missingRequirement({}, { gold: 0, hp: 1 })).toBeNull()
  })
})

describe('montée de niveau', () => {
  it('plus de choix : le niveau atteint et les points d’arbre gagnés', () => {
    const run = { ...newRun('sentinelle', 1), level: 4, pendingLevelUps: 2 }
    const info = levelUpInfo(run)
    expect(info.level).toBe(4)
    expect(info.points).toBe(2 * RULES.treePointsPerLevel)
    expect(pointsGainText(1)).toBe('+1 point d’arbre')
    expect(pointsGainText(3)).toBe('+3 points d’arbre')
  })
})

describe('fin de run', () => {
  it('« +N points d’arbre » sous le résultat, rien sans point', () => {
    expect(endPointsText(5)).toBe('+5 points d’arbre')
    expect(endPointsText(1)).toBe('+1 point d’arbre')
    expect(endPointsText(0)).toBeNull()
  })
})

describe('choix du héros : pouvoirs', () => {
  it('profil vide : emplacement 1 connu, emplacement 2 verrouillé (rond en pointillé)', () => {
    for (const hero of Object.values(getContent().heroes)) {
      const slots = heroPowerSlots(hero.id, [])
      expect(slots.map((p) => p.slot)).toEqual([1, 2])
      expect(slots[0]).toMatchObject({ id: hero.powers[0], locked: false, upgraded: false })
      expect(slots[0].lines.length).toBeGreaterThan(0)
      expect(slots[1]).toMatchObject({ id: hero.powers[1], locked: true })
    }
  })

  it('Éveil débloque l’emplacement 2 ; Discipline et Transcendance donnent les versions améliorées', () => {
    const open = heroPowerSlots('sentinelle', ['pouvoirs-eveil'])
    expect(open[1]).toMatchObject({ id: 'charge', locked: false, upgraded: false })
    const full = heroPowerSlots('sentinelle', ['pouvoirs-eveil', 'pouvoirs-discipline', 'pouvoirs-transcendance'])
    expect(full.map((p) => p.upgraded)).toEqual([true, true])
    const power = getContent().powers['sang-bouillant']
    expect(full[0].cooldown).toBe(power.upgrade.cooldown ?? power.cooldown)
  })
})

describe('récompense, marchand, événements : la Chance et l’arbre', () => {
  it('la 4e carte d’un coup de chance porte le trèfle, et elle seule', () => {
    const reward = { lucky: true, cardChoices: ['a', 'b', 'c', 'd'] }
    expect([0, 1, 2, 3].map((i) => luckyChoice(reward, i))).toEqual([false, false, false, true])
    expect(luckyChoice({ cardChoices: ['a', 'b', 'c'] }, 2)).toBe(false)
    expect(luckyChoice({ lucky: true, cardChoices: [] }, 0)).toBe(false)
  })

  it('prix du marchand : Marchandage compris (affiché et payé)', () => {
    const run = newRun('ombre', 3)
    expect(effectivePrice(run, 100)).toBe(100)
    const bargain = { ...run, tree: ['chance-trefle', 'chance-erudit', 'chance-tripot', 'chance-fer', 'chance-flair', 'chance-marchandage'] }
    expect(effectivePrice(bargain, 100)).toBeLessThan(100)
  })

  it('carte d’acte : l’infobulle d’un nœud dit les effets du lieu dans cet acte (l’acte N montre les N premiers)', () => {
    const place = Object.values(getContent().places).find((p) => p.effects.length >= 3)
    if (!place) throw new Error('aucun lieu à trois effets')
    const node: MapNode = { id: 'n', row: 0, x: 0.5, kind: 'combat', next: [], placeId: place.id }
    const count = (act: 1 | 2 | 3) => (describeNode(node, act).body ?? '').split(' · ').length - 1
    expect([count(1), count(2), count(3)]).toEqual([1, 2, 3])
    expect(describeNode(node, 1).title).toBe('Combat')
  })
})

describe('divers', () => {
  it('soin de fin d’acte : part des PV manquants', () => {
    expect(actHealAmount({ hp: 20, maxHp: 80 })).toBe(Math.floor((60 * RULES.actHealMissingPct) / 100))
    expect(actHealAmount({ hp: 80, maxHp: 80 })).toBe(0)
  })

  it('trois chiffres de fin', () => {
    const run = newRun('ombre', 2)
    run.stats = { ...run.stats, floorsClimbed: 17, combatsWon: 8, elitesWon: 2, bossesWon: 1 }
    run.level = 6
    expect(endFigures(run).map((f) => f.value)).toEqual([17, 6, 11])
  })

  it('carte proposée : instance factice résolue et texte généré', () => {
    const face = offerFace('epee')
    expect(face.card.defId).toBe('epee')
    expect(face.card.upgraded).toBe(false)
    expect(face.text.length).toBeGreaterThan(0)
  })

  it('durées des jetons', () => {
    expect(parseDuration('240ms')).toBe(240)
    expect(parseDuration(' 0.5s ')).toBe(500)
    expect(parseDuration('vite')).toBeNull()
  })
})
