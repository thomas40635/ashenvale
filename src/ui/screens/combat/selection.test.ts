import { describe, expect, it } from 'vitest'
import { canPlayCard, endPlayerTurn, livingEnemies, needsTarget, resolveCard } from '../../../game/engine'
import type { CombatState } from '../../../game/types'
import { startCombat } from './__fixtures__/combats'
import { CONTENT } from '../../../game/data'
import { powerContext, powerViews } from './powers'
import {
  NO_SELECTION,
  POWER_KEYS,
  QUEUE_MAX,
  activate,
  aimNext,
  cardNext,
  confirm,
  cycle,
  digitIndex,
  enqueue,
  focusCard,
  keyCommand,
  navigate,
  nothingLeft,
  pick,
  pickPower,
  pointerAim,
  reconcile,
  targetsOf,
} from './selection'
import type { Command, HandContext, PowerContext } from './selection'

/** Contexte de main tiré d'un vrai combat, comme le fait l'écran. */
function handContext(s: CombatState, hovered: string | null = null): HandContext {
  const powers = powerViews(s)
  return {
    hand: s.hand.map((c) => c.uid),
    playable: (uid) => {
      const check = canPlayCard(s, uid)
      return check.ok || check.reason === 'target'
    },
    needsTarget: (uid) => needsTarget(s, uid),
    targets: livingEnemies(s).map((e) => e.uid),
    hovered,
    power: (slot) => powerContext(powers[slot]),
  }
}

const two = startCombat('sentinelle', ['squelette', 'squelette'], 3)
const attack = two.hand.find((c) => c.defId === 'epee')
const defense = two.hand.find((c) => c.defId === 'bouclier')

describe('choix d’une carte et ciblage (vrai combat)', () => {
  it('le scénario contient une attaque et une défense en main', () => {
    expect(attack).toBeDefined()
    expect(defense).toBeDefined()
  })

  it('clic sur une carte sans cible : jouée aussitôt', () => {
    const r = pick(NO_SELECTION, defense!.uid, 'click', handContext(two))
    expect(r.outcome).toEqual({ type: 'play', uid: defense!.uid })
    expect(r.selection).toEqual(NO_SELECTION)
  })

  it('clic sur une attaque avec deux ennemis : ciblage, puis le pointeur vise, puis Entrée joue', () => {
    const c = handContext(two)
    const r = pick(NO_SELECTION, attack!.uid, 'click', c)
    expect(r.selection).toMatchObject({ card: attack!.uid, targeting: true, aim: null })
    const aimed = pointerAim(r.selection, 'e2', c)
    expect(aimed.aim).toBe('e2')
    expect(pointerAim(aimed, null, c).aim).toBeNull()
    expect(confirm(aimed, c).outcome).toEqual({ type: 'play', uid: attack!.uid, target: 'e2' })
    // Re-cliquer la carte annule.
    expect(pick(r.selection, attack!.uid, 'click', c).selection).toEqual(NO_SELECTION)
  })

  it('clavier : la touche choisit, vise le premier ennemi, Tab change de cible, la même touche joue', () => {
    const c = handContext(two)
    const r = pick(NO_SELECTION, attack!.uid, 'key', c)
    expect(r.selection).toMatchObject({ targeting: true, aim: 'e1', aimBy: 'key' })
    const next = aimNext(r.selection, 1, c)
    expect(next.aim).toBe('e2')
    expect(aimNext(next, 1, c).aim).toBe('e1')
    // Le pointeur qui quitte un ennemi ne retire pas une visée au clavier.
    expect(pointerAim(next, null, c).aim).toBe('e2')
    expect(pick(next, attack!.uid, 'key', c).outcome).toEqual({ type: 'play', uid: attack!.uid, target: 'e2' })
  })

  it('clavier sans cible : choisie d’abord, Entrée joue ; les flèches passent aux cartes jouables', () => {
    const c = handContext(two)
    const r = pick(NO_SELECTION, defense!.uid, 'key', c)
    expect(r.outcome).toEqual({ type: 'select' })
    expect(confirm(r.selection, c).outcome).toEqual({ type: 'play', uid: defense!.uid })
    const moved = cardNext(r.selection, 1, c)
    expect(moved.card).not.toBeNull()
    expect(c.hand).toContain(moved.card)
  })

  it('clavier : la carte choisie au chiffre passe avant la carte qui a le focus (Entrée)', () => {
    const c = handContext(two)
    const [first, , third] = c.hand
    // Focus sur la carte 1, « 3 » choisit la carte 3, Entrée sur la carte 1 focalisée : c'est la carte 3 qui part.
    const chosen = pick(NO_SELECTION, third, 'key', c).selection
    expect(chosen.card).toBe(third)
    expect(activate(chosen, first, 'key', c).outcome).toMatchObject({ type: 'play', uid: third })
    // Sans carte choisie, Entrée sur la carte focalisée la joue (ou la fait viser).
    const alone = activate(NO_SELECTION, defense!.uid, 'key', c)
    expect(alone.outcome).toEqual({ type: 'play', uid: defense!.uid })
    expect(activate(NO_SELECTION, attack!.uid, 'key', c).selection).toMatchObject({ card: attack!.uid, aim: 'e1' })
  })

  it('le choix suit le focus clavier d’une carte à l’autre', () => {
    const c = handContext(two)
    const chosen = pick(NO_SELECTION, defense!.uid, 'key', c).selection
    expect(focusCard(chosen, attack!.uid, c)).toMatchObject({ card: attack!.uid, targeting: true })
    expect(focusCard(chosen, defense!.uid, c)).toBe(chosen)
    expect(focusCard(NO_SELECTION, attack!.uid, c)).toEqual(NO_SELECTION)
    expect(focusCard(chosen, attack!.uid, { ...c, playable: (uid) => uid !== attack!.uid })).toEqual(NO_SELECTION)
  })

  it('toucher : le premier appui lève la carte, le second la joue ; une attaque vise ensuite', () => {
    const c = handContext(two)
    const first = pick(NO_SELECTION, defense!.uid, 'touch', c)
    expect(first.outcome).toEqual({ type: 'select' })
    expect(first.selection.card).toBe(defense!.uid)
    expect(pick(first.selection, defense!.uid, 'touch', c).outcome).toEqual({ type: 'play', uid: defense!.uid })
    const aimed = pick(NO_SELECTION, attack!.uid, 'touch', c)
    expect(aimed.selection).toMatchObject({ card: attack!.uid, targeting: true, aim: null })
    expect(pick(aimed.selection, attack!.uid, 'touch', c).selection).toEqual(NO_SELECTION)
  })

  it('flèches : ennemi suivant en ciblage, sinon carte suivante', () => {
    const c = handContext(two)
    const targeting = pick(NO_SELECTION, attack!.uid, 'key', c).selection
    expect(navigate(targeting, 1, c).aim).toBe('e2')
    const plain = pick(NO_SELECTION, defense!.uid, 'key', c).selection
    expect(navigate(plain, 1, c)).toEqual(cardNext(plain, 1, c))
    expect(navigate(NO_SELECTION, 1, c)).toEqual(NO_SELECTION)
  })

  it('un seul ennemi : pas de ciblage, la carte est jouée', () => {
    const seeds = Array.from({ length: 20 }, (_, i) => startCombat('sentinelle', ['squelette'], i + 1))
    const one = seeds.find((st) => st.hand.some((x) => resolveCard(x).target === 'enemy'))!
    const atk = one.hand.find((x) => resolveCard(x).target === 'enemy')!
    expect(pick(NO_SELECTION, atk.uid, 'click', handContext(one)).outcome).toEqual({ type: 'play', uid: atk.uid })
  })

  it('carte non jouable (énergie, phase) : elle tremble', () => {
    const broke: CombatState = { ...two, energy: 0 }
    expect(pick(NO_SELECTION, attack!.uid, 'click', handContext(broke)).outcome).toEqual({ type: 'reject', uid: attack!.uid })
    const enemyTurn = endPlayerTurn(two).state
    expect(pick(NO_SELECTION, attack!.uid, 'click', handContext(enemyTurn)).outcome).toEqual({ type: 'none' })
  })

  it('la sélection se réconcilie quand la main change', () => {
    const c = handContext(two)
    const r = pick(NO_SELECTION, attack!.uid, 'click', c)
    expect(reconcile(r.selection, { ...c, hand: [] })).toEqual(NO_SELECTION)
    expect(reconcile(r.selection, { ...c, needsTarget: () => false })).toMatchObject({ targeting: false })
    expect(reconcile({ ...r.selection, aim: 'e9' }, c).aim).toBeNull()
  })

  it('liste circulaire', () => {
    expect(cycle(['a', 'b', 'c'], 'c', 1)).toBe('a')
    expect(cycle(['a', 'b', 'c'], 'a', -1)).toBe('c')
    expect(cycle(['a', 'b'], null, -1)).toBe('b')
    expect(cycle([], null, 1)).toBeNull()
  })
})

describe('pouvoirs du héros : désigner, viser, refuser (vrai combat)', () => {
  const ids = CONTENT.heroes.sentinelle.powers.map((id) => ({ id, upgraded: false }))
  const base = startCombat('sentinelle', ['squelette', 'squelette'], 3, { powers: ids })
  // Rage et armure : Sang bouillant (sans cible) et Charge (un ennemi parmi deux) sont prêts.
  const ready: CombatState = { ...base, player: { ...base.player, block: 6, statuses: { rage: 4 } } }

  it('sans cible : utilisé aussitôt, au clic comme à la touche', () => {
    const c = handContext(ready)
    expect(pickPower(NO_SELECTION, 0, 'click', c)).toEqual({ selection: NO_SELECTION, outcome: { type: 'power', slot: 0 } })
    expect(pickPower(NO_SELECTION, 0, 'key', c).outcome).toEqual({ type: 'power', slot: 0 })
  })

  it('à cibler : armé, le pointeur vise, un clic sur l’ennemi l’utilise ; re-cliquer le bouton annule', () => {
    const c = handContext(ready)
    const armed = pickPower(NO_SELECTION, 1, 'click', c)
    expect(armed.outcome).toEqual({ type: 'select' })
    expect(armed.selection).toMatchObject({ card: null, power: 1, targeting: true, aim: null })
    const aimed = pointerAim(armed.selection, 'e2', c)
    expect(confirm(aimed, c).outcome).toEqual({ type: 'power', slot: 1, target: 'e2' })
    expect(confirm(armed.selection, c)).toEqual({ selection: armed.selection, outcome: { type: 'none' } })
    expect(pickPower(armed.selection, 1, 'click', c).selection).toEqual(NO_SELECTION)
  })

  it('clavier : Z arme et vise le premier ennemi utile, les flèches changent de cible, Z ou Entrée l’utilise', () => {
    const c = handContext(ready)
    const armed = pickPower(NO_SELECTION, 1, 'key', c).selection
    expect(armed).toMatchObject({ power: 1, targeting: true, aim: 'e1', aimBy: 'key' })
    const next = navigate(armed, 1, c)
    expect(next.aim).toBe('e2')
    expect(pickPower(next, 1, 'key', c).outcome).toEqual({ type: 'power', slot: 1, target: 'e2' })
    expect(activate(next, ready.hand[0].uid, 'key', c).outcome).toEqual({ type: 'power', slot: 1, target: 'e2' })
  })

  it('seuls les ennemis où il sert sont visables (Mise à mort : les marqués)', () => {
    const traq = startCombat('traqueuse', ['squelette', 'squelette'], 3, {
      powers: CONTENT.heroes.traqueuse.powers.map((id) => ({ id, upgraded: false })),
    })
    const marked: CombatState = { ...traq, enemies: traq.enemies.map((e, i) => (i === 1 ? { ...e, statuses: { marque: 2 } } : e)) }
    const c = handContext(marked)
    const armed = pickPower(NO_SELECTION, 1, 'key', c).selection
    expect(armed.aim).toBe('e2')
    expect(targetsOf(armed, c)).toEqual(['e2'])
    expect(aimNext(armed, 1, c).aim).toBe('e2')
    expect(pointerAim(armed, 'e1', c).aim).toBe('e2')
    // Une carte vise tous les ennemis vivants.
    expect(targetsOf({ card: 'x', targeting: true, aim: null, aimBy: null }, c)).toEqual(['e1', 'e2'])
  })

  it('refusé (délai, mana, aucune prise, verrouillé) : son bouton tremble, la sélection en cours reste', () => {
    const c = handContext(base)
    expect(pickPower(NO_SELECTION, 0, 'click', c).outcome).toEqual({ type: 'powerReject', slot: 0 })
    const chosen = pick(NO_SELECTION, base.hand[0].uid, 'key', c).selection
    expect(pickPower(chosen, 1, 'key', c)).toEqual({ selection: chosen, outcome: { type: 'powerReject', slot: 1 } })
    const one = startCombat('sentinelle', ['squelette'], 3, { powers: ids.slice(0, 1) })
    expect(pickPower(NO_SELECTION, 1, 'key', handContext(one)).outcome).toEqual({ type: 'powerReject', slot: 1 })
    // Sans pouvoir à la table : refus aussi (rien à utiliser).
    const bare: HandContext = { ...c, power: undefined }
    expect(pickPower(NO_SELECTION, 0, 'click', bare).outcome).toEqual({ type: 'powerReject', slot: 0 })
  })

  it('plus rien à jouer (fin du tour allumée) : aucune carte jouable, gratuites comprises, et aucun pouvoir prêt', () => {
    // Main jouable : rien n'allume la fin du tour.
    expect(nothingLeft(handContext(base))).toBe(false)
    const broke: CombatState = { ...base, energy: 0 }
    const free = broke.hand.some((c) => resolveCard(c).cost === 0)
    expect(nothingLeft(handContext(broke))).toBe(!free)
    // Plus de mana et aucune carte gratuite : la fin du tour s'allume, sauf si un pouvoir est prêt.
    const none: HandContext = { ...handContext(broke), playable: () => false }
    expect(nothingLeft({ ...none, power: () => null })).toBe(true)
    expect(nothingLeft({ ...none, power: undefined })).toBe(true)
    const usable: PowerContext = { usable: true, needsTarget: false, targets: [] }
    expect(nothingLeft({ ...none, power: (slot) => (slot === 1 ? usable : null) })).toBe(false)
    // Une carte gratuite jouable suffit à l'éteindre.
    expect(nothingLeft({ ...none, power: () => null, playable: (uid) => uid === broke.hand[0].uid })).toBe(false)
  })

  it('désigner une carte désarme le pouvoir ; la sélection se réconcilie quand le pouvoir change', () => {
    const c = handContext(ready)
    const armed = pickPower(NO_SELECTION, 1, 'click', c).selection
    const attack = ready.hand.find((x) => x.defId === 'epee')
    if (attack) expect(pick(armed, attack.uid, 'click', c).selection).not.toHaveProperty('power')
    const gone: PowerContext = { usable: false, needsTarget: true, targets: [] }
    expect(reconcile(armed, { ...c, power: () => gone })).toEqual(NO_SELECTION)
    const alone: PowerContext = { usable: true, needsTarget: false, targets: [] }
    expect(reconcile(armed, { ...c, power: () => alone })).toMatchObject({ power: 1, targeting: false })
    const aimedAway = { ...armed, aim: 'e9', aimBy: 'key' as const }
    expect(reconcile(aimedAway, c)).toMatchObject({ power: 1, targeting: true, aim: null })
    expect(confirm({ ...armed, targeting: false }, { ...c, power: () => alone }).outcome).toEqual({ type: 'power', slot: 1 })
  })
})

describe('clavier', () => {
  const sel = NO_SELECTION
  const targeting = { card: 'd1', targeting: true, aim: 'e1', aimBy: 'key' as const }

  it('touches chiffres d’après la touche physique (AZERTY compris)', () => {
    expect(digitIndex('Digit1')).toBe(0)
    expect(digitIndex('Digit9')).toBe(8)
    expect(digitIndex('Digit0')).toBe(9)
    expect(digitIndex('Numpad3')).toBe(2)
    expect(digitIndex('KeyA')).toBeNull()
    expect(keyCommand({ key: '&', code: 'Digit1' }, sel)).toEqual({ type: 'pick', index: 0 })
  })

  it('E finit le tour ; Échap et Entrée seulement avec une carte choisie ; Tab seulement en ciblage', () => {
    expect(keyCommand({ key: 'e', code: 'KeyE' }, sel)).toEqual({ type: 'endTurn' })
    expect(keyCommand({ key: 'Escape', code: 'Escape' }, sel)).toBeNull()
    expect(keyCommand({ key: 'Enter', code: 'Enter' }, sel)).toBeNull()
    expect(keyCommand({ key: 'Tab', code: 'Tab' }, sel)).toBeNull()
    expect(keyCommand({ key: 'Escape', code: 'Escape' }, targeting)).toEqual({ type: 'cancel' })
    expect(keyCommand({ key: 'Tab', code: 'Tab', shiftKey: true }, targeting)).toEqual({ type: 'aim', dir: -1 })
    expect(keyCommand({ key: 'ArrowRight', code: 'ArrowRight' }, targeting)).toEqual({ type: 'aim', dir: 1 })
    expect(keyCommand({ key: 'ArrowLeft', code: 'ArrowLeft' }, { ...targeting, targeting: false })).toEqual({ type: 'card', dir: -1 })
  })

  it('des gestes en attente : Entrée, Échap et flèches comptent comme si une carte était choisie', () => {
    expect(keyCommand({ key: 'Enter', code: 'Enter' }, sel, true)).toEqual({ type: 'confirm' })
    expect(keyCommand({ key: 'Escape', code: 'Escape' }, sel, true)).toEqual({ type: 'cancel' })
    expect(keyCommand({ key: 'ArrowRight', code: 'ArrowRight' }, sel, true)).toEqual({ type: 'card', dir: 1 })
    expect(keyCommand({ key: 'Tab', code: 'Tab' }, sel, true)).toBeNull()
  })

  it('file des gestes pendant une animation : dans l’ordre, bornée, vidée par Échap', () => {
    let q = enqueue([], { type: 'pick', index: 0 })
    q = enqueue(q, { type: 'confirm' })
    q = enqueue(q, { type: 'endTurn' })
    expect(q).toEqual([{ type: 'pick', index: 0 }, { type: 'confirm' }, { type: 'endTurn' }])
    expect(enqueue(q, { type: 'cancel' })).toEqual([])
    const full = Array.from({ length: QUEUE_MAX + 2 }, (_, i) => ({ type: 'pick' as const, index: i })).reduce<Command[]>((acc, cmd) => enqueue(acc, cmd), [])
    expect(full).toHaveLength(QUEUE_MAX)
    expect(full[0]).toEqual({ type: 'pick', index: 2 })
  })

  it('A et Z désignent les pouvoirs, lus sur la lettre (AZERTY comme QWERTY) ; Échap et Entrée suivent un pouvoir armé', () => {
    expect(POWER_KEYS).toEqual(['A', 'Z'])
    expect(keyCommand({ key: 'a', code: 'KeyQ' }, sel)).toEqual({ type: 'power', slot: 0, via: 'key' })
    expect(keyCommand({ key: 'A', code: 'KeyA', shiftKey: true }, sel)).toEqual({ type: 'power', slot: 0, via: 'key' })
    expect(keyCommand({ key: 'z', code: 'KeyW' }, sel)).toEqual({ type: 'power', slot: 1, via: 'key' })
    expect(keyCommand({ key: 'q', code: 'KeyA' }, sel)).toBeNull()
    expect(keyCommand({ key: 'a', code: 'KeyQ', ctrlKey: true }, sel)).toBeNull()
    const armed = { card: null, power: 1, targeting: true, aim: 'e1', aimBy: 'key' as const }
    expect(keyCommand({ key: 'Escape', code: 'Escape' }, armed)).toEqual({ type: 'cancel' })
    expect(keyCommand({ key: 'Enter', code: 'Enter' }, armed)).toEqual({ type: 'confirm' })
    expect(keyCommand({ key: 'Tab', code: 'Tab' }, armed)).toEqual({ type: 'aim', dir: 1 })
  })

  it('les raccourcis du navigateur ne sont pas capturés', () => {
    expect(keyCommand({ key: 'e', code: 'KeyE', ctrlKey: true }, sel)).toBeNull()
    expect(keyCommand({ key: '1', code: 'Digit1', metaKey: true }, sel)).toBeNull()
  })
})
