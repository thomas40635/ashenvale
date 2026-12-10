// Événement : textes de la bulle et des cartes de choix (fonctions pures, testées).
import type { ChoiceRow, ResultRow } from '../../../game/run'
import type { CardPalette, EventChoice, EventDef, RunState } from '../../../game/types'

/** Espace fine insécable, entre les guillemets et la réplique. */
const NNBSP = ' '

/** Texte de la bulle : la réplique d'un personnage entre guillemets, la description d'un lieu telle quelle. */
export function bubbleText(speaker: EventDef['speaker'], text: string): string {
  return speaker === 'personnage' ? `«${NNBSP}${text}${NNBSP}»` : text
}

/** Titre de chaque ligne d'une carte de choix. */
export const ROW_TAGS: Record<ChoiceRow['kind'], string> = { gain: 'Gain', prix: 'Prix', risque: 'Risque' }

/** Titre de chaque ligne du recto d'une carte retournée (son résultat). */
export const RESULT_TAGS: Record<ResultRow['kind'], string> = { gagne: 'Gagné', perdu: 'Perdu', suite: 'Suite' }

/** Nom accessible du recto : le titre, l'issue d'un pari, puis chaque ligne du résultat. */
export function resultLabel(title: string, rows: readonly ResultRow[], won: boolean | undefined): string {
  const verdict = won === undefined ? [] : [won ? 'Réussi' : 'Raté']
  return [title, ...verdict, ...rows.map((r) => `${RESULT_TAGS[r.kind]} : ${r.text}`)].join('. ')
}

/** Teinte de la carte : sombre quand le choix comporte un risque (pari, combat), crème sinon. */
export function choicePalette(rows: readonly ChoiceRow[]): CardPalette {
  return rows.some((r) => r.kind === 'risque') ? 'sombre' : 'creme'
}

/** Nom accessible d'une carte de choix : son titre, puis chaque ligne en clair, probabilité comprise. */
export function choiceLabel(title: string, rows: readonly ChoiceRow[], missing: string | null): string {
  const said = rows.map((r) => `${ROW_TAGS[r.kind]} : ${r.text}${r.pct !== undefined ? `, ${r.pct} % de chances` : ''}`)
  return [title, ...said, ...(missing ? [missing] : [])].join('. ')
}

/** Condition non remplie, en clair (null si le choix est possible). */
export function missingRequirement(choice: Pick<EventChoice, 'requires'>, run: Pick<RunState, 'gold' | 'hp'>): string | null {
  const req = choice.requires
  if (!req) return null
  const parts: string[] = []
  if (req.gold !== undefined && run.gold < req.gold) parts.push(`${req.gold} or`)
  if (req.hp !== undefined && run.hp < req.hp) parts.push(`${req.hp} PV`)
  return parts.length ? `Il faut ${parts.join(' et ')}` : null
}
