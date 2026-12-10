// Données d'exemple de la planche de contrôle : cartes construites à la main (sans le moteur) ; héros et ennemis
// tirés du contenu (noms, illustrations, palettes du jeu), avec des PV et altérations de démonstration.
import '../../game/data'
import { getContent } from '../../game/content'
import { describePassive, describePower } from '../../game/engine'
import { describePlace } from '../../game/engine/placeText'
import type { PlaceEffect } from '../../game/engine/placeText'
import { ART_KEYS } from '../../game/types'
import { powerArt } from '../components/powerLook'
import { powerIcon } from '../icons/glyphs'
import type { IconName } from '../icons/Icon'
import type {
  ArtKey,
  CardPalette,
  EnemyTier,
  EffectGlyph,
  IntentPreview,
  KeywordId,
  PlaceDef,
  ResolvedCard,
  Statuses,
  TextLine,
  TextPart,
} from '../../game/types'

const n = (t: string): TextPart => ({ t, tone: 'num' })
const up = (t: string): TextPart => ({ t, tone: 'up' })
const down = (t: string): TextPart => ({ t, tone: 'down' })
const kw = (t: string, k: KeywordId): TextPart => ({ t, tone: 'kw', kw: k })
const s = (t: string): TextPart => ({ t })
/** Icône d'effet en tête de ligne, comme le moteur l'écrit (texte vide). */
const ic = (g: EffectGlyph): TextPart => ({ t: '', tone: 'icon', icon: g })

let seq = 0
function card(p: Partial<ResolvedCard> & Pick<ResolvedCard, 'id' | 'name' | 'type' | 'art'>): ResolvedCard {
  seq += 1
  return {
    cost: 1,
    rarity: 'commune',
    target: 'enemy',
    effects: [],
    element: 'physique',
    uid: `kit${seq}`,
    defId: p.id,
    upgraded: false,
    ...p,
  }
}

export interface KitCard {
  card: ResolvedCard
  text: TextLine[]
  cost: number
  costTone?: 'up' | 'down'
  caption: string
}

const epee = card({ id: 'epee', name: 'Épée', type: 'attaque', art: 'epee', rarity: 'base' })
const dague = card({ id: 'dague', name: 'Dague', type: 'attaque', art: 'dague', rarity: 'base' })
const bouclier = card({ id: 'bouclier', name: 'Bouclier', type: 'defense', art: 'carte-bouclier', rarity: 'base', target: 'none' })
const tir = card({ id: 'tir', name: 'Tir', type: 'attaque', art: 'fleche', rarity: 'base' })
const projectile = card({ id: 'projectile', name: 'Projectile', type: 'attaque', art: 'orbe', rarity: 'base', element: 'arcane' })
const rage = card({ id: 'rage', name: 'Rage', type: 'competence', art: 'cri', target: 'none', cost: 0 })
const fiole = card({ id: 'fiole', name: 'Fiole', type: 'competence', art: 'fiole', element: 'poison' })
const parade = card({ id: 'parade', name: 'Parade', type: 'defense', art: 'main', target: 'none' })
const rituel = card({ id: 'rituel', name: 'Rituel', type: 'pouvoir', art: 'livre', rarity: 'rare', target: 'none', cost: 2 })
const tempete = card({ id: 'tempete', name: 'Tempête', type: 'attaque', art: 'eclair', rarity: 'legendaire', element: 'foudre', cost: 2 })
const meditation = card({ id: 'meditation', name: 'Méditation', type: 'competence', art: 'meditation', rarity: 'legendaire', target: 'none' })
const blessure = card({ id: 'blessure', name: 'Blessure', type: 'competence', art: 'crane', target: 'none', cost: 0, unplayable: true })

const T = {
  epee: [[ic('degats'), n('6'), s(' dégâts')]],
  dague: [[ic('degats'), n('3'), s('×'), n('2'), s(' dégâts')]],
  bouclier: [[ic('armure'), n('5'), s(' '), kw('armure', 'armure')]],
  tir: [[ic('degats'), n('4'), s(' dégâts')], [ic('marque'), kw('Marque', 'marque'), s(' '), n('2')]],
  projectile: [[ic('degats'), n('7'), s(' dégâts')]],
  rage: [[ic('rage'), kw('Rage', 'rage'), s(' '), n('3')], [kw('Éphémère', 'ephemere')]],
  fiole: [[ic('poison'), kw('Poison', 'poison'), s(' '), n('4')]],
  parade: [[ic('armure'), n('4'), s(' '), kw('armure', 'armure')], [ic('epines'), kw('Épines', 'epines'), s(' '), n('2')]],
  rituel: [[ic('force'), s('Début du tour : '), kw('Force', 'force'), s(' '), n('1')]],
  tempete: [[ic('degats'), n('4'), s('×'), n('3'), s(' dégâts')], [ic('pioche'), s('Pioche '), n('1')]],
  meditation: [[ic('mana'), n('+2'), s(' mana')], [ic('pioche'), s('Pioche '), n('2'), s(' · '), kw('Éphémère', 'ephemere')]],
  blessure: [[kw('Injouable', 'injouable')]],
} satisfies Record<string, TextLine[]>

/** Une carte de chaque type et rareté. */
export const BY_TYPE: KitCard[] = [
  { card: epee, text: T.epee, cost: 1, caption: 'attaque · base' },
  { card: bouclier, text: T.bouclier, cost: 1, caption: 'défense · base' },
  { card: rage, text: T.rage, cost: 0, caption: 'compétence · commune' },
  { card: rituel, text: T.rituel, cost: 2, caption: 'aura · rare' },
  { card: tempete, text: T.tempete, cost: 2, caption: 'légendaire · foudre' },
  { card: meditation, text: T.meditation, cost: 1, caption: 'légendaire · compétence' },
]

/** États : payable, forgée, transformée, coûts modifiés, injouable. */
export const STATES: KitCard[] = [
  { card: epee, text: T.epee, cost: 1, caption: 'payable' },
  { card: tir, text: T.tir, cost: 1, caption: 'au trait' },
  {
    card: { ...epee, uid: 'kit-forge', upgraded: true },
    text: [[ic('degats'), up('9'), s(' dégâts')]],
    cost: 1,
    caption: 'forgée',
  },
  {
    card: { ...epee, uid: 'kit-embrasee', modId: 'embrasee', modName: 'embrasée', element: 'feu', art: 'epee-embrasee' },
    text: [[ic('degats'), up('8'), s(' dégâts')], [ic('brulure'), kw('Brûlure', 'brulure'), s(' '), n('2')]],
    cost: 1,
    caption: 'transformée',
  },
  {
    card: { ...dague, uid: 'kit-givre', modId: 'givre', modName: 'de givre', element: 'glace', upgraded: true },
    text: [[ic('degats'), n('3'), s('×'), n('2'), s(' dégâts')], [ic('gel'), kw('Gel', 'gel'), s(' '), n('1'), s(' par coup')]],
    cost: 1,
    caption: 'forgée + transformée',
  },
  { card: fiole, text: T.fiole, cost: 1, costTone: 'down', caption: 'coût réduit' },
  {
    card: projectile,
    text: [[ic('degats'), down('5'), s(' dégâts')]],
    cost: 2,
    costTone: 'up',
    caption: 'coût augmenté · gelé',
  },
  { card: blessure, text: T.blessure, cost: 0, caption: 'injouable' },
]

/** Main d'exemple. */
export const HAND: KitCard[] = [
  { card: { ...epee, uid: 'h1' }, text: T.epee, cost: 1, caption: '' },
  { card: { ...dague, uid: 'h2' }, text: T.dague, cost: 1, caption: '' },
  { card: { ...bouclier, uid: 'h3' }, text: T.bouclier, cost: 1, caption: '' },
  { card: { ...tir, uid: 'h4' }, text: T.tir, cost: 1, caption: '' },
  { card: { ...parade, uid: 'h5' }, text: T.parade, cost: 1, caption: '' },
  { card: { ...rituel, uid: 'h6' }, text: T.rituel, cost: 2, caption: '' },
  { card: { ...tempete, uid: 'h7' }, text: T.tempete, cost: 3, caption: '' },
]

export interface KitFighter {
  id: string
  name: string
  art: ArtKey
  palette: CardPalette
  /** Rang d'un ennemi (contour de sa carte). */
  tier?: EnemyTier
  hp: number
  maxHp: number
  block: number
  statuses: Statuses
  intent?: IntentPreview
}

type Vitals = Pick<KitFighter, 'hp' | 'maxHp' | 'block' | 'statuses' | 'intent'>

const HERO_VITALS: Record<string, Vitals> = {
  sentinelle: { hp: 62, maxHp: 80, block: 8, statuses: { force: 2 } },
  ombre: { hp: 48, maxHp: 66, block: 0, statuses: { esquive: 2, rage: 3 } },
  traqueuse: { hp: 70, maxHp: 72, block: 0, statuses: {} },
  heretique: { hp: 21, maxHp: 64, block: 3, statuses: { entrave: 1, poison: 4 } },
}

/** Les héros du jeu, avec leurs vrais noms et palettes. */
export const HEROES: KitFighter[] = Object.values(getContent().heroes).map((h) => ({
  id: h.id,
  name: h.name,
  art: h.art,
  palette: h.palette,
  ...(HERO_VITALS[h.id] ?? { hp: h.maxHp, maxHp: h.maxHp, block: 0, statuses: {} }),
}))

function enemy(id: string, vitals: Vitals): KitFighter {
  const def = getContent().enemies[id]
  return { id, name: def?.name ?? id, art: def?.art ?? 'oeil', palette: def?.palette ?? 'sombre', tier: def?.tier, ...vitals }
}

export const ENEMIES: KitFighter[] = [
  enemy('squelette', {
    hp: 18,
    maxHp: 24,
    block: 0,
    statuses: { marque: 2 },
    intent: { moveId: 'os', name: 'Coup d’os', icons: ['attaque'], damage: 6 },
  }),
  enemy('gobelin', {
    hp: 22,
    maxHp: 22,
    block: 0,
    statuses: {},
    intent: {
      moveId: 'larcin',
      name: 'Larcin',
      icons: ['attaque', 'vol'],
      damage: 3,
      hits: 2,
      statuses: [{ status: 'entrave', stacks: 1, onPlayer: true }],
    },
  }),
  enemy('spectre', {
    hp: 36,
    maxHp: 40,
    block: 0,
    statuses: { esquive: 1 },
    intent: { moveId: 'frisson', name: 'Frisson', icons: ['attaque'], damage: 10 },
  }),
  enemy('cultiste', {
    hp: 30,
    maxHp: 34,
    block: 6,
    statuses: { force: 3, brulure: 2 },
    intent: {
      moveId: 'priere',
      name: 'Prière sombre',
      icons: ['renfort', 'defense'],
      block: 8,
      statuses: [{ status: 'force', stacks: 2, onPlayer: false }],
    },
  }),
  // Élite : contour travaillé
  enemy('chevalier', {
    hp: 81,
    maxHp: 95,
    block: 8,
    statuses: {},
    intent: { moveId: 'taille', name: 'Taille', icons: ['attaque'], damage: 13 },
  }),
  enemy('necromancien', {
    hp: 120,
    maxHp: 140,
    block: 12,
    statuses: { poison: 5, gel: 1, saignement: 2 },
    intent: { moveId: 'relever', name: 'Relever les morts', icons: ['invocation'], summon: 2 },
  }),
  // Invocation du Nécromancien : contour simple, comme un commun
  enemy('squelette-invoque', {
    hp: 11,
    maxHp: 13,
    block: 4,
    statuses: {},
    intent: { moveId: 'coup-os', name: 'Coup d’os', icons: ['attaque'], damage: 5 },
  }),
]

/** Noms longs (deux lignes au plus sur le portrait) : boss, élite, invocation. */
export const LONG_NAMES: KitFighter[] = [
  enemy('souverain', { hp: 420, maxHp: 440, block: 0, statuses: {}, intent: { moveId: 'decret', name: 'Décret', icons: ['defense', 'vol'], block: 20, statuses: [{ status: 'entrave', stacks: 1, onPlayer: true }] } }),
  enemy('reine-araignee', { hp: 230, maxHp: 240, block: 0, statuses: {}, intent: { moveId: 'toile', name: 'Toile', icons: ['vol'], statuses: [{ status: 'entrave', stacks: 2, onPlayer: true }] } }),
  enemy('tete-glace', { hp: 26, maxHp: 28, block: 0, statuses: {}, intent: { moveId: 'souffle', name: 'Souffle glacé', icons: ['attaque'], damage: 7 } }),
  enemy('sorciere', { hp: 140, maxHp: 150, block: 0, statuses: {}, intent: { moveId: 'malefice', name: 'Maléfice', icons: ['malediction'], statuses: [{ status: 'poison', stacks: 5, onPlayer: true }] } }),
]

export const EXTRA_INTENTS: IntentPreview[] = [
  { moveId: 'a', name: 'Rafale', icons: ['attaque'], damage: 3, hits: 4 },
  { moveId: 'b', name: 'Bandage', icons: ['soin'], heal: 10 },
  { moveId: 'c', name: 'Miasme', icons: ['malediction'], statuses: [{ status: 'poison', stacks: 3, onPlayer: true }] },
  { moveId: 'd', name: 'Rempart', icons: ['defense'], block: 12 },
  { moveId: 'e', name: '???', icons: ['mystere'] },
  { moveId: 'f', name: 'Charge', icons: ['attaque', 'malediction'], damage: 14, statuses: [{ status: 'saignement', stacks: 2, onPlayer: true }] },
]

/** Toutes les clés d'illustration (liste du contrat). */
export const ALL_ART_KEYS: readonly ArtKey[] = ART_KEYS

export const TONES: readonly CardPalette[] = ['creme', 'sombre', 'rouge', 'cyan']

// ---------------------------------------------------------------------------
// Primitives : pastilles d'effet (passifs, lieux) tirées du vrai contenu
// ---------------------------------------------------------------------------

export interface KitPassive {
  id: string
  hero: string
  name: string
  text: string
  /** Texte généré du passif : l'icône de sa première ligne donne celle de la pastille. */
  lines: TextLine[]
  /** Compteur de démonstration (« 1/3 ») si le passif se déclenche toutes les N fois. */
  counter: string | null
}

export const PASSIVES: KitPassive[] = Object.values(getContent().heroes).map((h) => {
  const every = h.passive.triggers?.find((t) => (t.filter?.everyN ?? 1) > 1)?.filter?.everyN
  return {
    id: h.id,
    hero: h.name,
    name: h.passive.name,
    text: h.passive.text,
    lines: describePassive(h.passive.modifiers, h.passive.triggers),
    counter: every ? `1/${every}` : null,
  }
})

export interface KitPlace {
  id: string
  name: string
  tone: PlaceDef['tone']
  /** Effets du lieu (describePlace), comme en combat : une pastille et une ligne courte chacun (« Glace +2 »). */
  effects: PlaceEffect[]
}

/** Lieux du jeu qui ont au moins un effet, avec leurs effets générés. */
export const PLACES: KitPlace[] = Object.values(getContent().places).flatMap((p) => {
  const effects = describePlace(p)
  return effects.length > 0 ? [{ id: p.id, name: p.name, tone: p.tone, effects }] : []
})

// ---------------------------------------------------------------------------
// Pouvoirs du héros : les huit du jeu, leur glyphe et leur texte généré (hors combat)
// ---------------------------------------------------------------------------

export interface KitPower {
  id: string
  name: string
  hero: string
  glyph: IconName
  /** Illustration de sa carte et ton du héros. */
  art?: ArtKey
  tone: CardPalette
  cost: number
  cooldown: number
  text: TextLine[]
}

/** Les pouvoirs du contenu, dans l'ordre des héros (emplacement 1 puis 2). */
export const POWERS: KitPower[] = Object.values(getContent().heroes).flatMap((h) =>
  h.powers.flatMap((id) => {
    const def = getContent().powers[id]
    if (!def) return []
    const art = powerArt(id)
    return [
      {
        id,
        name: def.name,
        hero: h.name,
        glyph: powerIcon(def.glyph),
        ...(art ? { art } : {}),
        tone: h.palette,
        cost: def.cost,
        cooldown: def.cooldown,
        text: describePower(def, false),
      },
    ]
  }),
)

/** Toutes les reliques, dans l'ordre du contenu (communes, rares, boss) : planche des cartes de relique. */
export const RELIC_IDS: string[] = Object.keys(getContent().relics)
