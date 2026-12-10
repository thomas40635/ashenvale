// Illustrations : héros, ennemis, lieux et événements.
import type { ArtKey } from '../../game/types'
import type { ArtComponent } from './index'
import { HERO_ART } from './creatures/heroes'
import { ENEMY_ART_A } from './creatures/enemies'
import { ENEMY_ART_B } from './creatures/enemies2'
import { PLACE_ART } from './creatures/places'
import { EVENT_ART } from './creatures/events'

export const CREATURE_ART: Partial<Record<ArtKey, ArtComponent>> = {
  ...HERO_ART,
  ...ENEMY_ART_A,
  ...ENEMY_ART_B,
  ...PLACE_ART,
  ...EVENT_ART,
}
