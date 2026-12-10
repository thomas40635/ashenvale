// Scène : la table plein écran et la surface logique qui remplit la fenêtre, mise à l'échelle ; au centre, la zone
// sûre de 1600 × 900 où se pose le contenu central (SafeArea). Les éléments ancrés aux bords suivent la surface.
import { useCallback, useLayoutEffect, useState } from 'react'
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import InkDefs from './art/InkDefs'
import { Table } from './components/Table'
import type { Ambiance } from './components/ambiance'
import { cx } from './components/util'
import type { CssVars } from './components/util'
import { setShakeTarget } from './fx'
import { stageSize } from './scene'
import { ROTATE_QUERY, STAGE, STAGE_16_9, StageSizeContext } from './stage'
import type { StageSize } from './stage'
import styles from './Stage.module.css'

/** Taille d'après la fenêtre de mise en page : un zoom au pincement (fenêtre visuelle) ne la recalcule pas. */
function viewportSize(): StageSize {
  if (typeof window === 'undefined') return STAGE_16_9
  return stageSize(window.innerWidth, window.innerHeight)
}

const sameSize = (a: StageSize, b: StageSize) => a.width === b.width && a.height === b.height && a.scale === b.scale

function useViewportStage(): StageSize {
  const [size, setSize] = useState(viewportSize)
  useLayoutEffect(() => {
    const update = () => {
      const next = viewportSize()
      setSize((prev) => (sameSize(prev, next) ? prev : next))
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  // Aussi sur la racine : les infobulles, rendues hors de la scène, suivent son échelle.
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--stage-s', String(size.scale))
  }, [size.scale])
  return size
}

function useMedia(query: string): boolean {
  const read = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches
  const [match, setMatch] = useState(read)
  useLayoutEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(query)
    const update = () => setMatch(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [query])
  return match
}

function RotateGlyph() {
  return (
    <svg viewBox="0 0 48 48" className={styles.rotateGlyph} aria-hidden="true" focusable="false">
      <rect x="15" y="6" width="18" height="30" rx="3" className={styles.phone} />
      <path d="M9 30 A16 16 0 0 0 30 42" className={styles.arrow} />
      <path d="M26 38.5 L30.5 42 L26.5 46" className={styles.arrow} />
      <circle cx="24" cy="31" r="1.6" className={styles.dot} />
    </svg>
  )
}

export interface StageProps {
  ambiance: Ambiance
  children: ReactNode
}

/**
 * Table (monte UiDefs) + définitions d'encre (montées une seule fois ici) + scène mise à l'échelle, qui fournit sa
 * taille (useStageSize, stage.ts) et la pose en variables CSS sur la surface : --stage-w, --stage-h, --stage-s,
 * --safe-left, --safe-top, --safe-w, --safe-h (px logiques).
 * Écran tactile étroit tenu verticalement : une invite à tourner l'appareil, et la scène dessous devient inerte
 * (ni focus ni clavier). Sur ordinateur, une fenêtre haute et étroite garde la scène, réduite.
 */
export function Stage({ ambiance, children }: StageProps) {
  const size = useViewportStage()
  const rotate = useMedia(ROTATE_QUERY)
  const shakeRef = useCallback((el: HTMLDivElement | null) => setShakeTarget(el), [])
  const vars: CssVars = {
    '--stage-s': size.scale,
    '--stage-w': `${size.width}px`,
    '--stage-h': `${size.height}px`,
    '--safe-left': `${size.safe.left}px`,
    '--safe-top': `${size.safe.top}px`,
    '--safe-w': `${STAGE.width}px`,
    '--safe-h': `${STAGE.height}px`,
  }
  return (
    <Table ambiance={ambiance}>
      <InkDefs />
      <StageSizeContext.Provider value={size}>
        {/* data-stage-viewport : la pile d'Échap (overlays/escape.ts) reconnaît la scène inerte à ce repère. */}
        <div className={styles.viewport} inert={rotate || undefined} data-stage-viewport="">
          <div className={styles.surface} style={vars}>
            <div ref={shakeRef} className={styles.scene}>
              {children}
            </div>
          </div>
        </div>
      </StageSizeContext.Provider>
      {rotate ? (
        <div className={styles.rotate} role="status">
          <RotateGlyph />
          <span>Tournez l’appareil</span>
        </div>
      ) : null}
    </Table>
  )
}

export interface SafeAreaProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>
}

/**
 * Zone sûre : boîte de 1600 × 900 px logiques centrée dans la surface, sans transformation ni couche propre. Un écran
 * conçu en coordonnées 1600 × 900 s'y pose tel quel. À placer dans un conteneur qui couvre toute la surface (la
 * couche d'un écran) ; les éléments ancrés aux bords (barre du haut, HUD) restent dehors.
 */
export function SafeArea({ className, ...rest }: SafeAreaProps) {
  return <div {...rest} className={cx(styles.safe, className)} />
}
