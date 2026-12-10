import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import '../../../game/data'
import { getContent } from '../../../game/content'
import { buyNode, emptyProfile, newRun, treeView } from '../../../game/run'
import type { Profile } from '../../../game/types'
import { treeMarkText, treeMarks } from '../../overlays/deckMarks'
import { isIconName } from '../../icons/glyphs'
import { STAGE } from '../../stage'
import { TreeScreen } from './TreeScreen'
import { TreeNodeToken } from './TreeNodeToken'
import {
  PALETTE_TONES,
  TREE_GRID,
  TREE_LINE_GAP,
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
  TREE_PAGES,
  treeAccessLabel,
  treeLayout,
  treePages,
} from './treeLook'

// Lecture du fichier de jetons (environnement node) ; import dynamique : les types node ne sont pas ceux de l'appli.
const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { readFileSync: (path: URL, encoding: 'utf8') => string }
const tokens = fs.readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8')
const px = (name: string) => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)
  if (!m) throw new Error(`jeton ${name} absent`)
  return Number.parseFloat(m[1])
}

/** Profil qui a gagné `points` points, puis acheté ces nœuds dans l'ordre. */
function profile(points: number, nodes: string[] = []): Profile {
  return nodes.reduce((p, id) => buyNode(p, id), { ...emptyProfile(), points, earned: points })
}

describe('arbre : placement', () => {
  it('les constantes du placement sont celles des jetons', () => {
    expect(px('--tree-node')).toBe(TREE_NODE)
    expect(px('--effect-badge-xl')).toBe(TREE_NODE)
    expect(px('--tree-col')).toBe(TREE_GRID.col)
    expect(px('--tree-fork')).toBe(TREE_GRID.fork)
    expect(px('--tree-row')).toBe(TREE_GRID.row)
    expect(px('--tree-bottom')).toBe(TREE_GRID.bottom)
    expect(px('--tree-head')).toBe(TREE_GRID.head)
    expect(px('--tree-line-gap')).toBe(TREE_LINE_GAP)
  })

  it('cinq colonnes centrées dans la zone sûre, rang 1 en bas, fourches de part et d’autre de l’axe', () => {
    const view = treeView(emptyProfile(), 'sentinelle')
    const { columns, spots } = treeLayout(view)
    expect(columns.map((c) => c.branch)).toEqual(['force', 'armure', 'chance', 'pouvoirs', 'heros'])
    expect((columns[0].x + columns[4].x) / 2).toBe(STAGE.width / 2)
    expect(spots).toHaveLength(view.branches.reduce((n, b) => n + b.nodes.length, 0))
    const at = (id: string) => spots.find((s) => s.id === id)!
    expect(at('force-affutage').y).toBeGreaterThan(at('force-armurerie').y)
    expect(at('force-predateur').y).toBe(at('force-berserker').y)
    expect(at('force-predateur').x).toBeLessThan(columns[0].x)
    expect(at('force-berserker').x).toBeGreaterThan(columns[0].x)
    // Tout tient dans la zone sûre, jetons et pastilles de coût compris, sous les en-têtes.
    for (const s of spots) {
      expect(s.x - TREE_NODE / 2, s.id).toBeGreaterThan(0)
      expect(s.x + TREE_NODE / 2, s.id).toBeLessThan(STAGE.width)
      expect(s.y - TREE_NODE / 2, s.id).toBeGreaterThan(TREE_GRID.head + 20)
      expect(s.y + TREE_NODE, s.id).toBeLessThan(STAGE.height)
    }
    // Deux colonnes voisines ne se touchent pas.
    const right = (b: string) => Math.max(...spots.filter((s) => s.branch === b).map((s) => s.x))
    const left = (b: string) => Math.min(...spots.filter((s) => s.branch === b).map((s) => s.x))
    expect(left('armure') - right('force')).toBeGreaterThan(TREE_NODE * 2)
  })

  it('traits : chaque rang relié au rang du dessous ; fermé, ouvert, acheté selon les nœuds pris', () => {
    const fresh = treeLayout(treeView(emptyProfile(), 'ombre'))
    const force = fresh.lines.filter((l) => l.branch === 'force')
    // Rangs 1 → 2 → 3 : un trait droit chacun ; 3 → 4a/4b : une tige et deux branches ; 4 → 5 et 5 → 6 : deux et deux.
    expect(force).toHaveLength(1 + 1 + 3 + 4 + 4)
    expect(fresh.lines.every((l) => l.state === 'idle')).toBe(true)
    const bought = treeLayout(treeView(profile(10, ['force-affutage', 'force-armurerie']), 'ombre'))
    const state = (from: string, to: string) => bought.lines.find((l) => l.key === `force:${from}>${to}`)?.state
    expect(state('force-affutage', 'force-armurerie')).toBe('owned')
    expect(state('force-armurerie', 'force-rage')).toBe('open')
    expect(state('force-rage', 'j')).toBe('idle')
    // Les traits partent du jeton et s'arrêtent avant lui (écart constant) : aucun ne commence en son centre.
    for (const l of bought.lines) expect(l.d).toMatch(/^M\d+(\.\d)? \d+(\.\d)? L\d+(\.\d)? \d+(\.\d)?$/)
  })
})

describe('arbre : clavier', () => {
  const view = treeView(emptyProfile(), 'traqueuse')
  const { spots } = treeLayout(view)

  it('flèches : haut et bas dans la branche, gauche et droite d’un côté de fourche à l’autre puis à la colonne voisine', () => {
    expect(keyDirection('ArrowUp')).toBe('up')
    expect(keyDirection('Enter')).toBeNull()
    expect(neighborNode(spots, 'force-affutage', 'up')).toBe('force-armurerie')
    expect(neighborNode(spots, 'force-armurerie', 'down')).toBe('force-affutage')
    expect(neighborNode(spots, 'force-affutage', 'down')).toBeNull()
    // Vers une fourche : le côté gauche à égalité.
    expect(neighborNode(spots, 'force-rage', 'up')).toBe('force-predateur')
    expect(neighborNode(spots, 'force-predateur', 'right')).toBe('force-berserker')
    expect(neighborNode(spots, 'force-berserker', 'right')).toBe('armure-forteresse')
    expect(neighborNode(spots, 'force-predateur', 'left')).toBeNull()
    // Le haut d'une colonne ne saute pas dans une autre.
    expect(neighborNode(spots, 'pouvoirs-resurgence', 'up')).toBeNull()
    // Sans le même rang à côté, le plus proche (Pouvoirs n'a pas de rang 6).
    expect(neighborNode(spots, 'chance-marchandage', 'right')).toBe('pouvoirs-resurgence')
    expect(neighborNode(spots, 'inconnu', 'up')).toBeNull()
  })

  it('le focus entre sur le premier nœud achetable, sinon le premier de l’arbre', () => {
    expect(entryNode(view)).toBe('force-affutage')
    const some = treeView(profile(3, ['force-affutage']), 'traqueuse')
    expect(some.branches[0].nodes[0].state).toBe('owned')
    expect(entryNode(some)).toBe('force-armurerie')
    // Rien d'achetable (plus un point) : le premier nœud de l'arbre.
    expect(entryNode(treeView(profile(1, ['force-affutage']), 'traqueuse'))).toBe('force-affutage')
  })
})

describe('arbre : teintes, glyphes, textes', () => {
  it('Force corail, Armure anthracite, Chance cyan, Pouvoirs crème, Héros la teinte de sa carte', () => {
    expect(['force', 'armure', 'chance', 'pouvoirs'].map((b) => branchPalette(b as never, 'cyan'))).toEqual(['rouge', 'sombre', 'cyan', 'creme'])
    for (const hero of Object.values(getContent().heroes)) expect(branchPalette('heros', hero.palette)).toBe(hero.palette)
    expect(PALETTE_TONES).toEqual({ creme: 'neutral', sombre: 'sombre', rouge: 'bad', cyan: 'good' })
  })

  it('chaque nœud et chaque en-tête a un glyphe dessiné, pour chaque héros (pouvoirs : le glyphe du pouvoir du héros)', () => {
    for (const hero of Object.values(getContent().heroes)) {
      const view = treeView(emptyProfile(), hero.id)
      for (const b of view.branches) {
        if (b.glyph) expect(isIconName(b.glyph), `${hero.id} ${b.branch}`).toBe(true)
        for (const n of b.nodes) expect(isIconName(n.glyph), `${hero.id} ${n.id} ${n.glyph}`).toBe(true)
      }
      const powers = view.branches.find((b) => b.branch === 'pouvoirs')
      expect(powers?.glyph).toBe(getContent().powers[hero.powers[0]].glyph)
    }
    expect(nodeIcon('effet-inconnu')).toBe('pouvoir')
  })

  it('la branche Héros montre la version du héros affiché', () => {
    const name = (heroId: 'sentinelle' | 'ombre') =>
      treeView(emptyProfile(), heroId)
        .branches.find((b) => b.branch === 'heros')
        ?.nodes.map((n) => n.name)
    expect(name('sentinelle')).toContain('Lame embrasée')
    expect(name('ombre')).toContain('Lame de givre')
    expect(name('ombre')).not.toContain('Lame embrasée')
  })

  it('textes : points, oubli, achat, nom accessible', () => {
    expect([pointsText(1), pointsText(23)]).toEqual(['1 point', '23 points'])
    expect([resetQuestion(1), resetQuestion(23)]).toEqual(['Rendre le point ?', 'Rendre les 23 points ?'])
    expect(boughtText({ name: 'Peau dure', check: 'ok' })).toBe('Peau dure acheté')
    expect(boughtText({ name: 'Berserker', check: 'swap' }, 'Prédateur')).toBe('Berserker à la place de Prédateur')
    expect(nodeLabel({ name: 'Peau dure', text: '+6 PV max', status: 'Coût 1' })).toBe('Peau dure : +6 PV max. Coût 1')
    expect(treeAccessLabel(0)).toBe('Arbre de compétences')
    expect(treeAccessLabel(3)).toBe('Arbre de compétences, 3 points à dépenser')
  })

  it('Éveil montre le second pouvoir ; Discipline et Transcendance leur version améliorée, ce qui change marqué', () => {
    const view = treeView(emptyProfile(), 'heretique')
    const node = (id: string) => view.branches.flatMap((b) => b.nodes).find((n) => n.id === id)!
    const eveil = nodePower(node('pouvoirs-eveil'), 'heretique')
    expect(eveil).toMatchObject({ name: 'Canalisation', upgraded: false, changed: { effects: false, cost: false, cooldown: false } })
    const discipline = nodePower(node('pouvoirs-discipline'), 'heretique')
    expect(discipline).toMatchObject({ name: 'Écho', upgraded: true, changed: { cooldown: true, effects: false } })
    // Canalisation améliorée garde 3 mana au lieu de 2 : l'effet change, ses chiffres passent en ton 'up'.
    const transcendance = nodePower(node('pouvoirs-transcendance'), 'heretique')
    expect(transcendance?.changed.effects).toBe(true)
    expect(transcendance?.lines.flat().some((p) => p.tone === 'up')).toBe(true)
    expect(nodePower(node('force-affutage'), 'heretique')).toBeNull()
  })
})

describe('arbre : pages', () => {
  it('page 1 ouverte ; la suivante montre sa progression vers son seuil ; au-delà, verrouillée', () => {
    expect(TREE_PAGES.map((p) => p.label)).toEqual(['1', '2', '3'])
    const [one, two, three] = treePages([32])
    expect(one).toMatchObject({ state: 'open', progress: 0, unlock: 0 })
    expect(two).toMatchObject({ state: 'next', progress: 32, unlock: 50, previous: '1' })
    expect(three).toMatchObject({ state: 'locked', progress: 0, unlock: 50, previous: '2' })
    // Progression plafonnée au seuil ; une page débloquée sans arbre reste à venir, et la suivante prend le relais.
    const later = treePages([80])
    expect(later.map((p) => p.state)).toEqual(['open', 'soon', 'next'])
    expect(later[1].progress).toBe(50)
    expect(treePages([50, 50]).map((p) => p.state)).toEqual(['open', 'soon', 'soon'])
    expect(treePages([49, 99]).map((p) => p.state)).toEqual(['open', 'next', 'locked'])
  })

  it('textes : condition, état et nom accessible de chaque onglet', () => {
    const [one, two, three] = treePages([12])
    expect(pageUnlockText(one)).toBe('')
    expect(pageUnlockText(two)).toBe('Se débloque après 50 points dépensés en page 1')
    expect(pageStatusText(two)).toBe('12 / 50')
    expect(pageStatusText(three)).toBe('Débloque d’abord la page 2')
    expect(pageLabel(one)).toBe('Page 1')
    expect(pageLabel(two)).toBe('Page 2, verrouillée : se débloque après 50 points dépensés en page 1 (12 / 50)')
    expect(pageLabel(three)).toBe('Page 3, verrouillée : débloque d’abord la page 2')
    expect(pageLabel(treePages([60])[1])).toBe('Page 2, à venir')
  })
})

describe('arbre : rendu', () => {
  it('jeton : glyphe dans le rond, coût sous un nœud achetable, rien sous un nœud acheté, flèche d’échange', () => {
    const html = (state: 'owned' | 'available' | 'expensive' | 'locked' | 'swap') =>
      renderToStaticMarkup(createElement(TreeNodeToken, { icon: 'coeur', state, cost: 3, palette: 'cyan', label: `Nœud ${state}` }))
    expect(html('available')).toContain('>3<')
    expect(html('expensive')).toContain('>3<')
    expect(html('owned')).not.toContain('>3<')
    expect(html('owned')).toContain('data-fill="true"')
    expect(html('swap')).not.toContain('>3<')
    expect(html('available')).toContain('aria-label="Nœud available"')
    expect(html('locked')).toContain('aria-disabled="true"')
  })

  it('écran : cinq branches, un bouton par nœud, points et pages en bas, oubli hors combat seulement, ligne d’état', () => {
    const p = profile(5, ['armure-peau'])
    const noop = () => null
    const open = renderToStaticMarkup(
      createElement(TreeScreen, { profile: p, heroId: 'sentinelle', editable: true, pending: true, onBuy: noop, onReset: noop, onClose: () => {} }),
    )
    const nodes = treeView(p, 'sentinelle').branches.reduce((n, b) => n + b.nodes.length, 0)
    expect(open.split('data-node=').length - 1).toBe(nodes)
    expect(open).toContain('Réinitialiser')
    expect(open).toContain('Prend effet au prochain combat')
    expect(open).toContain('4 points à dépenser')
    expect(open).toContain('Sentinelle')
    expect(open).not.toContain('Versions du héros')
    // Onglets des pages : la page 1 affichée, les deux suivantes verrouillées (1 point dépensé sur 50).
    expect(open).toContain('aria-label="Pages de l’arbre"')
    expect(open).toContain('aria-label="Page 1" aria-current="page"')
    expect(open).toContain('Page 2, verrouillée : se débloque après 50 points dépensés en page 1 (1 / 50)')
    expect(open).toContain('Page 3, verrouillée')
    const locked = renderToStaticMarkup(
      createElement(TreeScreen, { profile: p, heroId: 'ombre', editable: false, onHero: () => {}, onBuy: noop, onReset: noop, onClose: () => {} }),
    )
    expect(locked).not.toContain('Réinitialiser')
    expect(locked).toContain('Combat en cours : l’arbre se modifie hors combat')
    expect(locked).toContain('aria-label="Versions du héros"')
    expect(locked).toContain('aria-label="L’Ombre" aria-pressed="true"')
  })
})

describe('visionneuse du deck : marques de l’arbre', () => {
  it('transformation et forge en direct marquées, jamais inscrites dans le deck ; rien sans le nœud', () => {
    const run = newRun('sentinelle', 4)
    expect(treeMarks(run).size).toBe(0)
    const tree = { ...run, tree: ['heros-arme-a', 'heros-talent', 'heros-garde', 'heros-savoir'] }
    const marks = treeMarks(tree)
    const epee = run.deck.find((c) => c.defId === 'epee')!
    const rage = run.deck.find((c) => c.defId === 'rage')!
    expect(marks.get(epee.uid)).toEqual([{ kind: 'mod', node: 'Lame embrasée' }])
    expect(marks.get(rage.uid)).toEqual([{ kind: 'forge', node: 'Savoir-faire' }])
    expect(treeMarkText({ kind: 'mod', node: 'Lame embrasée' })).toBe('Transformée par l’arbre : Lame embrasée')
    expect(run.deck.every((c) => !c.mod && !c.upgraded)).toBe(true)
    // Une carte forgée pour de bon au repos ne porte pas la marque de la forge.
    const forged = { ...tree, deck: tree.deck.map((c) => (c.uid === rage.uid ? { ...c, upgraded: true } : c)) }
    expect(treeMarks(forged).get(rage.uid)).toBeUndefined()
  })
})
