// Couleurs du ton et constructeurs de chemins partagés par les illustrations d'objets.

/** Les seules peintures permises : les variables du ton courant (.tone-*). */
export const C = {
  bg: 'var(--art-bg)',
  ink: 'var(--art-ink)',
  mid: 'var(--art-mid)',
  light: 'var(--art-light)',
  pale: 'var(--art-pale)',
  wash: 'var(--art-wash)',
  accent: 'var(--art-accent)',
  hi: 'var(--art-hi)',
} as const

export type Tint = (typeof C)[keyof typeof C]

export const r1 = (n: number) => Math.round(n * 10) / 10

/** Éclat effilé centré en (x, y), orienté selon `deg`, de longueur `len` et d'épaisseur `w`. */
export function shard(x: number, y: number, deg: number, len: number, w = len / 5) {
  const a = (deg * Math.PI) / 180
  const dx = (Math.cos(a) * len) / 2
  const dy = (Math.sin(a) * len) / 2
  const nx = -Math.sin(a) * w * 0.5
  const ny = Math.cos(a) * w * 0.5
  return `M${r1(x - dx)} ${r1(y - dy)}L${r1(x - dx * 0.2 + nx)} ${r1(y - dy * 0.2 + ny)}L${r1(x + dx)} ${r1(y + dy)}L${r1(x + dx * 0.1 - nx * 0.7)} ${r1(y + dy * 0.1 - ny * 0.7)}Z`
}

/** Plusieurs éclats en une seule forme. */
export function shards(list: [number, number, number, number, number?][]) {
  return list.map(([x, y, deg, len, w]) => shard(x, y, deg, len, w)).join('')
}

/** Goutte de x, y (pointe) vers le bas, hauteur h. */
export function drop(x: number, y: number, h: number) {
  const w = h * 0.42
  return `M${r1(x)} ${r1(y)}C${r1(x + w * 0.4)} ${r1(y + h * 0.35)} ${r1(x + w)} ${r1(y + h * 0.55)} ${r1(x + w)} ${r1(y + h * 0.75)}C${r1(x + w)} ${r1(y + h * 0.92)} ${r1(x + w * 0.5)} ${r1(y + h)} ${r1(x)} ${r1(y + h)}C${r1(x - w * 0.5)} ${r1(y + h)} ${r1(x - w)} ${r1(y + h * 0.92)} ${r1(x - w)} ${r1(y + h * 0.75)}C${r1(x - w)} ${r1(y + h * 0.55)} ${r1(x - w * 0.4)} ${r1(y + h * 0.35)} ${r1(x)} ${r1(y)}Z`
}
