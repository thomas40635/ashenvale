// Accès protégés à localStorage (sauvegarde de la run, historique, profil) : en cas de problème, on ignore.
// Aucune exception ne sort d'ici : stockage absent, accès refusé, quota dépassé ou donnée illisible.

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/** Valeur JSON lue, ou null si absente ou illisible. */
export function readJson(key: string): unknown {
  try {
    const raw = storage()?.getItem(key)
    return raw == null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}

/** Écrit la valeur en JSON ; null efface la clé. */
export function writeJson(key: string, value: unknown): void {
  try {
    const s = storage()
    if (!s) return
    if (value === null) s.removeItem(key)
    else s.setItem(key, JSON.stringify(value))
  } catch {
    // Quota dépassé ou accès refusé : la partie continue sans sauvegarde.
  }
}
