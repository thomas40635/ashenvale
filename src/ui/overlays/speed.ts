// Vitesse des animations de combat : 1×, 1,5×, 2× en boucle.
import type { Settings } from '../settings'

const SPEEDS: readonly Settings['speed'][] = [1, 1.5, 2]

export function speedLabel(speed: number): string {
  return `${String(speed).replace('.', ',')}×`
}

export function nextSpeed(speed: Settings['speed']): Settings['speed'] {
  const i = SPEEDS.indexOf(speed)
  return SPEEDS[(i + 1) % SPEEDS.length]
}
