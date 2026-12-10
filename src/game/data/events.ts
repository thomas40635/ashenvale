// Événements : un personnage ou un lieu fait UNE proposition (un seul dilemme) : on l'accepte par sa carte, ou on la
// refuse par « Partir », toujours le dernier choix et sans issue. Rien d'autre.
// La carte : un verbe pour titre, une illustration qui montre la décision ; son gain, son prix et son risque
// s'écrivent depuis les issues (eventChoiceFace), son résultat aussi une fois retournée (eventResultFace). Les issues 'chance' sont tirées avec la graine de la run
// (déterministes), à un pourcentage relevé par la Chance ; un pari a deux répliques, `result` puis `failResult`.
import type { EventChoice, EventDef } from '../types'

/** « Partir » : un objet neuf par événement (rien n'est partagé entre deux événements). */
const leave = (): EventChoice => ({ label: 'Partir', outcomes: [] })

const EVENT_LIST: EventDef[] = [
  {
    id: 'autel-sanglant',
    title: 'Autel sanglant',
    speaker: 'lieu',
    text: 'Une pierre noire, encore tiède. Elle réclame du sang.',
    art: 'autel',
    acts: [1, 2],
    choices: [
      {
        label: 'Offrir son sang',
        art: 'goutte',
        outcomes: [
          { kind: 'hp', amount: -8 },
          { kind: 'relic', rarity: 'commune' },
        ],
        result: 'L’autel boit. Un objet apparaît.',
      },
      leave(),
    ],
  },
  {
    id: 'fontaine',
    title: 'Fontaine claire',
    speaker: 'lieu',
    text: 'L’eau scintille au creux des ruines. On dit qu’elle exauce ceux qui paient.',
    art: 'fontaine',
    acts: [1, 2],
    choices: [
      {
        // Un événement ne revient pas dans le même acte : Chance +3 par run au plus par ce vœu.
        label: 'Faire un vœu',
        art: 'trefle',
        requires: { gold: 25 },
        outcomes: [
          { kind: 'gold', amount: -25 },
          { kind: 'luck', amount: 1 },
        ],
        result: 'La pièce sombre. L’eau a entendu.',
      },
      leave(),
    ],
  },
  {
    id: 'statue',
    title: 'Statue brisée',
    speaker: 'lieu',
    text: 'Un guerrier de pierre tend son épée vers vous. Il attend un geste.',
    art: 'statue',
    acts: [1, 2, 3],
    choices: [
      {
        label: 'Prendre l’épée',
        art: 'epee',
        outcomes: [
          {
            kind: 'chance',
            pct: 50,
            success: [{ kind: 'addCard', rarity: 'rare' }],
            failure: [{ kind: 'hp', amount: -12 }],
          },
        ],
        result: 'La lame se détache sans un bruit.',
        failResult: 'Le bras de pierre s’abat sur vous.',
      },
      leave(),
    ],
  },
  {
    id: 'coffre-scelle',
    title: 'Coffre scellé',
    speaker: 'lieu',
    text: 'Un coffre cerclé de fer. La serrure semble piégée.',
    art: 'coffre',
    acts: [1, 2, 3],
    choices: [
      {
        label: 'Forcer',
        art: 'cle',
        outcomes: [
          {
            kind: 'chance',
            pct: 60,
            success: [{ kind: 'gold', amount: 90 }],
            failure: [{ kind: 'hp', amount: -10 }],
          },
        ],
        result: 'Clic. Le coffre est plein d’or.',
        failResult: 'Une aiguille jaillit de la serrure.',
      },
      leave(),
    ],
  },
  {
    id: 'os-et-or',
    title: 'Os et or',
    speaker: 'lieu',
    text: 'Un coffre ouvert, entouré d’os qui frémissent.',
    art: 'coffre',
    acts: [1],
    choices: [
      {
        label: 'Se servir',
        art: 'crane',
        outcomes: [
          { kind: 'relic', rarity: 'commune' },
          { kind: 'fight', encounterId: 'a1-squelettes' },
        ],
        result: 'Les os se relèvent.',
      },
      leave(),
    ],
  },
  {
    id: 'puits',
    title: 'Vieux puits',
    speaker: 'lieu',
    text: 'Des pièces brillent au fond de l’eau noire. Le froid, lui, ne pardonne pas.',
    art: 'puits',
    acts: [1, 2, 3],
    choices: [
      {
        label: 'Plonger',
        art: 'goutte',
        outcomes: [
          {
            kind: 'chance',
            pct: 50,
            success: [{ kind: 'gold', amount: 70 }],
            failure: [{ kind: 'hp', amount: -8 }],
          },
        ],
        result: 'Vous remontez, les poches pleines.',
        failResult: 'L’eau glacée vous coupe le souffle. Rien au fond.',
      },
      leave(),
    ],
  },
  {
    id: 'colporteur',
    title: 'Colporteur',
    speaker: 'personnage',
    text: 'Ton or ne m’intéresse pas. Ton sang, si. Je le paie bien.',
    art: 'marchand',
    acts: [1, 2, 3],
    choices: [
      {
        label: 'Vendre son sang',
        art: 'goutte',
        outcomes: [
          { kind: 'hp', amount: -10 },
          { kind: 'gold', amount: 50 },
        ],
        result: 'Il compte les pièces sans un mot.',
      },
      leave(),
    ],
  },
  {
    id: 'lanterne-errante',
    title: 'Lanterne errante',
    speaker: 'personnage',
    text: 'Suis-moi. Je connais un trésor… si tu as le pied sûr.',
    art: 'lanterne',
    acts: [1, 2, 3],
    choices: [
      {
        label: 'La suivre',
        art: 'lanterne',
        outcomes: [
          {
            kind: 'chance',
            pct: 50,
            success: [{ kind: 'relic', rarity: 'commune' }],
            failure: [{ kind: 'hp', amount: -10 }],
          },
        ],
        result: 'La flamme s’éteint sur un objet oublié.',
        failResult: 'Elle vous mène droit dans les ronces.',
      },
      leave(),
    ],
  },
  {
    id: 'grimoire',
    title: 'Grimoire oublié',
    speaker: 'lieu',
    text: 'Ses pages bruissent d’elles-mêmes. Les mots brûlent les yeux.',
    art: 'livre',
    acts: [1, 2, 3],
    choices: [
      {
        label: 'Lire',
        art: 'oeil',
        outcomes: [
          { kind: 'hp', amount: -6 },
          { kind: 'xp', amount: 8 },
        ],
        result: 'Vous en savez plus. Trop, peut-être.',
      },
      leave(),
    ],
  },
  {
    id: 'portail',
    title: 'Portail instable',
    speaker: 'lieu',
    text: 'Une déchirure bleue grésille dans l’air. De l’autre côté, quelque chose brille.',
    art: 'portail',
    acts: [2, 3],
    choices: [
      {
        label: 'Traverser',
        art: 'spirale',
        outcomes: [
          {
            kind: 'chance',
            pct: 50,
            success: [{ kind: 'relic', rarity: 'rare' }],
            failure: [{ kind: 'hp', amount: -15 }],
          },
        ],
        result: 'Vous revenez, un trésor en main.',
        failResult: 'Le portail vous recrache, brûlé.',
      },
      leave(),
    ],
  },
  {
    id: 'miroir',
    title: 'Miroir terni',
    speaker: 'personnage',
    text: 'Regarde-moi bien. Tu en sauras plus, mais tu y laisseras un peu de toi.',
    art: 'miroir',
    acts: [2, 3],
    choices: [
      {
        label: 'Le contempler',
        art: 'oeil',
        outcomes: [
          { kind: 'maxHp', amount: -5 },
          { kind: 'upgradeCard', random: true },
          { kind: 'upgradeCard', random: true },
        ],
        result: 'Le reflet vous a appris quelque chose.',
      },
      leave(),
    ],
  },
  {
    id: 'trone-de-cendres',
    title: 'Trône de cendres',
    speaker: 'personnage',
    text: 'La puissance est à toi. Le prix est juste : un peu de ta vie.',
    art: 'autel',
    acts: [3],
    choices: [
      {
        label: 'Accepter',
        art: 'couronne',
        outcomes: [
          { kind: 'maxHp', amount: -10 },
          { kind: 'relic', rarity: 'rare' },
        ],
        result: 'Quelque chose en vous s’éteint.',
      },
      leave(),
    ],
  },
]

export const EVENTS: Record<string, EventDef> = Object.fromEntries(EVENT_LIST.map((e) => [e.id, e]))
