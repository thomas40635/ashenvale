// Illustrations : armes, objets, éléments, symboles et cartes des pouvoirs.
import type { ArtKey } from '../../game/types'
import type { ArtComponent } from './index'
import { painted } from './creatures/painted'
import { Arc, Baton, Bouclier, Dague, Dagues, Epee, Fleche, Hache, Lance, Masse, Piege } from './objects/armes'
import { Chaine, Cle, Couronne, Fiole, Lanterne, Livre, Parchemin, Potion, Sablier } from './objects/objets'
import { Eclair, Flamme, Flocon, Fumee, Goutte, Orbe } from './objects/elements'
import { Cible, Coeur, Crane, De, Etoile, Lune, Oeil, Spirale, Trefle } from './objects/symboles'
import { Aile, Cri, Croc, Griffe, Main, Meditation, Plume, Poing } from './objects/corps'
import {
  PouvoirCanalisation,
  PouvoirContagion,
  PouvoirEcho,
  PouvoirLameFantome,
  PouvoirMiseAMort,
  PouvoirRecuperation,
} from './objects/pouvoirs'

/** Clés dessinées ici (le reste, héros, ennemis et lieux, est dans creatures.tsx). */
export type ObjectArtKey = Extract<
  ArtKey,
  | 'epee'
  | 'epee-embrasee'
  | 'dague'
  | 'dagues'
  | 'hache'
  | 'arc'
  | 'fleche'
  | 'lance'
  | 'baton'
  | 'bouclier'
  | 'carte-bouclier'
  | 'masse'
  | 'piege'
  | 'potion'
  | 'fiole'
  | 'livre'
  | 'parchemin'
  | 'chaine'
  | 'couronne'
  | 'sablier'
  | 'cle'
  | 'lanterne'
  | 'flamme'
  | 'flocon'
  | 'eclair'
  | 'orbe'
  | 'fumee'
  | 'goutte'
  | 'oeil'
  | 'cible'
  | 'spirale'
  | 'lune'
  | 'etoile'
  | 'coeur'
  | 'crane'
  | 'trefle'
  | 'de'
  | 'main'
  | 'poing'
  | 'croc'
  | 'griffe'
  | 'plume'
  | 'aile'
  | 'cri'
  | 'meditation'
  | 'pouvoir-sang-bouillant'
  | 'pouvoir-charge'
  | 'pouvoir-lame-fantome'
  | 'pouvoir-contagion'
  | 'pouvoir-recuperation'
  | 'pouvoir-mise-a-mort'
  | 'pouvoir-echo'
  | 'pouvoir-canalisation'
>

export const OBJECT_ART: Record<ObjectArtKey, ArtComponent> = {
  epee: Epee,
  'epee-embrasee': painted('epee-embrasee'),
  dague: Dague,
  dagues: Dagues,
  hache: Hache,
  arc: Arc,
  fleche: Fleche,
  lance: Lance,
  baton: Baton,
  bouclier: Bouclier,
  'carte-bouclier': painted('carte-bouclier'),
  masse: Masse,
  piege: Piege,
  potion: Potion,
  fiole: Fiole,
  livre: Livre,
  parchemin: Parchemin,
  chaine: Chaine,
  couronne: Couronne,
  sablier: Sablier,
  cle: Cle,
  lanterne: Lanterne,
  flamme: Flamme,
  flocon: Flocon,
  eclair: Eclair,
  orbe: Orbe,
  fumee: Fumee,
  goutte: Goutte,
  oeil: Oeil,
  cible: Cible,
  spirale: Spirale,
  lune: Lune,
  etoile: Etoile,
  coeur: Coeur,
  crane: Crane,
  trefle: Trefle,
  de: De,
  main: Main,
  poing: Poing,
  croc: Croc,
  griffe: Griffe,
  plume: Plume,
  aile: Aile,
  cri: Cri,
  meditation: Meditation,
  'pouvoir-sang-bouillant': painted('pouvoir-sang-bouillant'),
  'pouvoir-charge': painted('pouvoir-charge'),
  'pouvoir-lame-fantome': PouvoirLameFantome,
  'pouvoir-contagion': PouvoirContagion,
  'pouvoir-recuperation': PouvoirRecuperation,
  'pouvoir-mise-a-mort': PouvoirMiseAMort,
  'pouvoir-echo': PouvoirEcho,
  'pouvoir-canalisation': PouvoirCanalisation,
}
