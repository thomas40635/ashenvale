// Les trois actes et leurs lieux : simples et favorables, puis mixtes, puis hostiles.
import type { ActDef } from '../types'

export const ACTS: ActDef[] = [
  {
    id: 1,
    name: 'Les terres oubliées',
    subtitle: 'Là où tout commence',
    places: ['ruines', 'foret', 'bibliotheque'],
  },
  {
    id: 2,
    name: 'Les terres maudites',
    subtitle: 'Rien n’y pousse sans prix',
    places: ['foret', 'marais', 'caverne', 'cimetiere'],
  },
  {
    id: 3,
    name: 'Le royaume des damnés',
    subtitle: 'Le trône attend',
    places: ['volcan', 'citadelle', 'caverne', 'cimetiere'],
  },
]
