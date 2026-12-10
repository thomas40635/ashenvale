// Arbre de compétences, ouvert par-dessus l'écran courant (docs/CONCEPTION-ASHENVALE.md §4.9) : une colonne par
// branche, rang 1 en bas, lecture vers le haut comme la carte de l'acte ; un jeton rond par nœud, relié au rang du
// dessous. En haut : entre deux runs, les héros dont on veut voir les versions (à gauche), le titre (au centre),
// « Réinitialiser » (hors combat) et la croix (à droite). En bas, sur une ligne : les points à dépenser au centre, les
// onglets des pages de l'arbre à droite (la page 1 seule ouverte ; les suivantes se débloquent par les points dépensés
// dans la précédente, affichage seulement pour l'instant). Rien d'autre à l'écran : nom, texte, coût et état sont dans
// l'infobulle du jeton.
import { animate, motion } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FocusEvent, KeyboardEvent, ReactNode } from 'react'
import { getContent } from '../../../game/content'
import { treeView } from '../../../game/run'
import type { TreeEditRefusal, TreeNodeView } from '../../../game/run'
import type { HeroId, Profile, TextLine } from '../../../game/types'
import { Illustration } from '../../art'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { CardText } from '../../components/CardText'
import { powerCostText, powerDelayText } from '../../components/powerLook'
import { TipBody, TipBubble, Tooltip } from '../../components/Tooltip'
import { tipDelay } from '../../components/tipLayer'
import { cx, isReducedMotion } from '../../components/util'
import { Icon } from '../../icons/Icon'
import { trapTab, useEscape } from '../../overlays/escape'
import { SafeArea } from '../../Stage.tsx'
import { STAGE } from '../../stage'
import { focusEntry, usedKeyboard } from '../shared/focus'
import { tokenS } from '../shared/motion'
import { Stamp } from '../shared/Stamp'
import { TreeNodeToken } from './TreeNodeToken'
import {
  TREE_NODE,
  boughtText,
  branchPalette,
  entryNode,
  keyDirection,
  neighborNode,
  nodeIcon,
  nodeLabel,
  nodePower,
  pageLabel,
  pageStatusText,
  pageUnlockText,
  pointsText,
  resetQuestion,
  treeLayout,
  treePages,
} from './treeLook'
import type { NodePower, TreePageView } from './treeLook'
import styles from './TreeScreen.module.css'

export interface TreeScreenProps {
  profile: Profile
  /** Héros dont l'arbre montre les versions (en run : celui de la run). */
  heroId: HeroId
  /** Faux pendant un combat (run en mémoire ou sauvegardée sur l'écran 'combat') : lecture seule. */
  editable: boolean
  /** En run : l'allocation du profil diffère de celle en vigueur (« Prend effet au prochain combat »). */
  pending?: boolean
  /** Entre deux runs : pastilles des héros pour changer les versions montrées. Absent en run. */
  onHero?: (heroId: HeroId) => void
  /** Achat ou échange ; renvoie le motif d'un refus. */
  onBuy: (nodeId: string) => TreeEditRefusal | null
  /** Oubli de tout l'arbre ; renvoie le motif d'un refus. */
  onReset: () => TreeEditRefusal | null
  onClose: () => void
}

/** Délai d'apparition de l'infobulle d'un jeton au survol, en ms (celui des infobulles). */
const HOVER_DELAY = 120

const READ_ONLY_TEXT = 'Combat en cours : l’arbre se modifie hors combat'

/** « 1 point gagné en tout », « 12 points gagnés en tout ». */
const earnedText = (n: number) => `${pointsText(n)} gagné${n > 1 ? 's' : ''} en tout`
const PENDING_TEXT = 'Prend effet au prochain combat'

/** Mots-clés sans soulignement dans une bulle (elle ne se survole pas). */
function plain(lines: TextLine[]): TextLine[] {
  return lines.map((line) => line.map((p) => (p.tone === 'kw' ? { t: p.t } : p)))
}

/** Pouvoir donné par Éveil, Discipline ou Transcendance : nom, effet, coût et délai, ce qui change en ton 'up'. */
function PowerPart({ power }: { power: NodePower }) {
  return (
    <span className={styles.tipPower}>
      <span className={styles.tipPowerName}>
        <Icon name={power.icon} className={styles.tipPowerIcon} />
        {power.upgraded ? `${power.name}+` : power.name}
      </span>
      <span className={styles.tipPowerText}>
        <CardText lines={plain(power.lines)} focusableKeywords={false} />
      </span>
      <span className={styles.tipPowerFoot}>
        <span className={cx(power.changed.cost && styles.up)}>{powerCostText(power.cost)}</span>
        {' · '}
        <span className={cx(power.changed.cooldown && styles.up)}>{powerDelayText(power.cooldown)}</span>
      </span>
    </span>
  )
}

function NodeTip({ node, power, readOnly }: { node: TreeNodeView; power: NodePower | null; readOnly: boolean }) {
  return (
    <TipBody title={node.name}>
      <span className={styles.tipText}>{node.text}</span>
      {power ? <PowerPart power={power} /> : null}
      <span className={cx(styles.tipStatus, styles[`status-${node.state}`])}>
        {readOnly && node.state !== 'owned' ? READ_ONLY_TEXT : node.status}
      </span>
    </TipBody>
  )
}

/**
 * Oubli : « Réinitialiser », puis une question en une ligne (« Rendre les 23 points ? ») dans un petit panneau sous le
 * bouton, comme « Abandonner ? » : Oui n'est jamais sous le pointeur qui vient d'ouvrir l'arbre ou de demander l'oubli
 * (un triple clic ne rend pas les points). Au clavier, Entrée puis Entrée confirment.
 */
function ResetControl({ spent, onReset }: { spent: number; onReset: () => void }) {
  const [asking, setAsking] = useState(false)
  const yes = useRef<HTMLButtonElement>(null)
  const ask = useRef<HTMLButtonElement>(null)
  const questionId = useId()
  const close = () => {
    setAsking(false)
    // Au clavier, le focus revient sur « Réinitialiser » (la question disparaît avec ses boutons).
    requestAnimationFrame(() => focusEntry(ask.current))
  }
  // Échap referme la question avant l'écran.
  useEscape(close, asking)
  useEffect(() => {
    if (asking) focusEntry(yes.current)
  }, [asking])
  return (
    <span className={styles.reset}>
      <Tooltip content={asking ? null : spent > 0 ? 'Gratuit, tous les points reviennent' : 'Aucun point dépensé'} placement="bottom" passEscape>
        <Button
          ref={ask}
          size="sm"
          variant="ghost"
          icon="reinitialiser"
          aria-disabled={spent === 0 || undefined}
          aria-expanded={asking}
          className={cx(spent === 0 && styles.resetOff)}
          onClick={() => {
            if (asking) close()
            else if (spent > 0) setAsking(true)
          }}
        >
          Réinitialiser
        </Button>
      </Tooltip>
      {asking ? (
        <span className={styles.confirm} role="alertdialog" aria-labelledby={questionId}>
          <span id={questionId} className={styles.question}>
            {resetQuestion(spent)}
          </span>
          <span className={styles.answers}>
            <Button
              ref={yes}
              size="sm"
              variant="danger"
              onClick={() => {
                onReset()
                close()
              }}
            >
              Oui
            </Button>
            <Button size="sm" variant="ghost" onClick={close}>
              Non
            </Button>
          </span>
        </span>
      ) : null}
    </span>
  )
}

/** Entre deux runs : les quatre héros en petites pastilles, celui dont l'arbre montre les versions est cerclé. */
function HeroPicker({ heroId, onHero }: { heroId: HeroId; onHero: (heroId: HeroId) => void }) {
  const heroes = Object.values(getContent().heroes)
  return (
    <span className={styles.heroes} role="group" aria-label="Versions du héros">
      {heroes.map((h) => (
        <Tooltip key={h.id} content={h.name} placement="bottom" passEscape>
          <button
            type="button"
            className={cx(styles.hero, h.id === heroId && styles.heroOn)}
            aria-label={h.name}
            aria-pressed={h.id === heroId}
            onClick={() => {
              if (h.id === heroId) return
              playSfx('click')
              onHero(h.id)
            }}
          >
            <Illustration art={h.art} tone={h.palette} className={styles.heroArt} />
          </button>
        </Tooltip>
      ))}
    </span>
  )
}

/**
 * Onglets des pages de l'arbre, en bas : la page affichée en aplat crème, les pages fermées au trait avec un cadenas ;
 * la prochaine à débloquer porte une fine barre de progression. Un clic sur une page fermée est refusé comme un nœud
 * verrouillé (secousse et ligne lue) ; son infobulle dit ce qui la débloque.
 */
function PageTabs({ pages, current, onRefuse }: { pages: TreePageView[]; current: number; onRefuse: (el: HTMLElement, text: string) => void }) {
  return (
    <nav className={styles.pages} aria-label="Pages de l’arbre">
      {pages.map((page) => {
        const on = page.index === current
        const closed = page.state === 'next' || page.state === 'locked'
        const tab = (
          <button
            type="button"
            className={cx(styles.page, styles[`page-${page.state}`], on && styles.pageOn)}
            aria-label={pageLabel(page)}
            aria-current={on ? 'page' : undefined}
            aria-disabled={on ? undefined : true}
            onClick={(e) => {
              if (!on) onRefuse(e.currentTarget, pageLabel(page))
            }}
          >
            {closed ? <Icon name="cadenas" className={styles.pageLock} /> : null}
            <span className={styles.pageLabel}>{page.label}</span>
            {page.state === 'next' ? (
              <span className={styles.pageBar} aria-hidden="true">
                <span className={styles.pageFill} style={{ transform: `scaleX(${page.unlock ? page.progress / page.unlock : 0})` }} />
              </span>
            ) : null}
          </button>
        )
        if (on) return <span key={page.label}>{tab}</span>
        return (
          <Tooltip
            key={page.label}
            placement="top"
            passEscape
            content={
              <TipBody title={`Page ${page.label}`}>
                {closed ? <span className={styles.tipText}>{pageUnlockText(page)}</span> : null}
                <span className={cx(styles.tipStatus, page.state === 'next' ? styles['status-available'] : styles['status-locked'])}>
                  {pageStatusText(page)}
                </span>
              </TipBody>
            }
          >
            {tab}
          </Tooltip>
        )
      })}
    </nav>
  )
}

export function TreeScreen({ profile, heroId, editable, pending = false, onHero, onBuy, onReset, onClose }: TreeScreenProps) {
  const hero = getContent().heroes[heroId]
  const view = useMemo(() => treeView(profile, heroId), [profile, heroId])
  const layout = useMemo(() => treeLayout(view), [view])
  // Toutes les dépenses sont en page 1 tant que les pages suivantes n'ont pas d'arbre.
  const pages = useMemo(() => treePages([view.spent]), [view.spent])
  const spots = useMemo(() => new Map(layout.spots.map((s) => [s.id, s] as const)), [layout])
  const nodes = useMemo(() => new Map(view.branches.flatMap((b) => b.nodes.map((n) => [n.id, n] as const))), [view])
  const palettes = useMemo(
    () => new Map(view.branches.map((b) => [b.branch, branchPalette(b.branch, hero?.palette ?? 'creme')] as const)),
    [view, hero],
  )
  const [current, setCurrent] = useState<string | null>(() => entryNode(view))
  // Nœud qui prend le focus à l'ouverture (au clavier).
  const entry = useRef(current)
  // Contrôle qui a ouvert l'arbre, lu au premier rendu : l'écran du dessous devient inerte juste après (App.tsx).
  const opener = useRef<Element | null>(typeof document === 'undefined' ? null : document.activeElement)
  const [tip, setTip] = useState<{ id: string; el: HTMLElement } | null>(null)
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null)
  const [said, setSaid] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const timer = useRef<number | undefined>(undefined)
  const tipId = useId()
  const d = tokenS('--t-fast', 120)
  useEscape(onClose)

  // Ouverture : le focus entre dans la fenêtre (sur le premier nœud achetable au clavier) ; fermeture : il revient
  // au contrôle qui l'a ouverte.
  useEffect(() => {
    const back = opener.current
    const first = entry.current ? buttons.current.get(entry.current) : null
    if (usedKeyboard() && first) first.focus({ preventScroll: true })
    else root.current?.focus({ preventScroll: true })
    return () => {
      if (usedKeyboard() && back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true })
    }
  }, [])
  // L'infobulle armée au survol ne s'ouvre plus une fois l'écran fermé.
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const hideTip = () => {
    window.clearTimeout(timer.current)
    setTip(null)
  }

  const refuse = (el: HTMLElement | undefined, text: string) => {
    setSaid(text)
    if (el && !isReducedMotion()) void animate(el, { x: [0, -6, 6, -4, 4, 0] }, { duration: 0.34 })
  }

  const activate = (node: TreeNodeView) => {
    const el = buttons.current.get(node.id)
    setCurrent(node.id)
    if (!editable) return refuse(el, READ_ONLY_TEXT)
    if (node.check === 'owned') return
    if (node.check !== 'ok' && node.check !== 'swap') return refuse(el, node.status)
    const partner = node.pair ? nodes.get(node.pair)?.name : undefined
    const refused = onBuy(node.id)
    if (refused) return refuse(el, refused === 'combat' ? READ_ONLY_TEXT : node.status)
    setSaid(boughtText(node, partner))
    // Un éclat bref et un son ; en animations réduites, seulement le changement d'état.
    if (!isReducedMotion()) {
      setFlash((f) => ({ id: node.id, n: (f?.n ?? 0) + 1 }))
      playSfx('treeBuy')
    }
  }

  const reset = () => {
    const spent = view.spent
    if (onReset()) return
    setSaid(`${pointsText(spent)} rendu${spent > 1 ? 's' : ''}`)
    if (!isReducedMotion()) playSfx('shuffle')
  }

  const onNodeKey = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    const dir = keyDirection(e.key)
    if (!dir) return
    e.preventDefault()
    const next = neighborNode(layout.spots, id, dir)
    if (!next) return
    setCurrent(next)
    buttons.current.get(next)?.focus({ preventScroll: true })
  }

  const onNodeFocus = (e: FocusEvent<HTMLButtonElement>, id: string) => {
    setCurrent(id)
    // Seulement au clavier : un clic ne laisse pas la bulle ouverte une fois le pointeur parti.
    if (e.currentTarget.matches(':focus-visible')) {
      window.clearTimeout(timer.current)
      setTip({ id, el: e.currentTarget })
    }
  }

  const tipNode = tip ? nodes.get(tip.id) : undefined
  const bubble: ReactNode =
    tip && tipNode ? (
      <TipBubble anchor={tip.el} id={tipId}>
        <NodeTip node={tipNode} power={nodePower(tipNode, heroId)} readOnly={!editable} />
      </TipBubble>
    ) : null

  return (
    <motion.div
      ref={root}
      className={styles.screen}
      role="dialog"
      aria-modal="true"
      aria-label={`Arbre de compétences : ${pointsText(view.points)} à dépenser`}
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: d }}
      onKeyDown={(e) => trapTab(e, root.current)}
    >
      <header className={styles.top}>
        {onHero ? (
          <div className={styles.left}>
            <HeroPicker heroId={heroId} onHero={onHero} />
          </div>
        ) : null}
        <Stamp size="md" as="h2" className={styles.title}>
          Arbre
        </Stamp>
        <div className={styles.actions}>
          {editable ? <ResetControl spent={view.spent} onReset={reset} /> : null}
          {/* Même bouton que « Réinitialiser » (au trait, taille sm), rond : les deux ont la même hauteur. */}
          <Button size="sm" variant="ghost" icon="fermer" aria-label="Fermer l’arbre" onClick={onClose} />
        </div>
      </header>

      {/* Colonnes, jetons et traits en coordonnées 1600 × 900 (treeLook.ts) : dans la zone sûre. */}
      <SafeArea className={styles.safe}>
        <svg
          className={styles.lines}
          viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
          width={STAGE.width}
          height={STAGE.height}
          aria-hidden="true"
          focusable="false"
        >
          {layout.lines.map((l) => (
            <path key={l.key} d={l.d} className={cx(styles.line, styles[`line-${l.state}`], styles[`palette-${palettes.get(l.branch)}`])} />
          ))}
        </svg>

        {view.branches.map((b, i) => {
          const col = layout.columns[i]
          const palette = palettes.get(b.branch) ?? 'creme'
          return (
            <div key={b.branch} role="group" aria-label={b.name} className={styles.branch}>
              <p className={cx(styles.head, styles[`palette-${palette}`])} style={{ left: col.x }}>
                {b.glyph ? <Icon name={nodeIcon(b.glyph)} className={styles.headIcon} /> : null}
                <span>{b.name}</span>
              </p>
              {b.nodes.map((node) => {
                const spot = spots.get(node.id)
                if (!spot) return null
                return (
                  <span
                    key={node.id}
                    className={styles.spot}
                    style={{ left: spot.x - TREE_NODE / 2, top: spot.y - TREE_NODE / 2 }}
                    data-node={node.id}
                  >
                    <TreeNodeToken
                      ref={(el) => {
                        if (el) buttons.current.set(node.id, el)
                        else buttons.current.delete(node.id)
                      }}
                      icon={nodeIcon(node.glyph)}
                      state={node.state}
                      cost={node.cost}
                      palette={palette}
                      label={nodeLabel(node)}
                      readOnly={!editable}
                      tabIndex={node.id === current ? 0 : -1}
                      flash={flash?.id === node.id ? flash.n : 0}
                      describedBy={tip?.id === node.id ? tipId : undefined}
                      onActivate={() => {
                        hideTip()
                        activate(node)
                      }}
                      onFocus={(e) => onNodeFocus(e, node.id)}
                      onBlur={hideTip}
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'touch') return
                        const el = e.currentTarget
                        window.clearTimeout(timer.current)
                        timer.current = window.setTimeout(() => setTip({ id: node.id, el }), tipDelay(HOVER_DELAY))
                      }}
                      onPointerLeave={hideTip}
                      onKeyDown={(e) => onNodeKey(e, node.id)}
                    />
                  </span>
                )
              })}
            </div>
          )
        })}

      </SafeArea>

      <footer className={styles.bottom}>
        {!editable ? <p className={styles.note}>{READ_ONLY_TEXT}</p> : pending ? <p className={styles.note}>{PENDING_TEXT}</p> : null}
        <Tooltip
          content={<TipBody title="Points d’arbre">{`${pointsText(view.points)} à dépenser, ${earnedText(view.earned)}`}</TipBody>}
          focusable
          placement="top"
          className={styles.budget}
          passEscape
        >
          <span className={styles.points} aria-label={`${pointsText(view.points)} à dépenser`}>
            <Icon name="energie" className={styles.pointsIcon} />
            <span>{view.points}</span>
          </span>
        </Tooltip>
        <PageTabs pages={pages} current={0} onRefuse={refuse} />
      </footer>

      {bubble}
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
    </motion.div>
  )
}
