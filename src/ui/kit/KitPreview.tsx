// Planche de contrôle visuel du kit d'interface : chaque composant dans ses états, toutes les icônes, toutes les illustrations.
import { animate } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { KEYWORDS } from '../../game/keywords'
import { STATUS_IDS } from '../../game/types'
import InkDefs from '../art/InkDefs'
import { GAME_TITLE } from '../brand'
import { ART, Illustration } from '../art'
import { EFFECT_GLYPHS, ICON_NAMES, Icon } from '../icons/Icon'
import { PowerButton, PowerTip } from '../components/PowerButton'
import { LOCKED_POWER_TEXT, refusalText } from '../components/powerLook'
import {
  AMBIANCES,
  Button,
  CardBack,
  CardText,
  CardView,
  EFFECT_TONES,
  EffectBadge,
  EnergyPips,
  Fan,
  Gauge,
  IntentChip,
  LUCKY_TIPS,
  Pile,
  Portrait,
  RelicCard,
  STATUS_TONES,
  TipBody,
  Tooltip,
  Table,
  UI_STAMP,
  Vitals,
  XpBar,
  glyphLabel,
  glyphTone,
  lineGlyph,
  placeBadgeTone,
} from '../components'
import type { Ambiance, EffectTone, GaugeSize, PortraitState } from '../components'
import { StatusBadge } from '../components/StatusRow'
import type { EffectGlyph } from '../../game/types'
import {
  ALL_ART_KEYS,
  BY_TYPE,
  ENEMIES,
  EXTRA_INTENTS,
  HAND,
  HEROES,
  LONG_NAMES,
  PASSIVES,
  PLACES,
  POWERS,
  RELIC_IDS,
  STATES,
  TONES,
} from './kitData'
import type { KitFighter } from './kitData'
import { TreeKit } from './TreeKit'
import styles from './KitPreview.module.css'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.h}>{title}</h2>
      {children}
    </section>
  )
}

function Cell({ caption, children }: { caption?: string; children: ReactNode }) {
  return (
    <div className={styles.cell}>
      {children}
      {caption ? <span className={styles.cap}>{caption}</span> : null}
    </div>
  )
}

interface FighterState extends KitFighter {
  look: PortraitState
}

function useFighters(list: KitFighter[]) {
  const [fighters, setFighters] = useState<FighterState[]>(() => list.map((f) => ({ ...f, look: 'idle' })))
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  const patch = (id: string, fn: (f: FighterState) => Partial<FighterState>) =>
    setFighters((all) => all.map((f) => (f.id === id ? { ...f, ...fn(f) } : f)))
  const hit = (id: string, amount: number) => {
    patch(id, (f) => {
      const absorbed = Math.min(f.block, amount)
      const hp = Math.max(0, f.hp - (amount - absorbed))
      return { hp, block: f.block - absorbed, look: hp === 0 ? 'dead' : 'hit' }
    })
    timers.current.push(
      window.setTimeout(() => patch(id, (f) => (f.look === 'hit' ? { look: 'idle' } : {})), 420),
    )
  }
  return { fighters, patch, hit }
}

/** Un glyphe parlant par ton, pour la planche des tons. */
const TONE_GLYPH: Record<EffectTone, EffectGlyph> = {
  neutral: 'pioche',
  good: 'force',
  bad: 'saignement',
  feu: 'brulure',
  glace: 'gel',
  foudre: 'foudre',
  poison: 'poison',
  sombre: 'armure',
}

const SIZES: readonly GaugeSize[] = ['sm', 'md', 'lg']

/** Altérations posées par les pouvoirs (sous le héros, tons bénéfiques). */
const POWER_STATUSES = [
  { id: 'fantome', stacks: 2 },
  { id: 'reserve', stacks: 2 },
  { id: 'echo', stacks: 1 },
] as const

/**
 * Démonstration d'un bouton de pouvoir : un clic l'utilise (délai 3), « Tour suivant » fait baisser le délai, et au
 * retour la carte s'éclaire ; un clic pendant le délai le fait trembler (refus).
 */
function PowerDemo() {
  const power = POWERS[0]
  const [wait, setWait] = useState(0)
  const place = useRef<HTMLSpanElement>(null)
  if (!power) return null
  const use = () => {
    if (wait === 0) {
      setWait(power.cooldown)
      return
    }
    if (place.current) void animate(place.current, { x: [0, -6, 6, -4, 4, 0] }, { duration: 0.34 })
  }
  return (
    <div className={styles.row}>
      <Cell caption="cliquer : utiliser, puis refus pendant le délai">
        <span ref={place} className={styles.powerPlace}>
          <PowerButton
            glyph={power.glyph}
            art={power.art}
            tone={power.tone}
            state={wait > 0 ? 'cooldown' : 'ready'}
            cost={power.cost}
            affordable
            wait={wait}
            cooldown={power.cooldown}
            name={power.name}
            label={`${power.name}, démonstration`}
            shortcut="A"
            tip={<PowerTip name={power.name} lines={power.text} delay={power.cooldown} shortcut="A" />}
            onActivate={use}
          />
        </span>
      </Cell>
      <Button variant="ghost" size="sm" onClick={() => setWait((w) => Math.max(0, w - 1))}>
        Tour suivant
      </Button>
    </div>
  )
}

/** Icônes du kit hors icônes d'effet (elles ont leur planche). */
const UI_ICONS = ICON_NAMES.filter((name) => !name.startsWith('effect-'))

/** Carte piochée par un coup de chance : trèfle dans le coin de l'illustration, éclat cyan à son arrivée. */
function LuckyDemo() {
  const [tick, setTick] = useState(0)
  const sample = HAND[0]
  if (!sample) return null
  return (
    <div className={styles.row}>
      <Cell caption="coup de chance (éclat à l’arrivée)">
        <CardView key={tick} card={sample.card} text={sample.text} cost={sample.cost} affordable lucky luckyTip={LUCKY_TIPS.draw} interactive />
      </Cell>
      <Cell caption="petite taille">
        <CardView card={sample.card} text={sample.text} cost={sample.cost} affordable lucky luckyTip={LUCKY_TIPS.draw} size="sm" />
      </Cell>
      <Button variant="ghost" size="sm" onClick={() => setTick((t) => t + 1)}>
        Rejouer l’éclat
      </Button>
    </div>
  )
}

export default function KitPreview() {
  const [ambiance, setAmbiance] = useState<Ambiance>('neutre')
  const [energy, setEnergy] = useState(3)
  const [selected, setSelected] = useState<string | null>(null)
  const [xp, setXp] = useState({ level: 3, xp: 12, toNext: 20 })
  const [targeting, setTargeting] = useState(false)
  const [target, setTarget] = useState<string | null>(null)
  const heroes = useFighters(HEROES)
  const enemies = useFighters(ENEMIES)
  // Jauges du héros : l'armure au-dessus des PV, chacune à place fixe.
  const [vit, setVit] = useState({ hp: 62, maxHp: 80, block: 8 })
  const strike = (amount: number) =>
    setVit((v) => {
      const absorbed = Math.min(v.block, amount)
      return { ...v, block: v.block - absorbed, hp: Math.max(0, v.hp - (amount - absorbed)) }
    })

  const drawn = ALL_ART_KEYS.filter((k) => ART[k]).length

  const gainXp = () =>
    setXp((v) => {
      const total = v.xp + 7
      return total >= v.toNext ? { level: v.level + 1, xp: total - v.toNext, toNext: v.toNext + 5 } : { ...v, xp: total }
    })

  return (
    <Table ambiance={ambiance}>
      <InkDefs />
      <main className={styles.page}>
        <header className={styles.header}>
          <h1 className={styles.brand} style={{ filter: `url(#${UI_STAMP})` }}>
            {GAME_TITLE}
          </h1>
          <div className={styles.ambiances} role="group" aria-label="Ambiance de table">
            {AMBIANCES.map((a) => (
              <Button key={a} size="sm" variant={a === ambiance ? 'primary' : 'ghost'} aria-pressed={a === ambiance} onClick={() => setAmbiance(a)}>
                {a}
              </Button>
            ))}
          </div>
        </header>

        <Section title="Cartes : types et raretés">
          <div className={styles.row}>
            {BY_TYPE.map((c) => (
              <Cell key={c.card.uid} caption={c.caption}>
                <CardView card={c.card} text={c.text} cost={c.cost} affordable interactive />
              </Cell>
            ))}
          </div>
        </Section>

        <Section title="Cartes : états">
          <div className={styles.row}>
            {STATES.map((c) => (
              <Cell key={c.card.uid + c.caption} caption={c.caption}>
                <CardView
                  card={c.card}
                  text={c.text}
                  cost={c.cost}
                  costTone={c.costTone}
                  affordable={c.caption !== 'au trait' && !c.card.unplayable}
                  dimmed={Boolean(c.card.unplayable)}
                  interactive
                />
              </Cell>
            ))}
            <Cell caption="sélectionnée">
              <CardView card={BY_TYPE[0].card} text={BY_TYPE[0].text} cost={1} affordable selected interactive />
            </Cell>
            <Cell caption="injouable (mana)">
              <CardView card={HAND[6].card} text={HAND[6].text} cost={3} dimmed interactive />
            </Cell>
          </div>
        </Section>

        <Section title="Cartes : tailles">
          <div className={styles.row}>
            <Cell caption="sm">
              <CardView card={STATES[3].card} text={STATES[3].text} cost={1} size="sm" affordable />
            </Cell>
            <Cell caption="md">
              <CardView card={STATES[3].card} text={STATES[3].text} cost={1} size="md" affordable />
            </Cell>
            <Cell caption="lg">
              <CardView card={STATES[3].card} text={STATES[3].text} cost={1} size="lg" affordable />
            </Cell>
            <Cell caption="240 px">
              <CardView card={BY_TYPE[4].card} text={BY_TYPE[4].text} cost={2} size={240} affordable interactive />
            </Cell>
          </div>
        </Section>

        <Section title={`Reliques hors combat : cartes carrées (${RELIC_IDS.length})`}>
          <div className={styles.row}>
            {RELIC_IDS.map((id) => (
              <Cell key={id} caption={id}>
                <RelicCard relicId={id} interactive />
              </Cell>
            ))}
          </div>
          <div className={styles.row}>
            <Cell caption="sm">
              <RelicCard relicId="lanterne-sourde" size="sm" />
            </Cell>
            <Cell caption="hors de prix">
              <RelicCard relicId="sablier" dimmed interactive />
            </Cell>
            <Cell caption="événement lg">
              <RelicCard relicId="goutte-de-venin" size="lg" />
            </Cell>
            <Cell caption="trésor 230 px">
              <RelicCard relicId="ailes-de-cendre" size={230} />
            </Cell>
          </div>
        </Section>

        <Section title="Main en éventail">
          <div className={styles.board}>
            <Pile count={9} label="Pioche" side="left" />
            <div className={styles.handZone}>
              <Fan cardWidth={140}>
                {HAND.map((c) => {
                  const playable = c.cost <= energy
                  return (
                    <CardView
                      key={c.card.uid}
                      card={c.card}
                      text={c.text}
                      cost={c.cost}
                      size={140}
                      affordable={playable}
                      dimmed={!playable}
                      selected={selected === c.card.uid}
                      interactive
                      onClick={() => playable && setSelected((s) => (s === c.card.uid ? null : c.card.uid))}
                    />
                  )
                })}
              </Fan>
            </div>
            <div className={styles.side}>
              <EnergyPips current={energy} max={3} />
              <Button size="lg" onClick={() => setEnergy(3)}>
                Fin
              </Button>
              <Pile count={4} label="Défausse" />
            </div>
          </div>
          <div className={styles.row}>
            <Button variant="ghost" size="sm" icon="energie" onClick={() => setEnergy((e) => Math.max(0, e - 1))}>
              −1
            </Button>
            <Button variant="ghost" size="sm" icon="energie" onClick={() => setEnergy((e) => e + 1)}>
              +1
            </Button>
          </div>
        </Section>

        <Section title="Dos de carte et piles">
          <div className={styles.row}>
            <Cell caption="sm">
              <CardBack size="sm" />
            </Cell>
            <Cell caption="md">
              <CardBack />
            </Cell>
            <Cell caption="pioche">
              <Pile count={12} label="Pioche" />
            </Cell>
            <Cell caption="défausse">
              <Pile count={1} label="Défausse" />
            </Cell>
            <Cell caption="vide">
              <Pile count={0} label="Éphémères" />
            </Cell>
          </div>
        </Section>

        <Section title="Héros">
          <div className={styles.fighters}>
            {heroes.fighters.map((h) => (
              <Portrait
                key={h.id}
                name={h.name}
                art={h.art}
                palette={h.palette}
                state={h.look}
                bottom={<Vitals hp={h.hp} maxHp={h.maxHp} block={h.block} statuses={h.statuses} />}
              />
            ))}
          </div>
          <div className={styles.row}>
            <Button variant="danger" size="sm" onClick={() => heroes.hit('heretique', 5)}>
              Blesser l’Hérétique
            </Button>
            <Button variant="ghost" size="sm" onClick={() => heroes.patch('heretique', (f) => ({ hp: Math.min(f.maxHp, f.hp + 8), look: 'idle' }))}>
              Soigner
            </Button>
            <Button variant="ghost" size="sm" onClick={() => heroes.patch('heretique', (f) => ({ block: f.block + 5 }))}>
              +5 armure
            </Button>
          </div>
        </Section>

        <Section title="Ennemis">
          <div className={styles.fighters}>
            {enemies.fighters.map((e) => {
              const look: PortraitState =
                e.look !== 'idle' ? e.look : targeting ? (target === e.id ? 'targeted' : 'targetable') : 'idle'
              return (
                <Portrait
                  key={e.id}
                  name={e.name}
                  art={e.art}
                  palette={e.palette}
                  rank={e.tier}
                  size={e.id === 'necromancien' ? 'lg' : 'md'}
                  state={look}
                  top={look === 'dead' ? null : <IntentChip intent={e.intent ?? null} />}
                  bottom={<Vitals hp={e.hp} maxHp={e.maxHp} block={e.block} statuses={e.statuses} badgeSize="lg" />}
                  onClick={targeting ? () => setTarget(e.id) : undefined}
                />
              )
            })}
          </div>
          <div className={styles.row}>
            <Button variant={targeting ? 'primary' : 'ghost'} size="sm" aria-pressed={targeting} onClick={() => setTargeting((t) => !t)}>
              Ciblage
            </Button>
            <Button variant="danger" size="sm" onClick={() => enemies.hit(target ?? 'squelette', 7)}>
              Frapper 7
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => ENEMIES.forEach((e) => enemies.patch(e.id, () => ({ hp: e.hp, block: e.block, look: 'idle' })))}
            >
              Réinitialiser
            </Button>
          </div>
          <div className={styles.row}>
            {(['idle', 'targetable', 'targeted', 'hit', 'dead'] as const).map((state) => (
              <Cell key={state} caption={state}>
                <Portrait name="Rat" art="rat" palette="sombre" size="sm" state={state} />
              </Cell>
            ))}
          </div>
          <div className={styles.row}>
            {EXTRA_INTENTS.map((i) => (
              <IntentChip key={i.moveId} intent={i} />
            ))}
          </div>
        </Section>

        <Section title="Noms longs (deux lignes au plus, à toutes les tailles)">
          <div className={styles.fighters}>
            {LONG_NAMES.flatMap((e) =>
              (['sm', 'md', 'lg'] as const).map((size) => (
                <Portrait
                  key={`${e.id}-${size}`}
                  name={e.name}
                  art={e.art}
                  palette={e.palette}
                  size={size}
                  top={<IntentChip intent={e.intent ?? null} owner={e.name} />}
                  bottom={<Vitals hp={e.hp} maxHp={e.maxHp} block={e.block} statuses={e.statuses} badgeSize="lg" />}
                />
              )),
            )}
          </div>
        </Section>

        <Section title="Pastilles d’effet : tons, tailles, valeurs">
          <div className={styles.row}>
            {EFFECT_TONES.map((tone) => (
              <Cell key={tone} caption={tone}>
                <div className={styles.badges}>
                  {SIZES.map((size) => (
                    <EffectBadge key={size} glyph={TONE_GLYPH[tone]} tone={tone} size={size} value={3} />
                  ))}
                </div>
              </Cell>
            ))}
          </div>
          <div className={styles.row}>
            <Cell caption="sans valeur">
              <EffectBadge glyph="armure" tone="good" />
            </Cell>
            <Cell caption="cumuls à deux chiffres">
              <EffectBadge glyph="saignement" tone="bad" value={12} />
            </Cell>
            <Cell caption="compteur">
              <EffectBadge glyph="rage" tone="good" value="1/3" />
            </Cell>
            <Cell caption="compteur, lg">
              <EffectBadge glyph="rage" tone="good" size="lg" value="2/3" />
            </Cell>
            <Cell caption="neutre, sm">
              <EffectBadge glyph="xp" size="sm" value={5} />
            </Cell>
          </div>
        </Section>

        <Section title="Pastilles d’effet : altérations, passifs, lieux">
          <div className={styles.row} role="group" aria-label="Altérations">
            {STATUS_IDS.map((id, i) => {
              const stacks = (i % 4) + 1
              return (
                <EffectBadge
                  key={id}
                  glyph={id}
                  tone={STATUS_TONES[id]}
                  value={stacks}
                  title={`${KEYWORDS[id].name} ${stacks}`}
                  text={KEYWORDS[id].text}
                  focusable
                />
              )
            })}
          </div>
          <div className={styles.row}>
            {PASSIVES.map((p) => (
              <Cell key={p.id} caption={`${p.hero} : ${p.name}`}>
                <EffectBadge
                  glyph={lineGlyph(p.lines[0] ?? []) ?? 'xp'}
                  tone="good"
                  size="lg"
                  value={p.counter ?? undefined}
                  title={p.name}
                  text={p.text}
                  label={`${p.name} : ${p.text}${p.counter ? `, ${p.counter}` : ''}`}
                  focusable
                />
              </Cell>
            ))}
          </div>
          <div className={styles.places}>
            {PLACES.map((p) => (
              <div key={p.id} className={styles.place}>
                <span className={styles.placeName}>{p.name}</span>
                {p.effects.map((e, i) => (
                  <div key={i} className={styles.placeLine}>
                    <EffectBadge glyph={e.glyph} tone={placeBadgeTone(e.glyph, p.tone)} size="sm" />
                    <CardText lines={[e.line]} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Section>

        <Section title="Pouvoirs du héros : cartes, altérations, coup de chance">
          <div className={styles.row}>
            {(() => {
              const free = POWERS.find((p) => p.cost === 0) ?? POWERS[0]
              const paid = POWERS.find((p) => p.cost > 0) ?? POWERS[0]
              const target = POWERS.find((p) => p.id === 'charge') ?? POWERS[0]
              if (!free || !paid || !target) return null
              const tip = (p: typeof free, note?: string) => <PowerTip name={p.name} lines={p.text} delay={p.cooldown} shortcut="A" note={note} />
              return (
                <>
                  <Cell caption="prêt, gratuit">
                    <PowerButton glyph={free.glyph} art={free.art} tone={free.tone} name={free.name} state="ready" cost={0} affordable label={free.name} shortcut="A" tip={tip(free)} />
                  </Cell>
                  <Cell caption="prêt, 1 mana">
                    <PowerButton glyph={paid.glyph} art={paid.art} tone={paid.tone} name={paid.name} state="ready" cost={paid.cost} affordable label={paid.name} shortcut="A" tip={tip(paid)} />
                  </Cell>
                  <Cell caption="mana insuffisant">
                    <PowerButton
                      glyph={paid.glyph}
                      art={paid.art}
                      tone={paid.tone}
                      name={paid.name}
                      state="blocked"
                      cost={paid.cost}
                      affordable={false}
                      label={paid.name}
                      tip={tip(paid, refusalText('energy'))}
                    />
                  </Cell>
                  <Cell caption="aucun effet">
                    <PowerButton glyph={free.glyph} art={free.art} tone={free.tone} name={free.name} state="blocked" cost={0} affordable label={free.name} tip={tip(free, refusalText('nothing'))} />
                  </Cell>
                  <Cell caption="ciblage">
                    <PowerButton glyph={target.glyph} art={target.art} tone={target.tone} name={target.name} state="ready" cost={0} affordable armed label={target.name} tip={tip(target)} />
                  </Cell>
                  <Cell caption="délai : 3 tours sur 3">
                    <PowerButton glyph={target.glyph} art={target.art} tone={target.tone} name={target.name} state="cooldown" cost={0} affordable wait={3} cooldown={3} label={target.name} tip={tip(target)} />
                  </Cell>
                  <Cell caption="délai : 1 tour sur 3, 1 mana">
                    <PowerButton glyph={paid.glyph} art={paid.art} tone={paid.tone} name={paid.name} state="cooldown" cost={paid.cost} affordable wait={1} cooldown={3} label={paid.name} tip={tip(paid)} />
                  </Cell>
                  <Cell caption="emplacement verrouillé">
                    <PowerButton
                      glyph="pouvoir"
                      state="locked"
                      cost={0}
                      affordable={false}
                      label="Second pouvoir"
                      tip={<TipBody title="Second pouvoir">{LOCKED_POWER_TEXT}</TipBody>}
                    />
                  </Cell>
                </>
              )
            })()}
          </div>
          <PowerDemo />
          <div className={styles.row}>
            {POWERS.map((p) => (
              <Cell key={p.id} caption={`${p.hero} : ${p.name}`}>
                <span className={styles.powerGlyphs}>
                  <Icon name={p.glyph} className={styles.iconBig} />
                  <PowerButton
                    glyph={p.glyph}
                    art={p.art}
                    tone={p.tone}
                    name={p.name}
                    state="ready"
                    cost={p.cost}
                    affordable
                    label={p.name}
                    tip={<PowerTip name={p.name} lines={p.text} delay={p.cooldown} />}
                  />
                </span>
              </Cell>
            ))}
          </div>
          <div className={styles.row} role="group" aria-label="Altérations des pouvoirs">
            {POWER_STATUSES.map(({ id, stacks }) => (
              <Cell key={id} caption={KEYWORDS[id].name}>
                <StatusBadge id={id} stacks={stacks} size="md" />
              </Cell>
            ))}
            <Cell caption="Chance (trèfle)">
              <EffectBadge glyph="chance" tone={glyphTone('chance')} size="md" title="Chance" text={KEYWORDS.chance.text} focusable />
            </Cell>
          </div>
          <LuckyDemo />
        </Section>

        <Section title="Arbre de compétences : jetons, achat, accès">
          <TreeKit />
        </Section>

        <Section title="Jauges : place fixe">
          <div className={styles.gaugeDemo}>
            <div className={styles.heroGauges}>
              <Gauge tone="armor" value={vit.block} max={vit.maxHp} label={String(vit.block)} icon="effect-armure" size="lg" />
              <Gauge tone="hp" value={vit.hp} max={vit.maxHp} label={`${vit.hp}/${vit.maxHp}`} icon="coeur" size="lg" />
            </div>
            <div className={styles.row}>
              <Button variant="danger" size="sm" onClick={() => strike(9)}>
                Frapper 9
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setVit((v) => ({ ...v, hp: Math.min(v.maxHp, v.hp + 8) }))}>
                Soigner 8
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setVit((v) => ({ ...v, block: v.block + 5 }))}>
                +5 armure
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setVit({ hp: 62, maxHp: 80, block: 8 })}>
                Réinitialiser
              </Button>
            </div>
          </div>
          <div className={styles.gaugeGrid}>
            {SIZES.map((size) => (
              <div key={size} className={styles.gaugeCol}>
                <span className={styles.cap}>{size}</span>
                <Gauge tone="hp" value={62} max={80} label="62/80" size={size} />
                <Gauge tone="hp" value={18} max={24} label="18/24" size={size} />
                <Gauge tone="armor" value={8} max={80} label="8" size={size} icon="effect-armure" />
                <Gauge tone="armor" value={0} max={80} label="0" size={size} icon="effect-armure" />
                <Gauge tone="xp" value={12} max={20} label="12/20" size={size} icon="xp" />
                <Gauge tone="hp" value={80} max={80} label="80/80" size={size} />
                <Gauge tone="hp" value={30} max={80} size={size} />
              </div>
            ))}
          </div>
          <p className={styles.cap}>
            Par ligne : PV du héros, PV d’un ennemi, armure, armure vide (sa place reste), XP, PV pleins, sans chiffre.
          </p>
        </Section>

        <Section title={`Icônes d’effet (${EFFECT_GLYPHS.length})`}>
          <div className={styles.icons}>
            {EFFECT_GLYPHS.map((g) => (
              <div key={g} className={styles.iconCell}>
                <span className={styles.effectPair}>
                  <Icon name={`effect-${g}`} className={styles.iconBig} />
                  <EffectBadge glyph={g} tone={glyphTone(g)} />
                </span>
                <span className={styles.cap}>
                  {glyphLabel(g)}
                  <br />
                  {g}
                </span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Mana, expérience, boutons, infobulles">
          <div className={styles.row}>
            <EnergyPips current={0} max={3} />
            <EnergyPips current={2} max={3} />
            <EnergyPips current={5} max={3} />
            <div className={styles.xp}>
              <XpBar level={xp.level} xp={xp.xp} toNext={xp.toNext} />
            </div>
            <Button variant="ghost" size="sm" icon="xp" onClick={gainXp}>
              +7 XP
            </Button>
          </div>
          <div className={styles.row}>
            <Button>Fin</Button>
            <Button variant="ghost">Passer</Button>
            <Button variant="danger">Abandonner</Button>
            <Button size="sm">Petit</Button>
            <Button size="lg">Jouer</Button>
            <Button icon="fleche">Continuer</Button>
            <Button disabled>Indisponible</Button>
            <Tooltip content="Réglages">
              <Button variant="ghost" icon="reglages" aria-label="Réglages" />
            </Tooltip>
            <Tooltip content="Son">
              <Button variant="ghost" icon="son-on" aria-label="Couper le son" />
            </Tooltip>
            <Tooltip content="Fermer">
              <Button variant="ghost" icon="fermer" aria-label="Fermer" />
            </Tooltip>
          </div>
          <div className={styles.row}>
            <Tooltip content={<TipBody title="Or">Dépensé chez les marchands.</TipBody>} focusable>
              <span className={styles.stat}>
                <Icon name="or" className={styles.gold} label="Or" /> 128
              </span>
            </Tooltip>
            <Tooltip content={<TipBody title="PV">Points de vie de la run.</TipBody>} focusable>
              <span className={styles.stat}>
                <Icon name="coeur" className={styles.heart} label="PV" /> 62
              </span>
            </Tooltip>
            <Tooltip content={<TipBody title="Deck">24 cartes</TipBody>} focusable placement="bottom">
              <span className={styles.stat}>
                <Icon name="deck" label="Deck" /> 24
              </span>
            </Tooltip>
          </div>
        </Section>

        <Section title={`Icônes (${UI_ICONS.length})`}>
          <div className={styles.icons}>
            {UI_ICONS.map((name) => (
              <div key={name} className={styles.iconCell}>
                <Icon name={name} className={styles.iconBig} />
                <span className={styles.cap}>{name}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title={`Illustrations : ${drawn} / ${ALL_ART_KEYS.length} dessinées`}>
          <div className={styles.artGrid}>
            {ALL_ART_KEYS.map((key) => {
              const missing = !ART[key]
              return (
                <div key={key} className={styles.artRow} data-missing={missing || undefined}>
                  <div className={styles.artName}>
                    <span>{key}</span>
                    {missing ? <span className={styles.missing}>manquante</span> : null}
                  </div>
                  <div className={styles.artTones}>
                    {TONES.map((tone) => (
                      <div key={tone} className={`${styles.thumb} tone-${tone}`} title={`${key} · ${tone}`}>
                        <Illustration art={key} tone={tone} />
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </Section>
      </main>
    </Table>
  )
}
