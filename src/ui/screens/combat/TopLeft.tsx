// En haut à gauche, ancré au coin de la surface : deux blocs au style des infobulles (aplat d'encre, liseré, ombre).
// Le premier porte le lieu : son nom seul en titre, puis un rond par effet actif, dessiné comme une relique (rond
// crème, icône à l'encre, détail en infobulle). Le second, dessous, porte les reliques du héros. Quand
// un effet du lieu se déclenche, son rond pulse (CombatScreen).
import { KEYWORDS } from '../../../game/keywords'
import { PLACE_EFFECTS_MAX, describePlace } from '../../../game/engine/placeText'
import type { PlaceEffect } from '../../../game/engine/placeText'
import type { ActDef, KeywordId, PlaceDef, RelicDef } from '../../../game/types'
import { Illustration } from '../../art'
import { TipBody, TipList, Tooltip, keepUnits } from '../../components'
import { Icon } from '../../icons/Icon'
import type { Binder } from './dom'
import styles from './TopLeft.module.css'

export interface TopLeftProps {
  place: PlaceDef | undefined
  /** Acte du combat (CombatState.act) : le lieu applique et affiche ses `act` premiers effets (describePlace). */
  act?: ActDef['id']
  relics: { relic: RelicDef; counter: string | null }[]
  bind: Binder
}

/** Mots-clés d'une ligne d'effet, chacun une fois, dans l'ordre du texte. */
function lineKeywords(effect: PlaceEffect): KeywordId[] {
  const ids: KeywordId[] = []
  for (const part of effect.line) if (part.tone === 'kw' && part.kw && !ids.includes(part.kw)) ids.push(part.kw)
  return ids
}

/** Infobulle d'un effet du lieu : sa ligne en titre, comme le nom d'une relique, puis la définition de ses mots-clés. */
function effectTip(effect: PlaceEffect) {
  const words = lineKeywords(effect).map((id) => ({ title: KEYWORDS[id].name, text: KEYWORDS[id].text }))
  // Une définition par entrée, détachée de la ligne comme deux mots-clés d'une carte.
  return <TipList items={[{ title: keepUnits(effect.text), text: undefined }, ...words]} />
}

export function TopLeft({ place, act, relics, bind }: TopLeftProps) {
  if (!place && relics.length === 0) return null
  const effects = place ? describePlace(place, act).slice(0, PLACE_EFFECTS_MAX) : []
  return (
    <div className={styles.topLeft}>
      {place ? (
        <section
          ref={bind('place')}
          className={styles.block}
          aria-labelledby="combat-lieu"
          data-tone={place.tone}
          data-place={place.id}
        >
          <h2 id="combat-lieu" className={styles.heading}>
            <span className={styles.name}>{place.name}</span>
          </h2>
          {effects.length > 0 ? (
            <ul className={styles.tokens} aria-label={`Effets du lieu ${place.name}`}>
              {effects.map((e) => (
                <li key={e.index} data-place-effect={e.index}>
                  <Tooltip focusable placement="bottom" content={effectTip(e)}>
                    {/* Il pulse quand la source de cet effet (place:<id>:<rang>) se déclenche. */}
                    <span
                      ref={bind(`place:${e.index}`)}
                      className={styles.token}
                      role="img"
                      aria-label={e.text}
                      data-glyph={e.glyph}
                    >
                      <Icon name={`effect-${e.glyph}`} className={styles.glyph} />
                    </span>
                  </Tooltip>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
      {relics.length > 0 ? (
        <section className={styles.block} aria-labelledby="combat-reliques">
          <h2 id="combat-reliques" className={styles.heading}>
            <span className={styles.label}>Reliques</span>
          </h2>
          <ul className={styles.tokens} aria-label="Reliques">
            {relics.map(({ relic, counter }) => (
              <li key={relic.id}>
                <Tooltip focusable placement="bottom" content={<TipBody title={relic.name}>{relic.text}</TipBody>}>
                  <span
                    ref={bind(`relic:${relic.id}`)}
                    className={styles.token}
                    role="img"
                    aria-label={`${relic.name} : ${relic.text}${counter ? `, ${counter}` : ''}`}
                  >
                    <Illustration art={relic.art} tone="creme" className={styles.relicArt} />
                    {counter ? <span className={styles.relicCount}>{counter}</span> : null}
                  </span>
                </Tooltip>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
