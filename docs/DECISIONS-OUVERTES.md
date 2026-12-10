# Décisions ouvertes

Le brief laisse ces choix au concepteur. Chacun a une valeur par défaut pour que le jeu soit jouable, et se change
à un seul endroit. Après un changement de valeurs, relancer `npm run sim` pour mesurer l'effet et `npm run catalog`
pour mettre le catalogue à jour. « Décidé » : tranché par le concepteur, la valeur ne bouge plus sans lui.

| Décision | Valeur retenue aujourd'hui | Où la changer |
|---|---|---|
| Nom et univers | Décidé : « Ashenvale », dark fantasy en 3 terres ; logo fourni par le concepteur (`src/ui/assets/ashenvale-logo.webp`) | `src/ui/brand.ts` et le `<title>` d'`index.html` ; noms des actes dans `src/game/data/acts.ts` |
| Ressource des cartes | Décidé : « mana » à l'écran (`energy` dans le code) | textes de l'interface |
| Héros | 4 : Sentinelle 80 PV, Ombre 70, Traqueuse 80, Hérétique 74 ; Chance de base 0, 2, 1 et 1 | `src/game/data/heroes.ts` ; dessins dans `src/ui/art/creatures/heroes.tsx` |
| Valeurs des cartes | 74 cartes (dont 6 à débloquer dans l'arbre), 9 transformations | `src/game/data/cards.ts` et `cardMods.ts` (relevé complet dans `docs/CONTENU-GENERE.md`) |
| Taille des decks de départ | 10 cartes | `startingDeck` dans `src/game/data/heroes.ts` |
| Pioche et défausse | 5 cartes par tour, main de 10 au plus, main entière défaussée en fin de tour | `RULES.handSize`, `maxHandSize`, `maxExtraDrawPerTurn` dans `src/game/config.ts` |
| Mana | 3 par tour, plafond 5 | `RULES.baseEnergy`, `maxEnergyCap` |
| Type de carte « Pouvoir » | Décidé : il s'affiche « Aura » (« Après une Aura ») ; l'identifiant `pouvoir` du code ne change pas | `TYPE_NOUNS` de `src/game/engine/text.ts`, `src/ui/components/labels.ts` |
| Courbe d'XP | 12, 19, 26, 32, 38, 45, 51, 58, 64, 70 puis +5 par niveau ; victoire 5, élite 10, boss 16 | `RULES.xpCurve`, `xpPerVictory` |
| Niveaux par run | sans plafond ; 4 à 5 niveaux gagnés par run (4 points à la première run, 5 ensuite) | conséquence de la courbe d'XP |
| Montée de niveau | Décidé : plus aucun choix ; chaque niveau donne des points d'arbre. Les 36 anciennes améliorations ne servent plus qu'aux runs v1 migrées | `src/game/data/upgrades.ts` (runs migrées) |
| Arbre de compétences | Décidé : un seul arbre partagé par les quatre héros, gardé dans le profil du joueur (`cardshero.profile.v1`), hors de la run, défaites comprises. 40 nœuds, cinq branches (Force, Armure, Chance, Pouvoirs, Héros) ; chaque nœud de la branche Héros a une version par héros | `src/game/data/tree.ts` |
| Points d'arbre par niveau | 1 point par niveau gagné, versé au profil aussitôt et dépensable aussitôt | `RULES.treePointsPerLevel` |
| Coûts des nœuds | 1 au rang 1, puis par rang : Force 2, 3, 4, 5, 11 ; Armure 2, 6, 7, 8, 11 ; Chance 3, 6, 7, 9, 11 ; Pouvoirs 3, 6, 7 et 9 ; Héros 8, 9 et 11. Arbre complet (un nœud par rang) : 153 points, une trentaine de runs | `cost` de chaque nœud dans `src/game/data/tree.ts` (test : `content.test.ts`) |
| Fourches, oubli, échange | Décidé : un seul nœud par fourche, échange gratuit ; oubli gratuit et illimité, hors combat seulement (carte, tout écran de run hors combat, montée de niveau, entre deux runs) ; une modification agit à partir du prochain combat | `src/game/run/profile.ts`, `src/game/run/tree.ts` |
| Pouvoirs des héros | Décidé : deux emplacements, le 1er connu dès le départ, le 2e débloqué par le nœud Éveil. Sentinelle : Sang bouillant (gratuit, délai 4, amélioré 3), Charge (gratuit, délai 3, amélioré 2). Ombre : Lame fantôme (1 mana, délai 3, amélioré 2), Contagion (gratuit, délai 4, amélioré 3). Traqueuse : Récupération (gratuit, délai 4, amélioré 2), Mise à mort (gratuit, délai 4, amélioré 3). Hérétique : Écho (gratuit, délai 4, amélioré 3), Canalisation (gratuit, délai 3, Réserve 2, améliorée Réserve 3). Délai minimum 2 | `src/game/data/powers.ts` ; `RULES.powerSlots`, `minPowerCooldown` |
| Chance | Échelle 0 à 10. Coup de chance : 4 % par point. En combat, au début du tour, une carte de plus : la meilleure des 3 du dessus de la pioche (rang de qualité) ; à Chance 0, aucun tirage. Butin : rares +5 % et légendaires +12 % de poids par point, 4e carte proposée ou bonne affaire au marchand (prix ÷ 2) sur un coup de chance ; paris +2 points par point de Chance, plafond 90 % | `RULES.maxLuck`, `luckRollPct`, `luckyDrawAmong`, `luckRarityPct`, `luckGamblePts`, `luckGambleCap`, `luckBargainPct` ; `HeroDef.luck` |
| Lieux par acte | Décidé : 1 à 3 effets par lieu ; un combat de l'acte N applique et affiche les N premiers | `effects` de chaque lieu dans `src/game/data/places.ts` |
| Paliers de difficulté | Décidé : aucun dans cette vague, même pour un arbre complet | |
| Soin entre deux actes | 100 % des PV perdus : chaque acte commence aux PV max | `RULES.actHealMissingPct` |
| Éléments | feu, glace, foudre, poison, plus arcane et physique | `ELEMENTAL` dans `src/game/types.ts`, `ELEMENT_PROC` dans `src/game/config.ts` |
| Durée d'une run | 3 actes de 8 rangées, environ 13 combats ; durée en minutes pas encore mesurée | `RULES.actFloors`, `mapPaths`, `mapKindWeights` |
| Actes et rencontres | 3 actes ; par acte 6 combats, 2 élites, 1 boss | `src/game/data/acts.ts`, `src/game/data/encounters.ts` |
| Événements, reliques, marchand | 12 événements, 17 reliques ; marchand à 5 cartes, 1 relique, 1 retrait ; prix 50, 80, 130, relique 140, retrait 75 puis +25 | `src/game/data/events.ts`, `relics.ts`, `RULES.prices`, `shopCards` |
| Style artistique | sérigraphie : crème, anthracite, corail, cyan, encre et œil rouge | `src/ui/styles/tokens.css`, `docs/DIRECTION_ARTISTIQUE.md`, `src/ui/art` |

## Points d'équilibrage à trancher

Mesures détaillées dans `docs/EQUILIBRAGE.md` (bot tactique, trois plages de graines, 200 runs par héros).

- **Première run** : un joueur compétent gagne environ 4 parties sur 10 (42 %, de 39 % pour l'Ombre à 45 % pour
  l'Hérétique). Un débutant franchit l'acte 1 sept fois sur dix, mais ne gagne presque jamais.
- **Progression** : la victoire monte avec le profil, de 42 % à la première run à 67 % sur les runs 7 à 10 (72 % à la
  dixième) et 86 % sur les runs 16 à 20, avec un palier vers 50 % sur les runs 2 à 6, avant le Talent (8 points) ;
  l'arbre complet demande une trentaine de runs. Le rythme se règle par la
  courbe d'XP (points par run) et les coûts des nœuds.
- **Arbre complet : 95 % de victoires, au-dessus des 90 % visés.** Défaut retenu : on l'accepte pour cette vague. Pour
  descendre à 90 % sans toucher à la première run, il faut retirer environ un demi-logit au sommet de l'arbre, ce
  qu'aucun chiffre ne fait sans vider un nœud : les talents et maîtrises de la branche Héros (Hémorragie, Toxines,
  Traque, Pyromane, Hiver éternel, Ronces) passeraient de « +1 cumul par application » à un bonus du premier tour, ou
  un palier de difficulté viendrait après l'arbre complet (exclu de cette vague).
- **Pouvoirs** : Sang bouillant (Sentinelle) et Récupération (Traqueuse) valent environ 10 points de victoire, au-dessus
  des +2 à +8 visés. Le délai n'y change presque rien (Sang bouillant au délai 5 : +11 ; Récupération passe au délai 4 :
  +9,8 au lieu de +11,5) et 1 mana les rend presque inutiles (+0 à +2, moins d'un usage par combat). Défaut retenu : on
  les garde ainsi. À trancher : une règle (pouvoirs prêts au deuxième tour seulement) ou l'effet de Sang bouillant
  (Rage × 1,5, fixé par des tests du moteur et de l'interface). Canalisation (Hérétique) ne vaut presque rien et sert un
  peu plus d'une fois tous les deux combats : elle ne sert que quand du mana reste.
- **Chance** : 10 points de Chance valent environ +4 points de victoire, à la limite basse ; premier réglage :
  `RULES.luckRollPct` 4 → 5.
- **Acte 2** franchi dans 78 % des premières runs (75 % au plus visés) : l'Hydre reste le mur de l'Ombre (55 à 64 %),
  la durcir pour les autres l'arrêterait une fois sur deux.
- **Acte 3** : des communs moins dangereux que ceux de l'acte 2, le Souverain décide de la run (il tue 45 % des
  premières runs qui l'atteignent).
- **Relecture finale** : trois règles corrigées sans décision à prendre (le mana de Maîtrise et du Sablier sert au tour
  même, Coup de bélier garde sa Rage, une perte hors combat se plafonne sans l'arbre) ; mesurées à 41,6 % de victoires
  à la première run contre 42,3 % avant, dans la marge (`docs/EQUILIBRAGE.md`, « Relecture finale »).
