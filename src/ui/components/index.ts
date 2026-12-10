// Kit d'interface : composants de présentation (aucune logique de jeu).
export { BlockBadge } from './BlockBadge'
export { Button } from './Button'
export { CardBack } from './CardBack'
export { CardText } from './CardText'
export { CardView } from './CardView'
export { EffectBadge } from './EffectBadge'
export { EnergyPips } from './EnergyPips'
export { Fan } from './Fan'
export { Gauge } from './Gauge'
export { HeroStatsPanel } from './HeroStatsPanel'
export { HpBar } from './HpBar'
export { IntentChip } from './IntentChip'
export { Pile } from './Pile'
export { Portrait } from './Portrait'
export { RelicCard } from './RelicCard'
export { StatusRow } from './StatusRow'
export { Table } from './Table'
export { TipBody, TipBubble, TipList, Tooltip } from './Tooltip'
export { UiDefs, UI_STAMP } from './UiDefs'
export { Vitals } from './Vitals'
export { VitalCircle, VitalCircleSlot } from './VitalCircle'
export { XpBar } from './XpBar'

export { AMBIANCES, ambianceFor } from './ambiance'
export { CARD_BASE_WIDTH, cardSizeVars, cardSurface, cardTitle } from './cardLook'
export { activeStatuses, intentDetails, intentItems } from './combatLook'
export {
  EFFECT_TONES,
  PLACE_TONES,
  STATUS_TONES,
  badgeOverflow,
  gaugeLabelChars,
  gaugeRatio,
  glyphLabel,
  glyphTone,
  lineGlyph,
  lineText,
  placeBadgeTone,
} from './effectLook'
export { fanLayout } from './fanLayout'
export { critPct, heroStatRows, manaPips } from './heroLook'
export { CARD_TYPE_LABELS, ELEMENT_LABELS, ELEMENTS, LUCKY_TIPS, NODE_KINDS, NODE_LABELS } from './labels'
export { cx, isReducedMotion, keepUnits, setMotionPreference } from './util'

export type { Ambiance } from './ambiance'
export type { BlockBadgeProps } from './BlockBadge'
export type { ButtonProps } from './Button'
export type { CardBackProps } from './CardBack'
export type { CardSize } from './cardLook'
export type { CardTextProps } from './CardText'
export type { CardViewProps } from './CardView'
export type { RelicCardProps } from './RelicCard'
export type { BadgeForecast, EffectBadgeProps, EffectBadgeSize } from './EffectBadge'
export type { EffectTone } from './effectLook'
export type { EnergyPipsProps } from './EnergyPips'
export type { FanProps } from './Fan'
export type { GaugeProps, GaugeSize, GaugeTone } from './Gauge'
export type { HeroStatsPanelProps } from './HeroStatsPanel'
export type { HeroStatRow, HeroStatsInput, Pip, PipState } from './heroLook'
export type { HpBarProps } from './HpBar'
export type { IntentChipProps } from './IntentChip'
export type { IntentItem } from './combatLook'
export type { PileProps } from './Pile'
export type { PortraitProps, PortraitState } from './Portrait'
export type { PortraitSize } from './portraitLook'
export type { StatusRowProps } from './StatusRow'
export type { TableProps } from './Table'
export type { TipBubbleProps, TooltipProps } from './Tooltip'
export type { VitalsForecast, VitalsProps } from './Vitals'
export type { VitalCircleProps, VitalTone } from './VitalCircle'
export type { XpBarProps } from './XpBar'
export type { CssVars } from './util'
