// Catalogue généré : `npm run catalog` réécrit docs/CONTENU-GENERE.md depuis les vraies données.
// Les textes viennent du moteur (describeCard, describeEffects, describePassive, describePlace) : c'est ce que voit
// le joueur.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describeCard, describeEffects, describePassive, describePower, resolveCard } from '../engine'
import { describePlace } from '../engine/placeText'
import type {
  CardDef,
  Effect,
  EnemyDef,
  EnemyMove,
  EnemyPattern,
  HeroId,
  Modifier,
  PlaceDef,
  Rarity,
  RunOutcome,
  TextLine,
  TreeGain,
  TreeNodeDef,
  Trigger,
} from '../types'
import { CONTENT } from './index'

const OUT = fileURLToPath(new URL('../../../docs/CONTENU-GENERE.md', import.meta.url))

const C = CONTENT
const RARITY_ORDER: Rarity[] = ['base', 'commune', 'rare', 'legendaire']
const RARITY_LABELS: Record<string, string> = {
  base: 'départ',
  commune: 'commune',
  rare: 'rare',
  legendaire: 'légendaire',
  epique: 'épique',
  boss: 'boss',
}
const TYPE_LABELS: Record<CardDef['type'], string> = {
  attaque: 'Attaque',
  defense: 'Défense',
  competence: 'Compétence',
  // Le type 'pouvoir' s'affiche « Aura » : « Pouvoir » désigne les pouvoirs du héros.
  pouvoir: 'Aura',
}

// Texte brut d'une ligne : l'icône d'effet de tête (partie 'icon') ne s'écrit pas.
const text = (l: TextLine) => l.flatMap((p) => (p.tone === 'icon' ? [] : [p.t])).join('')
const lines = (ls: TextLine[]) => ls.map(text).join('<br>')
const cell = (s: string | number) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ')
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`)

function table(headers: string[], rows: (string | number)[][]): string {
  const head = `| ${headers.join(' | ')} |\n| ${headers.map(() => '---').join(' | ')} |\n`
  return head + rows.map((r) => `| ${r.map(cell).join(' | ')} |`).join('\n') + '\n'
}

const cardName = (id: string) => C.cards[id]?.name ?? id
const enemyName = (id: string) => C.enemies[id]?.name ?? id
const relicName = (id: string) => C.relics[id]?.name ?? id

/** Effets d'un ennemi : texte du moteur, avec la cible quand elle n'est pas le joueur. */
function effectText(e: Effect): string {
  const t = describeEffects([e]).map(text).join(', ')
  if ((e.kind === 'status' || e.kind === 'loseHp') && e.target === 'allAllies') return `${t} (alliés)`
  if (e.kind === 'status' && e.target === 'self') return `${t} (soi)`
  if ((e.kind === 'block' || e.kind === 'heal') && e.target === 'allAllies') return `${t} (alliés)`
  return t
}

function moveText(m: EnemyMove): string {
  const icons = m.icons ? ` [${m.icons.join(', ')}]` : ''
  const weight = m.weight !== undefined && m.weight !== 1 ? ` (poids ${m.weight})` : ''
  return `**${m.name}**${weight}${icons} : ${m.effects.map(effectText).join(', ') || 'rien'}`
}

function patternText(p: EnemyPattern, moves: EnemyMove[]): string {
  const name = (id: string) => moves.find((m) => m.id === id)?.name ?? id
  if (p.type === 'random') return `aléatoire, ${p.maxRepeat ?? 2} fois de suite au plus`
  const order = (p.order ?? moves.map((m) => m.id)).map(name).join(' → ')
  return `cycle ${order}${p.randomStart ? ' (départ aléatoire)' : ''}`
}

function outcomeText(o: RunOutcome): string {
  switch (o.kind) {
    case 'hp':
      return `${signed(o.amount)} PV`
    case 'maxHp':
      return `${signed(o.amount)} PV max`
    case 'gold':
      return `${signed(o.amount)} or`
    case 'xp':
      return `${signed(o.amount)} XP`
    case 'maxEnergy':
      return `${signed(o.amount)} mana max`
    case 'addCard':
      return o.cardId ? `carte « ${cardName(o.cardId)} »` : `carte ${o.rarity ? RARITY_LABELS[o.rarity] : ''} aléatoire`
    case 'removeCard':
      return 'retirer une carte'
    case 'upgradeCard':
      return o.random ? 'forge aléatoire' : 'forger une carte'
    case 'relic':
      return o.relicId ? `relique « ${relicName(o.relicId)} »` : `relique ${o.rarity ? RARITY_LABELS[o.rarity] : ''}`
    case 'fight': {
      const enc = C.encounters.find((e) => e.id === o.encounterId)
      return `combat (${enc ? enc.enemies.map(enemyName).join(', ') : o.encounterId})`
    }
    case 'chance':
      return `${o.pct} % : ${o.success.map(outcomeText).join(', ') || 'rien'} ; sinon : ${o.failure.map(outcomeText).join(', ') || 'rien'}`
    case 'luck':
      return `Chance ${signed(o.amount)}`
  }
}

const outcomes = (os: readonly RunOutcome[] | undefined) => (os ?? []).map(outcomeText).join(', ')

function passiveText(p: { modifiers?: readonly Modifier[]; triggers?: readonly Trigger[] }): string {
  return lines(describePassive(p.modifiers ?? [], p.triggers ?? []))
}

// ---------------------------------------------------------------------------

function heroesSection(): string {
  const rows = Object.values(C.heroes).map((h) => {
    const counts = new Map<string, number>()
    for (const id of h.startingDeck) counts.set(id, (counts.get(id) ?? 0) + 1)
    const deck = [...counts].map(([id, n]) => `${n}× ${cardName(id)}`).join(', ')
    const powers = h.powers.map((id, i) => `${i + 1}. ${C.powers[id]?.name ?? id}`).join('<br>')
    return [`**${h.name}**`, h.title, h.maxHp, h.luck ?? 0, `**${h.passive.name}** : ${h.passive.text}<br>*${passiveText(h.passive)}*`, powers, deck]
  })
  return `## Héros\n\n${table(['Héros', 'Spécialité', 'PV', 'Chance', 'Passif (texte, puis texte généré)', 'Pouvoirs', 'Deck de départ'], rows)}`
}

/** Pouvoirs des héros : emplacement, coût, délai, cible, texte généré ; puis la version améliorée. */
function powersSection(): string {
  const rows = Object.values(C.heroes).flatMap((h) =>
    h.powers.map((id, i) => {
      const p = C.powers[id]
      if (!p) return [`**${id}**`, h.name, i + 1, '', '', '', 'inconnu', '']
      const up = { cost: p.upgrade.cost ?? p.cost, cooldown: p.upgrade.cooldown ?? p.cooldown }
      const changes = [
        up.cost !== p.cost ? `coût ${up.cost}` : '',
        up.cooldown !== p.cooldown ? `délai ${up.cooldown}` : '',
        p.upgrade.effects ? lines(describePower(p, true)) : '',
      ].filter(Boolean)
      return [
        `**${p.name}**`,
        h.name,
        i + 1,
        p.cost,
        p.cooldown,
        p.target === 'enemy' ? 'un ennemi' : 'aucune',
        lines(describePower(p, false)),
        changes.join('<br>'),
      ]
    }),
  )
  return `## Pouvoirs\n\n${table(['Pouvoir', 'Héros', 'Emplacement', 'Coût', 'Délai', 'Cible', 'Texte', 'Amélioré'], rows)}`
}

function cardRows(cards: CardDef[]): (string | number)[][] {
  const sorted = [...cards].sort(
    (a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity) || a.name.localeCompare(b.name, 'fr'),
  )
  return sorted.map((def) => {
    const base = resolveCard({ uid: 'c', defId: def.id, upgraded: false })
    const forged = resolveCard({ uid: 'c', defId: def.id, upgraded: true })
    const cost = forged.cost !== base.cost ? `${base.cost} → ${forged.cost}` : String(base.cost)
    return [
      `**${def.name}**`,
      cost,
      TYPE_LABELS[def.type],
      // Carte débloquée par un nœud de l'arbre : absente des pools sans lui.
      `${RARITY_LABELS[def.rarity]}${def.unlock ? ` (arbre : ${def.unlock})` : ''}`,
      base.element === 'physique' ? '' : base.element,
      lines(describeCard(base)),
      lines(describeCard(forged)),
    ]
  })
}

function cardsSection(): string {
  const all = Object.values(C.cards)
  const headers = ['Carte', 'Coût', 'Type', 'Rareté', 'Élément', 'Texte', 'Texte forgé']
  const parts = (Object.keys(C.heroes) as HeroId[]).map((id) => {
    const cards = all.filter((c) => c.hero === id)
    return `### ${C.heroes[id].name} (${cards.length})\n\n${table(headers, cardRows(cards))}`
  })
  const common = all.filter((c) => !c.hero)
  parts.push(`### Pool commun (${common.length})\n\n${table(headers, cardRows(common))}`)
  return `## Cartes\n\n${parts.join('\n')}`
}

/** Nœud Héros (et version) qui donne la transformation, en direct sur toutes les copies. */
function modCarrier(modId: string): string {
  for (const node of C.tree ?? []) {
    for (const [heroId, v] of Object.entries(node.heroes ?? {})) {
      if (v.cardMod === modId) return `${v.name} (${C.heroes[heroId as HeroId]?.name ?? heroId}, ${node.id})`
    }
  }
  return 'aucun'
}

function modsSection(): string {
  const rows = Object.values(C.cardMods).flatMap((m) =>
    m.appliesTo.map((cardId) => {
      const card = resolveCard({ uid: 'c', defId: cardId, upgraded: false, mod: m.id })
      return [`**${cardName(cardId)} ${m.name}**`, modCarrier(m.id), card.cost, card.element, lines(describeCard(card))]
    }),
  )
  return `## Transformations\n\n${table(['Carte transformée', "Nœud de l'arbre", 'Coût', 'Élément', 'Texte'], rows)}`
}

function upgradesSection(): string {
  const list = Object.values(C.upgrades).sort(
    (a, b) => (a.hero ?? '').localeCompare(b.hero ?? '') || a.name.localeCompare(b.name, 'fr'),
  )
  const rows = list.map((u) => [
    `**${u.name}**`,
    `\`${u.id}\``,
    u.hero ? C.heroes[u.hero].name : 'tous',
    u.kind,
    u.text,
    passiveText(u) || (u.cardMod ? `transforme ${u.cardMod.appliesTo.map(cardName).join(', ')} (déjà inscrite)` : 'déjà appliquée'),
  ])
  return (
    `## Anciennes améliorations (runs v1)\n\nPlus jamais proposées : la montée de niveau donne des points d'arbre. ` +
    `Une run v1 migrée garde les siennes jusqu'à sa fin (passifs actifs ; PV max, mana max, or, forges et ` +
    `transformations déjà inscrits).\n\n` +
    table(['Amélioration', 'Identifiant', 'Héros', 'Sorte', 'Texte', 'Passif (texte généré)'], rows)
  )
}

const BRANCH_LABELS: Record<TreeNodeDef['branch'], string> = {
  force: 'Force',
  armure: 'Armure',
  chance: 'Chance',
  pouvoirs: 'Pouvoirs',
  heros: 'Héros',
}

const KIND_LABELS: Record<string, string> = { combat: 'combats', elite: 'élites', boss: 'boss' }

/** Gains d'un nœud hors passif, puis son passif (texte du moteur), puis les cartes qu'il débloque. */
function gainText(node: TreeNodeDef, v: TreeGain): string {
  const parts: string[] = []
  if (v.maxHp) parts.push(`${signed(v.maxHp)} PV max`)
  if (v.maxHpPerBoss) parts.push(`${signed(v.maxHpPerBoss)} PV max par boss vaincu`)
  if (v.cardMod) {
    const mod = C.cardMods[v.cardMod]
    parts.push(mod ? `transforme ${mod.appliesTo.map(cardName).join(', ')} (${mod.name})` : `transformation ${v.cardMod} inconnue`)
  }
  if (v.forgeCards?.length) parts.push(`forge en direct : ${v.forgeCards.map(cardName).join(', ')}`)
  if (v.powerSlot) parts.push('emplacement 2 de pouvoir')
  if (v.upgradePower) parts.push(`pouvoir ${v.upgradePower} amélioré`)
  if (v.cooldownDelta) parts.push(`délais des pouvoirs ${signed(v.cooldownDelta)}`)
  if (v.rewardCards) parts.push(`${v.rewardCards} cartes proposées (élites, boss)`)
  if (v.restForgeBonus) parts.push(`repos : ${signed(v.restForgeBonus)} forge au hasard`)
  if (v.goldPct) parts.push(`or des victoires ${signed(v.goldPct)} %`)
  if (v.shopDiscountPct) parts.push(`prix du marchand −${v.shopDiscountPct} %`)
  if (v.shopExtraCards) parts.push(`${signed(v.shopExtraCards)} carte au marchand`)
  const passive = passiveText(v)
  if (passive) parts.push(passive)
  const unlocks = Object.values(C.cards).filter((c) => c.unlock === node.id)
  if (unlocks.length) parts.push(`débloque ${unlocks.map((c) => c.name).join(', ')}`)
  const kinds = v.combatKinds ? ` (${v.combatKinds.map((k) => KIND_LABELS[k] ?? k).join(', ')} seulement)` : ''
  return parts.join('<br>') + kinds
}

/** Rang affiché : « 4a » / « 4b » pour une fourche. */
function tierLabel(node: TreeNodeDef, nodes: TreeNodeDef[]): string {
  const same = nodes.filter((n) => n.branch === node.branch && n.tier === node.tier)
  return same.length > 1 ? `${node.tier}${same.indexOf(node) === 0 ? 'a' : 'b'}` : String(node.tier)
}

/** Texte d'un nœud Pouvoirs : `{pouvoir N}` remplacé par les pouvoirs des quatre héros. */
function treeText(text: string): string {
  return text.replace(/\{pouvoir ([12])\}/g, (_m, n: string) => {
    const names = Object.values(C.heroes).map((h) => C.powers[h.powers[Number(n) - 1]]?.name ?? '?')
    return `le pouvoir ${n} (${names.join(', ')})`
  })
}

function treeSection(): string {
  const nodes = C.tree ?? []
  const heroes = Object.values(C.heroes)
  const full = [...new Set(nodes.map((n) => `${n.branch}:${n.tier}`))].reduce((sum, key) => {
    const [branch, tier] = key.split(':')
    return sum + Math.min(...nodes.filter((n) => n.branch === branch && String(n.tier) === tier).map((n) => n.cost))
  }, 0)
  const common = (['force', 'armure', 'chance', 'pouvoirs'] as const).map((branch) => {
    const rows = nodes
      .filter((n) => n.branch === branch)
      .map((n) => [tierLabel(n, nodes), `**${n.name}**`, `\`${n.id}\``, n.cost, n.glyph, treeText(n.text), gainText(n, n)])
    return `### ${BRANCH_LABELS[branch]}\n\n${table(['Rang', 'Nœud', 'Identifiant', 'Coût', 'Glyphe', 'Texte', 'Effet'], rows)}`
  })
  const heroRows = nodes
    .filter((n) => n.branch === 'heros')
    .map((n) => [
      tierLabel(n, nodes),
      `**${n.name}** \`${n.id}\``,
      n.cost,
      ...heroes.map((h) => {
        const v = n.heroes?.[h.id]
        return v ? `**${v.name}** : ${v.text}<br>*${gainText(n, v)}*` : 'aucune'
      }),
    ])
  return (
    `## Arbre de compétences\n\n${nodes.length} nœuds, un arbre pour les quatre héros (gardé dans le profil). ` +
    `Rang 1 en bas ; deux nœuds au même rang forment une fourche (un seul des deux). Arbre complet (un nœud par ` +
    `rang) : ${full} points.\n\n${common.join('\n')}\n` +
    `### Héros (une version par héros)\n\n${table(['Rang', 'Nœud', 'Coût', ...heroes.map((h) => h.name)], heroRows)}`
  )
}

function enemyRow(e: EnemyDef): (string | number)[] {
  const start: string[] = []
  if (e.startBlock) start.push(`${e.startBlock} armure`)
  for (const [s, n] of Object.entries(e.startStatuses ?? {})) start.push(`${s} ${n}`)
  if (e.firstMove) start.push(`ouvre par ${e.moves.find((m) => m.id === e.firstMove)?.name ?? e.firstMove}`)
  if (e.leader) start.push('chef')
  const phases = (e.phases ?? []).map((p) => {
    const enter = p.onEnter?.length ? ` ; à l'entrée : ${p.onEnter.map(effectText).join(', ')}` : ''
    return `**≤ ${p.belowHpPct} % PV**${enter} ; ${patternText(p.pattern, p.moves)}<br>${p.moves.map(moveText).join('<br>')}`
  })
  return [
    `**${e.name}**`,
    RARITY_LABELS[e.tier] ?? e.tier,
    e.hp[0] === e.hp[1] ? e.hp[0] : `${e.hp[0]} à ${e.hp[1]}`,
    start.join(', '),
    `${patternText(e.pattern, e.moves)}<br>${e.moves.map(moveText).join('<br>')}`,
    phases.join('<br>'),
  ]
}

function enemiesSection(): string {
  const tiers: [EnemyDef['tier'], string][] = [
    ['commun', 'Communs'],
    ['elite', 'Élites'],
    ['boss', 'Boss'],
    ['invocation', 'Invocations'],
  ]
  const headers = ['Ennemi', 'Rang', 'PV', 'Départ', 'Motif et coups', 'Phases']
  const parts = tiers.map(([tier, title]) => {
    const list = Object.values(C.enemies).filter((e) => e.tier === tier)
    return `### ${title} (${list.length})\n\n${table(headers, list.map(enemyRow))}`
  })
  const enc = [...C.encounters]
    .sort((a, b) => a.act - b.act || a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id))
    .map((e) => [e.act, e.kind, e.id, e.enemies.map(enemyName).join(', '), e.weight ?? 1])
  parts.push(`### Rencontres (${C.encounters.length})\n\n${table(['Acte', 'Sorte', 'Identifiant', 'Ennemis', 'Poids'], enc)}`)
  return `## Ennemis\n\n${parts.join('\n')}`
}

function relicsSection(): string {
  const order = ['commune', 'rare', 'boss']
  const rows = Object.values(C.relics)
    .sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity) || a.name.localeCompare(b.name, 'fr'))
    .map((r) => [
      `**${r.name}**`,
      RARITY_LABELS[r.rarity],
      r.text,
      [passiveText(r), outcomes(r.onPickup)].filter(Boolean).join('<br>'),
    ])
  return `## Reliques\n\n${table(['Relique', 'Rang', 'Texte', 'Texte généré'], rows)}`
}

const PLACE_TONES: Record<PlaceDef['tone'], string> = { favorable: 'favorable', mixte: 'mixte', hostile: 'hostile' }

/**
 * Effets d'un lieu, un par ligne, dans l'ordre : un combat de l'acte N applique les N premiers, donc l'effet N vaut dès
 * le premier acte du lieu qui est au moins N. Texte du panneau (describePlace), ton de l'effet.
 */
function placeRows(p: PlaceDef): (string | number)[][] {
  return describePlace(p).map((e, i) => {
    const first = p.acts.find((a) => a >= e.index + 1)
    return [
      i === 0 ? `**${p.name}**` : '',
      i === 0 ? p.acts.join(', ') : '',
      i === 0 ? PLACE_TONES[p.tone] : '',
      e.index + 1,
      first ? `acte ${first}` : 'jamais',
      e.text,
      PLACE_TONES[e.tone],
    ]
  })
}

function placesSection(): string {
  const rows = Object.values(C.places).flatMap(placeRows)
  const acts = C.acts.map((a) => [a.id, a.name, a.subtitle, a.places.map((id) => C.places[id]?.name ?? id).join(', ')])
  return (
    `## Lieux\n\nUn combat de l'acte N applique et affiche les N premiers effets du lieu.\n\n` +
    `${table(['Lieu', 'Actes', 'Ton', 'Effet', 'Dès', 'Panneau', "Ton de l'effet"], rows)}\n` +
    `### Actes\n\n${table(['Acte', 'Nom', 'Sous-titre', 'Lieux'], acts)}`
  )
}

function eventsSection(): string {
  const rows = Object.values(C.events).map((e) => {
    const choices = e.choices.map((c) => {
      const req = [c.requires?.gold ? `${c.requires.gold} or` : '', c.requires?.hp ? `${c.requires.hp} PV` : '']
        .filter(Boolean)
        .join(', ')
      const result = (c.result ? ` → « ${c.result} »` : '') + (c.failResult ? ` ; raté : « ${c.failResult} »` : '')
      // `{pct}` : le pourcentage écrit du pari (relevé en jeu par la Chance).
      const pct = c.outcomes.find((o) => o.kind === 'chance')
      const label = pct?.kind === 'chance' ? c.label.replaceAll('{pct}', `${pct.pct} %`) : c.label
      return `**${label}**${req ? ` (requiert ${req})` : ''} : ${outcomes(c.outcomes) || 'rien'}${result}`
    })
    return [`**${e.title}**`, e.acts.join(', '), `${e.speaker === 'personnage' ? 'Personnage' : 'Lieu'} : ${e.text}`, choices.join('<br>')]
  })
  return `## Événements\n\n${table(['Événement', 'Actes', 'Texte', 'Choix'], rows)}`
}

const count = (r: object) => Object.keys(r).length
const doc = [
  '# Contenu du jeu (catalogue généré)',
  '',
  '> Fichier généré par `npm run catalog` (`src/game/data/catalog.ts`) depuis `src/game/data/` et les textes du moteur.',
  '> Ne pas le modifier à la main. Règles : `docs/REGLES.md`. Notes de conception : `docs/CONTENU.md` ; mesures : `docs/EQUILIBRAGE.md`.',
  '',
  `Volumes : ${count(C.heroes)} héros, ${count(C.powers)} pouvoirs, ${(C.tree ?? []).length} nœuds d'arbre, ${count(C.cards)} cartes, ` +
    `${count(C.cardMods)} transformations, ${count(C.upgrades)} anciennes améliorations, ${count(C.enemies)} ennemis, ${C.encounters.length} rencontres, ` +
    `${count(C.places)} lieux, ${count(C.relics)} reliques, ${count(C.events)} événements.`,
  '',
  heroesSection(),
  powersSection(),
  treeSection(),
  cardsSection(),
  modsSection(),
  upgradesSection(),
  enemiesSection(),
  relicsSection(),
  placesSection(),
  eventsSection(),
].join('\n')

writeFileSync(OUT, doc)
console.log(`Catalogue écrit : ${OUT}`)
