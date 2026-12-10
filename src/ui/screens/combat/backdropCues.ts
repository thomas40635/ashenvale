// Indication de mise en scène → réaction du lieu en fond (pure, testée). Le lieu ne réagit qu'aux moments qui
// comptent : un ennemi touché ou tué, une invocation, le héros qui perd des PV, un effet du lieu, un boss qui enrage.
import type { BackdropImpulse } from '../../backdrop/motion'
import type { Cue } from './cues'
import { flashTarget } from './piles'

/** PV perdus au-delà desquels la réaction est entière (coup d'ennemi, coup du héros). */
export const FULL_HIT = 18

export function backdropImpulse(cue: Cue, playerUid: string): BackdropImpulse | null {
  switch (cue.k) {
    case 'impact': {
      const { hit } = cue
      if (hit.dodged) return null
      if (cue.uid === playerUid) return hit.amount > 0 ? { kind: 'hurt', power: Math.min(1, hit.amount / FULL_HIT) } : null
      if (hit.amount <= 0 && hit.blocked <= 0) return null
      const power = Math.min(1, (hit.amount + hit.blocked * 0.5) / FULL_HIT + (hit.crit ? 0.3 : 0))
      return { kind: 'hit', uid: cue.uid, element: hit.element, power }
    }
    case 'dying':
      return cue.uid === playerUid ? null : { kind: 'kill', uid: cue.uid }
    case 'summoned':
      return { kind: 'summon', uid: cue.uid }
    case 'sourceFlash':
      return flashTarget(cue.sourceId)?.kind === 'place' ? { kind: 'flare' } : null
    case 'flash':
      // Seul un changement de phase de boss pose un voile de coup pendant le combat (cues.ts).
      return cue.tone === 'hit' ? { kind: 'rage' } : null
    default:
      return null
  }
}
