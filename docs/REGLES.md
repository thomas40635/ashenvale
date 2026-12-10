# Règles du jeu (référence unique)

Ce document fixe le comportement exact du moteur et de la run. Les valeurs chiffrées vivent dans
`src/game/config.ts` (règles globales) et `src/game/data/` (cartes, ennemis, etc.). Les types sont dans
`src/game/types.ts`. En cas de doute, ce document fait foi ; s'il est muet, choisir la solution la plus
simple et la noter en commentaire.

## 1. Principes

- Un seul vocabulaire d'effets (`Effect`) pour les cartes, les ennemis, les passifs, les reliques et les lieux.
- Un seul vocabulaire de passifs : `Modifier` (modifie un calcul) et `Trigger` (réagit à un moment du combat).
- Le texte des cartes est **généré** depuis leurs effets (`describeCard`) : il ne peut pas mentir. En combat, il donne
  les valeurs effectives, effets lus dans l'ordre : une altération posée par un effet de la carte (Marque, Force…)
  compte pour les effets suivants, l'XP tient compte du plafond par combat, le vol de vie du bonus de soin et de son
  plafond. Plusieurs coups s'écrivent « dégâts par coup × coups » (« 3×5 dégâts »), comme sur les intentions.
  Un compteur `everyN` s'écrit toujours « Chaque 3e … » (« Chaque 3e Attaque », « Fin de chaque 2e tour »).
  Pour rester court : Perce s'écrit sur la ligne des dégâts (« 6 dégâts, Perce 3 ») ; le même bonus de dégâts aux
  quatre éléments du bonus élémentaire s'écrit « Éléments +1 » ; un déclencheur sur une carte élémentaire s'écrit
  « Après un élément », et son bonus élémentaire « bonus » (le mot-clé garde son infobulle).
- Les intentions ennemies affichées sont calculées par la même fonction de dégâts que la résolution.
- Tout aléatoire passe par `src/game/rng.ts` avec un état stocké dans `CombatState.rngState` / `RunState.rngState`.
- Les fonctions publiques sont pures : elles clonent l'état reçu (`structuredClone`) et ne le modifient jamais.
- Le texte des pouvoirs du héros (`describePower`) et des effets de lieu (`describePlace`) est généré de la même façon.
- Le type de carte `pouvoir` s'affiche « Aura » (« Après une Aura », « Aura · rare ») : « pouvoir » désigne les
  pouvoirs du héros (§2.8). L'identifiant `pouvoir` du code ne change pas.

## 2. Combat : déroulé

### 2.1 Mise en place (`createCombat`)
1. `rngState = seedState(setup.seed)`. Joueur : `uid = 'player'`, PV et PV max de la run, armure 0.
2. Ennemis : `uid = 'e1'`, `'e2'`… dans l'ordre de `setup.enemies`. PV tirés dans `def.hp`. `startStatuses`, `startBlock`.
3. Pioche = deck mélangé. Défausse, main, cartes éphémères vides. `energy = 0`.
4. `act = setup.act` (absent : 1), `luck = setup.luck` (absent : 0). Pouvoirs : `setup.powers` (absent : aucun),
   `RULES.powerSlots` au plus, dans l'ordre des emplacements, tous prêts (`wait = 0`), délai effectif
   `max(RULES.minPowerCooldown, délai de base ou amélioré + setup.cooldownDelta)` (§2.8).
5. `sources = setup.sources` + une source par effet actif du lieu (§2.10) : les `act` premiers effets, chacun
   `{ id: 'place:<id>:<i>', origin: 'place', name: <nom du lieu> }`.
6. Chaque ennemi choisit sa première intention (§4).
7. Déclencheurs `combatStart`.
8. Ouverture du tour 1 (§2.2 sans la fin de round). Une altération posée au départ sur le héros agit selon ses
   règles dès cette ouverture : le Poison du Marais fait perdre ses PV au début du tour 1, l'Entrave de la Citadelle
   réduit le mana du tour 1, le Gel des Cavernes affaiblit les coups du tour 1.

### 2.2 Début du tour du joueur (`startPlayerTurn`)
1. **Fin du round précédent** (sauf au tour 1) : déclencheurs `roundEnd` (lieux), puis entrée en phase des ennemis
   dont le seuil a été atteint pendant la phase ennemie (§4.3), puis retrait de toutes les Marques.
2. `turn += 1` (le tour 1 est posé par `createCombat`). Si `turn > RULES.maxTurns` : défaite, pour le joueur comme pour
   le simulateur (`timedOut`, événement `lost` avec `reason: 'turns'`, recopié dans `RunState.timedOut`). La limite
   s'annonce : à partir du tour `RULES.enrageTurn`, chaque ennemi vivant gagne `RULES.enrageForce` Force à chaque round.
   Puis le délai de chaque pouvoir baisse de 1 (plancher 0) ; un pouvoir qui arrive à 0 émet `powerReady` (§2.8).
3. Événement `turnStart`.
4. Armure du joueur à 0. Épines et Esquive du joueur retirées.
5. Poison du joueur : perd N PV (coup de type `status`), puis N−1. Mort possible.
6. Mana = `max(0, maxEnergy − Entrave)` + le mana gagné pendant la phase ennemie (ex. Trophée de chasse sur une
   mort par Poison) + le mana gardé par la Réserve (§2.8), puis Entrave retirée.
7. Pioche de `RULES.handSize` cartes (§2.6), puis le coup de chance du début de tour (§2.9).
8. Remise à zéro des compteurs par tour (`firstPerTurn`, pioche supplémentaire, `cardsPlayedThisTurn`). Le compteur
   `turn:reserve` garde, pour le tour, la part du mana venue de la Réserve (lecture seule : simulateur, interface).
9. Déclencheurs `turnStart`. `phase = 'player'`. Le mana qu'ils ont donné pendant l'ouverture (Maîtrise, Sablier ;
   mis de côté tant que la phase valait encore `enemy`, §3 effet `energy`) est versé à ce tour-ci, avec son événement
   `energy`. Un seuil de phase atteint pendant les étapes 3 à 9 (avant que la phase vaille `player`) s'applique à ce
   moment (§4.3).

### 2.3 Jouer une carte (`playCard`)
Refus (état inchangé, aucun événement) si : phase ≠ `player`, carte absente de la main, injouable,
coût > mana, cible requise absente ou morte, ou `cardsPlayedThisTurn ≥ RULES.maxCardsPerTurn`.
Si la carte vise un ennemi et qu'un seul est vivant, il est ciblé automatiquement.

1. Paiement du mana (événement `energy`), carte retirée de la main (événement `play`).
2. Résolution des effets dans l'ordre (source = joueur). Si le combat est gagné en cours de route, on s'arrête.
   Carte **Attaque** et Fantôme N sur le joueur : chacun des effets `damage` de la carte elle-même frappe N fois de
   plus (pas les dégâts d'un bonus élémentaire ni d'un déclencheur).
3. Si c'est une carte **Attaque** : la Rage présente au début de la carte est retirée ; celle que la carte pose (Coup de
   bélier : Rage 3) ou qu'un déclencheur pose pendant elle reste pour la prochaine Attaque. De même pour le Fantôme.
4. La carte va en défausse, ou dans les cartes éphémères si elle est Éphémère ou de type Aura (`pouvoir`).
   Une Aura installe son passif (`{ id: 'power:<uid>', origin: 'power' }`) pour le reste du combat.
5. Déclencheurs `cardPlayed` (filtres sur la carte jouée).
6. `cardsPlayedThisTurn += 1`, statistiques.

### 2.4 Fin du tour du joueur (`endPlayerTurn`)
1. Déclencheurs `turnEnd`.
2. Altérations de fin de tour du joueur : Brûlure (perd N, retirée), Saignement −1, Gel −1.
3. Réserve N : `min(N, mana restant)` est mis de côté pour le tour suivant (compteur `energy:reserve`), puis la
   Réserve est retirée.
4. Toute la main va en défausse.
5. `phase = 'enemy'` (ou `lost`).

### 2.5 Tour d'un ennemi (`resolveEnemyTurn`)
L'ordre est celui de `enemyActionOrder` (ennemis vivants au début de la phase ennemie, dans l'ordre du tableau).
Un ennemi invoqué pendant la phase ennemie n'agit pas avant la phase suivante.

1. Événement `enemyTurn`. Armure de l'ennemi à 0, ses Épines et Esquive retirées.
2. Poison : perd N, puis N−1. Mort possible.
3. Action : effets du coup prévu (`intent`), source = l'ennemi, `'target'` = le joueur. Événement `move`.
   L'ennemi exécute toujours le coup annoncé : un seuil de phase atteint pendant la phase ennemie (Épines, Poison,
   déclencheur) est mis en attente et appliqué au début du tour du joueur (§2.2 étape 1, §4.3).
4. Fin de son tour : Brûlure (perd N, retirée), Saignement −1, Gel −1.
5. Choix de l'intention suivante (§4). Événement `intent`.

### 2.6 Pioche
Pour chaque carte : si la main contient `RULES.maxHandSize` cartes, la pioche s'arrête. Si la pioche est vide,
la défausse est mélangée et devient la pioche (événement `shuffle`) ; si les deux sont vides, on s'arrête.
Les pioches dues aux effets (hors début de tour) sont plafonnées à `RULES.maxExtraDrawPerTurn` par tour.

**Pioche choisie** (effet `drawBest`, coup de chance §2.9) : parmi les N premières cartes de la pioche (remélangée
d'abord si elle est vide ; une pioche plus courte est comparée telle quelle), la meilleure selon le rang de qualité
va en main, les autres gardent leur ordre. Rang de qualité (`compareQuality`), dans l'ordre : jouable avant
injouable ; rareté (départ < commune < rare < légendaire) ; coût effectif le plus bas (forge et transformation
comprises, sans modificateurs de combat) ; forgée avant non forgée ; à égalité, la plus proche du dessus.

### 2.7 Mort et victoire
- PV ≤ 0 : `alive = false`, événement `death`.
- Si un ennemi `leader` meurt : toutes les invocations meurent aussitôt.
- Puis déclencheurs `enemyDied`. Le filtre `notLeader` les empêche de réagir à la mort d'un chef : le Cimetière maudit
  ne relève pas un chef, sa mort gagne donc le combat quand il ne reste que des invocations.
- Victoire quand plus aucun ennemi n'est vivant (après ces déclencheurs). Défaite quand le joueur tombe à 0 PV.
- Une fois `won` ou `lost`, plus aucune action n'a d'effet.

### 2.8 Pouvoirs du héros (`usePower`)
Chaque héros a deux pouvoirs (`HeroDef.powers`, données dans `src/game/data/powers.ts`) : l'emplacement 1 est connu
au départ, l'emplacement 2 vient de l'arbre. La run donne les pouvoirs équipés dans `CombatSetup.powers` ;
`CombatState.powers[i]` est l'emplacement `i + 1` (`{ id, upgraded, cooldown, wait }`), absent tant qu'il n'est pas
donné. Un pouvoir a un coût en mana (0 à 2), un délai (2 à 5 tours) et une version améliorée (`upgrade`).

**Un pouvoir n'est pas une carte.** Il n'est dans aucune pile, ne compte ni dans `cardsPlayedThisTurn` ni dans les
cartes jouées, ne déclenche pas `cardPlayed` (passifs, Auras, nœuds de l'arbre, reliques), ne profite pas de la Rage ni
du Fantôme et ne les consomme pas, n'est pas touché par `costDelta`, n'avance aucun compteur `everyN`. Ses dégâts
sont des coups d'attaque normaux (§3, physiques) : Force, bonus de dégâts, Marque, coup double, Esquive, armure et
Épines s'appliquent. L'Entrave le gêne comme les cartes (moins de mana), le Gel réduit ses dégâts.

Refus (`canUsePower`, état inchangé, aucun événement), dans l'ordre : `phase` (pas le tour du joueur), `empty`
(emplacement vide), `cooldown` (`wait > 0`), `energy` (coût > mana), `target` (pouvoir qui vise un ennemi sans
cible valide : celle donnée si elle vit, sinon l'unique ennemi vivant), `nothing` (aucun effet n'aurait de prise,
pour ne pas gâcher le délai : rien à doubler, aucune armure, aucune Attaque en défausse ou main pleine, cible sans
l'altération visée, aucun autre ennemi vivant ou moitié nulle, altération sur soi déjà au plafond).

Résolution : mana payé (événement `energy`), `wait = cooldown`, événement `{ t: 'power', slot, powerId, targetUid }`
(`slot` = indice dans `CombatState.powers`), puis les effets dans l'ordre, source = le joueur. Aucun déclencheur ne
suit un pouvoir. Délai : `wait` baisse de 1 au début de chaque tour du joueur à partir du tour 2 (§2.2) ; un pouvoir
de délai 3 utilisé au tour 1 revient au tour 4. Délai effectif `max(RULES.minPowerCooldown, délai + cooldownDelta)`.

Altérations des pouvoirs (sur le héros) :
- **Fantôme** N (plafond `RULES.maxFantome`) : la prochaine carte Attaque ajoute N coups à chacun de ses effets
  `damage` (§2.3), puis il est retiré. Reste d'un tour à l'autre tant qu'aucune Attaque n'est jouée.
- **Réserve** N (plafond `RULES.maxReserve`) : fin du tour du joueur, `min(N, mana restant)` passe au tour suivant
  (§2.4), puis elle est retirée.
- **Écho** (1 au plus, `RULES.maxEcho`) : le prochain bonus élémentaire résolu dont la source est le joueur
  (Catalyse, Résonance, effet `elementProc` ; l'élément physique n'en a pas) double sa valeur de base (Brûlure 3 → 6,
  Gel 2 → 4 puis plafond, foudre 4 → 8 dégâts en un coup, Poison 3 → 6, arcane Pioche 1 → 2) ; les bonus
  d'altération (`statusBonus`) s'ajoutent ensuite une fois. L'Écho est consommé au moment de ce bonus : un bonus
  imbriqué ou suivant n'est pas doublé. Il reste d'un tour à l'autre tant qu'aucun bonus n'a lieu.

Leur texte s'écrit par leur tournure (« Prochaine Attaque : +2 coups », « Garde jusqu’à 2 mana inutilisé pour le
prochain tour », « Double ton prochain bonus élémentaire »), dont un morceau porte le mot-clé au survol. En combat,
le texte d'un pouvoir donne ce qu'il fera maintenant (armure du moment, Rage avant et après, carte qui reviendrait,
PV perdus, cumuls transmis) ; les Attaques en main comptent les coups du Fantôme en attente (« 3×4 », ton `up`) et
une carte affiche son bonus élémentaire doublé par un Écho en attente.

### 2.9 Chance en combat
Chance de 0 à `RULES.maxLuck` : `combatLuck = clamp(CombatState.luck + Σ modificateurs luck des sources, 0, 10)`.
`CombatState.luck` vient de `CombatSetup.luck` (Chance de base du héros + gains de la run) ; les sources portent le
reste (lieu, et ce que la run y met). Un **coup de chance** est le tirage `rand × 100 < Chance × RULES.luckRollPct`,
avec le générateur du combat. **À Chance 0, aucun tirage** : le générateur n'avance pas.

Au début de chaque tour du joueur, juste après la pioche de la main (§2.2 étape 7) et avant les déclencheurs
`turnStart`, un coup de chance donne **une carte de plus** : la meilleure des `RULES.luckyDrawAmong` (3) premières
cartes de la pioche (pioche choisie, §2.6), les deux autres gardent leur ordre. C'est une pioche de début de tour :
hors plafond `maxExtraDrawPerTurn`, jamais au-delà de la main pleine. Événement `{ t: 'draw', uid, lucky: true }`.
Aucun tirage quand la main est pleine ou quand pioche et défausse sont vides.

**Pari** (effet `gamble`) : réussit avec `luckGamble(pct, Chance)` % = `min(RULES.luckGambleCap, pct +
RULES.luckGamblePts × Chance)` (un pari déjà au plafond ne bouge pas), tirage avec le générateur du combat, puis les
effets de `success` ou de `failure`. Événement `{ t: 'gamble', pct, won }`. Le texte donne le pourcentage effectif.

### 2.10 Lieux
Chaque lieu a 1 à 3 effets ordonnés (`PlaceDef.effects`, un modificateur ou un déclencheur par effet, chacun avec son
ton). Un combat de l'acte N (`CombatState.act`) applique les `min(N, nombre d'effets)` premiers, boss compris, chacun
dans sa source `place:<id>:<i>` : compteurs de déclencheur séparés (le 2e mort relevé du Cimetière a son propre
`everyN`), et le rond du panneau peut pulser seul (événement `trigger` de cette source).

**Source neutre** : une altération posée par un déclencheur de lieu ne reçoit aucun bonus (`statusBonus` du héros, de
l'arbre, de ses reliques ou du lieu lui-même) : le lieu pose exactement le nombre écrit (Marais : Poison 2
exactement sur l'Ombre aux Toxines). Les autres effets d'un lieu suivent les règles ordinaires.

Texte (`describePlace(place, act)`) : une ligne par effet, `PLACE_TEXT_MAX` (28) caractères au plus, avec son glyphe,
son ton et son rang. Tournures propres aux lieux : « Chance +N », « Héros : Gel 1 au départ » (altération sur soi au
début du combat ; « Tous : », « Ennemis : » selon le côté), « Héros : −N mana au tour 1 » (Entrave), « Un ennemi
esquive N coup », « Ennemis : N armure au départ », « Un mort se relève », « Un 2e mort se relève », « Ennemi
vaincu : +N XP », « −2 PV par round pour tous », « Poison +1 par application ». Sans acte, toutes les lignes.

## 3. Calcul d'un coup (`damage`)

Tout effet `damage` est un **coup d'attaque**, quelle que soit sa source (carte, ennemi, déclencheur).
Pour chaque coup, de la source S vers la cible T :

1. Base = `amount` (déjà modifié par la forge et la transformation de carte).
2. + Force de S.
3. + Rage de S (seulement pour une carte Attaque du joueur).
4. + modificateurs `damageBonus` de S applicables (côté, élément du coup, `vsStatus`, seuils de PV).
5. + `bonusVsBlock` si T a de l'armure avant le coup.
6. + `scalePerAlly` × nombre d'alliés vivants de S (hors S).
7. + Marque de T.
8. − Gel de S. Résultat plancher 0.
9. Coup double (joueur seulement) : chance = somme des `critChance`, plafonnée à `RULES.maxCritPct`.
10. Esquive de T > 0 : une charge consommée, le coup est annulé (`dodged`), on s'arrête là pour ce coup.
11. Armure : `pierce` ignore jusqu'à N points d'armure (non consommés). Le reste de l'armure absorbe.
12. T perd les PV restants. Événement `hit`.
13. Saignement de T : perd N PV de plus (coup `status`), même si le coup a été entièrement absorbé.
14. `onHit` : altération appliquée à T.
15. Épines de T : S perd N PV (coup `thorns`).
16. Mort éventuelle de T puis de S ; changement de phase d'un ennemi (§4.3).

Après tous les coups d'un effet : `lifesteal` soigne S une fois si au moins un coup a fait perdre des PV. Pour le
joueur, ce soin est plafonné à `RULES.maxLifestealPerCombat` PV par combat (compteur `lifesteal`) ; celui des ennemis
ne l'est pas.
Cibles : `'target'` (les coups restants sont perdus si la cible meurt), `'allEnemies'` (tous les coups sur chaque
adversaire vivant), `'randomEnemy'` (cible retirée à chaque coup).

Les pertes de PV `status`, `thorns` et `direct` (`loseHp`) ignorent armure, Esquive et modificateurs.

**Autres effets**
- `block` : armure ajoutée. `heal` : × (1 + somme des `healPct` du côté de la cible / 100), arrondi bas, plafonné aux PV max.
- `status` : cumuls + `statusBonus` de la source (aucun bonus pour un lieu, §2.10). Plafond `RULES.maxStatusStacks`
  (`RULES.maxDodgeStacks` pour l'Esquive, `RULES.maxGelStacks` pour le Gel, `RULES.maxFantome`, `RULES.maxReserve`,
  `RULES.maxEcho` pour les altérations des pouvoirs).
- `energy` : ajout direct ; pendant la phase ennemie, mis de côté pour le prochain tour du joueur (§2.2 étape 6) ;
  pendant l'ouverture du tour du joueur (déclencheurs `turnStart`), versé à ce tour-ci (§2.2 étape 9). `draw` : §2.6.
- `xp` : × (1 + `xpPct` cartes et toutes sources / 100), arrondi bas, dans la limite de `RULES.maxCardXpPerCombat`.
- `elementProc` : applique `ELEMENT_PROC` de l'élément à la cible (dégâts : coup d'attaque normal ; pioche : au joueur) ;
  doublé par un Écho (§2.8).
- `summon` : ajoute des ennemis (dans la limite de `RULES.maxEnemies` ennemis et de `RULES.maxSummons` invocations
  vivantes), qui choisissent aussitôt leur intention.
- `addCard` : copie temporaire (`temporary: true`) en main (en défausse si la main est pleine) ou en défausse.
- `blockToDamage` (Charge) : l'armure de la source tombe à 0 (événement `block` d'un montant négatif), puis un coup
  d'attaque sur la cible, de base l'armure perdue + `bonus` (Force, bonus de dégâts, Marque, coup double ; pas la Rage).
- `multiplyStatus` (Sang bouillant) : les cumuls de la source × `factor`, plafonds normaux, sans `statusBonus`.
- `spreadStatus` (Contagion) : chaque autre adversaire vivant de la source gagne `floor(cumuls de la cible × ratio)`
  de chaque altération (ratio 1 par défaut), sans `statusBonus`, plafonds normaux.
- `recall` (Récupération) : la carte de ce type la plus récemment défaussée revient en main si la main n'est pas
  pleine (événement `recall`). Les cartes éphémères ne sont jamais en défausse.
- `detonate` (Mise à mort) : l'altération de la cible est retirée, puis elle perd `cumuls × perStack` PV (cumuls lus
  avant le retrait ; perte directe : ni armure, ni Esquive, ni bonus de dégâts). Mort possible.
- `resetPowers` : tous les pouvoirs du joueur sont prêts (événement `powerReady` pour chacun).
- `drawBest` : pioche choisie (§2.6), comptée comme une pioche due à un effet.
- `gamble` : pari (§2.9).

## 4. Ennemis

### 4.1 Choix de l'intention
- `cycle` : suit `order` (défaut : l'ordre des coups) en boucle. `firstMove` impose le premier coup ;
  le cycle reprend ensuite après ce coup. `randomStart` : position de départ aléatoire.
- `random` : tirage pondéré ; un coup ne peut pas être choisi plus de `maxRepeat` fois de suite (défaut 2).
- Un coup qui ne fait qu'invoquer est écarté si aucune invocation n'est possible (plateau plein ou
  `RULES.maxSummons` atteint) et qu'une alternative existe.

### 4.2 Intention affichée (`previewIntent`)
Valeurs exactes de la prochaine action : dégâts par coup calculés par les étapes 1 à 8 du §3 (sans aléatoire,
sans armure ni Esquive du joueur), nombre de coups, armure, soin (modificateurs compris), altérations, invocations.
Une altération à l'impact (`onHit`) est annoncée avec ses cumuls par coup (`perHit`) et son total si tous les coups
portent ; le vol de vie est annoncé à part (`lifesteal`, bonus de soin compris).
L'annonce compte aussi les altérations que lui donneront les alliés qui agissent avant lui et n'ont pas encore agi
(ex. « Ordre royal » : Force à tous ; marque `acted:<uid>` pendant la phase ennemie). Elle peut encore changer pendant
la phase ennemie si un allié meurt ou arrive avant son action (`scalePerAlly`) ; juste avant l'action, elle est exacte.
Les icônes sont déduites des effets : `damage` → attaque, `block` → défense, `heal` → soin, `summon` → invocation,
altération sur le joueur, y compris à l'impact → malédiction (Entrave → vol), perte de PV du joueur (`loseHp`) et
carte ajoutée (`addCard`) → malédiction, vol de vie → soin, altération sur soi ou ses alliés → renfort. Un coup sans
effet reconnu → mystère.
Un test vérifie que les dégâts, altérations et soins annoncés égalent ceux de l'action, armure comprise.

### 4.3 Phases
Un ennemi atteint une phase quand ses PV sont à `belowHpPct` % de ses PV max **ou moins**. Il entre alors dans la
phase la plus avancée atteinte : événement `phaseChange`, effets `onEnter`, curseur remis à 0, nouvelle intention
tirée dans les coups de la phase (événement `intent`).
- Pendant le tour du joueur (`phase = 'player'`, mise en place comprise), l'entrée est immédiate : l'intention
  affichée change aussitôt.
- Sinon (phase ennemie, ouverture du tour du joueur), elle est mise en attente (compteur `phase:<uid>`). Les phases
  en attente s'appliquent au début du tour suivant du joueur, juste après les déclencheurs `roundEnd` et avant la
  pioche (§2.2 étape 1), ou à la fin de l'ouverture du tour pour un seuil atteint pendant celle-ci (§2.2 étape 9).
  L'ennemi exécute donc toujours l'intention annoncée.

## 5. Passifs

### 5.1 Modificateurs
Côté par défaut : `player`. Ils s'additionnent. Les plafonds de `RULES` s'appliquent.
`costDelta` : modifie le coût des cartes dont le coût de base est ≥ `minCost` (défaut 0) ; `firstTurnOnly` limite au tour 1.
Jamais le coût d'un pouvoir.
`luck` : Chance du joueur +N (§2.9), dans la borne `[0, RULES.maxLuck]`.

### 5.2 Déclencheurs
Pour chaque source, chaque déclencheur dont le moment correspond et dont le filtre passe :
compteur `everyN` (une occurrence sur N, compteur sur tout le combat), `firstPerTurn`, `limit` par combat ;
pour `enemyDied`, `notSummon` (ignore les invocations) et `notLeader` (ignore les chefs).
À chaque déclenchement : événement `trigger`, puis effets. Source des effets : le joueur (`side: 'player'`),
ou chaque combattant vivant du côté indiqué pour les lieux. `'target'` = la cible de la carte déclenchante
si elle vit, sinon un ennemi aléatoire. Profondeur de déclenchement imbriqué plafonnée à 4.

## 6. Coût en mana et anti-abus

- Coût = coût de base (forge comprise) + `costDelta` de la transformation + modificateurs `costDelta`, plancher 0.
  Comme les réductions s'additionnent jusqu'à 0, aucune carte du joueur ne réduit les coûts : deux copies d'une
  réduction rendraient des cartes gratuites et réutilisables. Maîtrise donne donc +1 mana par tour (vague 3) au lieu
  de « coût −1 ». Aucun lieu ne touche plus aux coûts (Cavernes glacées pose Gel 1 au héros à la place) ; le
  modificateur `costDelta` reste dans le moteur.
- Une carte de coût 0 qui pioche (pioche choisie comprise), donne du mana, de l'XP ou soigne doit être **Éphémère**,
  y compris quand ces effets sont l'issue d'un pari (Coup de dés).
- Un pouvoir n'est pas une carte : son délai (2 tours au moins, toutes réductions comprises) l'empêche de servir
  deux tours de suite, sauf `resetPowers` (une fois par combat dans l'arbre).
- Toute carte qui soigne doit être Éphémère (pas de soin infini en faisant traîner un combat). Le vol de vie d'une
  carte (ex. Lame vampirique) est l'exception : il est plafonné à `RULES.maxLifestealPerCombat` PV par combat.
- Toute carte qui donne de l'XP doit être Éphémère, et l'XP des cartes est plafonnée par combat.
- Garde-fous moteur : cartes par tour, pioches par tour, tours par combat (voir `RULES` et §2.2).

## 7. Run

### 7.1 Démarrage (`newRun`)
`newRun(heroId, seed, { id?, tree? })` : version 2, identité `id` (défaut `run-<graine>` ; le magasin la tire comme
la graine), allocation de l'arbre du profil `tree` (copie validée, dans l'ordre de l'arbre ; invalide ou absente :
aucun nœud), `nextTree: null`, `treePoints: 0`, PV perdus 0, PV max de base = PV max du héros (§7.14), Chance de la
run 0, `maxEnergy = RULES.baseEnergy`, `RULES.startGold` or, niveau 1, XP 0, deck de départ (`uid` `d1`, `d2`…),
acte 1, carte générée, écran `map`, aucun nœud courant.

### 7.2 Carte d'acte
`RULES.actFloors` rangées (la dernière est le boss), `RULES.mapWidth` colonnes. Tracé :
1. `RULES.mapPaths` chemins partent de colonnes distinctes. À chaque rangée, dans un ordre tiré au sort, chacun monte
   de −1, 0 ou +1 colonne sans croiser une arête déjà posée (tout droit ne croise jamais rien), en préférant une case
   encore libre : deux chemins fusionnés peuvent se séparer.
2. Arêtes latérales : entre deux cases occupées de colonnes voisines, une arête est ajoutée avec la chance
   `RULES.mapSideEdgePct` %, si elle ne croise aucune arête.
3. Le tracé est conforme si chaque rangée de 1 à celle qui précède le repos a au moins 2 nœuds, si chaque tiers de la
   carte a un nœud à plusieurs sorties et si, depuis chaque nœud de la rangée 1, un embranchement reste possible.
   Sinon il est retiré, `RULES.mapTraceAttempts` fois au plus (puis le moins fautif est gardé).
Les nœuds sont les cases occupées ; toute la rangée avant le boss pointe vers le boss.
Types par rangée : rangée 0 = combat ; rangée `RULES.mapTreasureRow` = trésor ; avant-dernière rangée = repos ;
dernière = boss. Ailleurs, tirage pondéré selon `RULES.mapKindWeights` ; pas d'élite, de marchand ni de repos avant la
rangée `RULES.mapFirstSpecialRow` ; jamais deux nœuds spéciaux identiques à la suite sur un chemin (élite, marchand,
repos) ; au moins un marchand par acte (s'il n'y en a aucun, un combat ou un événement d'une rangée libre, dès la
rangée `RULES.mapFirstSpecialRow`, le devient) ; au moins `RULES.minFightsPerPath` combats (combat ou élite, boss non
compris) sur tout chemin de la rangée 0 au boss. Tant qu'un chemin en a moins, un de ses nœuds non imposés, tiré au
sort, devient un combat : un événement d'abord, sinon un repos, sinon un marchand s'il en reste un autre dans l'acte.
Ces conversions s'ajoutent aux poids de `RULES.mapKindWeights` : la part réelle de combats est plus haute que son
poids. Chaque combat, élite et boss reçoit un lieu (tiré dans `act.places`) et une rencontre
(tirée selon `kind` et l'acte, différente de celle du parent si possible). Chaque événement reçoit un `eventId`
(sans répétition dans l'acte si possible). `x` = colonne normalisée avec un léger décalage aléatoire.

### 7.3 Nœuds (`selectNode`)
Seulement un nœud de `availableNodes` et seulement depuis l'écran `map`.
- Combat, élite, boss (`startCombat`, aussi pour l'issue `fight` d'un événement) : l'allocation qui attendait
  (`nextTree`) entre en vigueur (`tree = nextTree`, `nextTree = null`), puis les PV sont recalculés (§7.14). Puis
  `combat = createCombat(...)` avec les PV et PV max dérivés, `maxEnergy`, `luck` = Chance de base du héros +
  `RunState.luck`, `powers = equippedPowers(run)` (§7.7), `cooldownDelta = treeCooldownDelta(run, kind)`, l'acte de la
  run, `sources = buildSources(run, kind)` et le deck effectif (`runCard` sur chaque carte, §7.7 ; le deck du combat
  n'est jamais recopié dans la run). Écran `combat`.
- Événement : écran `event`. Marchand : boutique générée (§7.8), écran `shop`. Repos : écran `rest`.
- Trésor : une relique (commune ou rare) non possédée, rares relevées par la Chance de la run (§7.13), écran
  `treasure`. `takeTreasure` ouvre le coffre : la relique est gagnée et l'écran reste pour la montrer ;
  `leaveTreasure` (« Continuer », ou « Partir » d'un coffre vide) ramène à la carte.

### 7.4 Fin de combat (`combatFinish`)
- PV : `hpLost += PV au départ du combat − PV à la fin`, plancher 0 (§7.14).
- Défaite : écran `defeat` (PV affichés à 0, ou les PV restants après la limite de tours).
- Victoire : le combat, l'élite ou le boss est compté (un boss avant le recalcul des PV : Robustesse le lit aussitôt).
  XP = `combat.xpEarned` + `RULES.xpPerVictory[kind]` × (1 + (`xpPct` 'all' des sources hors combat + `xpPct` 'all'
  des effets du lieu) / 100), arrondi bas. Or tiré dans `RULES.goldPerVictory[kind]`, × (1 + Bourse / 100), arrondi
  bas. Élite : une relique non possédée (commune ou rare, rares relevées par la Chance du combat). Boss : une relique
  de rang `boss` (tirage uniforme). Cartes proposées : §7.6, avec la Chance du combat (`combatLuck`, lieu compris).
  Or et relique sont ajoutés tout de suite. Écran `reward`.
- Montée de niveau : tant que `xp ≥ xpToNext(level)`, on retire le seuil, `level += 1`, `pendingLevelUps += 1` et
  `treePoints += RULES.treePointsPerLevel` (§7.7).

### 7.5 Après les récompenses
`pickCardReward` (une carte des choix, ou `null` pour passer) puis : s'il reste des niveaux à montrer, écran
`levelup` (sans choix : il montre le niveau atteint et les points d'arbre gagnés, `levelUpInfo`) ; sinon, après un
boss : `actComplete`, ou `victory` après le dernier acte du contenu ; sinon `map`. La même suite s'applique après un
événement (`eventContinue`) et après `closeLevelUp` (qui remet `pendingLevelUps` à 0).

### 7.6 Cartes proposées
`RULES.cardRewardChoices` cartes distinctes après un combat ; après une élite ou un boss, Flair en donne
`RULES.maxCardRewardChoices` (4). Chaque carte vient du pool du héros avec la probabilité `RULES.heroCardShare`, sinon du
pool commun. Rareté selon `RULES.cardRarityWeights` (combat), `RULES.eliteCardRarityWeights` (élite) et
`RULES.bossCardRarityWeights` (boss), relevée par la Chance (§7.13). Un coup de chance, tiré avant les cartes, en
ajoute une (`RewardState.lucky`), jamais au-delà de `RULES.maxCardRewardChoices` : avec Flair, aucun tirage. Jamais de
carte `base`. Une carte qui porte `unlock` n'est dans les pools (récompenses, marchand, cartes tirées par un
événement) que si son nœud est en vigueur. Repli sur une autre rareté si le tirage est vide.

### 7.7 Arbre de compétences et montée de niveau
La montée de niveau ne propose plus de choix : chaque niveau gagné donne `RULES.treePointsPerLevel` point d'arbre
(`RunState.treePoints`), versé au profil du joueur aussitôt (§7.15) et dépensable aussitôt. L'arbre
(`src/game/data/tree.ts`, `Content.tree`) est un seul arbre pour les quatre héros, gardé dans le profil d'une run à
l'autre : quatre branches communes (Force, Armure, Chance, Pouvoirs) et une branche Héros dont chaque nœud a une
version par héros (`TreeNodeDef.heroes`, la version du héros de la run remplace nom, texte, glyphe et gains).

- **Rangs, coûts, fourches.** Un nœud du rang k s'achète si un nœud du rang k − 1 de sa branche est acheté (le rang 1 :
  toujours) et si le profil a assez de points (`TreeNodeDef.cost`). Deux nœuds du même rang d'une branche forment une
  fourche : un seul des deux. Cliquer sur l'autre côté les échange sans frais ; les rangs du dessus restent valides.
  Allocation valide (`isValidAllocation`) : identifiants connus, sans doublon, rang inférieur présent, un nœud par
  rang et par branche.
- **Oubli** (`resetTree`) : tous les nœuds rendus, `points = earned`, gratuit et sans limite. Pas de remboursement
  d'un nœud seul.
- **Où et quand** : hors combat seulement (carte, tout écran de run hors combat, montée de niveau, fin de run, et entre
  deux runs) ; refusé tant qu'un combat est en cours, run en mémoire ou sauvegardée sur l'écran `combat`
  (`editTree` → `refused: 'combat'`). Le profil change tout de suite ; la run reçoit l'allocation par l'action
  `setTree` (refusée sur l'écran `combat` ou pour une allocation invalide) et la garde dans `nextTree` (null si elle
  égale celle en vigueur) jusqu'au début de son prochain combat (§7.3). Repos, marchand, butin, événements et PV max
  affichés lisent donc l'allocation du dernier combat.
- **Application en direct.** Rien de ce que l'arbre donne n'est inscrit dans le deck ni dans les PV : tout est relu
  depuis `RunState.tree`. Passifs : une source `tree:<id>` (origine `tree`, nom de la version) par nœud en vigueur qui
  porte des modificateurs ou des déclencheurs ; `combatKinds` les limite à ces sortes de combat, et hors combat (XP,
  soins, Chance) seuls comptent les nœuds sans `combatKinds`. PV max : `maxHp` des nœuds, plus `maxHpPerBoss` × boss
  vaincus de la run. Pouvoirs : emplacement 1 du héros (amélioré par `upgradePower: 1`), emplacement 2 avec
  `powerSlot` (amélioré par `upgradePower: 2`) ; `cooldownDelta` des nœuds de la sorte du combat (le moteur garde le
  plancher `RULES.minPowerCooldown`). Transformations (`cardMod`) : toutes les copies concernées, celles obtenues plus
  tard comprises (`runCard(run, inst)` = `{ ...inst, mod: inst.mod ?? mod de l'arbre }`) ; une transformation déjà
  inscrite dans l'instance (run migrée) passe avant. Forges en direct (`forgeCards`) : `upgraded: true` sur leurs
  instances effectives, et la forge ne les propose pas. Cartes débloquées : §7.6 ; une carte déjà prise reste dans le
  deck après un oubli. Gains ponctuels, lus au moment de l'événement : `rewardCards` (cartes après une élite ou un
  boss), `restForgeBonus` (§7.9), `goldPct` (§7.4), `shopDiscountPct` et `shopExtraCards` (§7.8). Ce qu'ils ont donné
  reste (or, carte, forge) : un oubli n'a rien à reprendre ni à redonner.
- **Anciennes améliorations** (`Content.upgrades`, `RunState.upgrades`) : plus jamais proposées. Une run v1 migrée
  (§7.12) garde les siennes jusqu'à sa fin : leurs passifs agissent (sources `upgrade:<id>:<n>`, une par cumul), leurs
  PV max, mana max, or, forges et transformations sont déjà inscrits.

### 7.8 Marchand
`RULES.shopCards` cartes (`RULES.shopHeroCards` du héros, les autres du pool commun), raretés de la table « combat »
relevées par la Chance de la run (§7.13), cartes débloquées comprises (§7.6) ; puis `shopExtraCards` cartes du pool
commun (Colporteur) ; prix selon la rareté ± `RULES.shopPriceSpreadPct` %. Puis un coup de chance fait d'une carte au
hasard une bonne affaire : prix × `RULES.luckBargainPct` %, arrondi (`lucky`). Puis une relique (rares relevées par la
Chance) et un retrait de carte (prix `remove + removeStep × removals`, une fois par marchand). Les prix gardés dans
`ShopState` sont ceux sans Marchandage : l'achat et l'affichage passent par `effectivePrice(run, prix)` (− `shopDiscountPct`
%, arrondi au plus proche), cartes, relique et retrait. Le retrait ouvre l'écran `cardSelect` au prix effectif.

### 7.9 Repos
Soin : `RULES.restHealPct` % des PV max (bonus de soin des passifs hors combat compris), borné aux PV perdus et
retiré d'eux, puis `map`. Forge : écran `cardSelect` (`upgrade`, cartes pas encore forgées, forges en direct de l'arbre
comprises) ; annulation possible vers `rest` ; validation vers `map`. Avec Forgeron (`forgeBonus`), la carte choisie
puis `restForgeBonus` cartes de plus, au hasard parmi celles qui restent à forger (aucune : rien).

### 7.10 Événements
Les issues s'appliquent dans l'ordre. Les pertes de PV ne peuvent pas tuer (§7.14). `fight` promet le combat
(`EventState.fight`) : il commence à `eventContinue` (§7.3), une fois le résultat vu. `removeCard` et `upgradeCard` (non aléatoire) ouvrent `cardSelect` avec retour vers `event` ; la
forge aléatoire ne tire que des cartes pas encore forgées. Une carte au hasard vient des pools débloqués (§7.6). Une
relique sans rang écrit est commune ou rare, rares relevées par la Chance ; avec un rang écrit, la Chance n'y change
rien. Issue `chance` : réussite avec `luckGamble(pct, runLuck(run))` %, tirage avec le générateur de la run ; son
issue est gardée (`EventState.won`) et choisit la réplique (`result` réussi, `failResult` raté). Issue `luck` : Chance
de la run + N (`RunState.luck`, bornée à `RULES.maxLuck`). Le résultat reste affiché jusqu'à `eventContinue`.
Un événement pose un seul dilemme : UNE carte (`eventActionIndex`), puis « Partir », le choix sans issue, toujours
le dernier. `eventContinue` avant tout choix fait « Partir » au passage (`leaveEvent`) et quitte aussitôt. Le verso de
la carte écrit ses lignes depuis ses issues (`eventChoiceFace`) : « Gain », « Prix » (perte certaine), « Risque »
(échec d'un pari, combat), la probabilité effective d'un pari sur ses lignes (réussite pour le gain, échec pour le
risque). Retournée, son recto écrit ce qui est tombé (`eventResultFace`, pari résolu) : « Gagné », « Perdu »,
« Suite » (un combat).

### 7.11 Changement d'acte
`nextAct` : acte suivant du contenu, nouvelle carte, soin de `RULES.actHealMissingPct` % des PV perdus (arrondi bas),
écran `map`.

### 7.12 Sauvegarde
La run est sauvegardée dans `localStorage` (`cardshero.run.v2`) après chaque action (combat compris). Toute lecture ou
écriture est protégée (try/catch) ; une sauvegarde illisible ou d'une autre version est ignorée. À la lecture, elle est
validée en profondeur (`isRunState`) : forme complète de la run et du combat, identifiants connus du contenu (héros,
cartes, transformations, ennemis, lieux, rencontres, événements, reliques, anciennes améliorations, acte, nœuds),
`id` (texte non vide), `tree` et `nextTree` (allocations valides, `nextTree` peut valoir `null`), `treePoints` et
`hpLost` (≥ 0), `baseMaxHp` (≥ 1), `luck` (0 à `RULES.maxLuck`), statistiques numériques, données exigées par l'écran
courant (combat, récompense, marchand…). Sinon elle est ignorée. Le combat porte aussi `act` (1 à 3), `luck`
(numérique) et `powers` (pouvoirs connus du contenu, `upgraded` booléen, `cooldown` et `wait` numériques,
`RULES.powerSlots` au plus). `hp` et `maxHp` ne sont jamais crus : `syncRun` les recalcule au chargement. Toute
modification de forme de `RunState` ou `CombatState` qui n'est pas un champ facultatif change la version.

**Migration des runs v1** : sans sauvegarde v2 et avec une `cardshero.run.v1` valide (ancien validateur gardé), la
run devient une v2 : `id = v1-<graine>`, aucun nœud en vigueur (le magasin synchronise ensuite l'allocation du profil
hors combat), PV max de base = PV max, PV perdus = PV max − PV, Chance 0, anciennes améliorations et cartes
transformées gardées, choix de niveau retirés ; les niveaux en attente deviennent des points
(`treePoints = pendingLevelUps × RULES.treePointsPerLevel`, versés par le magasin) et l'écran `levelup` s'affiche dans
sa nouvelle forme. Un combat en cours reçoit l'emplacement 1 du héros (non amélioré, prêt), sa Chance de base et
l'acte de la run. La v2 est écrite, puis la v1 effacée ; une v1 illisible est ignorée.

Historique (`cardshero.history.v1`) : les 50 dernières runs terminées, avec leurs points d'arbre (`RunRecord.points`).
Le profil (§7.15) a sa propre clé : effacer ou finir une run n'y touche pas.

### 7.13 Chance hors combat
`runLuck(run) = clamp(Chance de base du héros + RunState.luck + Σ modificateurs luck des sources hors combat (nœuds sans
combatKinds, reliques), 0, RULES.maxLuck)`. Le butin d'un combat utilise la Chance du combat (`combatLuck`, lieu
compris). Un coup de chance hors combat est `luckyRoll` du moteur avec le générateur de la run : à Chance 0, aucun
tirage. La Chance agit sur :
- les cartes proposées et le marchand : poids rare × (1 + `RULES.luckRarityPct.rare` × Chance / 100), légendaire
  × (1 + `RULES.luckRarityPct.legendaire` × Chance / 100), commune inchangée ; puis une 4e carte (§7.6), une bonne
  affaire (§7.8) ;
- les reliques du trésor, de l'élite, du marchand et des issues sans rang écrit : poids 1, une rare 1 +
  `RULES.luckRarityPct.rare` × Chance / 100 (boss : uniforme) ;
- les paris des événements (§7.10).
Rien d'autre : ni l'or, ni la carte de l'acte, ni les intentions ennemies. Butin, marchand et issues sont tirés une
fois puis sauvegardés : recharger ne relance rien.

### 7.14 PV de la run
La run stocke les PV perdus `hpLost` (≥ 0) et les PV max sans l'arbre `baseMaxHp` ; `hp` et `maxHp` en sont des copies
dérivées, recalculées par `syncRun` après chaque action du réducteur, dans `newRun` et au chargement, jamais écrites
ailleurs : `maxHp = baseMaxHp + PV max de l'arbre` (§7.7) ; `hp = clamp(maxHp − hpLost, 1, maxHp)` (plancher 0 sur
l'écran `defeat`). Soin hors combat de N : `hpLost = max(0, hpLost − N)`. Perte hors combat de N : `hpLost =
min(hpLost + N, max(hpLost, baseMaxHp − 1))` (elle ne tue pas). Le plafond se lit sur les PV max sans l'arbre, pour
que les PV perdus stockés ne dépendent pas de l'allocation en vigueur : avec des nœuds de PV max, une perte hors combat
laisse au moins 1 PV plus ceux de l'arbre, et oublier un nœud de PV max avant la perte puis le racheter ne rend rien.
PV max de base + N : les PV actuels montent d'autant ; − N (plancher 1) : `hpLost` baisse d'autant (plancher 0), les PV
actuels ne bougent pas s'ils tiennent sous le nouveau maximum. Un nœud de PV max relève aussi les PV actuels et un oubli les retire ; si un oubli fait passer les PV
max sous les PV perdus, les PV s'affichent à 1 et l'excédent reste dans `hpLost`. Un oubli suivi de la même allocation
redonne exactement les mêmes PV.

### 7.15 Profil du joueur
`cardshero.profile.v1`, hors run (`Profile` : `points` libres, `earned` gagnés en tout, `nodes` achetés dans l'ordre
d'achat, `credits` des runs récentes, `runs` terminées). Invariant : `points ≥ 0` et `points + coût(nodes) = earned`.
- **Versement** (`creditRun(profile, run)`) : les points de la run (`treePoints`) pas encore versés, idempotent par
  `id` de run (`credits`, les 20 runs les plus récentes) : le même état ne verse qu'une fois, un état plus ancien de la
  run ne reprend rien, une autre run verse les siens. Le magasin l'appelle à chaque changement de la run, avant de
  l'écrire. Fin de run (`closeRunInProfile`) : versement, puis la run comptée une fois dans `runs`. Un point versé reste :
  ni oubli, ni défaite, ni abandon ne le reprend.
- **Deux onglets** : le magasin relit le profil enregistré avant chaque écriture (versement, clôture, achat, échange,
  oubli) et applique le changement à ce profil-là ; un autre onglet ne l'efface donc jamais. Il écoute aussi
  l'événement `storage` de la clé du profil : l'arbre affiché et la run en mémoire (au prochain combat, sans la
  réécrire) suivent ce que l'autre onglet a écrit. Les points de la run en mémoire déjà versés à la connaissance de
  l'onglet (`creditRun(profile, run, known)`) comptent même quand l'autre onglet a fait sortir ce versement des 20
  gardés : jamais deux fois. Un stockage qui ne garde pas ce qu'on y écrit (navigation privée, quota) laisse le profil
  en mémoire faire foi.
- **Achat, échange, oubli** : §7.7 (`canBuyNode`, `buyNode`, `resetTree`, `editTree`).
- **Lecture protégée et réparée** (`repairProfile`), jamais d'exception : absent ou illisible → profil vide ;
  nombres non entiers ou négatifs → 0 ; nœuds inconnus ou en double retirés ; `earned` relevé au moins à `points +
  coût` ; allocation invalide, ou `points + coût ≠ earned` (coûts changés par une vague suivante) → oubli complet
  (`nodes = []`, `points = earned`). Pas de points rétroactifs : un profil neuf part de zéro.
