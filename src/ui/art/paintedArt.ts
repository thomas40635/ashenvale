// Visuels peints, à la place des dessins à l'encre : héros (10/12), ennemis, pouvoirs et cartes, au fil des visuels fournis. Chaque
// visuel source (carte cadrée crème, fond noir, lune) donne la carte, l'intérieur du cadre posé sur la grande carte du
// héros ou de l'ennemi (Portrait) ; un héros a en plus sa silhouette détourée sans le fond ni la lune (accueil, debout
// dans la brume), dont les bords coupés par le cadre sont fondus. Outils : tools/visuels-heros.
import type { ArtKey } from '../../game/types'
import bouclierCarte from '../assets/cards/bouclier-carte.jpg'
import epeeEmbraseeCarte from '../assets/cards/epee-embrasee-carte.jpg'
import gobelinCarte from '../assets/enemies/gobelin-carte.jpg'
import necromancienCarte from '../assets/enemies/necromancien-carte.jpg'
import spectreCarte from '../assets/enemies/spectre-carte.jpg'
import squeletteCarte from '../assets/enemies/squelette-carte.jpg'
import squeletteInvoqueCarte from '../assets/enemies/squelette-invoque-carte.jpg'
import heretiqueCarte from '../assets/heroes/heretique-carte.jpg'
import chargeCarte from '../assets/powers/charge-carte.jpg'
import sangBouillantCarte from '../assets/powers/sang-bouillant-carte.jpg'
import heretiqueSilhouette from '../assets/heroes/heretique-silhouette.png'
import ombreCarte from '../assets/heroes/ombre-carte.jpg'
import ombreSilhouette from '../assets/heroes/ombre-silhouette.png'
import sentinelleCarte from '../assets/heroes/sentinelle-carte.jpg'
import sentinelleSilhouette from '../assets/heroes/sentinelle-silhouette.png'
import traqueuseCarte from '../assets/heroes/traqueuse-carte.jpg'
import traqueuseSilhouette from '../assets/heroes/traqueuse-silhouette.png'

/** Largeur sur hauteur d'une carte (760 × 963 px). */
export const CARD_RATIO = 760 / 963

export interface PaintedArt {
  /** Intérieur du cadre de l'image source (CARD_RATIO). */
  card: string
  /** Silhouette détourée, recadrée au plus près, fond transparent (héros seulement, pour l'accueil). */
  cutout?: string
  /** Cadrage serré hors de la grande carte (médaillon du boss sur la carte du monde) : le point visé, en fraction de la
   *  carte, et le grossissement (1 : toute la largeur). Sans lui, le haut de la carte en carré. */
  focus?: { x: number; y: number; zoom: number }
}

export const PAINTED_ART: Partial<Record<ArtKey, PaintedArt>> = {
  'hero-sentinelle': { card: sentinelleCarte, cutout: sentinelleSilhouette },
  'hero-ombre': { card: ombreCarte, cutout: ombreSilhouette },
  'hero-traqueuse': { card: traqueuseCarte, cutout: traqueuseSilhouette },
  'hero-heretique': { card: heretiqueCarte, cutout: heretiqueSilhouette },
  // Ennemis : la carte seule
  squelette: { card: squeletteCarte },
  // Le squelette que relève le Nécromancien : encapuchonné, enchaîné, le sien
  'squelette-invoque': { card: squeletteInvoqueCarte },
  gobelin: { card: gobelinCarte },
  spectre: { card: spectreCarte },
  // Boss : le visage sous la capuche pour le médaillon de la carte du monde
  necromancien: { card: necromancienCarte, focus: { x: 0.5, y: 0.25, zoom: 2 } },
  // Pouvoirs : le centre de la carte dans le cadre presque carré de la carte du pouvoir
  'pouvoir-sang-bouillant': { card: sangBouillantCarte, focus: { x: 0.5, y: 0.5, zoom: 1 } },
  'pouvoir-charge': { card: chargeCarte, focus: { x: 0.5, y: 0.5, zoom: 1 } },
  // Cartes : posées en entier dans le cadre d'illustration (CardView) ; ailleurs, le centre en carré
  'epee-embrasee': { card: epeeEmbraseeCarte, focus: { x: 0.5, y: 0.5, zoom: 1 } },
  'carte-bouclier': { card: bouclierCarte, focus: { x: 0.5, y: 0.5, zoom: 1 } },
}
