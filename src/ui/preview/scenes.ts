// Planche des écrans (?ecrans) : la liste des scènes à passer en revue et la run factice qui ouvre chacune.
// Règles pures, testées. Rien n'est sauvegardé : la run vit dans la planche, la sauvegarde du joueur n'est pas touchée.
import { getContent } from '../../game/content'
import { newRun, syncRun } from '../../game/run'
import { startCombat } from '../../game/run/combat'
import { generateMap } from '../../game/run/map'
import { LOOT_RELICS, rollRelic } from '../../game/run/rewards'
import { generateShop } from '../../game/run/shop'
import type { HeroId, RunState } from '../../game/types'

export type Act = RunState['act']

export interface SceneDef {
  /** 'carte', 'repos', 'tresor', 'marchand', 'evenement:<id>', 'combat:<lieu>', 'elite:<rencontre>', 'boss:<rencontre>'. */
  id: string
  group: 'Carte' | 'Rencontres' | 'Événements' | 'Combats'
  label: string
  /** Précision sous le libellé (personnage d'un événement, ennemis d'un combat). */
  hint?: string
}

/** Graine fixe : la même scène se rouvre à l'identique. */
export const PREVIEW_SEED = 7

/** Scène ouverte par défaut. */
export const DEFAULT_SCENE = 'repos'

function enemyNames(ids: readonly string[]): string {
  const enemies = getContent().enemies
  return [...new Set(ids.map((id) => enemies[id]?.name ?? id))].join(', ')
}

/** Scènes de la planche, par groupe : la carte, les rencontres, chaque événement, chaque combat de l'acte. */
export function sceneList(act: Act): SceneDef[] {
  const content = getContent()
  const places = content.acts.find((a) => a.id === act)?.places ?? []
  const encounters = content.encounters.filter((e) => e.act === act)
  const fights = encounters.filter((e) => e.kind === 'combat')
  const out: SceneDef[] = [
    { id: 'carte', group: 'Carte', label: 'Carte de l’acte' },
    { id: 'repos', group: 'Rencontres', label: 'Repos' },
    { id: 'tresor', group: 'Rencontres', label: 'Trésor' },
    { id: 'marchand', group: 'Rencontres', label: 'Marchand' },
  ]
  for (const ev of Object.values(content.events)) {
    out.push({ id: `evenement:${ev.id}`, group: 'Événements', label: ev.title, hint: ev.speaker === 'personnage' ? 'personnage' : undefined })
  }
  places.forEach((placeId, i) => {
    const fight = fights[i % Math.max(1, fights.length)]
    out.push({
      id: `combat:${placeId}`,
      group: 'Combats',
      label: content.places[placeId]?.name ?? placeId,
      hint: fight ? enemyNames(fight.enemies) : undefined,
    })
  })
  for (const e of encounters.filter((x) => x.kind === 'elite' || x.kind === 'boss')) {
    out.push({
      id: `${e.kind}:${e.id}`,
      group: 'Combats',
      label: `${e.kind === 'boss' ? 'Boss' : 'Élite'} : ${enemyNames(e.enemies.slice(0, 1))}`,
      hint: e.enemies.length > 1 ? enemyNames(e.enemies) : undefined,
    })
  }
  return out
}

/**
 * Scène à ouvrir : celle demandée si l'acte l'a, sinon la première de même nature (un combat reste un combat quand on
 * change d'acte et que son lieu n'y est pas), sinon la première de la liste.
 */
export function resolveScene(scenes: readonly SceneDef[], wanted: string): string {
  if (scenes.some((s) => s.id === wanted)) return wanted
  const kind = wanted.split(':')[0]
  return (scenes.find((s) => s.id.split(':')[0] === kind) ?? scenes[0])?.id ?? DEFAULT_SCENE
}

/**
 * Run factice ouverte sur la scène : héros et acte choisis, un peu entamée (PV, or) pour que chaque écran montre ses
 * vrais chiffres (soin du repos, choix payants). null si la scène n'existe pas (identifiant inconnu).
 */
export function buildScene(id: string, heroId: HeroId, act: Act, seed = PREVIEW_SEED): RunState | null {
  const content = getContent()
  const run = newRun(heroId, seed)
  if (act !== 1) {
    run.act = act
    run.map = generateMap(run, act)
  }
  // PV perdus (la vérité des PV de la run) : 30 % ; les PV en découlent.
  run.hpLost = Math.round(run.maxHp * 0.3)
  syncRun(run)
  run.gold = 180
  const [kind, ref] = id.split(':') as [string, string | undefined]
  const places = content.acts.find((a) => a.id === act)?.places ?? []
  const encounters = content.encounters.filter((e) => e.act === act)
  switch (kind) {
    case 'carte':
      return run
    case 'repos':
      run.screen = 'rest'
      return run
    case 'tresor': {
      const relicId = rollRelic(run, run.relics, LOOT_RELICS)
      run.treasure = relicId ? { relicId, taken: false } : null
      run.screen = 'treasure'
      return run
    }
    case 'marchand':
      run.shop = generateShop(run)
      run.screen = 'shop'
      return run
    case 'evenement':
      if (!ref || !content.events[ref]) return null
      run.event = { eventId: ref, chosen: null }
      run.screen = 'event'
      return run
    case 'combat': {
      const i = ref ? places.indexOf(ref) : -1
      const fights = encounters.filter((e) => e.kind === 'combat')
      const fight = fights[Math.max(0, i) % Math.max(1, fights.length)]
      return i >= 0 && fight && startCombat(run, fight.id, ref) ? run : null
    }
    case 'elite':
    case 'boss': {
      const e = encounters.find((x) => x.id === ref && x.kind === kind)
      // Le lieu : le dernier de l'acte pour un boss, le premier pour une élite.
      const placeId = kind === 'boss' ? places[places.length - 1] : places[0]
      return e && startCombat(run, e.id, placeId) ? run : null
    }
    default:
      return null
  }
}
