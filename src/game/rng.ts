// Générateur pseudo-aléatoire déterministe (mulberry32).
// L'état est un entier stocké dans les états de jeu pour qu'ils restent sérialisables et rejouables.

export interface HasRng {
  rngState: number
}

/** Renvoie un flottant dans [0, 1) et fait avancer holder.rngState. */
export function rand(holder: HasRng): number {
  let t = (holder.rngState = (holder.rngState + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Entier dans [min, max] inclus. */
export function randInt(holder: HasRng, min: number, max: number): number {
  return min + Math.floor(rand(holder) * (max - min + 1))
}

export function pick<T>(holder: HasRng, items: readonly T[]): T {
  return items[Math.floor(rand(holder) * items.length)]
}

/** Tirage pondéré. Les poids nuls ou négatifs sont ignorés. */
export function pickWeighted<T>(holder: HasRng, items: readonly T[], weight: (item: T) => number): T {
  const total = items.reduce((sum, it) => sum + Math.max(0, weight(it)), 0)
  if (total <= 0) return items[0]
  let r = rand(holder) * total
  for (const it of items) {
    r -= Math.max(0, weight(it))
    if (r < 0) return it
  }
  return items[items.length - 1]
}

/** Mélange de Fisher-Yates, renvoie un nouveau tableau. */
export function shuffle<T>(holder: HasRng, items: readonly T[]): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand(holder) * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Graine initiale à partir d'un entier quelconque. */
export function seedState(seed: number): number {
  return (seed ^ 0x9e3779b9) | 0
}
