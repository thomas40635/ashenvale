import type { TextLine, TextPart } from '../../game/types'
import { KEYWORDS } from '../../game/keywords'
import { Icon } from '../icons/Icon'
import { lineGlyph, lineText } from './effectLook'
import { TipBody, Tooltip } from './Tooltip'
import { cx, keepUnitsLine } from './util'
import styles from './CardText.module.css'

export interface CardTextProps {
  lines: TextLine[]
  /** Les mots-clés prennent le focus clavier (désactivé quand la carte entière est un bouton). */
  focusableKeywords?: boolean
  className?: string
}

function Part({ part, focusable }: { part: TextPart; focusable: boolean }) {
  switch (part.tone) {
    case 'icon':
      // Icône de tête : dessinée par CardText dans sa colonne, jamais au fil du texte.
      return null
    case 'num':
      return <span className={styles.num}>{part.t}</span>
    case 'up':
      return <span className={styles.up}>{part.t}</span>
    case 'down':
      return <span className={styles.down}>{part.t}</span>
    case 'kw': {
      const def = part.kw ? KEYWORDS[part.kw] : undefined
      if (!def) return <span className={styles.kw}>{part.t}</span>
      return (
        <Tooltip content={<TipBody title={def.name}>{def.text}</TipBody>} focusable={focusable} className={styles.kwAnchor}>
          <span className={styles.kw}>{part.t}</span>
        </Tooltip>
      )
    }
    default:
      return <>{part.t}</>
  }
}

/**
 * Texte d'effet d'une carte : lignes très courtes, valeurs modifiées colorées, mots-clés soulignés en pointillé.
 * L'icône d'effet de chaque ligne se dessine à l'encre dans une colonne à gauche, centrée sur la première rangée ;
 * une ligne qui passe à la ligne s'aligne sous son texte. Dès qu'une ligne a une icône, toutes réservent la colonne
 * (Éphémère, Injouable, texte libre) pour que les textes s'alignent.
 */
export function CardText({ lines, focusableKeywords = true, className }: CardTextProps) {
  const column = lines.some((line) => lineGlyph(line) !== undefined)
  return (
    <span className={cx(styles.text, column && styles.withIcons, className)}>
      {lines.map((line, i) => {
        const glyph = lineGlyph(line)
        const parts = keepUnitsLine(lineText(line)).map((part, j) => <Part key={j} part={part} focusable={focusableKeywords} />)
        return (
          <span key={i} className={styles.line}>
            {column ? (
              <>
                <span className={styles.glyph} aria-hidden="true">
                  {glyph ? <Icon name={`effect-${glyph}`} className={styles.icon} /> : null}
                </span>
                <span className={styles.words}>{parts}</span>
              </>
            ) : (
              parts
            )}
          </span>
        )
      })}
    </span>
  )
}
