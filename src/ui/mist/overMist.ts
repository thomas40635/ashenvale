// Couche posée au-dessus de la brume (App.tsx) : la carte d'acte s'y rend par un portail, devant la brume.
import { createContext } from 'react'

export const OverMistContext = createContext<HTMLElement | null>(null)
