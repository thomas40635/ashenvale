// Carte d'acte : une feuille de parchemin que le héros lève devant ses yeux, dans la brume qui s'est installée sur le
// lieu qu'il quitte (mist/mistState.ts). Nœuds de bas en haut, chemins à l'encre, décor griffonné, rose des vents ; le
// boss, étape finale, dans un médaillon cerclé de rouge. Au choix : la route vers la destination se trace à l'encre
// rouge, un cercle la marque, la feuille se baisse ; la brume se dissipe alors sur le lieu suivant (App.tsx), qui arrive
// en marchant. La carte est rendue devant la brume (portail vers OverMistContext).
import { motion } from 'motion/react'
import type { TargetAndTransition, Transition } from 'motion/react'
import { useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getContent } from '../../../game/content'
import { availableNodes } from '../../../game/run'
import type { ActDef, MapNode, RunAction, RunState } from '../../../game/types'
import { Illustration } from '../../art'
import { BrandEye } from '../../art/BrandEye'
import { playSfx } from '../../audio/sfx'
import { TipBody, Tooltip } from '../../components/Tooltip'
import { cx } from '../../components/util'
import { parseDuration } from '../../fx/tokens'
import { OverMistContext } from '../../mist/overMist'
import { MIST_MS, mistDuration, mistIn, mistWalk } from '../../mist/mistState'
import { Icon } from '../../icons/Icon'
import { roman } from '../../scene'
import { STAGE } from '../../stage'
import { SafeArea } from '../../Stage.tsx'
import { focusEntry } from '../shared/focus'
import { isReducedMotion } from '../shared/motion'
import { RunHud } from '../shared/RunHud'
import { Stamp } from '../shared/Stamp'
import { MAP_PIP, layoutNodes, mapEdges, nodeState } from './mapLayout'
import type { NodeState, Point } from './mapLayout'
import { bossOf, describeNode } from './mapLook'
import { COMPASS_R, MAP_TIMING, SHEET, compassSpot, inkCircle, mapScenery, mapTiming, paperOutline, sheetFolds, textSeed } from './mapSheet'
import type { Fold, MapTiming, Obstacle, Scenery } from './mapSheet'
import styles from './MapScreen.module.css'

export interface MapScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
  /** Vitesse des animations (réglage) : celle de la feuille et de la route. */
  speed?: number
}

/** Durées lues dans les jetons (--map-raise-delay, --map-raise, --map-mark, --map-lower). */
function readTiming(): MapTiming {
  if (typeof document === 'undefined') return MAP_TIMING
  const style = getComputedStyle(document.documentElement)
  const ms = (name: string, fallback: number) => parseDuration(style.getPropertyValue(name)) ?? fallback
  return {
    raiseDelay: ms('--map-raise-delay', MAP_TIMING.raiseDelay),
    raise: ms('--map-raise', MAP_TIMING.raise),
    mark: ms('--map-mark', MAP_TIMING.mark),
    lower: ms('--map-lower', MAP_TIMING.lower),
  }
}

/** Feuille hors de vue, sous le bord de l'écran, penchée vers l'avant : elle est encore dans les mains, baissée. */
const DOWN: TargetAndTransition = { y: '125%', rotateX: 42, rotate: -6, scale: 0.9 }

/** Levée : elle monte, se redresse face aux yeux, dépasse à peine et se pose (deux temps). */
function raised(t: MapTiming): TargetAndTransition {
  return {
    y: ['125%', '-1.4%', '0%'],
    rotateX: [42, -3, 0],
    rotate: [-6, 0.2, -0.6],
    scale: [0.9, 1.008, 1],
    transition: {
      duration: t.raise / 1000,
      delay: t.raiseDelay / 1000,
      times: [0, 0.72, 1],
      ease: [
        [0.16, 0.84, 0.3, 1],
        [0.45, 0, 0.35, 1],
      ],
    },
  }
}

/** Baissée : un léger temps d'élan vers le haut, puis elle redescend sous l'écran en basculant. */
function lowered(t: MapTiming): TargetAndTransition {
  return {
    y: ['0%', '-1.2%', '125%'],
    rotateX: [0, -2, 34],
    rotate: [-0.6, -0.8, 4],
    scale: [1, 1.005, 0.92],
    transition: {
      duration: t.lower / 1000,
      times: [0, 0.16, 1],
      ease: [
        [0.3, 0, 0.4, 1],
        [0.55, 0, 0.8, 0.3],
      ],
    },
  }
}

/** Position courante : l'œil de la marque, sans rayons à cette taille. */
function EyeMark() {
  return (
    <svg viewBox="-20 -9 40 18" className={styles.eyeMark} aria-hidden="true" focusable="false">
      <BrandEye x={0} y={0} w={19} />
    </svg>
  )
}

function NodePip({
  node,
  act,
  state,
  onSelect,
}: {
  node: MapNode
  act: ActDef['id']
  state: NodeState
  onSelect: (id: string) => void
}) {
  const info = describeNode(node, act)
  const label = `${info.title}${info.body ? ` : ${info.body}` : ''}${state === 'current' ? ' (vous êtes ici)' : ''}`
  const tip = <TipBody title={info.title}>{info.body}</TipBody>
  const available = state === 'available'
  const select = () => onSelect(node.id)

  // Boss, étape finale de l'acte : un médaillon rond, son illustration cerclée d'un anneau rouge et d'une couronne de
  // rayons d'encre (le soleil rouge de la marque).
  if (node.kind === 'boss') {
    const boss = bossOf(node)
    const face = boss ? (
      <Illustration art={boss.art} tone={boss.palette} className={styles.bossArt} />
    ) : (
      <Icon name="node-boss" className={styles.icon} />
    )
    return (
      <Tooltip content={tip} placement="bottom">
        <span className={cx(styles.bossWrap, styles[state])} data-palette={boss?.palette ?? 'sombre'}>
          <span className={styles.bossRays} aria-hidden="true" />
          {available ? (
            <button type="button" className={styles.boss} aria-label={label} onClick={select}>
              {face}
            </button>
          ) : (
            <span className={styles.boss} role="img" aria-label={label}>
              {face}
            </span>
          )}
          {state === 'current' ? <EyeMark /> : null}
        </span>
      </Tooltip>
    )
  }

  const icon = state === 'current' ? <EyeMark /> : <Icon name={`node-${node.kind}`} className={styles.icon} />
  return (
    <Tooltip content={tip}>
      {available ? (
        <button type="button" className={cx(styles.pip, styles[node.kind], styles.available)} aria-label={label} onClick={select}>
          {icon}
        </button>
      ) : (
        <span className={cx(styles.pip, styles[node.kind], styles[state])} role="img" aria-label={label}>
          {icon}
        </span>
      )}
    </Tooltip>
  )
}

/** Un dessin du décor, à l'encre pâle (environ 32 px de large à l'échelle 1, posé sur sa ligne de sol). */
function SceneryGlyph({ s }: { s: Scenery }) {
  const k = s.size
  const transform = `translate(${s.x} ${s.y}) scale(${s.flip ? -k : k} ${k})`
  switch (s.kind) {
    case 'mont':
      return (
        <g transform={transform}>
          <path d="M-17 9 L-5 -11 L2 0 L7 -5 L17 9" />
          <path d="M-2 -6 L-4 5 M1 -1 L-1 6 M9 -2 L8 6" className={styles.hatch} />
        </g>
      )
    case 'arbres':
      return (
        <g transform={transform}>
          <path d="M-9 0 V8 M0 -1 V8 M9 0 V8" />
          <circle cx={-9} cy={-5} r={4.6} className={styles.fill} />
          <circle cx={0} cy={-7} r={5.8} className={styles.fill} />
          <circle cx={9} cy={-5} r={4.9} className={styles.fill} />
        </g>
      )
    case 'herbe':
      return (
        <g transform={transform}>
          <path d="M-8 6 Q-7 0 -10 -3 M-3 6 Q-3 -1 -1 -6 M2 6 Q3 0 6 -3 M7 6 Q7 2 10 0" />
        </g>
      )
    case 'roseaux':
      return (
        <g transform={transform}>
          <path d="M-16 7 q4 -3 8 0 t8 0 t8 0 t8 0 M-10 11 q2.5 -2 5 0 t5 0 t5 0 t5 0" />
          <path d="M-4 5 L-6 -9 M0 5 L1 -12 M5 5 L7 -7" />
          <ellipse cx={0.8} cy={-9} rx={1.7} ry={3.4} className={styles.fill} />
        </g>
      )
    case 'tombe':
      return (
        <g transform={transform}>
          <path d="M0 -12 V5 M-5 -6.5 H5 M-12 8 Q0 1 12 8" />
        </g>
      )
    case 'rocher':
      return (
        <g transform={transform}>
          <path d="M-12 8 L-8 -1 L-1 -7 L6 -3 L12 8 Z M-1 -7 L1 1 L-2 8" />
        </g>
      )
  }
}

/** Rose des vents : deux cercles gradués, quatre grandes pointes et quatre petites, le nord à l'encre rouge. */
function Compass({ at }: { at: Point }) {
  const R = COMPASS_R
  const ticks = Array.from({ length: 32 }, (_, i) => i * (360 / 32))
  const point = (len: number, w: number, angle: number, north = false) => (
    <g key={`${len}-${angle}`} transform={`rotate(${angle})`}>
      <path d={`M0 ${-len} L${-w} ${-w} L0 0 Z`} className={north ? styles.compassNorth : styles.compassInk} />
      <path d={`M0 ${-len} L${w} ${-w} L0 0 Z`} className={north ? styles.compassNorth : styles.compassHollow} />
    </g>
  )
  return (
    <g transform={`translate(${at.x} ${at.y})`} className={styles.compass}>
      <circle r={R} className={styles.compassRing} />
      <circle r={R - 7} className={styles.compassRing} />
      {ticks.map((a) => (
        <path key={a} d={`M0 ${-R} V${-(R - (a % 90 === 0 ? 7 : 3.5))}`} transform={`rotate(${a})`} className={styles.compassTick} />
      ))}
      {[45, 135, 225, 315].map((a) => point(R * 0.52, 3.4, a))}
      {[90, 180, 270].map((a) => point(R - 9, 5.2, a))}
      {point(R - 9, 5.2, 0, true)}
      <circle r={2.4} className={styles.compassInk} />
      <text y={-R - 6} className={styles.compassN}>
        N
      </text>
    </g>
  )
}

/** La feuille : papier usé au bord déchiré, taches, trame aux bords, plis, puis le décor et la rose des vents. */
function MapPaper({ outline, folds, scenery, compass }: { outline: string; folds: Fold[]; scenery: Scenery[]; compass: Point | null }) {
  const uid = useId().replace(/:/g, '')
  const id = (name: string) => `${uid}-${name}`
  const url = (name: string) => `url(#${id(name)})`
  const { left, top, width, height } = SHEET
  return (
    <svg
      className={styles.paper}
      viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
      width={STAGE.width}
      height={STAGE.height}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Fibre du bord déchiré : le contour (mapSheet.ts) donne l'usure, le filtre l'effrange. */}
        <filter id={id('fiber')} x="-3%" y="-3%" width="106%" height="106%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves={3} seed={7} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={7} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* Taches larges du papier vieilli */}
        <filter id={id('stain')} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves={3} seed={19} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.4 0 0 0 -0.95" result="a" />
          <feComposite in="SourceGraphic" in2="a" operator="in" />
        </filter>
        {/* Grain fin : des piqûres d'encre éparses */}
        <filter id={id('grain')} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves={2} seed={4} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  5 0 0 0 -3.1" result="a" />
          <feComposite in="SourceGraphic" in2="a" operator="in" />
        </filter>
        <clipPath id={id('clip')}>
          <path d={outline} />
        </clipPath>
        <radialGradient id={id('edge')} cx="50%" cy="50%" r="72%">
          <stop offset="0.6" className={styles.stopClear} />
          <stop offset="1" className={styles.stopEdge} />
        </radialGradient>
        <radialGradient id={id('fadeMask')} cx="50%" cy="50%" r="72%">
          <stop offset="0.66" className={styles.stopOff} />
          <stop offset="1" className={styles.stopOn} />
        </radialGradient>
        <mask id={id('rim')} maskUnits="userSpaceOnUse" x={left} y={top} width={width} height={height}>
          <rect x={left} y={top} width={width} height={height} fill={url('fadeMask')} />
        </mask>
        <pattern id={id('dots')} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
          <circle cx="3" cy="3" r="1.15" className={styles.dot} />
        </pattern>
        {/* Plis : une ombre d'un côté, un reflet de l'autre */}
        <linearGradient id={id('foldX')} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" className={styles.stopClear} />
          <stop offset="0.62" className={styles.stopShade} />
          <stop offset="0.66" className={styles.stopLight} />
          <stop offset="1" className={styles.stopClearLight} />
        </linearGradient>
        <linearGradient id={id('foldY')} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" className={styles.stopClear} />
          <stop offset="0.62" className={styles.stopShade} />
          <stop offset="0.66" className={styles.stopLight} />
          <stop offset="1" className={styles.stopClearLight} />
        </linearGradient>
      </defs>

      <g className={styles.sheetShadow}>
        <path d={outline} className={styles.paperFill} filter={url('fiber')} />
      </g>
      <g clipPath={url('clip')}>
        <rect x={left} y={top} width={width} height={height} className={styles.stainFill} filter={url('stain')} />
        <rect x={left} y={top} width={width} height={height} fill={url('edge')} />
        <rect x={left} y={top} width={width} height={height} fill={url('dots')} mask={url('rim')} className={styles.rimDots} />
        <rect x={left} y={top} width={width} height={height} className={styles.grainFill} filter={url('grain')} />
        {folds.map((f) =>
          f.axis === 'x' ? (
            <g key={`x${f.at}`}>
              <rect x={f.at - 30} y={top} width={46} height={height} fill={url('foldX')} />
              <line x1={f.at} x2={f.at} y1={top} y2={top + height} className={styles.crease} />
            </g>
          ) : (
            <g key={`y${f.at}`}>
              <rect x={left} y={f.at - 30} width={width} height={46} fill={url('foldY')} />
              <line x1={left} x2={left + width} y1={f.at} y2={f.at} className={styles.crease} />
            </g>
          ),
        )}
        <g className={styles.scenery}>
          {scenery.map((s, i) => (
            <SceneryGlyph key={i} s={s} />
          ))}
        </g>
        {compass ? <Compass at={compass} /> : null}
      </g>
    </svg>
  )
}

export function MapScreen({ run, dispatch, speed = 1 }: MapScreenProps) {
  const inkId = useId().replace(/:/g, '')
  const root = useRef<HTMLDivElement>(null)
  const overMist = useContext(OverMistContext)
  const act = getContent().acts.find((a) => a.id === run.act)
  const available = useMemo(() => new Set(availableNodes(run)), [run])
  const spots = useMemo(() => layoutNodes(run.map), [run.map])
  const edges = useMemo(() => mapEdges(run, spots, available), [run, spots, available])
  const reduced = isReducedMotion()
  const timing = useMemo(() => mapTiming(readTiming(), speed, reduced), [speed, reduced])

  // La feuille de cette carte : même carte, même papier, même décor.
  const sheet = useMemo(() => {
    const seed = textSeed(run.map.nodes.map((n) => n.id).join('|') + run.act)
    const obstacles: Obstacle[] = run.map.nodes.flatMap((n) => {
      const s = spots.get(n.id)
      return s ? [{ x: s.x, y: s.y, kind: n.kind }] : []
    })
    const paths = run.map.nodes.flatMap((n) => {
      const a = spots.get(n.id)
      return a ? n.next.flatMap((to) => (spots.get(to) ? [[a, spots.get(to)] as [Point, Point]] : [])) : []
    })
    const compass = compassSpot(obstacles, paths)
    return {
      outline: paperOutline(SHEET, seed),
      folds: sheetFolds(SHEET),
      compass,
      scenery: mapScenery(obstacles, paths, run.act, seed, compass),
    }
  }, [run.map, run.act, spots])

  const [chosen, setChosen] = useState<string | null>(null)
  const [lowering, setLowering] = useState(false)
  const busy = useRef(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  /** Délai de la levée à l'arrivée sur la carte (la vitesse ne change pas pendant qu'elle monte). */
  const raiseDelay = useRef(timing.raiseDelay)
  const speedAtMount = useRef(speed)
  useEffect(() => {
    focusEntry(root.current?.querySelector<HTMLElement>('[data-open] button, [data-open] [role="button"]'))
    // La brume s'installe (elle est déjà là au départ d'une rencontre) ; la carte se lève devant elle.
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--mist-in')
    mistIn(mistDuration(parseDuration(raw) ?? MIST_MS.in, speedAtMount.current, isReducedMotion()))
    // Le froissement de la feuille qu'on déplie, quand elle monte.
    const t = window.setTimeout(() => playSfx('mapRaise'), raiseDelay.current)
    return () => window.clearTimeout(t)
  }, [])

  /** Destination choisie : on la marque à l'encre, on baisse la carte, on avance ; un seul choix par carte. */
  const select = (nodeId: string) => {
    if (busy.current) return
    busy.current = true
    if (reduced) {
      playSfx('select')
      dispatch({ type: 'selectNode', nodeId })
      return
    }
    setChosen(nodeId)
    playSfx('mapMark')
    later(timing.mark, () => {
      setLowering(true)
      playSfx('mapLower')
      // On repart : la brume défile pendant que la carte se baisse, puis se dissipe sur le lieu suivant.
      mistWalk(timing.lower)
    })
    later(timing.mark + timing.lower, () => dispatch({ type: 'selectNode', nodeId }))
  }

  const chosenSpot = chosen ? spots.get(chosen) : undefined
  const chosenKind = chosen ? run.map.nodes.find((n) => n.id === chosen)?.kind : undefined
  const trail = chosen ? edges.find((e) => e.from === run.nodeId && e.to === chosen) : undefined
  const markR = chosenKind === 'boss' ? 74 : (chosenKind === 'elite' ? MAP_PIP.elite : MAP_PIP.normal) / 2 + 12
  const drawTrail: Transition = { duration: (timing.mark * 0.5) / 1000, ease: [0.4, 0, 0.3, 1] }
  const drawCircle: Transition = { duration: (timing.mark * 0.55) / 1000, delay: (timing.mark * (trail ? 0.36 : 0)) / 1000, ease: [0.3, 0, 0.3, 1] }
  // Titre d'acte et HUD : ils s'effacent avec la carte qu'on baisse.
  const chrome = { opacity: lowering ? 0 : 1 }
  const chromeT: Transition = { duration: (timing.lower * 0.6) / 1000 }

  const screen = (
    <div ref={root} className={styles.screen}>
      <motion.header className={styles.act} animate={chrome} transition={chromeT}>
        <Stamp size="md" className={styles.actTitle}>
          {`Acte ${roman(run.act)}`}
        </Stamp>
        {act ? <p className={styles.actName}>{act.name}</p> : null}
      </motion.header>

      {/* Feuille, traits et nœuds en coordonnées 1600 × 900 (mapLayout.ts, mapSheet.ts) : dans la zone sûre. */}
      <SafeArea className={styles.lift}>
        <motion.div
          className={styles.sheet}
          initial={reduced ? false : DOWN}
          animate={lowering ? lowered(timing) : reduced ? { y: '0%', rotateX: 0, rotate: -0.6, scale: 1 } : raised(timing)}
          inert={chosen !== null || undefined}
        >
          <div className={styles.fit}>
            <div className={styles.sway}>
              <MapPaper outline={sheet.outline} folds={sheet.folds} scenery={sheet.scenery} compass={sheet.compass} />

              <svg
                className={styles.edges}
                viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
                width={STAGE.width}
                height={STAGE.height}
                aria-hidden="true"
                focusable="false"
              >
                <defs>
                  {/* Encre imprimée : le chemin (mapLayout.ts, trailPath) garde son tracé, seul le trait s'abîme. Bord
                      rugueux (bruit fin, déplacement sous le pixel) et aplat mangé par endroits (le même bruit sert de
                      masque). */}
                  <filter id={inkId} x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
                    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves={2} seed={11} result="grain" />
                    <feDisplacementMap in="SourceGraphic" in2="grain" scale={1.4} xChannelSelector="R" yChannelSelector="G" result="rough" />
                    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 -4 0 3.4" result="ink" />
                    <feComposite in="rough" in2="ink" operator="in" />
                  </filter>
                </defs>
                <g filter={`url(#${inkId})`}>
                  {edges.map((e) => (
                    <path
                      key={`${e.from}>${e.to}`}
                      d={e.d}
                      className={cx(styles.edge, styles[`edge-${e.state}`])}
                      data-from={e.from}
                      data-to={e.to}
                    />
                  ))}
                  {trail ? (
                    <motion.path d={trail.d} className={styles.trail} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={drawTrail} />
                  ) : null}
                </g>
              </svg>

              {run.map.nodes.map((node) => {
                const spot = spots.get(node.id)
                if (!spot) return null
                const state = nodeState(run, node, available)
                return (
                  <div
                    key={node.id}
                    className={cx(styles.node, node.kind === 'boss' && styles.bossNode, node.id === chosen && styles.chosen)}
                    style={{ left: spot.x, top: spot.y }}
                    data-node={node.id}
                    data-open={state === 'available' || undefined}
                  >
                    <NodePip node={node} act={run.act} state={state} onSelect={select} />
                  </div>
                )
              })}

              {/* La destination entourée d'un coup de plume rouge, par-dessus son nœud. */}
              {chosenSpot ? (
                <svg
                  className={styles.marks}
                  viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
                  width={STAGE.width}
                  height={STAGE.height}
                  aria-hidden="true"
                  focusable="false"
                >
                  <g filter={`url(#${inkId})`}>
                    <motion.path
                      d={inkCircle(chosenSpot, markR, textSeed(chosen ?? ''))}
                      className={styles.circle}
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={drawCircle}
                    />
                  </g>
                </svg>
              ) : null}
            </div>
          </div>
        </motion.div>
      </SafeArea>

      <motion.div className={styles.hud} animate={chrome} transition={chromeT}>
        <RunHud run={run} />
      </motion.div>
    </div>
  )
  // Devant la brume quand l'application l'a ; sur place sinon (planche des écrans, rendu sans navigateur).
  return overMist ? createPortal(screen, overMist) : screen
}
