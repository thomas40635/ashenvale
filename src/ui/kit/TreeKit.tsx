// Planche ?kit : jetons de l'arbre de compétences dans chaque état et chaque teinte de branche, achat en démonstration
// (éclat et son), accès à l'arbre (bouton et pastille des points).
import { useState } from 'react'
import type { NodeState } from '../../game/run'
import type { CardPalette } from '../../game/types'
import { playSfx } from '../audio/sfx'
import { isReducedMotion } from '../components/util'
import type { IconName } from '../icons/Icon'
import { TreeButton } from '../screens/tree/TreeAccess'
import { TreeNodeToken } from '../screens/tree/TreeNodeToken'
import styles from './KitPreview.module.css'

const STATES: { state: NodeState; caption: string }[] = [
  { state: 'owned', caption: 'acheté' },
  { state: 'available', caption: 'achetable' },
  { state: 'expensive', caption: 'trop cher' },
  { state: 'locked', caption: 'verrouillé' },
  { state: 'swap', caption: 'échange (survol)' },
]

/** Une branche par teinte, avec un glyphe de ses nœuds. */
const BRANCHES: { palette: CardPalette; name: string; icon: IconName }[] = [
  { palette: 'rouge', name: 'Force', icon: 'effect-degats' },
  { palette: 'sombre', name: 'Armure', icon: 'coeur' },
  { palette: 'cyan', name: 'Chance', icon: 'effect-chance' },
  { palette: 'creme', name: 'Pouvoirs', icon: 'power-charge' },
]

/** Une fourche : un clic achète un côté (éclat et son), un clic sur l'autre côté les échange. */
function ForkDemo() {
  const [owned, setOwned] = useState<'a' | 'b' | null>(null)
  const [flash, setFlash] = useState({ side: 'a', n: 0 })
  const pick = (side: 'a' | 'b') => {
    if (owned === side) return
    setOwned(side)
    if (!isReducedMotion()) {
      setFlash((f) => ({ side, n: f.n + 1 }))
      playSfx('treeBuy')
    }
  }
  const state = (side: 'a' | 'b'): NodeState => (owned === null ? 'available' : owned === side ? 'owned' : 'swap')
  return (
    <div className={styles.row}>
      {(['a', 'b'] as const).map((side) => (
        <div key={side} className={styles.cell}>
          <TreeNodeToken
            icon={side === 'a' ? 'effect-perte-pv' : 'coeur'}
            state={state(side)}
            cost={4}
            palette="rouge"
            label={side === 'a' ? 'Prédateur' : 'Berserker'}
            flash={flash.side === side ? flash.n : 0}
            onActivate={() => pick(side)}
          />
          <span className={styles.cap}>{side === 'a' ? 'Prédateur' : 'Berserker'}</span>
        </div>
      ))}
      <span className={styles.cap}>cliquer : acheter, puis échanger</span>
    </div>
  )
}

export function TreeKit() {
  return (
    <>
      {BRANCHES.map((b) => (
        <div key={b.palette} className={styles.row} role="group" aria-label={`Jetons ${b.name}`}>
          {STATES.map(({ state, caption }) => (
            <div key={state} className={styles.cell}>
              <TreeNodeToken icon={b.icon} state={state} cost={3} palette={b.palette} label={`${b.name}, ${caption}`} />
              <span className={styles.cap}>{`${b.name} : ${caption}`}</span>
            </div>
          ))}
        </div>
      ))}
      <ForkDemo />
      <div className={styles.row}>
        <div className={styles.cell}>
          <TreeButton points={0} variant="ghost" />
          <span className={styles.cap}>accès, sans point</span>
        </div>
        <div className={styles.cell}>
          <TreeButton points={3} variant="ghost" />
          <span className={styles.cap}>accès, 3 points à dépenser</span>
        </div>
        <div className={styles.cell}>
          <TreeButton points={1} text="Ouvrir l’arbre" size="lg" />
          <span className={styles.cap}>montée de niveau</span>
        </div>
      </div>
    </>
  )
}
