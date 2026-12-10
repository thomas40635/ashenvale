// Contrat de la scène pour les écrans : variables posées sur la surface, taille fournie par useStageSize et zone
// sûre (SafeArea). Rendu sans navigateur : la fenêtre est inconnue, la scène vaut alors 16:9 à l'échelle 1.
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SafeArea, Stage } from './Stage.tsx'
import type { StageProps } from './Stage.tsx'
import { STAGE_16_9, StageSizeContext, useStageSize } from './stage'
import type { StageSize } from './stage'

/** Affiche la taille lue par useStageSize. */
function Probe() {
  return createElement('output', null, JSON.stringify(useStageSize()))
}

const inStage = (...children: ReactNode[]) => createElement(Stage, { ambiance: 'neutre' } as StageProps, ...children)

describe('scène : contrat pour les écrans', () => {
  it('pose la taille logique, l’échelle et la zone sûre en variables CSS sur la surface', () => {
    const out = renderToStaticMarkup(inStage(null))
    for (const v of ['--stage-s:1', '--stage-w:1600px', '--stage-h:900px', '--safe-left:0px', '--safe-top:0px', '--safe-w:1600px', '--safe-h:900px']) {
      expect(out).toContain(v)
    }
  })

  it('useStageSize : la taille fournie par la scène, 16:9 par défaut hors navigateur', () => {
    const read = (el: ReactNode) => JSON.parse(/<output>(.*?)<\/output>/.exec(renderToStaticMarkup(el).replace(/&quot;/g, '"'))?.[1] ?? 'null')
    expect(read(inStage(createElement(Probe)))).toEqual(STAGE_16_9)
    expect(read(createElement(Probe))).toEqual(STAGE_16_9)
    const wide: StageSize = { width: 2133.34, height: 900, scale: 1.2, safe: { left: 266.67, top: 0, width: 1600, height: 900 } }
    expect(read(createElement(StageSizeContext.Provider, { value: wide }, createElement(Probe)))).toEqual(wide)
  })

  it('SafeArea : une boîte qui garde les attributs et les enfants de l’écran', () => {
    const out = renderToStaticMarkup(createElement(SafeArea, { 'aria-label': 'Table', id: 'zone' }, createElement('p', null, 'contenu')))
    expect(out).toMatch(/^<div [^>]*id="zone"/)
    expect(out).toContain('aria-label="Table"')
    expect(out).toContain('<p>contenu</p>')
  })
})
