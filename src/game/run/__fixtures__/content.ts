// Contenu minimal et stable pour les tests de la run, indépendant du vrai contenu du jeu.
import type {
  CardDef,
  CardMod,
  Content,
  EncounterDef,
  EnemyDef,
  EnemyTier,
  EventDef,
  PlaceDef,
  Rarity,
  RelicDef,
  TreeNodeDef,
  TreeNodeVersion,
  UpgradeDef,
} from '../../types'

const card = (id: string, rarity: Rarity, extra: Partial<CardDef> = {}): CardDef => ({
  id,
  name: id,
  type: 'attaque',
  cost: 1,
  rarity,
  target: 'enemy',
  effects: [{ kind: 'damage', amount: 6, target: 'target' }],
  art: 'epee',
  upgrade: { effects: [{ kind: 'damage', amount: 9, target: 'target' }] },
  ...extra,
})

const block = (id: string, rarity: Rarity, extra: Partial<CardDef> = {}): CardDef =>
  card(id, rarity, {
    type: 'defense',
    target: 'none',
    effects: [{ kind: 'block', amount: 5 }],
    art: 'bouclier',
    upgrade: { effects: [{ kind: 'block', amount: 8 }] },
    ...extra,
  })

const CARDS: CardDef[] = [
  // Départ
  card('frappe', 'base'),
  block('parade', 'base'),
  card('coup-de-bouclier', 'base', { hero: 'sentinelle' }),
  card('lame-sombre', 'base', { hero: 'ombre', cost: 0 }),
  // Pool commun
  card('eclat', 'commune'),
  card('brasier', 'commune', { element: 'feu' }),
  block('givre', 'commune', { element: 'glace' }),
  card('tempete', 'rare', { element: 'foudre' }),
  card('venin', 'rare', { element: 'poison' }),
  card('meteore', 'legendaire', { cost: 3 }),
  // Sentinelle
  block('rempart', 'commune', { hero: 'sentinelle' }),
  card('charge', 'commune', { hero: 'sentinelle' }),
  card('riposte', 'commune', { hero: 'sentinelle' }),
  block('bastion', 'rare', { hero: 'sentinelle' }),
  card('serment', 'rare', { hero: 'sentinelle', type: 'pouvoir', target: 'none', effects: [] }),
  block('egide', 'legendaire', { hero: 'sentinelle' }),
  card('jugement', 'legendaire', { hero: 'sentinelle' }),
  // Ombre
  card('surin', 'commune', { hero: 'ombre' }),
  card('ombre-portee', 'commune', { hero: 'ombre' }),
  card('assassinat', 'rare', { hero: 'ombre' }),
  card('eclipse', 'legendaire', { hero: 'ombre' }),
]

const MODS: CardMod[] = [
  { id: 'embrasee', name: 'embrasée', appliesTo: ['frappe'], element: 'feu', damage: { amountDelta: 2 } },
  { id: 'renforcee', name: 'renforcée', appliesTo: ['parade'], blockDelta: 3 },
  { id: 'cloutee', name: 'cloutée', appliesTo: ['coup-de-bouclier'], damage: { amountDelta: 3 } },
  { id: 'aceree', name: 'acérée', appliesTo: ['lame-sombre'], damage: { pierceDelta: 3 } },
  { id: 'percante', name: 'perçante', appliesTo: ['charge'], damage: { pierceDelta: 4 } },
]
const mod = (id: string): CardMod => MODS.find((m) => m.id === id)!

// Anciennes améliorations : connues des sauvegardes v1, passifs des runs migrées.
const UPGRADES: UpgradeDef[] = [
  { id: 'vigueur', name: 'Vigueur', text: '+6 PV max', kind: 'stat', rarity: 'commune', art: 'coeur' },
  { id: 'coeur-ardent', name: 'Cœur ardent', text: '+1 mana', kind: 'stat', rarity: 'epique', art: 'flamme' },
  { id: 'frappe-embrasee', name: 'Frappe embrasée', text: 'Frappe : feu', kind: 'cardMod', rarity: 'commune', cardMod: mod('embrasee'), art: 'flamme' },
  { id: 'parade-renforcee', name: 'Parade renforcée', text: 'Parade : +3', kind: 'cardMod', rarity: 'commune', cardMod: mod('renforcee'), art: 'bouclier' },
  { id: 'bouclier-cloute', name: 'Bouclier clouté', text: '+3 dégâts', kind: 'cardMod', rarity: 'rare', hero: 'sentinelle', cardMod: mod('cloutee'), art: 'bouclier' },
  { id: 'charge-percante', name: 'Charge perçante', text: 'Perce 4', kind: 'cardMod', rarity: 'rare', hero: 'sentinelle', cardMod: mod('percante'), art: 'lance' },
  { id: 'lame-aceree', name: 'Lame acérée', text: 'Perce 3', kind: 'cardMod', rarity: 'rare', hero: 'ombre', cardMod: mod('aceree'), art: 'dague' },
  { id: 'peau-dure', name: 'Peau dure', text: '3 armure au début du combat', kind: 'passive', rarity: 'commune', triggers: [{ on: 'combatStart', effects: [{ kind: 'block', amount: 3 }] }], art: 'bouclier' },
  { id: 'erudit', name: 'Érudit', text: 'XP +25 %', kind: 'passive', rarity: 'rare', modifiers: [{ kind: 'xpPct', pct: 25, source: 'all' }], art: 'livre' },
  { id: 'veteran', name: 'Vétéran', text: 'Coup double 5 %', kind: 'passive', rarity: 'rare', modifiers: [{ kind: 'critChance', pct: 5 }], art: 'etoile' },
  { id: 'garde', name: 'Garde', text: '+1 dégât', kind: 'passive', rarity: 'commune', hero: 'sentinelle', modifiers: [{ kind: 'damageBonus', amount: 1 }], art: 'epee' },
  { id: 'instinct', name: 'Instinct', text: 'Coup double 5 %', kind: 'passive', rarity: 'commune', hero: 'ombre', modifiers: [{ kind: 'critChance', pct: 5 }], art: 'oeil' },
]

/** Version de héros d'un nœud de test (les héros sans version reçoivent la version de base). */
const version = (name: string, more: Partial<TreeNodeVersion> = {}): TreeNodeVersion => ({ name, text: name, glyph: 'effect-carte', ...more })

/**
 * Petit arbre de test : PV max (Armure 1), forge du repos (Armure 2), fourche Or / Prix (Chance 1), un nœud réservé
 * aux boss (Force 1), une transformation par héros (Héros 1).
 */
const TREE: TreeNodeDef[] = [
  { id: 't-peau', branch: 'armure', tier: 1, cost: 1, name: 'Peau', text: '+5 PV max', glyph: 'coeur', maxHp: 5 },
  { id: 't-forge', branch: 'armure', tier: 2, cost: 2, name: 'Forge', text: 'Repos : 1 forge de plus', glyph: 'node-repos', restForgeBonus: 1 },
  { id: 't-or', branch: 'chance', tier: 1, cost: 1, name: 'Or', text: 'Or +50 %', glyph: 'or', goldPct: 50 },
  { id: 't-prix', branch: 'chance', tier: 1, cost: 1, name: 'Prix', text: 'Prix −50 %', glyph: 'node-marchand', shopDiscountPct: 50 },
  {
    id: 't-boss',
    branch: 'force',
    tier: 1,
    cost: 1,
    name: 'Boss',
    text: 'Boss : +1 dégât',
    glyph: 'node-boss',
    combatKinds: ['boss'],
    modifiers: [{ kind: 'damageBonus', amount: 1 }],
  },
  {
    id: 't-arme',
    branch: 'heros',
    tier: 1,
    cost: 1,
    name: 'Arme',
    text: 'Arme',
    glyph: 'effect-carte',
    heroes: {
      sentinelle: version('Frappe embrasée', { cardMod: 'embrasee' }),
      ombre: version('Lame acérée', { cardMod: 'aceree' }),
      traqueuse: version('Rien'),
      heretique: version('Rien'),
    },
  },
]

const RELICS: RelicDef[] = [
  { id: 'amulette', name: 'Amulette', text: 'Soins +50 %', art: 'coeur', rarity: 'commune', modifiers: [{ kind: 'healPct', pct: 50 }] },
  { id: 'bourse', name: 'Bourse', text: '+25 or', art: 'cle', rarity: 'commune', onPickup: [{ kind: 'gold', amount: 25 }] },
  { id: 'grimoire', name: 'Grimoire', text: 'XP +100 %', art: 'livre', rarity: 'commune', modifiers: [{ kind: 'xpPct', pct: 100, source: 'all' }] },
  { id: 'talisman', name: 'Talisman', text: 'Coup double 5 %', art: 'oeil', rarity: 'rare', modifiers: [{ kind: 'critChance', pct: 5 }] },
  { id: 'sablier', name: 'Sablier', text: 'Pioche 1 au tour 1', art: 'sablier', rarity: 'rare', triggers: [{ on: 'turnStart', effects: [{ kind: 'draw', amount: 1 }], limit: 1 }] },
  { id: 'couronne', name: 'Couronne', text: '+1 mana', art: 'couronne', rarity: 'boss', onPickup: [{ kind: 'maxEnergy', amount: 1 }] },
  { id: 'orbe', name: 'Orbe', text: '+2 dégâts', art: 'orbe', rarity: 'boss', modifiers: [{ kind: 'damageBonus', amount: 2 }] },
]

const enemy = (id: string, tier: EnemyTier): EnemyDef => ({
  id,
  name: id,
  tier,
  hp: [10, 12],
  art: 'rat',
  palette: 'sombre',
  moves: [{ id: 'morsure', name: 'Morsure', effects: [{ kind: 'damage', amount: 4, target: 'target' }] }],
  pattern: { type: 'cycle' },
})

const ENEMIES: EnemyDef[] = [
  enemy('rat', 'commun'),
  enemy('gobelin', 'commun'),
  enemy('chevalier', 'elite'),
  enemy('hydre', 'boss'),
  enemy('tete-hydre', 'invocation'),
]

const ENCOUNTERS: EncounterDef[] = ([1, 2, 3] as const).flatMap((act) => [
  { id: `e${act}-combat-1`, act, kind: 'combat' as const, enemies: ['rat'] },
  { id: `e${act}-combat-2`, act, kind: 'combat' as const, enemies: ['gobelin'] },
  { id: `e${act}-combat-3`, act, kind: 'combat' as const, enemies: ['rat', 'rat'], weight: 2 },
  { id: `e${act}-combat-4`, act, kind: 'combat' as const, enemies: ['rat', 'gobelin'] },
  { id: `e${act}-elite-1`, act, kind: 'elite' as const, enemies: ['chevalier'] },
  { id: `e${act}-elite-2`, act, kind: 'elite' as const, enemies: ['chevalier', 'rat'] },
  { id: `e${act}-boss-1`, act, kind: 'boss' as const, enemies: ['hydre'] },
])

const EVENTS: EventDef[] = [
  {
    id: 'fontaine',
    title: 'Fontaine',
    text: 'Une eau claire.',
    art: 'fontaine',
    acts: [1, 2, 3],
    choices: [
      { label: 'Boire', outcomes: [{ kind: 'hp', amount: 12 }], result: 'Vous vous sentez mieux.' },
      { label: 'Plonger', outcomes: [{ kind: 'maxHp', amount: 5 }] },
      { label: 'Contempler', outcomes: [{ kind: 'xp', amount: 12 }] },
    ],
  },
  {
    id: 'autel',
    title: 'Autel',
    text: 'Le sang appelle le sang.',
    art: 'autel',
    acts: [1],
    choices: [
      { label: 'Sacrifice', requires: { hp: 10 }, outcomes: [{ kind: 'hp', amount: -500 }, { kind: 'relic', rarity: 'rare' }] },
      {
        label: 'Prier',
        outcomes: [{ kind: 'chance', pct: 50, success: [{ kind: 'gold', amount: 40 }], failure: [{ kind: 'hp', amount: -6 }] }],
        result: 'Exaucé.',
        failResult: 'Rien ne vient.',
      },
      { label: 'Partir', outcomes: [] },
    ],
  },
  {
    id: 'coffre',
    title: 'Coffre',
    text: 'Un coffre fermé.',
    art: 'coffre',
    acts: [1, 2],
    choices: [
      { label: 'Payer', requires: { gold: 30 }, outcomes: [{ kind: 'gold', amount: -30 }, { kind: 'addCard', rarity: 'rare' }] },
      { label: 'Prendre', outcomes: [{ kind: 'addCard', cardId: 'eclat' }] },
    ],
  },
  {
    id: 'forgeron',
    title: 'Forgeron',
    text: 'Une enclume encore chaude.',
    art: 'feu-de-camp',
    acts: [1, 2, 3],
    choices: [
      { label: 'Forger', outcomes: [{ kind: 'upgradeCard' }] },
      { label: 'Laisser faire', outcomes: [{ kind: 'upgradeCard', random: true }] },
      { label: 'Jeter', outcomes: [{ kind: 'removeCard' }] },
    ],
  },
  {
    id: 'embuscade',
    title: 'Embuscade',
    text: 'Des yeux dans le noir.',
    art: 'oeil',
    acts: [1, 2, 3],
    choices: [
      { label: 'Combattre', outcomes: [{ kind: 'gold', amount: 20 }, { kind: 'fight', encounterId: 'e1-elite-1' }] },
      { label: 'Fuir', outcomes: [{ kind: 'hp', amount: -5 }, { kind: 'gold', amount: -1000 }] },
    ],
  },
  {
    id: 'puits',
    title: 'Puits',
    text: 'Un écho très ancien.',
    art: 'puits',
    acts: [2, 3],
    choices: [
      { label: 'Puiser', outcomes: [{ kind: 'xp', amount: 15 }] },
      { label: 'Méditer', outcomes: [{ kind: 'maxEnergy', amount: 1 }, { kind: 'maxHp', amount: -5 }] },
    ],
  },
  {
    id: 'miroir',
    title: 'Miroir',
    text: 'Votre reflet sourit.',
    art: 'miroir',
    acts: [3],
    choices: [
      { label: 'Toucher', outcomes: [{ kind: 'relic', rarity: 'boss' }] },
      { label: 'Briser', outcomes: [{ kind: 'relic', relicId: 'talisman' }] },
    ],
  },
  // Hors de tout acte : seulement pour les tests d'un événement sans choix possible.
  {
    id: 'porte',
    title: 'Porte',
    text: 'Une serrure d’or.',
    art: 'portail',
    acts: [],
    choices: [{ label: 'Ouvrir', requires: { gold: 999 }, outcomes: [{ kind: 'gold', amount: -999 }] }],
  },
]

const byId = <T extends { id: string }>(items: T[]): Record<string, T> =>
  Object.fromEntries(items.map((it) => [it.id, it]))

export const FIXTURE: Content = {
  cards: byId(CARDS),
  cardMods: byId(MODS),
  heroes: {
    sentinelle: {
      id: 'sentinelle',
      name: 'Sentinelle',
      title: 'Épée et bouclier',
      maxHp: 80,
      art: 'hero-sentinelle',
      palette: 'creme',
      startingDeck: ['frappe', 'frappe', 'frappe', 'frappe', 'parade', 'parade', 'parade', 'parade', 'coup-de-bouclier'],
      passive: { name: 'Rempart', text: '4 armure au début du combat', triggers: [{ on: 'combatStart', effects: [{ kind: 'block', amount: 4 }] }] },
    },
    ombre: {
      id: 'ombre',
      name: 'Ombre',
      title: 'Lames et poisons',
      maxHp: 60,
      art: 'hero-ombre',
      palette: 'sombre',
      startingDeck: ['frappe', 'frappe', 'frappe', 'parade', 'parade', 'parade', 'lame-sombre', 'lame-sombre'],
      passive: { name: 'Savoir occulte', text: 'XP +50 %', modifiers: [{ kind: 'xpPct', pct: 50, source: 'all' }] },
    },
  } as Content['heroes'],
  // Un pouvoir connu du contenu de test (validation des sauvegardes) ; les héros de test n'en équipent aucun.
  powers: {
    rempart: { id: 'rempart', name: 'Rempart', hero: 'sentinelle', glyph: 'power-rempart', cost: 0, cooldown: 2, target: 'none', effects: [{ kind: 'block', amount: 4 }], upgrade: { cost: 1 } },
  },
  enemies: byId(ENEMIES),
  encounters: ENCOUNTERS,
  places: byId<PlaceDef>([
    { id: 'foret', name: 'Forêt', art: 'foret', acts: [1], tone: 'mixte', effects: [] },
    { id: 'ruines', name: 'Ruines', art: 'ruines', acts: [1, 2], tone: 'favorable', effects: [{ tone: 'favorable', modifiers: [{ kind: 'healPct', pct: 50, side: 'all' }] }] },
    { id: 'volcan', name: 'Volcan', art: 'volcan', acts: [2, 3], tone: 'hostile', effects: [{ tone: 'hostile', triggers: [{ on: 'roundEnd', side: 'all', effects: [{ kind: 'loseHp', amount: 1, target: 'self' }] }] }] },
    { id: 'citadelle', name: 'Citadelle', art: 'citadelle', acts: [3], tone: 'hostile', effects: [{ tone: 'hostile', modifiers: [{ kind: 'damageBonus', amount: 1, side: 'enemies' }] }] },
  ]),
  relics: byId(RELICS),
  upgrades: byId(UPGRADES),
  events: byId(EVENTS),
  tree: TREE,
  acts: [
    { id: 1, name: 'Les Terres basses', subtitle: 'Acte I', places: ['foret', 'ruines'] },
    { id: 2, name: 'Les Cryptes', subtitle: 'Acte II', places: ['ruines', 'volcan'] },
    { id: 3, name: 'La Citadelle', subtitle: 'Acte III', places: ['volcan', 'citadelle'] },
  ],
}
