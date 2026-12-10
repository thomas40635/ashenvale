// Politique d'achat des bots dans l'arbre de compétences (docs/CONCEPTION-ASHENVALE.md §4.8, §5.7 ; mesures :
// docs/EQUILIBRAGE.md) : une liste de priorité fixe par héros, un seul côté par fourche. Après chaque versement de
// points, hors combat, le bot achète le premier nœud de sa liste qui n'est pas pris, s'il est achetable et payable ;
// sinon il attend (il ne saute pas au suivant). Il n'oublie jamais et n'échange jamais. La liste s'écrit pour la
// puissance (le bot ne compte pas le butin) ; elle est commune, sauf les deux choix de la branche Héros.
import { allocationCost, buyNode, canBuyNode, emptyProfile, treeNodes } from '../run'
import type { HeroId, Profile } from '../types'

/** Choix de chaque héros dans la branche Héros : côté de l'Arme (rang 1) et côté du rang 3 (Garde ou Maîtrise). */
const HERO_CHOICES: Record<HeroId, { arme: string; rang3: string }> = {
  // Lame embrasée : l'Épée frappe plus fort et brûle ; Colosse : Force 1 au départ.
  sentinelle: { arme: 'heros-arme-a', rang3: 'heros-maitrise' },
  // Dague venimeuse : chaque coup de Dague empoisonne ; Toxines : Poison +1 par application.
  ombre: { arme: 'heros-arme-b', rang3: 'heros-maitrise' },
  // Tir incendiaire : chaque Tir brûle ; Traque : Marque +1 par application.
  traqueuse: { arme: 'heros-arme-a', rang3: 'heros-maitrise' },
  // Projectile instable : foudre, un coup de plus ; Pyromane : Brûlure +1 par application.
  heretique: { arme: 'heros-arme-a', rang3: 'heros-maitrise' },
}

/** Liste commune ; 'arme' et 'heros-rang3' sont remplacés par les choix du héros. */
const PRIORITY = [
  'arme',
  'armure-peau',
  'force-affutage',
  'pouvoirs-eveil',
  'chance-trefle',
  'pouvoirs-discipline',
  'force-armurerie',
  'armure-fonderie',
  'chance-erudit',
  'heros-talent',
  'force-rage',
  'armure-forgeron',
  'pouvoirs-transcendance',
  'chance-tripot',
  'armure-forteresse',
  'force-predateur',
  'pouvoirs-ferveur',
  'chance-fer',
  'heros-rang3',
  'heros-savoir',
  'force-coups',
  'armure-constitution',
  'pouvoirs-resurgence',
  'chance-tacticien',
  'force-geants',
  'armure-robustesse',
  'chance-fortune',
]

/** Liste de priorité du héros (nœuds inconnus du contenu écartés) : un nœud par rang de chaque branche. */
export function treePriority(heroId: HeroId): string[] {
  const known = new Set(treeNodes().map((n) => n.id))
  const choices = HERO_CHOICES[heroId]
  return PRIORITY.map((id) => (id === 'arme' ? choices.arme : id === 'heros-rang3' ? choices.rang3 : id)).filter((id) => known.has(id))
}

/** Prochain achat de la liste : le premier nœud dont le rang n'est pas pris, s'il est payable ; sinon null (attente). */
export function nextTreePurchase(profile: Profile, heroId: HeroId): string | null {
  for (const id of treePriority(heroId)) {
    const check = canBuyNode(profile, id)
    // Pris, ou l'autre côté de sa fourche pris (le bot n'échange jamais) : au suivant.
    if (check === 'owned' || check === 'swap' || check === 'unknown') continue
    return check === 'ok' ? id : null
  }
  return null
}

/** Dépense les points du profil par la liste du héros, tant que le prochain achat est payable. */
export function spendTreePoints(profile: Profile, heroId: HeroId): Profile {
  let current = profile
  for (let id = nextTreePurchase(current, heroId); id; id = nextTreePurchase(current, heroId)) {
    const next = buyNode(current, id)
    if (next === current) break
    current = next
  }
  return current
}

/**
 * Profil préparé pour une mesure : `points` gagnés puis dépensés par la liste du héros (le reste attend), ou 'full'
 * (toute la liste achetée, plus aucun point libre).
 */
export function presetProfile(heroId: HeroId, points: number | 'full'): Profile {
  const earned = points === 'full' ? allocationCost(treePriority(heroId)) : Math.max(0, Math.floor(points))
  return spendTreePoints({ ...emptyProfile(), points: earned, earned }, heroId)
}
