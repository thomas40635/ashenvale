// HUD minimal de la run (en bas à gauche) : mini portrait, jauge de PV (celle du combat), or, reliques. Au survol ou
// au focus du portrait, le
// panneau de statistiques s'ouvre au-dessus (niveau et XP, statistiques, passif, pouvoirs), comme sur la table de
// combat ; arbre en vigueur compris (Chance, pouvoirs, PV max).
import { useId } from 'react'
import { getContent } from '../../../game/content'
import { buildSources, equippedPowers, runLuck, xpProgress } from '../../../game/run'
import type { RunState } from '../../../game/types'
import { Gauge } from '../../components/Gauge'
import { HeroStatsPanel } from '../../components/HeroStatsPanel'
import { critPct, heroStatRows, powerRows } from '../../components/heroLook'
import { Portrait } from '../../components/Portrait'
import { Tooltip } from '../../components/Tooltip'
import { useStatsPanel } from '../../components/useStatsPanel'
import { cx } from '../../components/util'
import { Gold } from './Gold'
import { RelicBadge } from './RelicBadge'
import styles from './RunHud.module.css'

export function RunHud({ run, className }: { run: RunState; className?: string }) {
  const hero = getContent().heroes[run.heroId]
  const xp = xpProgress(run)
  const panelId = useId()
  const panel = useStatsPanel()
  // Arbre en vigueur dans la run (celui du dernier combat) : la Chance hors combat (héros, run, nœuds, reliques) et les
  // pouvoirs équipés (emplacement 2 avec Éveil, améliorations) ; PV et PV max sont déjà dérivés, arbre compris.
  const stats = heroStatRows({ hp: run.hp, maxHp: run.maxHp, critPct: critPct(buildSources(run)), mana: run.maxEnergy, luck: runLuck(run) })
  const powers = powerRows(hero, equippedPowers(run))
  return (
    <div className={cx(styles.hud, className)}>
      {hero ? (
        <Portrait
          name={hero.name}
          label={`${hero.name}, niveau ${xp.level}`}
          describedBy={panelId}
          tabIndex={0}
          art={hero.art}
          palette={hero.palette}
          size={76}
          className={styles.mini}
          {...panel.anchor}
        />
      ) : null}
      <div className={styles.stats}>
        <Gauge tone="hp" value={run.hp} max={run.maxHp} label={`${Math.max(0, run.hp)}/${run.maxHp}`} size="lg" icon="coeur" />
        <div className={styles.line}>
          <Tooltip content="Or" focusable>
            <Gold amount={run.gold} />
          </Tooltip>
        </div>
        {run.relics.length ? (
          <div className={styles.relics}>
            {run.relics.map((id) => (
              <RelicBadge key={id} relicId={id} size={28} />
            ))}
          </div>
        ) : null}
      </div>
      {hero ? (
        <HeroStatsPanel
          id={panelId}
          open={panel.open}
          level={xp.level}
          xp={xp.xp}
          toNext={xp.toNext}
          rows={stats}
          passive={hero.passive}
          powers={powers}
          {...panel.panel}
        />
      ) : null}
    </div>
  )
}
