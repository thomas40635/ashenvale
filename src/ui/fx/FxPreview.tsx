// Planche de contrôle des effets et du son (?fx) : chaque effet déclenché sur des cibles factices, sur la table.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { KEYWORDS } from '../../game/keywords'
import { PLACES } from '../../game/data/places'
import { STATUS_IDS } from '../../game/types'
import type { ArtKey, CardPalette, Element, StatusId } from '../../game/types'
import InkDefs from '../art/InkDefs'
import { setAmbience, setSoundEnabled, playSfx, unlockAudio } from '../audio/sfx'
import type { AmbienceName, SfxName } from '../audio/sfx'
import { AMBIENCE_NAMES } from '../audio/ambience'
import { SFX_NAMES } from '../audio/voices'
import { PlaceBackdrop } from '../backdrop/PlaceBackdrop'
import type { PlaceBackdropHandle } from '../backdrop/PlaceBackdrop'
import type { BackdropImpulse } from '../backdrop/motion'
import { Button, Portrait, Table, UI_STAMP, Vitals } from '../components'
import type { PortraitState } from '../components'
import { ELEMENT_LABELS, ELEMENTS } from '../components/labels'
import { isReducedMotion } from '../components/util'
import type { CssVars } from '../components/util'
import { Icon } from '../icons/Icon'
import { FxProvider, setShakeTarget, useFx } from './index'
import type { FxBurstKind, FxNumberTone, FxPoint } from './index'
import styles from './FxPreview.module.css'

type Who = 'hero' | 'e1' | 'e2'
type Speed = 1 | 1.5 | 2

const FIGHTERS: Record<Who, { name: string; art: ArtKey; palette: CardPalette; hp: number; maxHp: number }> = {
  hero: { name: 'Sentinelle', art: 'hero-sentinelle', palette: 'cyan', hp: 62, maxHp: 80 },
  e1: { name: 'Squelette', art: 'squelette', palette: 'creme', hp: 18, maxHp: 24 },
  e2: { name: 'Gobelin', art: 'gobelin', palette: 'sombre', hp: 31, maxHp: 31 },
}

const HIT_SFX: Record<Element, SfxName[]> = {
  physique: ['hit'],
  feu: ['hit', 'fire'],
  glace: ['hit', 'ice'],
  foudre: ['shock'],
  poison: ['poison'],
  arcane: ['hit', 'status'],
}

const BURSTS: { kind: FxBurstKind; label: string; sfx: SfxName; on: 'hero' | 'target' }[] = [
  { kind: 'block', label: 'Armure', sfx: 'block', on: 'hero' },
  { kind: 'heal', label: 'Soin', sfx: 'heal', on: 'hero' },
  { kind: 'xp', label: 'XP', sfx: 'xp', on: 'hero' },
  { kind: 'energy', label: 'Mana', sfx: 'select', on: 'hero' },
  { kind: 'buff', label: 'Renfort', sfx: 'status', on: 'hero' },
  { kind: 'debuff', label: 'Malédiction', sfx: 'status', on: 'target' },
  { kind: 'summon', label: 'Invocation', sfx: 'status', on: 'target' },
  { kind: 'death', label: 'Mort', sfx: 'death', on: 'target' },
  { kind: 'power', label: 'Pouvoir', sfx: 'power', on: 'hero' },
  { kind: 'lucky', label: 'Coup de chance', sfx: 'lucky', on: 'hero' },
]

const NUMBERS: { tone: FxNumberTone; label: string; text: string; on: 'hero' | 'target'; sfx?: SfxName }[] = [
  { tone: 'damage', label: 'Dégâts', text: '7', on: 'target' },
  { tone: 'crit', label: 'Coup double', text: '14', on: 'target' },
  { tone: 'block', label: 'Armure', text: '+5', on: 'hero', sfx: 'block' },
  { tone: 'heal', label: 'Soin', text: '+6', on: 'hero', sfx: 'heal' },
  { tone: 'status', label: 'Altération', text: '−1', on: 'target' },
  { tone: 'xp', label: 'XP', text: '+3 XP', on: 'hero', sfx: 'xp' },
  { tone: 'dodge', label: 'Esquive', text: 'ESQUIVE', on: 'target', sfx: 'dodge' },
  { tone: 'gold', label: 'Or', text: '+25', on: 'hero', sfx: 'gold' },
  { tone: 'refus', label: 'Refus', text: 'PAS PRÊT', on: 'hero', sfx: 'click' },
]

const SFX_LABELS: Record<SfxName, string> = {
  hover: 'survol',
  select: 'choix',
  click: 'clic',
  draw: 'pioche',
  shuffle: 'mélange',
  play: 'carte jouée',
  hit: 'coup',
  hitHeavy: 'gros coup',
  crit: 'coup double',
  block: 'armure',
  dodge: 'esquive',
  heal: 'soin',
  status: 'altération',
  fire: 'feu',
  ice: 'glace',
  shock: 'foudre',
  poison: 'poison',
  death: 'mort',
  turn: 'tour',
  enemyTurn: 'tour ennemi',
  xp: 'XP',
  levelUp: 'niveau',
  gold: 'or',
  victory: 'victoire',
  defeat: 'défaite',
  power: 'pouvoir',
  powerReady: 'pouvoir prêt',
  lucky: 'coup de chance',
  treeBuy: 'nœud acheté',
  mapRaise: 'carte levée',
  mapMark: 'destination marquée',
  mapLower: 'carte baissée',
  thunder: 'tonnerre au loin',
}

// La planche n'est pas mise à l'échelle : les effets y sont à taille réelle.
const ARENA_SCALE: CssVars = { '--stage-s': 1 }

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group}>
      <h2 className={styles.h}>{title}</h2>
      <div className={styles.row}>{children}</div>
    </section>
  )
}

function centerOf(ref: RefObject<HTMLDivElement | null>): FxPoint {
  const r = ref.current?.getBoundingClientRect()
  if (!r) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.4 }
}

function Board({ speed, onSpeed, reduced, onReduced, sound, onSound }: {
  speed: Speed
  onSpeed: (s: Speed) => void
  reduced: boolean
  onReduced: (r: boolean) => void
  sound: boolean
  onSound: (s: boolean) => void
}) {
  const fx = useFx()
  const hero = useRef<HTMLDivElement>(null)
  const e1 = useRef<HTMLDivElement>(null)
  const e2 = useRef<HTMLDivElement>(null)
  const refs: Record<Who, RefObject<HTMLDivElement | null>> = { hero, e1, e2 }
  const arena = useRef<HTMLDivElement>(null)
  const [target, setTarget] = useState<'e1' | 'e2'>('e1')
  const [looks, setLooks] = useState<Record<Who, PortraitState>>({ hero: 'idle', e1: 'idle', e2: 'idle' })
  const [amb, setAmb] = useState<AmbienceName | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  /** Lieu en fond de la table factice ; `entry` le remonte (nouvelle arrivée). */
  const backdrop = useRef<PlaceBackdropHandle>(null)
  const [place, setPlace] = useState<ArtKey>('foret')
  const [entry, setEntry] = useState(0)

  useEffect(() => {
    setShakeTarget(arena.current)
    const pending = timers.current
    return () => {
      setShakeTarget(null)
      pending.forEach(clearTimeout)
      setAmbience(null)
    }
  }, [])

  const look = useCallback((who: Who, state: PortraitState, ms: number) => {
    setLooks((l) => ({ ...l, [who]: state }))
    timers.current.push(setTimeout(() => setLooks((l) => ({ ...l, [who]: 'idle' })), ms))
  }, [])

  const sfx = (...names: SfxName[]) => {
    unlockAudio()
    names.forEach((n) => playSfx(n))
  }
  const at = (who: Who) => centerOf(refs[who])

  const hit = (who: Who, element: Element, o: { amount?: number; blocked?: number; crit?: boolean; dodged?: boolean; kind?: 'attack' | 'status' } = {}) => {
    const h = { element, amount: o.amount ?? 7, blocked: o.blocked ?? 0, crit: o.crit ?? false, dodged: o.dodged ?? false, kind: o.kind ?? 'attack' }
    fx.impact(at(who), h)
    if (h.dodged) sfx('dodge')
    else if (h.amount === 0) sfx('block')
    else sfx(...(h.crit ? (['crit'] as SfxName[]) : HIT_SFX[element]))
    if (!h.dodged && h.amount > 0) look(who, 'hit', 380)
    if (h.crit) fx.shake('light')
  }

  const shoot = async (element: Element) => {
    sfx('play')
    await fx.projectile(at('hero'), at(target), element)
    hit(target, element)
  }

  const flurry = async () => {
    sfx('play')
    await fx.projectile(at('hero'), at(target), 'physique')
    for (let i = 0; i < 3; i++) {
      hit(target, 'physique', { amount: 4, blocked: i === 0 ? 2 : 0 })
      await wait(130 / speed)
    }
  }

  const enemyTurn = async () => {
    sfx('enemyTurn')
    await wait(220 / speed)
    await fx.projectile(at(target), at('hero'), 'poison')
    fx.impact(at('hero'), { element: 'physique', amount: 12, blocked: 4, crit: false, dodged: false, kind: 'attack' })
    fx.status(at('hero'), 'poison', 3)
    sfx('hitHeavy', 'poison')
    look('hero', 'hit', 420)
    fx.shake('heavy')
    fx.flash('hit')
  }

  const avalanche = () => {
    for (let i = 0; i < 12; i++) {
      const who: Who = i % 2 ? 'e1' : 'e2'
      const p = at(who)
      fx.impact({ x: p.x + (Math.random() - 0.5) * 80, y: p.y + (Math.random() - 0.5) * 80 }, { element: ELEMENTS[i % ELEMENTS.length], amount: 3 + i, blocked: 0, crit: i % 4 === 0, dodged: false, kind: 'attack' })
    }
    sfx('hitHeavy', 'fire', 'shock')
    fx.shake('heavy')
  }

  /** Réaction du lieu, depuis un combattant (ou le centre du lieu). */
  const react = (imp: BackdropImpulse, who?: Who) => backdrop.current?.impulse(imp, who ? at(who) : null)

  const heroHit = (amount: number) => {
    fx.impact(at('hero'), { element: 'physique', amount, blocked: 0, crit: false, dodged: false, kind: 'attack' })
    sfx(amount >= 15 ? 'hitHeavy' : 'hit')
    look('hero', 'hit', 380)
    fx.shake(amount >= 15 ? 'heavy' : 'light')
    react({ kind: 'hurt', power: Math.min(1, amount / 18) })
  }

  const fighter = (who: Who) => {
    const f = FIGHTERS[who]
    const enemy = who !== 'hero'
    const state: PortraitState = looks[who] !== 'idle' ? looks[who] : enemy && target === who ? 'targeted' : enemy ? 'targetable' : 'idle'
    return (
      <Portrait
        ref={refs[who]}
        name={f.name}
        art={f.art}
        palette={f.palette}
        state={state}
        bottom={<Vitals hp={f.hp} maxHp={f.maxHp} block={0} statuses={{}} />}
        onClick={enemy ? () => setTarget(who) : undefined}
      />
    )
  }

  return (
    <div className={styles.page}>
      <div ref={arena} className={styles.arena} style={ARENA_SCALE}>
        <PlaceBackdrop key={`${place}-${entry}`} ref={backdrop} art={place} reduced={reduced} speed={speed} />
        <div className={styles.enemies}>
          {fighter('e1')}
          {fighter('e2')}
        </div>
        <div className={styles.heroes}>{fighter('hero')}</div>
      </div>

      <div className={styles.controls}>
        <header className={styles.header}>
          <h1 className={styles.title} style={{ filter: `url(#${UI_STAMP})` }}>
            Effets
          </h1>
          <div className={styles.row} role="group" aria-label="Réglages">
            <Button size="sm" variant={reduced ? 'primary' : 'ghost'} icon="animations" aria-pressed={reduced} onClick={() => onReduced(!reduced)}>
              Réduites
            </Button>
            {([1, 1.5, 2] as const).map((s) => (
              <Button key={s} size="sm" variant={s === speed ? 'primary' : 'ghost'} aria-pressed={s === speed} onClick={() => onSpeed(s)}>
                ×{s}
              </Button>
            ))}
            <Button
              size="sm"
              variant="ghost"
              icon={sound ? 'son-on' : 'son-off'}
              aria-label="Son"
              aria-pressed={sound}
              onClick={() => {
                unlockAudio()
                onSound(!sound)
              }}
            />
          </div>
        </header>

        <Group title="Lieu en fond">
          {Object.values(PLACES).map((p) => (
            <Button
              key={p.id}
              size="sm"
              variant={p.art === place ? 'primary' : 'ghost'}
              aria-pressed={p.art === place}
              onClick={() => {
                setPlace(p.art)
                setEntry((n) => n + 1)
              }}
            >
              {p.name}
            </Button>
          ))}
        </Group>

        <Group title="Réactions du lieu">
          <Button size="sm" variant="ghost" onClick={() => setEntry((n) => n + 1)}>
            Arrivée
          </Button>
          {ELEMENTS.map((el) => (
            <Button
              key={el}
              size="sm"
              variant="ghost"
              icon={`element-${el}`}
              aria-label={`Ennemi touché : ${ELEMENT_LABELS[el]}`}
              onClick={() => {
                hit(target, el)
                react({ kind: 'hit', uid: target, element: el, power: 0.4 }, target)
              }}
            />
          ))}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              hit(target, 'physique', { amount: 16, crit: true })
              react({ kind: 'hit', uid: target, element: 'physique', power: 1 }, target)
            }}
          >
            Coup double
          </Button>
          <Button size="sm" variant="ghost" onClick={() => heroHit(6)}>
            Héros touché
          </Button>
          <Button size="sm" variant="ghost" onClick={() => heroHit(18)}>
            Gros coup reçu
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              fx.burst(at(target), 'death')
              sfx('death')
              look(target, 'dead', 900)
              react({ kind: 'kill', uid: target }, target)
            }}
          >
            Mort
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              fx.burst(at(target), 'summon')
              sfx('select')
              react({ kind: 'summon', uid: target }, target)
            }}
          >
            Invocation
          </Button>
          <Button size="sm" variant="ghost" onClick={() => react({ kind: 'flare' })}>
            Effet du lieu
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              react({ kind: 'bolt', power: 0.45 })
              window.setTimeout(() => sfx('thunder'), 900)
            }}
          >
            Éclair (accueil)
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              fx.flash('hit')
              fx.shake('heavy')
              sfx('hitHeavy')
              react({ kind: 'rage' })
            }}
          >
            Rage du boss
          </Button>
          <Button size="sm" variant="ghost" onClick={() => backdrop.current?.leave('won')}>
            Départ gagné
          </Button>
          <Button size="sm" variant="ghost" onClick={() => backdrop.current?.leave('lost')}>
            Départ perdu
          </Button>
        </Group>

        <Group title="Projectile puis impact">
          {ELEMENTS.map((el) => (
            <Button key={el} size="sm" variant="ghost" icon={`element-${el}`} onClick={() => void shoot(el)}>
              {ELEMENT_LABELS[el]}
            </Button>
          ))}
        </Group>

        <Group title="Impact seul">
          {ELEMENTS.map((el) => (
            <Button key={el} size="sm" variant="ghost" icon={`element-${el}`} onClick={() => hit(target, el)}>
              {ELEMENT_LABELS[el]}
            </Button>
          ))}
        </Group>

        <Group title="Variantes">
          <Button size="sm" variant="ghost" onClick={() => hit(target, 'physique', { amount: 16, crit: true })}>
            Coup double
          </Button>
          <Button size="sm" variant="ghost" onClick={() => hit(target, 'feu', { amount: 18, crit: true })}>
            Coup double feu
          </Button>
          <Button size="sm" variant="ghost" onClick={() => hit(target, 'physique', { amount: 3, blocked: 5 })}>
            Armure entamée
          </Button>
          <Button size="sm" variant="ghost" onClick={() => hit(target, 'physique', { amount: 0, blocked: 6 })}>
            Tout absorbé
          </Button>
          <Button size="sm" variant="ghost" onClick={() => hit(target, 'physique', { dodged: true })}>
            Esquive
          </Button>
          <Button size="sm" variant="ghost" onClick={() => hit(target, 'poison', { amount: 4, kind: 'status' })}>
            Poison (tic)
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void flurry()}>
            3 × 4
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void enemyTurn()}>
            Tour ennemi
          </Button>
          <Button size="sm" variant="danger" onClick={avalanche}>
            Avalanche
          </Button>
        </Group>

        <Group title="Gerbes">
          {BURSTS.map((b) => (
            <Button
              key={b.kind}
              size="sm"
              variant="ghost"
              onClick={() => {
                const who = b.on === 'hero' ? 'hero' : target
                fx.burst(at(who), b.kind)
                sfx(b.sfx)
                if (b.kind === 'death') look(who, 'dead', 900)
              }}
            >
              {b.label}
            </Button>
          ))}
          {ELEMENTS.map((el) => (
            <Button key={el} size="sm" variant="ghost" icon={`element-${el}`} aria-label={`Gerbe ${ELEMENT_LABELS[el]}`} onClick={() => fx.burst(at(target), el)} />
          ))}
        </Group>

        <Group title="Chiffres">
          {NUMBERS.map((n) => (
            <Button
              key={n.tone}
              size="sm"
              variant="ghost"
              onClick={() => {
                fx.number(at(n.on === 'hero' ? 'hero' : target), n.text, n.tone)
                if (n.sfx) sfx(n.sfx)
              }}
            >
              {n.label}
            </Button>
          ))}
        </Group>

        <Group title="Altérations">
          {STATUS_IDS.map((s: StatusId) => (
            <Button
              key={s}
              size="sm"
              variant="ghost"
              icon={`status-${s}`}
              aria-label={`${KEYWORDS[s].name} +2`}
              onClick={() => {
                fx.status(at(target), s, 2)
                sfx('status')
              }}
            />
          ))}
          <Button size="sm" variant="ghost" onClick={() => fx.status(at(target), 'poison', -1)}>
            <Icon name="status-poison" /> −1
          </Button>
        </Group>

        <Group title="Scène">
          <Button size="sm" variant="ghost" onClick={() => fx.shake('light')}>
            Secousse
          </Button>
          <Button size="sm" variant="ghost" onClick={() => fx.shake('heavy')}>
            Grosse secousse
          </Button>
          <Button size="sm" variant="ghost" onClick={() => fx.flash('hit')}>
            Voile coup
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              fx.flash('heal')
              sfx('heal')
            }}
          >
            Voile soin
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              fx.flash('level')
              sfx('levelUp')
            }}
          >
            Voile niveau
          </Button>
        </Group>

        <Group title="Sons">
          {SFX_NAMES.map((n) => (
            <Button key={n} size="sm" variant="ghost" onClick={() => sfx(n)} onPointerEnter={n === 'hover' ? () => playSfx('hover') : undefined}>
              {SFX_LABELS[n]}
            </Button>
          ))}
        </Group>

        <Group title="Ambiances">
          {[...AMBIENCE_NAMES, null].map((a) => (
            <Button
              key={a ?? 'aucune'}
              size="sm"
              variant={a === amb ? 'primary' : 'ghost'}
              aria-pressed={a === amb}
              onClick={() => {
                unlockAudio()
                setAmb(a)
                setAmbience(a)
              }}
            >
              {a ?? 'silence'}
            </Button>
          ))}
        </Group>
      </div>
    </div>
  )
}

export default function FxPreview() {
  const [reduced, setReduced] = useState(isReducedMotion)
  const [speed, setSpeed] = useState<Speed>(1)
  const [sound, setSound] = useState(true)

  useEffect(() => {
    setSoundEnabled(sound)
  }, [sound])

  return (
    <FxProvider reduced={reduced} speed={speed}>
      <Table>
        <InkDefs />
        <Board speed={speed} onSpeed={setSpeed} reduced={reduced} onReduced={setReduced} sound={sound} onSound={setSound} />
      </Table>
    </FxProvider>
  )
}
