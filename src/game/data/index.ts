// Contenu du jeu. L'import de ce module enregistre le contenu dans le registre.
// Catalogue lisible : docs/CONTENU.md. Validation : content.test.ts.
import { setContent } from '../content'
import type { Content } from '../types'
import { ACTS } from './acts'
import { CARD_MODS } from './cardMods'
import { CARDS } from './cards'
import { ENCOUNTERS } from './encounters'
import { ENEMIES } from './enemies'
import { EVENTS } from './events'
import { HEROES } from './heroes'
import { PLACES } from './places'
import { POWERS } from './powers'
import { RELICS } from './relics'
import { TREE_NODES } from './tree'
import { UPGRADES } from './upgrades'

export const CONTENT: Content = {
  cards: CARDS,
  cardMods: CARD_MODS,
  heroes: HEROES,
  powers: POWERS,
  enemies: ENEMIES,
  encounters: ENCOUNTERS,
  places: PLACES,
  relics: RELICS,
  upgrades: UPGRADES,
  events: EVENTS,
  acts: ACTS,
  tree: TREE_NODES,
}

setContent(CONTENT)
