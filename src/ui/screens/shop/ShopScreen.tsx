// Marchand, dans le cadre des rencontres (EncounterScene) : son décor, « Marchand » au coin haut gauche, lui en haut au
// centre sur une carte couchée avec sa bulle ; dessous, deux rangées : les cartes à vendre avec leur prix, puis la
// relique (carte carrée) et le retrait d'une carte ; « Partir » au coin bas droit, et l'or dans le HUD de la run. Prix
// affichés et payés Marchandage compris (effectivePrice) ; la bonne affaire d'un coup de chance porte le trèfle et,
// comme tout prix réduit, son prix en ton 'up'.
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { effectivePrice } from '../../../game/run'
import type { RunAction, RunState } from '../../../game/types'
import { playSfx } from '../../audio/sfx'
import { Button } from '../../components/Button'
import { CardBack } from '../../components/CardBack'
import { CardView } from '../../components/CardView'
import { RelicCard } from '../../components/RelicCard'
import { LUCKY_TIPS } from '../../components/labels'
import { TipBody, Tooltip } from '../../components/Tooltip'
import { cx } from '../../components/util'
import { offerFace } from '../shared/cards'
import { HOSTS, KIND_DECORS } from '../shared/encounter'
import { EncounterScene } from '../shared/EncounterScene'
import { focusEntry, moveFocusOn, takeReturn } from '../shared/focus'
import { Gold } from '../shared/Gold'
import { tokenS } from '../shared/motion'
import { useEncounterExit } from '../shared/useEncounterExit'
import styles from './ShopScreen.module.css'

export interface ShopScreenProps {
  run: RunState
  dispatch: (action: RunAction) => void
  /** Vitesse des animations (réglage) : celle du décor. */
  speed?: number
}

export function ShopScreen({ run, dispatch, speed = 1 }: ShopScreenProps) {
  const shop = run.shop
  const faces = useMemo(() => (shop?.cards ?? []).map((c, i) => offerFace(c.cardId, `boutique${i}`)), [shop?.cards])
  const root = useRef<HTMLDivElement>(null)
  const leave = useRef<HTMLButtonElement>(null)
  const remove = useRef<HTMLButtonElement>(null)
  const d = tokenS('--t-med', 240)
  const { backdrop, leaving, exit } = useEncounterExit(speed)
  // Retour du retrait (annulé ou fait) : on est déjà chez le marchand, le décor ne rejoue pas son arrivée.
  const [returning] = useState(() => takeReturn('shop') === 'remove')
  const back = returning || shop?.removeUsed === true

  // Arrivée : « Partir » ; retour du retrait annulé : le bouton de retrait.
  useEffect(() => {
    focusEntry(returning ? remove.current : leave.current)
  }, [returning])

  if (!shop) return null
  const buy = (action: RunAction) => {
    playSfx('gold')
    // L'article acheté disparaît : au clavier, le focus passe à l'article suivant (ou à « Partir »).
    moveFocusOn(root.current, leave.current)
    dispatch(action)
  }
  const relic = shop.relic
  const relicPrice = relic ? effectivePrice(run, relic.price) : 0
  const removePrice = effectivePrice(run, shop.removePrice)
  const removeOk = !shop.removeUsed && run.gold >= removePrice

  const host = HOSTS.marchand
  const appear = back ? 0 : d * 3

  return (
    <EncounterScene
      rootRef={root}
      run={run}
      kind="marchand"
      decor={KIND_DECORS.marchand}
      art="marchand"
      speaker={host.speaker}
      name={host.name}
      text={host.text}
      backdrop={backdrop}
      speed={speed}
      enter={!back}
      leaving={leaving}
      corner={
        <Button ref={leave} variant="ghost" onClick={() => exit(() => dispatch({ type: 'leaveShop' }))}>
          Partir
        </Button>
      }
    >
      {/* Première rangée : les cartes à vendre */}
      <div className={styles.cards}>
        {shop.cards.map((item, i) => {
          const face = faces[i]
          if (!face) return null
          const price = effectivePrice(run, item.price)
          const short = run.gold < price
          const priceId = `prix-${i}`
          return (
            <motion.div
              key={`${item.cardId}-${i}`}
              className={styles.item}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: d * 1.4, delay: appear + i * 0.06 }}
            >
              <AnimatePresence mode="wait" initial={false}>
                {item.sold ? (
                  <motion.div key="sold" initial={{ rotateY: -90 }} animate={{ rotateY: 0 }} transition={{ duration: d }}>
                    <Tooltip content="Vendu">
                      <CardBack className={styles.sold} aria-label="Vendu" role="img" />
                    </Tooltip>
                  </motion.div>
                ) : (
                  <motion.div key="card" exit={{ rotateY: 90 }} transition={{ duration: d }}>
                    <CardView
                      card={face.card}
                      text={face.text}
                      cost={face.card.cost}
                      interactive
                      dimmed={short}
                      lucky={item.lucky === true}
                      luckyTip={LUCKY_TIPS.bargain}
                      aria-describedby={priceId}
                      onPointerEnter={() => playSfx('hover')}
                      onClick={() => {
                        if (!short) buy({ type: 'shopBuyCard', index: i })
                      }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              <span className={cx(styles.price, item.sold && styles.hidden)}>
                <Gold id={priceId} amount={price} short={short} deal={item.lucky === true || price < item.price} />
              </span>
            </motion.div>
          )
        })}
      </div>

      {/* Seconde rangée : la relique et le retrait d'une carte */}
      <motion.div
        className={styles.services}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: d * 1.4, delay: appear + shop.cards.length * 0.06 }}
      >
        {relic ? (
          <div className={styles.item}>
            {relic.sold ? (
              <Tooltip content="Vendu">
                <span className={styles.emptySlot} aria-label="Vendu" role="img" />
              </Tooltip>
            ) : (
              <RelicCard
                relicId={relic.relicId}
                interactive
                dimmed={run.gold < relicPrice}
                aria-describedby="prix-relique"
                onPointerEnter={() => playSfx('hover')}
                onClick={() => {
                  if (run.gold >= relicPrice) buy({ type: 'shopBuyRelic' })
                }}
              />
            )}
            <span className={cx(styles.price, relic.sold && styles.hidden)}>
              <Gold id="prix-relique" amount={relicPrice} short={run.gold < relicPrice} deal={relicPrice < relic.price} />
            </span>
          </div>
        ) : null}

        <div className={styles.item}>
          <Tooltip content={<TipBody title="Retrait">Retirer une carte du deck</TipBody>}>
            <button
              ref={remove}
              type="button"
              className={cx(styles.remove, !removeOk && styles.removeOff)}
              aria-label={`Retirer une carte du deck, ${removePrice} or`}
              aria-disabled={!removeOk || undefined}
              onClick={() => {
                if (!removeOk) return
                playSfx('click')
                dispatch({ type: 'shopRemoveCard' })
              }}
            >
              <CardBack size="sm" />
              <span className={styles.removeMark} aria-hidden="true">
                −
              </span>
            </button>
          </Tooltip>
          <span className={cx(styles.price, shop.removeUsed && styles.hidden)}>
            <Gold amount={removePrice} short={run.gold < removePrice} deal={removePrice < shop.removePrice} />
          </span>
        </div>
      </motion.div>
    </EncounterScene>
  )
}
