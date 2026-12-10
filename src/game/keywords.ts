// Glossaire des mots-clés : nom affiché et définition courte (infobulles).
import { ELEMENT_PROC, RULES } from './config'
import { ELEMENTAL } from './types'
import type { IntentIcon, KeywordId } from './types'

type Entry = { name: string; text: string }

// Armure, Esquive et Épines s'affichent aussi sous les ennemis : « son porteur » vaut pour les deux côtés.
// Fantôme, Réserve et Écho (posés par les pouvoirs) s'écrivent par leur tournure, qui porte le mot-clé au survol.
const BASE: Record<Exclude<KeywordId, 'elementaire'>, Entry> = {
  armure: { name: 'Armure', text: 'Absorbe les dégâts. Disparaît au début du tour de son porteur.' },
  force: { name: 'Force', text: '+1 dégât par coup d’attaque, par cumul.' },
  rage: { name: 'Rage', text: 'La prochaine Attaque inflige +1 par coup, par cumul.' },
  marque: { name: 'Marque', text: 'Subit +1 dégât par coup, par cumul. Jusqu’à la fin du round.' },
  saignement: { name: 'Saignement', text: 'Chaque coup subi fait perdre 1 PV de plus par cumul. Diminue de 1 par tour.' },
  poison: { name: 'Poison', text: 'Perd 1 PV par cumul au début de son tour. Diminue de 1.' },
  brulure: { name: 'Brûlure', text: 'Perd 1 PV par cumul à la fin de son tour, puis s’éteint.' },
  gel: { name: 'Gel', text: 'Ses attaques infligent 1 de moins par coup, par cumul. Diminue de 1 par tour.' },
  esquive: { name: 'Esquive', text: 'Annule le prochain coup d’attaque subi, par cumul. Disparaît au début du tour de son porteur.' },
  epines: { name: 'Épines', text: 'L’attaquant perd 1 PV par cumul à chaque coup. Disparaît au début du tour de son porteur.' },
  entrave: { name: 'Entrave', text: '1 mana de moins au prochain tour, par cumul.' },
  fantome: { name: 'Fantôme', text: 'La prochaine Attaque frappe 1 fois de plus, par cumul.' },
  reserve: { name: 'Réserve', text: 'Fin du tour : garde jusqu’à 1 mana inutilisé pour le prochain tour, par cumul.' },
  echo: { name: 'Écho', text: 'Le prochain bonus élémentaire est doublé.' },
  ephemere: { name: 'Éphémère', text: 'Retirée pour le reste du combat une fois jouée.' },
  injouable: { name: 'Injouable', text: 'Ne peut pas être jouée.' },
  // Chaîne du document de conception (§1.6) : la règle de la pioche (décision 4) et celle du butin, en une phrase.
  chance: {
    name: 'Chance',
    text:
      `${RULES.luckRollPct} % de coup de chance par point : en combat, la meilleure des ${RULES.luckyDrawAmong} prochaines ` +
      `cartes en plus ; au butin, une ${RULES.maxCardRewardChoices}e carte ou une bonne affaire. ${RULES.maxLuck} au plus.`,
  },
}

/** Bonus élémentaire par élément, tiré de ELEMENT_PROC : « Brûlure 3 (feu), Gel 2 (glace)… ». */
export const ELEMENTAL_BONUS_TEXT = ELEMENTAL.map((el) => {
  const p = ELEMENT_PROC[el]
  const parts = [
    p.status && p.stacks ? `${BASE[p.status].name} ${p.stacks}` : '',
    p.damage ? `${p.damage} dégâts` : '',
    p.draw ? `Pioche ${p.draw}` : '',
  ]
  return `${parts.filter(Boolean).join(', ')} (${el})`
}).join(', ')

export const KEYWORDS: Record<KeywordId, Entry> = {
  ...BASE,
  elementaire: { name: 'Bonus élémentaire', text: `Selon l’élément de la carte : ${ELEMENTAL_BONUS_TEXT}.` },
}

export const INTENT_LABELS: Record<IntentIcon, string> = {
  attaque: 'Attaque',
  defense: 'Défense',
  soin: 'Soin',
  invocation: 'Invocation',
  malediction: 'Malédiction',
  renfort: 'Renfort',
  vol: 'Vol de mana',
  mystere: 'Inconnu',
}
