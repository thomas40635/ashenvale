// Anti-rafale et plafond de voix (pur : le temps est fourni par l'appelant, en ms).

export interface LimiterOptions {
  /** Instances simultanées au plus, tous sons confondus. */
  maxVoices: number
  /** Instances simultanées au plus d'un même son. */
  maxPerName: number
  /** Écart minimal par défaut entre deux déclenchements d'un même son (ms). */
  minGap: number
  /** Écarts propres à certains sons. */
  gaps?: Partial<Record<string, number>>
  /** Sons qui, au plafond, remplacent l'instance la plus ancienne au lieu d'être ignorés. */
  priority?: ReadonlySet<string>
}

export interface Admission {
  id: number
  /** Instances à couper pour faire de la place. */
  evict: number[]
}

interface Instance {
  id: number
  name: string
  start: number
  end: number
}

export interface Limiter {
  /** Autorise (ou non) le son `name` à l'instant `now`, pour une durée `durationMs`. */
  admit(name: string, now: number, durationMs: number): Admission | null
  /** Instances encore actives à l'instant `now`. */
  active(now: number): number
  release(id: number): void
  reset(): void
}

export function createLimiter(o: LimiterOptions): Limiter {
  let seq = 0
  let live: Instance[] = []
  const lastStart = new Map<string, number>()
  const prune = (now: number) => {
    live = live.filter((i) => i.end > now)
  }
  return {
    admit(name, now, durationMs) {
      const gap = o.gaps?.[name] ?? o.minGap
      const prev = lastStart.get(name)
      if (prev != null && now - prev < gap) return null
      prune(now)
      const evict: number[] = []
      const same = live.filter((i) => i.name === name)
      if (same.length >= o.maxPerName) {
        const oldest = same[0]
        evict.push(oldest.id)
        live = live.filter((i) => i.id !== oldest.id)
      }
      if (live.length >= o.maxVoices) {
        if (!o.priority?.has(name)) return null
        const oldest = live.find((i) => !o.priority?.has(i.name)) ?? live[0]
        evict.push(oldest.id)
        live = live.filter((i) => i.id !== oldest.id)
      }
      return finish()

      function finish(): Admission | null {
        if (live.length >= o.maxVoices) return null
        seq += 1
        live.push({ id: seq, name, start: now, end: now + Math.max(1, durationMs) })
        lastStart.set(name, now)
        return { id: seq, evict }
      }
    },
    active(now) {
      prune(now)
      return live.length
    },
    release(id) {
      live = live.filter((i) => i.id !== id)
    },
    reset() {
      live = []
      lastStart.clear()
    },
  }
}
