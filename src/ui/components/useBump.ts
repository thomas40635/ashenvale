import { useState } from 'react'

/**
 * Sens de la dernière variation d'une valeur affichée ('up' | 'down'), null au premier rendu.
 * `tick` change à chaque variation : à utiliser comme key pour relancer une animation CSS.
 */
export function useBump(value: number): { dir: 'up' | 'down' | null; tick: number } {
  const [prev, setPrev] = useState(value)
  const [state, setState] = useState<{ dir: 'up' | 'down' | null; tick: number }>({ dir: null, tick: 0 })
  if (value !== prev) {
    setPrev(value)
    setState((s) => ({ dir: value > prev ? 'up' : 'down', tick: s.tick + 1 }))
  }
  return state
}
