// Brume entre les lieux : elle se dissipe dès qu'on arrive ailleurs que sur la carte (le lieu suivant se dévoile), sauf
// sur les écrans du menu (accueil, choix du héros), où elle devient un voile. Elle s'installe au départ d'un lieu ou du
// menu (useEncounterExit) et à l'arrivée sur la carte (MapScreen). Partagé par le jeu et la planche des écrans.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { parseDuration } from '../fx/tokens'
import { MIST_MS, mistDuration, mistOut, mistVeil } from './mistState'

/**
 * screen : l'écran affiché ('map' pour la carte d'acte) ; tout changement vers un autre écran lève la brume.
 * veil : écran du menu, la brume y reste en voile.
 */
export function useMistOut(screen: string, speed: number, reduced: boolean, veil = false): void {
  const tempo = useRef({ speed, reduced })
  useLayoutEffect(() => {
    tempo.current = { speed, reduced }
  })
  useEffect(() => {
    if (screen === 'map') return
    const style = getComputedStyle(document.documentElement)
    const { speed: k, reduced: still } = tempo.current
    if (veil) mistVeil(mistDuration(parseDuration(style.getPropertyValue('--mist-veil-in')) ?? MIST_MS.veil, k, still))
    else mistOut(mistDuration(parseDuration(style.getPropertyValue('--mist-out')) ?? MIST_MS.out, k, still))
  }, [screen, veil])
}
