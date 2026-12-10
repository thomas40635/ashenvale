// Cadre commun des rencontres hors combat (événement, marchand, trésor, repos), sur le modèle du combat : le décor du
// lieu en fond (il entre et repart comme un lieu de combat), la nature de la rencontre au coin haut gauche, puis, centré
// sur la hauteur de la scène :
// - un personnage (marchand, colporteur...) : son nom tamponné en petit en haut au centre (sur la ligne des boutons et
//   du titre de page), sa carte ronde (son illustration seule), sa bulle qui part de sous la carte, puis les choix en
//   dessous, sur une ou deux rangées ;
// - un lieu ou un objet (repos, trésor, fontaine...) : pas de carte ni de bulle, son nom tamponné de même, une phrase,
//   puis les choix.
// HUD de la run au coin bas gauche.
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode, Ref } from 'react'
import type { ArtKey, RunState } from '../../../game/types'
import { PlaceBackdrop } from '../../backdrop/PlaceBackdrop'
import type { PlaceBackdropHandle } from '../../backdrop/PlaceBackdrop'
import { keepUnits } from '../../components/util'
import { SafeArea } from '../../Stage.tsx'
import { ChoiceCard } from './ChoiceCard'
import { bubbleText } from '../event/eventLook'
import type { EncounterKind } from './encounter'
import { encounterTitle } from './encounter'
import { isReducedMotion, tokenS } from './motion'
import { RunHud } from './RunHud'
import { Stamp } from './Stamp'
import styles from './EncounterScene.module.css'

/** Diamètre de la carte ronde d'un personnage, en px. */
const HOST_SIZE = 168

export interface EncounterSceneProps {
  run: RunState
  kind: EncounterKind
  /** Décor (DECOR_LOOKS ou lieu de combat). */
  decor: string
  /** Illustration de l'hôte, sur sa carte ronde (un personnage seulement : un lieu n'a pas de carte). */
  art: ArtKey
  speaker: 'personnage' | 'lieu'
  /** Nom de l'hôte, tamponné en haut au centre (personnage) ou au-dessus de la phrase (lieu). */
  name: string
  /** Ce qu'il dit (ou la description d'un lieu) ; un nouveau texte remplace l'ancien en fondu. */
  text: string
  /** Identifiant du texte de la bulle ou de la phrase (aria-describedby du bouton qui suit). */
  sayId?: string
  backdrop: Ref<PlaceBackdropHandle>
  /** Vitesse des animations (réglage) : celle du décor. */
  speed: number
  /** Arrivée en marchant (défaut) ; faux au retour d'une sélection de cartes ouverte d'ici. */
  enter?: boolean
  /** Départ en cours (useEncounterExit) : tout s'efface, le décor repart. */
  leaving: boolean
  /** Choix, sous l'hôte ou sous la phrase. */
  children: ReactNode
  /** Contrôle ancré au coin bas droit (« Partir » du marchand et du trésor). */
  corner?: ReactNode
  rootRef?: Ref<HTMLDivElement>
}

/** Ce que dit l'hôte (ou la description du lieu) : un nouveau texte remplace l'ancien en fondu. */
function Said({ speaker, text, id, className }: { speaker: 'personnage' | 'lieu'; text: string; id?: string; className: string }) {
  const d = tokenS('--t-med', 240)
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.p
        key={text}
        id={id}
        className={className}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: d }}
      >
        {keepUnits(bubbleText(speaker, text))}
      </motion.p>
    </AnimatePresence>
  )
}

/** Bulle d'un personnage : sous sa carte, sa pointe vers lui ; sa réplique entre guillemets, centrée. */
function Bubble({ text, id, delay }: { text: string; id?: string; delay: number }) {
  const d = tokenS('--t-med', 240)
  return (
    <motion.div
      className={styles.bubble}
      initial={{ opacity: 0, scale: 0.92, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: d * 1.2, delay, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <Said speaker="personnage" text={text} id={id} className={styles.say} />
    </motion.div>
  )
}

export function EncounterScene({
  run,
  kind,
  decor,
  art,
  speaker,
  name,
  text,
  sayId,
  backdrop,
  speed,
  enter = true,
  leaving,
  children,
  corner,
  rootRef,
}: EncounterSceneProps) {
  const d = tokenS('--t-med', 240)
  // L'hôte arrive quand le décor s'est levé ; au retour, tout est déjà là.
  const arrive = enter ? d * 2.2 : 0
  const fade = { opacity: leaving ? 0 : 1 }
  const fadeT = { duration: d * 1.2 }
  return (
    <div ref={rootRef} className={styles.screen}>
      {/* Décor, hôte et choix en coordonnées 1600 × 900 : dans la zone sûre, comme la table du combat ; le bloc hôte et
          choix y est centré sur la hauteur. */}
      <SafeArea>
        <PlaceBackdrop ref={backdrop} art={decor} reduced={isReducedMotion()} speed={speed} enter={enter} />
        <motion.div className={styles.stage} animate={fade} transition={fadeT} inert={leaving || undefined}>
          <div className={styles.intro} data-speaker={speaker}>
            {speaker === 'lieu' ? (
              <Stamp as="h2" size="md" delay={arrive} className={styles.name}>
                {name}
              </Stamp>
            ) : null}
            {speaker === 'personnage' ? (
              <>
                <motion.div
                  className={styles.host}
                  aria-hidden="true"
                  initial={{ opacity: 0, y: -14, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: d * 1.8, delay: arrive, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <ChoiceCard round palette="creme" art={art} width={HOST_SIZE} />
                </motion.div>
                <Bubble text={text} id={sayId} delay={arrive + d * 0.8} />
              </>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: d * 1.4, delay: arrive + d * 0.8, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <Said speaker="lieu" text={text} id={sayId} className={styles.lead} />
              </motion.div>
            )}
          </div>
          <div className={styles.body}>{children}</div>
        </motion.div>
      </SafeArea>

      <motion.h1
        className={styles.title}
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: leaving ? 0 : 1, x: 0 }}
        transition={{ duration: d * 1.2, delay: leaving ? 0 : arrive * 0.5 }}
      >
        {encounterTitle(kind)}
      </motion.h1>

      {/* Nom d'un personnage : en haut au centre, sur la ligne des boutons et du titre de page. */}
      {speaker === 'personnage' ? (
        <motion.div className={styles.top} animate={fade} transition={fadeT}>
          <Stamp as="h2" size="sm" delay={arrive} className={styles.name}>
            {name}
          </Stamp>
        </motion.div>
      ) : null}

      {corner ? (
        <motion.div className={styles.corner} animate={fade} transition={fadeT} inert={leaving || undefined}>
          {corner}
        </motion.div>
      ) : null}

      <RunHud run={run} />
    </div>
  )
}
