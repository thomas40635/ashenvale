import { beforeAll, describe, expect, it } from 'vitest'
import { setContent } from '../content'
import { CONTENT } from '../data'
import type { ActDef, Modifier, ModifierSide, PlaceDef, PlaceEffectDef, Trigger } from '../types'
import { PLACE_EFFECTS_MAX, PLACE_TEXT_MAX, describePlace, placeSourceId } from './placeText'

beforeAll(() => setContent(CONTENT))

/** Lieu de test : un effet par modificateur, puis un par déclencheur. */
const place = (modifiers: Modifier[] = [], triggers: Trigger[] = []): Pick<PlaceDef, 'effects'> => ({
  effects: [
    ...modifiers.map((m): PlaceEffectDef => ({ tone: 'mixte', modifiers: [m] })),
    ...triggers.map((t): PlaceEffectDef => ({ tone: 'mixte', triggers: [t] })),
  ],
})
/** Icône et texte de chaque effet, « [glace] Glace +2 ». */
const shown = (p: Pick<PlaceDef, 'effects'>, act?: ActDef['id']) => describePlace(p, act).map((e) => `[${e.glyph}] ${e.text}`)

describe('describePlace : les lieux du jeu, acte par acte', () => {
  it('les 18 lignes de lieu : l’acte N affiche les N premiers effets', () => {
    const P = CONTENT.places
    expect(shown(P.ruines, 1)).toEqual(['[chance] Chance +3'])
    expect(shown(P.bibliotheque, 1)).toEqual(['[xp] XP +50 %'])
    expect(shown(P.foret, 1)).toEqual(['[soin] Soins +50 % pour tous'])
    expect(shown(P.foret, 2)).toEqual(['[soin] Soins +50 % pour tous', '[esquive] Un ennemi esquive 1 coup'])
    expect(shown(P.marais, 2)).toEqual(['[poison] Poison +1 par application', '[poison] Héros : Poison 2 au départ'])
    expect(shown(P.caverne, 2)).toEqual(['[glace] Glace +2', '[gel] Héros : Gel 1 au départ'])
    expect(shown(P.caverne, 3)).toEqual(['[glace] Glace +2', '[gel] Héros : Gel 1 au départ', '[armure] Ennemis : 6 armure au départ'])
    expect(shown(P.cimetiere, 2)).toEqual(['[invocation] Un mort se relève', '[xp] Ennemi vaincu : +2 XP'])
    expect(shown(P.cimetiere, 3)).toEqual(['[invocation] Un mort se relève', '[xp] Ennemi vaincu : +2 XP', '[invocation] Un 2e mort se relève'])
    expect(shown(P.volcan, 3)).toEqual(['[feu] Feu +2', '[perte-pv] −2 PV par round pour tous', '[force] Tous : Force 1 au départ'])
    expect(shown(P.citadelle, 3)).toEqual(['[degats] Ennemis : +1 dégât par coup', '[chance] Chance +4', '[mana] Héros : −1 mana au tour 1'])
    const distinct = new Set(Object.values(P).flatMap((p) => describePlace(p).map((e) => `${p.id} ${e.index}`)))
    expect(distinct.size).toBe(18)
  })

  it(`${PLACE_TEXT_MAX} caractères au plus par ligne, ${PLACE_EFFECTS_MAX} effets au plus, à chaque acte du lieu`, () => {
    for (const p of Object.values(CONTENT.places)) {
      for (const act of p.acts) {
        const effects = describePlace(p, act)
        expect(effects.length, `${p.id} acte ${act}`).toBe(Math.min(act, p.effects.length))
        expect(effects.length, p.id).toBeLessThanOrEqual(PLACE_EFFECTS_MAX)
        for (const e of effects) {
          expect(e.glyph, p.id).toBeTruthy()
          expect(e.text.length, `${p.id} : ${e.text}`).toBeGreaterThan(0)
          expect(e.text.length, `${p.id} : ${e.text}`).toBeLessThanOrEqual(PLACE_TEXT_MAX)
        }
      }
    }
  })

  it('sans acte : tous les effets ; chaque ligne garde son rang (source du combat) et le ton de son effet', () => {
    const cimetiere = describePlace(CONTENT.places.cimetiere)
    expect(cimetiere.map((e) => e.index)).toEqual([0, 1, 2])
    expect(cimetiere.map((e) => e.tone)).toEqual(['hostile', 'favorable', 'hostile'])
    expect(placeSourceId('cimetiere', 2)).toBe('place:cimetiere:2')
    expect(describePlace(CONTENT.places.foret, 1).map((e) => e.tone)).toEqual(['mixte'])
  })

  it('les morceaux redonnent le texte, sans icône ; valeurs et mots-clés marqués', () => {
    for (const p of Object.values(CONTENT.places)) {
      for (const e of describePlace(p)) {
        expect(e.line.map((part) => part.t).join(''), p.id).toBe(e.text)
        expect(e.line.some((part) => part.tone === 'icon'), p.id).toBe(false)
      }
    }
    const [poison, start] = describePlace(CONTENT.places.marais)
    expect(poison.line[0]).toEqual({ t: 'Poison', tone: 'kw', kw: 'poison' })
    expect(poison.line).toContainEqual({ t: '+1', tone: 'num' })
    expect(start.line).toContainEqual({ t: 'Poison', tone: 'kw', kw: 'poison' })
    expect(describePlace(CONTENT.places.ruines)[0].line[0]).toEqual({ t: 'Chance', tone: 'kw', kw: 'chance' })
    expect(describePlace(CONTENT.places.foret)[1].line).toContainEqual({ t: 'esquive', tone: 'kw', kw: 'esquive' })
    expect(describePlace(CONTENT.places.caverne)[2].line).toContainEqual({ t: 'armure', tone: 'kw', kw: 'armure' })
  })
})

describe('describePlace : qui l’effet concerne', () => {
  it('élément et altération : pour tous sans le dire ; le héros ou les ennemis seuls se nomment', () => {
    const glace = (side?: ModifierSide): Modifier => ({
      kind: 'damageBonus',
      amount: 2,
      element: 'glace',
      ...(side ? { side } : {}),
    })
    expect(shown(place([glace('all')]))).toEqual(['[glace] Glace +2'])
    expect(shown(place([glace('enemies')]))).toEqual(['[glace] Ennemis : Glace +2'])
    expect(shown(place([glace('player')]))).toEqual(['[glace] Héros : Glace +2'])
    expect(shown(place([glace()]))).toEqual(['[glace] Héros : Glace +2'])
    expect(shown(place([{ kind: 'statusBonus', status: 'saignement', amount: 2, side: 'enemies' }]))).toEqual([
      '[saignement] Ennemis : Saignement +2 par application',
    ])
  })

  it('soins, dégâts, PV : réservés au héros sans le dire ; « pour tous » ou « Ennemis : » sinon', () => {
    expect(shown(place([{ kind: 'healPct', pct: 50 }]))).toEqual(['[soin] Soins +50 %'])
    expect(shown(place([{ kind: 'healPct', pct: -25, side: 'enemies' }]))).toEqual(['[soin] Ennemis : Soins −25 %'])
    expect(shown(place([{ kind: 'damageBonus', amount: 2, side: 'all' }]))).toEqual(['[degats] +2 dégâts par coup pour tous'])
    expect(shown(place([{ kind: 'damageBonus', amount: 3, element: 'poison', side: 'all' }]))).toEqual(['[poison] Poison +3'])
    expect(shown(place([], [{ on: 'roundEnd', side: 'enemies', effects: [{ kind: 'loseHp', amount: 3, target: 'self' }] }]))).toEqual([
      '[perte-pv] Ennemis : −3 PV par round',
    ])
  })

  it('début du combat : altération sur soi selon le côté, Entrave en mana, Esquive au hasard, armure', () => {
    const start = (effect: Trigger['effects'][number], side?: Trigger['side']): Trigger => ({ on: 'combatStart', ...(side ? { side } : {}), effects: [effect] })
    const self = (status: 'gel' | 'force' | 'entrave' | 'poison', stacks: number) => ({ kind: 'status' as const, status, stacks, target: 'self' as const })
    expect(shown(place([], [start(self('gel', 1))]))).toEqual(['[gel] Héros : Gel 1 au départ'])
    expect(shown(place([], [start(self('force', 1), 'all')]))).toEqual(['[force] Tous : Force 1 au départ'])
    expect(shown(place([], [start(self('force', 2), 'enemies')]))).toEqual(['[force] Ennemis : Force 2 au départ'])
    expect(shown(place([], [start(self('entrave', 2))]))).toEqual(['[mana] Héros : −2 mana au tour 1'])
    const dodge = (stacks: number) => start({ kind: 'status', status: 'esquive', stacks, target: 'randomEnemy' })
    expect(shown(place([], [dodge(1)]))).toEqual(['[esquive] Un ennemi esquive 1 coup'])
    expect(shown(place([], [dodge(2)]))).toEqual(['[esquive] Un ennemi esquive 2 coups'])
    expect(shown(place([], [start({ kind: 'block', amount: 6 }, 'enemies')]))).toEqual(['[armure] Ennemis : 6 armure au départ'])
    expect(shown(place([], [start({ kind: 'block', amount: 3 })]))).toEqual(['[armure] Héros : 3 armure au départ'])
  })

  it('morts relevés : un, le ke, chacun, jusqu’à N ; XP d’un ennemi vaincu', () => {
    const rise = (limit: number | undefined, count = 1, everyN?: number): Trigger => ({
      on: 'enemyDied',
      filter: { notSummon: true, ...(everyN ? { everyN } : {}) },
      ...(limit !== undefined ? { limit } : {}),
      effects: [{ kind: 'summon', enemyId: 'squelette-invoque', count }],
    })
    expect(shown(place([], [rise(1)]))).toEqual(['[invocation] Un mort se relève'])
    expect(shown(place([], [rise(1, 1, 3)]))).toEqual(['[invocation] Un 3e mort se relève'])
    expect(shown(place([], [rise(undefined)]))).toEqual(['[invocation] Chaque mort se relève'])
    expect(shown(place([], [rise(undefined, 1, 2)]))).toEqual(['[invocation] Chaque 2e mort se relève'])
    expect(shown(place([], [rise(2, 2)]))).toEqual(['[invocation] Jusqu’à 2 morts se relèvent ×2'])
    expect(shown(place([], [{ on: 'enemyDied', effects: [{ kind: 'xp', amount: 3 }] }]))).toEqual(['[xp] Ennemi vaincu : +3 XP'])
  })

  it('Chance, puis les autres effets : la ligne du moteur, son icône, un vrai signe moins', () => {
    expect(shown(place([{ kind: 'luck', amount: 2 }]))).toEqual(['[chance] Chance +2'])
    expect(shown(place([{ kind: 'costDelta', amount: -1 }]))).toEqual(['[mana] Coût −1'])
    expect(shown(place([{ kind: 'critChance', pct: 10 }]))).toEqual(['[coup-double] Coup double 10 %'])
    expect(shown(place([], [{ on: 'turnStart', side: 'enemies', effects: [{ kind: 'block', amount: 2 }] }]))).toEqual([
      '[armure] Début de tour (ennemis) : 2 armure',
    ])
  })

  it('effets dans l’ordre des données ; l’acte coupe la liste', () => {
    const p = place(
      [{ kind: 'xpPct', pct: 50, source: 'all' }],
      [{ on: 'roundEnd', side: 'all', effects: [{ kind: 'loseHp', amount: 1, target: 'self' }] }],
    )
    expect(shown(p)).toEqual(['[xp] XP +50 %', '[perte-pv] −1 PV par round pour tous'])
    expect(shown(p, 1)).toEqual(['[xp] XP +50 %'])
    expect(shown(p, 3)).toEqual(shown(p))
  })
})
