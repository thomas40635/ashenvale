// Focus d'arrivée sur un écran : seulement au clavier, pour ne pas allumer d'anneau de focus après un clic.
let keyboard = false
let listening = false

function listen() {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener(
    'keydown',
    (e) => {
      if (!e.metaKey && !e.ctrlKey && !e.altKey) keyboard = true
    },
    true,
  )
  window.addEventListener(
    'pointerdown',
    () => {
      keyboard = false
    },
    true,
  )
}
listen()

/** Vrai si la dernière interaction du joueur était au clavier. */
export function usedKeyboard(): boolean {
  return keyboard
}

/** Donne le focus au premier contrôle d'un écran qui apparaît, si le joueur navigue au clavier. */
export function focusEntry(el: HTMLElement | null | undefined): void {
  if (el && keyboard) el.focus({ preventScroll: true })
}

const FOCUSABLE = 'button, [href], [role="button"], [tabindex]:not([tabindex="-1"])'

/**
 * À appeler juste avant un geste au clavier qui retire ou éteint le contrôle focalisé (carte achetée) : à l'image
 * suivante, le focus passe au contrôle utilisable suivant de `root` (ou au précédent), sinon à `fallback`.
 */
export function moveFocusOn(root: HTMLElement | null, fallback: HTMLElement | null): void {
  if (!keyboard || !root) return
  const from = document.activeElement
  const before = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)]
  const at = from instanceof HTMLElement ? before.indexOf(from) : -1
  requestAnimationFrame(() => {
    const usable = (el: HTMLElement) =>
      el !== from && el.isConnected && !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true'
    const target = before.slice(at + 1).find(usable) ?? before.slice(0, Math.max(0, at)).reverse().find(usable) ?? fallback
    target?.focus({ preventScroll: true })
  })
}

/** Retour d'un écran ouvert par un contrôle (sélection de cartes annulée) : l'écran d'arrivée refocalise ce contrôle. */
let comeback: { screen: string; control: string } | null = null

export function markReturn(screen: string, control: string): void {
  comeback = { screen, control }
}

/**
 * Au montage d'un écran : le contrôle à refocaliser s'il y a un retour vers cet écran. Oublié juste après le montage
 * (les effets lancés deux fois de suite en développement lisent la même valeur).
 */
export function takeReturn(screen: string): string | null {
  const c = comeback
  if (c) {
    window.setTimeout(() => {
      if (comeback === c) comeback = null
    }, 0)
  }
  return c && c.screen === screen ? c.control : null
}
