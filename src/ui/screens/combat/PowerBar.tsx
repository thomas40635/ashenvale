// Les deux pouvoirs du héros, en cartes l'une sous l'autre à droite de la carte du héros (layout.ts : powerSlots).
// La carte (PowerButton) dit l'état ; l'écran décide du geste (selection.ts : pickPower).
import { PowerButton, PowerTip } from '../../components/PowerButton'
import { LOCKED_POWER_TEXT, refusalText } from '../../components/powerLook'
import { TipBody } from '../../components'
import type { Binder } from './dom'
import { powerSlots } from './layout'
import type { Bleed } from './layout'
import type { PowerView } from './powers'
import styles from './CombatScreen.module.css'

export interface PowerBarProps {
  powers: readonly PowerView[]
  /** Emplacement du pouvoir armé (ciblage en cours depuis son bouton). */
  armed?: number
  bleed: Bleed
  bind: Binder
  /** Clic, ou Entrée / Espace sur le bouton focalisé (keyboard). */
  onActivate: (slot: number, keyboard: boolean) => void
  /** Survol ou focus d'un bouton (aperçu du mana) ; null quand il le quitte. */
  onPreview: (slot: number | null) => void
}

/** Motif d'un blocage dit dans l'infobulle (le délai, lui, se lit sur le bouton). */
function noteOf(p: PowerView): string | undefined {
  if (p.state !== 'blocked' || !p.refusal || p.refusal === 'phase') return undefined
  return refusalText(p.refusal)
}

export function PowerBar({ powers, armed, bleed, bind, onActivate, onPreview }: PowerBarProps) {
  if (powers.length === 0) return null
  const rects = powerSlots(bleed)
  return (
    <div className={styles.powers} role="group" aria-label="Pouvoirs">
      {powers.map((p) => {
        const r = rects[p.slot]
        if (!r) return null
        const tip =
          p.state === 'locked' ? (
            <TipBody title={p.name}>{LOCKED_POWER_TEXT}</TipBody>
          ) : (
            <PowerTip name={p.name} lines={p.text} delay={p.cooldown} shortcut={p.shortcut} note={noteOf(p)} />
          )
        return (
          // La place de la carte porte les effets (secousse d'un refus, éclat d'usage) : la carte garde ses propres
          // transformations (survol, ciblage).
          <div
            key={p.slot}
            ref={bind(`power:${p.slot}`)}
            className={styles.powerSlot}
            style={{ left: r.x, top: r.y, width: r.width, height: r.height }}
            data-power={p.slot}
          >
            <PowerButton
              glyph={p.glyph}
              art={p.art}
              tone={p.tone}
              state={p.state}
              cost={p.cost}
              affordable={p.affordable}
              wait={p.wait}
              cooldown={p.cooldown}
              name={p.state === 'locked' ? undefined : p.name}
              width={r.width}
              armed={armed === p.slot}
              tip={tip}
              label={p.label}
              shortcut={p.state === 'locked' ? undefined : p.shortcut}
              onActivate={(keyboard) => onActivate(p.slot, keyboard)}
              onPreview={(on) => onPreview(on ? p.slot : null)}
            />
          </div>
        )
      })}
    </div>
  )
}
