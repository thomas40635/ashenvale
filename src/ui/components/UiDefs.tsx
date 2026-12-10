/** Identifiant du filtre « tampon » (rugosité légère) des grands titres en HTML : filter: url(#ui-stamp). */
export const UI_STAMP = 'ui-stamp'

/**
 * Définitions SVG de l'interface, à monter une fois (Table les monte déjà).
 * Le filtre est en unités CSS, adapté au texte HTML (contrairement à ink-rough, calé sur le viewBox 200 des illustrations).
 */
export function UiDefs() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      <filter id={UI_STAMP} x="-4%" y="-8%" width="108%" height="116%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves={2} seed={4} result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale={2.2} xChannelSelector="R" yChannelSelector="G" result="bent" />
        <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves={1} seed={9} result="fine" />
        <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 4.6" result="holes" />
        <feComposite in="bent" in2="holes" operator="in" />
      </filter>
    </svg>
  )
}
