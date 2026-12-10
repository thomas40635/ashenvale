// Réglages du joueur, gardés dans le navigateur.

export interface Settings {
  /** 'reduced' coupe secousses, particules et inclinaisons ; les transitions restent courtes. */
  animations: 'full' | 'reduced'
  sound: boolean
  /** Multiplicateur de vitesse des animations de combat. */
  speed: 1 | 1.5 | 2
}

const KEY = 'cardshero.settings.v1'

/**
 * Animations réduites en vigueur : le réglage du jeu, ou la préférence du système, qui l'emporte (les feuilles de style
 * et Motion la suivent aussi). Une seule valeur, partagée par les effets, Motion et l'écran de combat.
 */
export function effectiveReduced(settings: Pick<Settings, 'animations'>, system: boolean): boolean {
  return settings.animations === 'reduced' || system
}

export function defaultSettings(): Settings {
  const reduced =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  return { animations: reduced ? 'reduced' : 'full', sound: true, speed: 1 }
}

export function loadSettings(): Settings {
  const base = defaultSettings()
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<Settings>
    return {
      animations: parsed.animations === 'reduced' ? 'reduced' : parsed.animations === 'full' ? 'full' : base.animations,
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : base.sound,
      speed: parsed.speed === 1.5 || parsed.speed === 2 ? parsed.speed : 1,
    }
  } catch {
    return base
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // stockage indisponible : les réglages restent en mémoire
  }
}
