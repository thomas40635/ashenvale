// Zone du héros, au coin bas gauche de la surface. De haut en bas : rangée de pastilles (compteur du passif, Auras
// posées, puis altérations, Fantôme, Réserve et Écho compris), carte du héros, puis trois grands cercles sur la largeur
// de la carte : PV, armure (toujours là, éteinte à 0) et un emplacement en pointillé pour une mécanique à venir. Chaque
// élément a sa place réservée : rien ne bouge ni ne rétrécit quand l'armure ou une altération apparaît. Au survol ou au
// focus de la carte, elle se soulève un peu et le panneau de statistiques s'ouvre au-dessus d'elle, sur les pastilles
// (niveau et XP, statistiques et Chance, passif, pouvoirs). Les cartes des pouvoirs, à droite de la carte, sont posées
// par l'écran (PowerBar).
import { useId } from 'react'
import type { EffectGlyph, HeroDef, PlayerState } from '../../../game/types'
import { EffectBadge, Portrait, StatusRow, VitalCircle, VitalCircleSlot } from '../../components'
import type { VitalsForecast } from '../../components'
import { HeroStatsPanel } from '../../components/HeroStatsPanel'
import type { HeroStatRow } from '../../components/heroLook'
import { useStatsPanel } from '../../components/useStatsPanel'
import { STAGE } from '../../stage'
import type { Binder } from './dom'
import { HERO, HERO_BADGES } from './layout'
import type { AuraBadge } from './piles'
import styles from './CombatScreen.module.css'

export interface HeroCornerProps {
  player: PlayerState
  hero: HeroDef
  struck: boolean
  /** Coin bas gauche de la zone, en coordonnées de la zone sûre (layout.ts : heroAnchor). */
  anchor: { x: number; bottom: number }
  xp: { level: number; xp: number; toNext: number }
  /** Lignes du panneau de statistiques (heroStatRows, Chance comprise). */
  stats: HeroStatRow[]
  /** Pouvoirs dans le panneau (powerRows) : un par emplacement, coût et délai. */
  powers: HeroStatRow[]
  /** Compteur « 2/3 » du passif, s'il se déclenche toutes les N fois. */
  counter: string | null
  /** Glyphe de la pastille du passif (piles.ts : passiveGlyph). */
  glyph: EffectGlyph
  /** Auras posées pendant le combat (piles.ts : auraBadges), après le passif. */
  auras: readonly AuraBadge[]
  /** Glisser d'une carte ou ciblage en cours : le panneau ne s'ouvre pas. */
  quiet: boolean
  /** Aperçu de la carte ou du pouvoir survolé sur les jauges du héros (forecast.ts). */
  forecast?: VitalsForecast | null
  bind: Binder
}

export function HeroCorner({ player, hero, struck, anchor, xp, stats, powers, counter, glyph, auras, quiet, forecast, bind }: HeroCornerProps) {
  const panelId = useId()
  const panel = useStatsPanel(quiet)
  const label = [hero.name, `${player.hp} PV sur ${player.maxHp}`, player.block > 0 ? `armure ${player.block}` : null]
    .filter(Boolean)
    .join(', ')
  return (
    <div className={styles.hero} style={{ left: anchor.x, bottom: STAGE.height - anchor.bottom }}>
      {/* Au-dessus de la carte, au plus HERO_BADGES.max pastilles ; « +N » regroupe les altérations en trop. */}
      <StatusRow
        statuses={player.statuses}
        forecast={forecast?.statuses}
        size="lg"
        label="Effets du héros"
        className={styles.heroBadges}
        max={HERO_BADGES.max}
        lead={[
          <EffectBadge
            key="passive"
            ref={bind('passive')}
            glyph={glyph}
            tone="good"
            value={counter ?? undefined}
            title={hero.passive.name}
            text={hero.passive.text}
            label={`${hero.passive.name} : ${hero.passive.text}${counter ? `, ${counter}` : ''}`}
            size="lg"
            focusable
          />,
          ...auras.map((p) => (
            <EffectBadge
              key={p.key}
              ref={bind(`aura:${p.key}`)}
              glyph={p.glyph}
              tone="good"
              seal
              value={p.count > 1 ? p.count : undefined}
              title={p.name}
              text={p.count > 1 ? `${p.text} (${p.count} copies)` : p.text}
              label={`${p.name}, Aura : ${p.text}${p.count > 1 ? `, ${p.count} copies` : ''}`}
              size="lg"
              focusable
            />
          )),
        ]}
      />
      <div className={styles.heroCard}>
        <div ref={bind('lunge:player')} className={styles.lunge}>
          <div className={styles.heroLift} data-lifted={panel.open || undefined}>
            <Portrait
              cardRef={bind('portrait:player')}
              name={hero.name}
              label={label}
              describedBy={panelId}
              tabIndex={0}
              art={hero.art}
              palette={hero.palette}
              size={HERO.width}
              state={player.hp <= 0 ? 'dead' : struck ? 'hit' : 'idle'}
              {...panel.anchor}
            />
          </div>
        </div>
        <HeroStatsPanel
          id={panelId}
          open={panel.open}
          level={xp.level}
          xp={xp.xp}
          toNext={xp.toNext}
          rows={stats}
          passive={hero.passive}
          powers={powers}
          className={styles.heroPanel}
          {...panel.panel}
        />
      </div>
      {/* Sous la carte : PV, armure, puis l'emplacement d'une mécanique à venir, sur toute sa largeur. */}
      <div className={styles.heroVitals}>
        <VitalCircle
          tone="hp"
          value={player.hp}
          max={player.maxHp}
          icon="coeur"
          forecast={forecast?.hp}
          lethal={Boolean(forecast?.dies)}
        />
        <VitalCircle tone="armor" value={player.block} max={player.maxHp} icon="effect-armure" forecast={forecast?.block} />
        <VitalCircleSlot />
      </div>
    </div>
  )
}
