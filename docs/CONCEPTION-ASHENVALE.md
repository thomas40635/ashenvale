# Ashenvale : conception de la vague 5 (Chance, pouvoirs, lieux, arbre)

**État : implémentée.** Cette vague est livrée : ses règles sont passées dans `docs/REGLES.md` (§2.8 à §2.10, §7.7 à
§7.15), qui fait foi, et ses chiffres dans les données. Les chiffres définitifs se lisent dans
`docs/CONTENU-GENERE.md` (généré par `npm run catalog`), leurs mesures et les raisons de chaque réglage dans
`docs/EQUILIBRAGE.md`, les choix encore ouverts dans `docs/DECISIONS-OUVERTES.md`. Les tables des sections 1 à 4
gardent les valeurs de départ du prototype, qui ont guidé l'implémentation ; la section 8.0 liste ce que
l'implémentation, l'équilibrage et la relecture finale ont changé.

Document de conception de la vague. Il fixait les règles, les chiffres et le plan de travail pour que chaque lot
démarre sans deviner. En cas de conflit avec `docs/REGLES.md`, c'est désormais `REGLES.md` qui fait foi.

Vocabulaire : la ressource des cartes s'appelle « mana » à l'écran (`energy` dans le code). « Chance » est la
nouvelle statistique (`luck` dans le code). Un « pouvoir » est une capacité du héros, hors deck ; le type de carte
« Pouvoir » s'affiche « Aura » (2.5). Fantôme, Réserve et Écho sont trois nouvelles altérations du héros, posées par
des pouvoirs. Un « nœud » est une case de l'arbre de compétences ; l'« allocation » est l'ensemble des nœuds achetés.

Mesures : toutes viennent de **prototypes jetables** (copies du moteur dans un dossier de travail), joués par le bot
tactique, 200 runs par héros (graines 1000 à 1199 sauf mention). Marge d'un taux de victoire par héros : environ
±7 points ; de la moyenne des quatre héros : environ ±3,5 points. Elles servent à choisir les ordres de grandeur ; la
vague d'implémentation les refait sur le vrai code (section 6). Les mesures des sections 1 à 3 datent d'avant les
décisions du concepteur, quand la montée de niveau proposait encore trois améliorations ; celles de la section 4
sont celles de cette révision, sans aucune amélioration de niveau.

## 0. Décisions du concepteur

Définitives. Elles l'emportent sur tout le reste ; le document a été révisé pour les suivre et ne garde plus de
variante.

1. **Nom et vocabulaire** : le jeu s'appelle Ashenvale ; la ressource des cartes s'appelle « mana » à l'écran
   (`energy` dans le code).
2. **Arbre de compétences** (section 4) : **un seul arbre**, partagé par les quatre héros, qui s'adapte au contenu
   exclusif de chaque héros (branche Héros, 4.3). Il est **gardé d'une run à l'autre** dans le profil du joueur
   (`cardshero.profile.v1`, hors de la run) et survit aux défaites. Chaque niveau gagné dans une run donne
   `RULES.treePointsPerLevel` point, versé au profil aussitôt et dépensable aussitôt. **La montée de niveau ne
   propose plus de choix** : l'arbre porte tous les gains (statistiques du héros, anciens passifs et améliorations
   de niveau, transformations de cartes, cartes à débloquer, second emplacement de pouvoir, améliorations des
   pouvoirs, Chance). **Oubli gratuit** et redistribution de tous les points à volonté hors combat (carte de l'acte
   et tout écran de run hors combat, montée de niveau, entre deux runs), jamais en combat. Une modification
   s'applique à la run en cours **à partir de son prochain combat**. Les effets sont calculés depuis l'allocation,
   jamais inscrits dans le deck ni dans les PV, pour qu'un oubli soit neutre et ne s'exploite pas (4.6, 4.7).
3. **Pouvoirs** (section 2) : deux emplacements par héros, le 1er connu dès le départ, le 2e débloqué par l'arbre
   (Éveil) ; un coût en mana et un délai ; ils ne copient jamais l'effet d'une carte et ne deviennent jamais
   indispensables.
4. **Chance en combat** (1.3 a) : « augmenter les chances de piocher une carte forte ». Sur un coup de chance au
   début du tour du joueur, il pioche **une carte de plus, la meilleure des 3 cartes du dessus** de la pioche (rang
   de qualité) ; les deux autres gardent leur ordre. À Chance 0, aucun tirage n'a lieu.
5. **Lieux** (section 3) : 1 à 3 effets ; l'acte N applique et affiche les N premiers.
6. **Le type de carte « Pouvoir » s'affiche « Aura »** (2.5) ; l'identifiant `pouvoir` du code ne change pas.
7. **Pas de paliers de difficulté dans cette vague**, même pour un arbre complet : l'arbre complet est accepté
   jusqu'à 90 % de victoires du bot tactique (section 6).

Ce que ces décisions ont imposé, mesures à l'appui (4.10) :

- **Les améliorations de niveau portaient la run.** Sans elles et sans arbre, le bot tactique tombe de 51,0 % à
  1,6 % de victoires (le boss de l'acte 2 gagne 60 % de ses combats). L'arbre doit les remplacer dès la première
  run : le **rang 1** des branches Héros, Armure, Force et Pouvoirs vaut une ancienne amélioration (une
  transformation, +6 PV max, +1 dégât par coup, le second pouvoir) et coûte un point. Une première run, qui dépense
  ses 4 à 5 points au fil des niveaux, gagne 16,9 % des runs (51 % avec les trois améliorations par niveau).
- **Un arbre qui empile tout gagne tout.** Une première version (les 36 anciennes améliorations presque toutes
  reprises, peu de fourches) gagnait 63 % des runs avec 20 points dépensés, 94 % avec 40 et 100 % complète. L'arbre
  retenu (4.2, 4.3) met les anciennes améliorations en **fourches** (un seul des deux nœuds à la fois), garde la
  variété aux rangs 2 et 3 et le combat aux rangs 4 à 6 : 16,9 % à la première run, 44,8 % avec 20 points, 75,8 % avec
  40, 92,3 % avec 60, 93,8 % complet : dans les cibles aux deux premiers stades, trop rapide ensuite. L'arbre complet
  reste au-dessus de la cible de 90 % (trois héros à 96 à 100 %, la Traqueuse à 79 %) : les premiers réglages sont
  écrits en 6.5.
- **Échanger juste avant un repos ou un marchand serait gratuit** si une modification agissait tout de suite :
  d'où « à partir du prochain combat », appliqué à la lettre (4.1, 4.7).
- **Un pouvoir ne double jamais l'arbre** : l'arbre ne donne ni Fantôme ni bonus élémentaire, et le tableau
  d'unicité des pouvoirs (2.2) compare aussi les nœuds.

## 1. Chance

### 1.1 Définition

- Échelle entière de 0 à 10 (`RULES.maxLuck`). Valeur effective : somme des sources, bornée à [0, 10].
- Un **coup de chance** est le tirage `rand(rng) * 100 < Chance * RULES.luckRollPct` (4) : 12 % à Chance 3, 24 % à
  6, 40 % à 10. En combat, avec le générateur du combat (`CombatState.rngState`) ; hors combat, avec celui de la run
  (`RunState.rngState`).
- **À Chance 0, aucun tirage n'a lieu** : aucune graine n'est consommée, le jeu actuel est reproduit à l'identique
  (tests, simulations et sauvegardes inchangés pour un héros sans Chance).
- **Chance et coup double ne se mélangent pas.** La Chance ne touche jamais un nombre de dégâts. Le coup double
  reste à part (`critChance`, plafond 25 %) : dans l'arbre, il est dans la branche Force (Coups redoublés, 4.2),
  jamais dans la branche Chance.
- **Pas de ferme.** Toutes les sources de Chance sont bornées (10 au plus) et ponctuelles. Un coup de chance donne
  une carte, un choix ou un prix, jamais de la Chance ni un tirage de plus. Recharger la sauvegarde ne relance rien :
  récompenses, marchand et issues d'événements sont tirés une fois, puis sauvegardés.
- Identifiant de code : `luck`, parce que `chance` est déjà pris par l'issue d'événement à pourcentage
  (`RunOutcome` `{ kind: 'chance' }`) et par `critChance`.

Calcul :

- En combat : `combatLuck(state) = clamp(state.luck + Σ modificateurs { kind: 'luck' } de state.sources, 0, 10)`.
  `state.luck` vient de `CombatSetup.luck` = Chance de base du héros + `RunState.luck` (gains permanents
  d'événements). Les sources du combat portent le reste (arbre, reliques, lieu, anciennes améliorations d'une run
  migrée).
- Hors combat : `runLuck(run) = clamp(hero.luck + run.luck + Σ modificateurs 'luck' de buildSources(run), 0, 10)`
  (nœuds de l'arbre en vigueur compris).
- Butin d'un combat (cartes proposées, relique d'élite) : `combatLuck(combat)` au moment de `combatFinish`, donc
  avec la Chance du lieu.

### 1.2 Base par héros

| Héros | Chance | Pourquoi |
|---|---|---|
| Sentinelle | 0 | Soldat qui compte sur l'acier ; héros conseillé pour débuter, il garde le profil le plus simple. |
| Ombre | 2 | Voleuse : la chance du tire-laine. Son jeu tient à quelques cartes clés (Fiole de venin, Lacération). |
| Traqueuse | 1 | Instinct du chasseur. |
| Hérétique | 1 | Lit les présages. Son deck de départ est le plus faible sans cartes élémentaires : une 4e carte proposée de temps en temps l'aide à les trouver. |

Ces bases donnent une identité sans toucher à l'équilibre : à Chance 3, l'effet sur la victoire est dans la marge
(1.5). Champ `HeroDef.luck?: number` (défaut 0).

### 1.3 Où la Chance agit

**(a) Pioche (combat), décision 4.** Au début de chaque tour du joueur, juste après la pioche de la main
(`REGLES` §2.2 étape 7) et avant les déclencheurs `turnStart` :

1. Aucun tirage si `combatLuck(state)` vaut 0, si la main est pleine (`RULES.maxHandSize`) ou si la pioche et la
   défausse sont vides.
2. Sinon un tirage `luckRoll(state)` avec le générateur du combat.
3. Sur un coup de chance : **pioche choisie** (`REGLES` §2.6, même aide que l'effet `drawBest`). Si la pioche est
   vide, la défausse est d'abord mélangée et devient la pioche (événement `shuffle`). Parmi les
   `RULES.luckyDrawAmong` (3) premières cartes de la pioche (moins s'il en reste moins), la meilleure selon le rang de
   qualité va en main ; les autres restent sur la pioche, dans leur ordre.
4. C'est une pioche de début de tour : elle ne compte pas dans `maxExtraDrawPerTurn`. Événement
   `{ t: 'draw', uid, lucky: true }`.

Cette règle est celle que le lot moteur a écrite dans `REGLES.md` §2.9 ; les deux textes doivent rester identiques.

**Rang de qualité** d'une carte (`compareQuality(a, b)`, aussi utilisé par la carte Bonne pioche, 4.5) : on compare
dans l'ordre (1) jouable avant injouable, (2) rareté (départ < commune < rare < légendaire), (3) coût effectif le
plus bas (forge et transformation comprises, sans les modificateurs de combat), (4) forgée avant non forgée, (5) à
égalité, la plus proche du dessus. Les copies temporaires (Lances d'Arsenal) ont la rareté de leur carte.

Pourquoi cette règle, et ce qu'elle change par rapport aux essais précédents : « la meilleure des deux cartes du
dessus » ne faisait que réordonner la main (la carte écartée était piochée juste après), et « la plus faible des
six premières défaussée » n'avait aucun effet sur la victoire. La règle du concepteur ajoute une carte, choisie :
elle vaut au moins « une carte de plus » (+6 points à Chance 10 sur l'ancien profil) et donne le sentiment voulu
(la carte en plus est souvent une rare). Mesure sur le profil de l'ancien système, Chance de base (0 à 2) : rien de
mesurable par rapport à « une carte de plus » (Sentinelle, Traqueuse et Hérétique à un point près) ; à Chance 10,
voir 1.5.

**(b) Cartes proposées.** Poids de rareté de chaque carte tirée (combat, élite, boss) :
`rare × (1 + 5 × Chance / 100)`, `légendaire × (1 + 12 × Chance / 100)`, commune inchangée
(`RULES.luckRarityPct = { rare: 5, legendaire: 12 }`). Puis un coup de chance (tiré avant les cartes) ajoute une
**4e carte** au choix : `RewardState.cardChoices` en compte 4 et `RewardState.lucky = true` (la 4e porte un trèfle).
Jamais plus de 4 cartes : quand le nœud Flair (4.2) en donne déjà 4, aucun coup de chance n'est tiré.

**(c) Trésor, relique d'élite, relique du marchand.** Aujourd'hui tirage uniforme ; avec de la Chance : poids 1 pour
une commune, `1 + 5 × Chance / 100` pour une rare. Les reliques d'événement gardent la rareté écrite dans
l'événement (tous les événements actuels la précisent) : la Chance n'y change rien. Les reliques de boss restent
uniformes.

**(d) Marchand.** Raretés des cartes comme en (b) (table « combat »). Puis un coup de chance fait d'une carte du
marchand, tirée au hasard, une **bonne affaire** : prix ÷ 2 arrondi (`RULES.luckBargainPct = 50`),
`ShopState.cards[i].lucky = true`.

**(e) Paris.** Toute issue à pourcentage (issues `chance` des événements, nouvel effet de carte `gamble`) réussit avec
`min(90, pct + 2 × Chance)` % (`RULES.luckGamblePts = 2`, `RULES.luckGambleCap = 90`) ; un pari déjà à 90 % ou plus
n'est pas modifié. Les libellés d'événement n'écrivent plus le pourcentage en dur : `{pct}` dans les données
(« Plonger ({pct} : 70 or, sinon −8 PV) »), remplacé par la valeur effective (« 56 % ») par une aide de la run
`eventChoiceLabel(run, eventId, index)`.

Pas d'autre usage : ni l'or, ni la carte de l'acte, ni les intentions ennemies. L'ancien point « poids des
améliorations de niveau » disparaît avec les améliorations (décision 2).

### 1.4 Sources de Chance

| Source | Chance | Détail |
|---|---|---|
| Héros | 0 à 2 | 1.2 |
| Arbre, branche Chance | +5 en tout | nœuds Trèfle (+1), Fer à cheval (+2), Fortune (+2, fourche avec Marchandage), 4.2 |
| Relique « Dé pipé » | +1 | commune, art `de` (nouveau) |
| Relique « As de trèfle » | +2 | rare, art `trefle` (nouveau) |
| Lieux Ruines, Citadelle damnée | +3, +4 | pour ce combat et son butin (3.3) |
| Événement Vieux puits | +1 | « Faire un vœu (−25 or, Chance +1) » remplace « Faire un vœu (−20 or, +6 XP) » ; nouvelle issue `{ kind: 'luck', amount: 1 }`, qui s'ajoute à `RunState.luck`. Un événement ne revient pas dans le même acte : 3 fois par run au plus. |

Hors lieu, le maximum vaut 2 + 5 + 3 + 3 = 13, plafonné à 10 : il faut la branche entière et deux autres sources
pour l'atteindre. L'amélioration « Bonne étoile » prévue par la version précédente n'existe pas (plus
d'améliorations de niveau) : la branche Chance la remplace.

### 1.5 Effets attendus

Calculés avec les formules ci-dessus, puis mesurés sur le prototype (Chance imposée à tous les héros).

| | Chance 0 | Chance 3 | Chance 6 | Chance 10 |
|---|---|---|---|---|
| Coup de chance | 0 % | 12 % | 24 % | 40 % |
| Cartes piochées en plus par combat (mesure, 3,5 tours) | 0 | 0,5 | 1,1 | 1,7 |
| 4e carte proposée, par run de 12 combats | 0 | 1,4 | 2,9 | 4,8 |
| Récompense de combat : commune / rare / légendaire | 65 / 30 / 5 % | 61 / 33 / 6 % | 58 / 35 / 8 % | 54 / 37 / 9 % |
| Au moins une légendaire parmi 3 (combat, élite, boss) | 14 / 27 / 66 % | 18 / 33 / 71 % | 21 / 37 / 74 % | 25 / 42 / 77 % |
| Relique rare (trésor, élite) | 54,5 % | 58,0 % | 60,9 % | 64,3 % |
| Bonne affaire au marchand | 0 % | 12 % | 24 % | 40 % |
| Pari à 50 % / 60 % | 50 / 60 % | 56 / 66 % | 62 / 72 % | 70 / 80 % |
| Victoire, bot tactique, ancienne règle « une carte de plus » (ancien profil) | 42,1 % | 40,9 % | 43,5 % | 48,0 % |
| Victoire, bot tactique, règle de la décision 4 (ancien profil, Chance imposée, 100 runs par héros) | 46,3 % | | | 55,0 % |

Lecture : la Chance est une statistique lente. Sous 5 points, elle change le butin et donne une carte de temps en
temps sans changer le taux de victoire ; à 10, elle valait +6 points avec l'ancienne règle (« une carte de plus »), et
celle de la décision 4 donne au moins autant (+8,7 points mesurés, 100 runs par héros, marge d'environ ±7). Elle reste
perceptible même faible, parce que chaque coup de chance se voit (trèfle, 1.6). Le bot sous-estime le butin (il ne
compte pas la rareté et lit le pourcentage écrit des paris) : un joueur humain en tirera un peu plus. Pour une Chance
plus sensible, le premier réglage est `luckRollPct` (5 % par point donnerait 50 % à Chance 10), puis `luckyDrawAmong`
(4 au lieu de 3).

### 1.6 Affichage

- **Panneau de stats du héros** (survol du héros, `HeroStatsPanel`) : une ligne « Chance 3/10 » dans `heroStatRows`,
  après le mana, avec le nouveau glyphe `chance` (trèfle, icône `effect-chance`). Le panneau étant lui-même
  l'infobulle du héros, ce que la Chance donne suit la ligne en petit, valeurs calculées, chaînes exactes (exemple à
  Chance 3) :
  - « Début de tour : 12 % de piocher en plus la meilleure des 3 prochaines cartes » ;
  - « Butin : 12 % d'une 4e carte ou d'une bonne affaire, raretés relevées, paris +6 % ».
  À Chance 0, la ligne s'affiche « Chance 0/10 », suivie seulement de « Aucun coup de chance. ».
- Mot-clé `chance` dans `KEYWORDS` : « 4 % de coup de chance par point : en combat, la meilleure des 3 prochaines
  cartes en plus ; au butin, une 4e carte ou une bonne affaire. 10 au plus. »
- **Retour d'un coup de chance en combat** : la carte piochée en plus arrive en main avec un petit trèfle cyan dans
  son coin haut gauche et un éclat cyan bref (`--dur-lucky`, environ 400 ms) ; en animations réduites, le trèfle
  seul, fixe, sans éclat. Le trèfle reste sur la carte tant qu'elle est en main ce tour-ci ; au survol, son
  infobulle dit « Coup de chance : la meilleure des 3 prochaines cartes » (« Coup de chance : une 4e carte au
  choix » sur la 4e carte proposée, « Coup de chance : bonne affaire, prix −50 % » au marchand). Les deux cartes laissées sur la pioche ne
  se montrent pas (information cachée, comme la pioche).
- **Retours hors combat** : la 4e carte proposée et la bonne affaire portent un trèfle dans un coin, le prix réduit en
  ton `up` ; un pourcentage d'événement relevé s'écrit en ton `up`.
- L'ancienne amélioration « Chance insolente » (coup double) ne se propose plus ; pour les runs migrées qui l'ont
  (5.6), elle s'affiche « Coups redoublés », texte « 10 % de coup double » (identifiant `chance-insolente` inchangé).

## 2. Pouvoirs

### 2.1 Règles

- Chaque héros a deux emplacements (`RULES.powerSlots = 2`). Emplacement 1 : son premier pouvoir, dès la première
  run. Emplacement 2 : vide (rond en pointillé) tant que le nœud Éveil de l'arbre (`pouvoirs-eveil`, 4.2) n'est pas
  en vigueur dans la run ; il reçoit alors le second pouvoir du héros. Les pouvoirs ne se choisissent pas : chaque
  héros a exactement deux pouvoirs.
- **Un pouvoir n'est pas une carte.** Il n'est dans aucune pile, ne compte ni dans `cardsPlayedThisTurn` ni dans
  `stats.cardsPlayed`, ne déclenche pas `cardPlayed` (passifs de héros comme Élan ou Catalyse, cartes Aura, reliques,
  nœuds de l'arbre), ne profite pas de la Rage et ne la consomme pas, n'est pas touché par `costDelta`, n'avance aucun
  compteur `everyN`.
- Ses dégâts sont des coups d'attaque normaux (`REGLES` §3) : Force, bonus de dégâts, Marque, coup double, Esquive,
  armure et Épines s'appliquent ; élément physique sauf mention. Ses altérations suivent `statusBonus`, sauf la copie
  de la Contagion.
- **Utilisable** seulement pendant la phase `player`, si le pouvoir est prêt (`wait = 0`), si son coût est ≤ au mana
  disponible, avec une cible valide s'il vise un ennemi (choisie, ou l'unique ennemi vivant), et si son effet a une
  prise (sinon refus `nothing`, pour ne pas gâcher le délai : Sang bouillant sans Rage, Charge sans armure,
  Récupération sans Attaque en défausse ou main pleine, Mise à mort sur une cible sans Marque, Contagion sans autre
  ennemi vivant ou quand la moitié des cumuls de la cible vaut 0, Écho déjà en attente, Lame fantôme ou Canalisation
  au plafond de leur altération). Refus : état inchangé, aucun événement, comme `canPlayCard`.
- **Résolution** (`usePower(state, slot, targetUid?)`) : mana payé (événement `energy`), `wait = délai`, événement
  `{ t: 'power', slot, powerId, targetUid }`, puis les effets dans l'ordre (source : le joueur ; origine
  `{ targetUid, rage: false, element: 'physique' }`). Pas de déclencheur après un pouvoir dans cette vague.
- **Délai** : `wait` baisse de 1 au début de chaque tour du joueur à partir du tour 2 (`REGLES` §2.2, juste après
  `turn += 1`). Un pouvoir de délai 3 utilisé au tour 1 revient au tour 4. Le bouton affiche les tours restants.
  Délai minimum `RULES.minPowerCooldown = 2`, toutes réductions comprises.
- **Prêt au début du combat** (`wait = 0` à la mise en place). Les combats durent 3,5 tours en moyenne (élite 5,3,
  boss 7,8) : un délai de 3 donne 1,5 utilisation par combat commun, 2,1 par élite, 3,0 par boss (mesuré sur la durée
  réelle des combats). Un délai de 4 : 1,2, 1,7 et 2,3. Un délai de 2 : 2,0, 2,9 et 4,1.
- L'Entrave réduit le mana, donc gêne les pouvoirs comme les cartes. Le Gel du joueur réduit leurs dégâts.
- **Valeurs effectives** : en combat, le texte d'un pouvoir (`describePower(def, upgraded, ctx)`) montre ce qu'il fera
  maintenant, en ton `up` ou `down` comme les cartes : Charge « inflige 9 dégâts » (armure du moment, Force comprise),
  Sang bouillant « Rage 4 → 8 », Récupération « Reprends Tir en main » (la carte qui reviendrait), Mise à mort « la
  cible perd 4 PV », Contagion les cumuls transmis. Les Attaques en main comptent les coups du Fantôme en attente
  (une Dague affiche « 3×4 », le 4 en ton `up`), comme elles comptent la Rage.
- **Interface** : un geste sur un pouvoir (clic, touche) suit la file des gestes des cartes : pendant l'animation
  d'une carte il attend la fin, pendant le tour ennemi il est ignoré. Raccourcis : A (emplacement 1) et Z (emplacement
  2), lus sur la lettre de la touche (`e.key`, comme E pour finir le tour) : les mêmes lettres en AZERTY et en QWERTY.
  Ciblage comme une carte qui vise un ennemi (trait de ciblage depuis le bouton). Animations réduites : pas de
  secousse ni de particules ; un effet sur le héros (armure, altération) s'anime sur le héros, comme les cartes qui le
  visent.

### 2.2 Les huit pouvoirs

Texte : généré depuis les effets, comme les cartes (2 lignes au plus ; chaînes exactes en 2.4). Les chiffres sont
ceux retenus après réglage sur le prototype (2.3). « Amélioré » : version donnée par le nœud Discipline (emplacement
1) ou Transcendance (emplacement 2) de l'arbre.

**La Sentinelle** (épée, bouclier, Rage, Épines)

| | Sang bouillant (emplacement 1) | Charge (emplacement 2) |
|---|---|---|
| Glyphe | deux gouttes de sang superposées, la seconde au trait | écu avec trois traits de vitesse |
| Coût, délai, cible | 0 mana, 4 tours, aucune | 0 mana, 3 tours, un ennemi |
| Effet (moteur) | `[{ kind: 'multiplyStatus', status: 'rage', factor: 2 }]` ; sans Rage, refus `nothing` | `[{ kind: 'blockToDamage' }]` ; sans armure, refus `nothing` |
| Texte | « Double ta Rage. » | « Perds ton armure, inflige autant de dégâts. » |
| Amélioré | délai 3 | délai 2 |
| Plus proches | carte Rage (Rage 4, coût 0), passif Élan (Rage 4 chaque 3e Attaque), Fureur (Rage 2 après chaque Attaque), relique Pierre à aiguiser (Rage 3), nœud Premier sang (Rage 2) | Coup de bouclier (5 armure et 5 dégâts), Lance (+6 contre une cible en armure), Bastion, Cuirasse et Ailes de cendre (armure qui revient) |
| Pourquoi ce n'est pas la même chose | aucune source ne multiplie une altération : Sang bouillant ne crée pas de Rage, il récompense l'ordre des cartes (Rage, puis Sang bouillant, puis Frappe double). Pire cas vérifié : Rage forgée 6, Pierre à aiguiser 3 et Premier sang 2 font Rage 11, doublée 22, sur un Tourbillon ; c'est une fois tous les 4 tours, et il faut la relique et le nœud de l'arbre en plus de la carte | aucune source ne convertit l'armure : Charge sert quand l'armure ne servira plus (ennemi qui se renforce, dernier ennemi presque mort) et donne un usage offensif aux armures de début de tour |

**L'Ombre** (dagues, coups multiples, Saignement, Poison, Esquive)

| | Lame fantôme (emplacement 1) | Contagion (emplacement 2) |
|---|---|---|
| Glyphe | dague doublée d'un contour décalé | trois gouttes reliées |
| Coût, délai, cible | 1 mana, 3 tours, aucune | 0 mana, 4 tours, un ennemi |
| Effet (moteur) | `[self('fantome', 2)]` : la prochaine Attaque frappe deux fois de plus avec chacun de ses effets `damage` | `[{ kind: 'spreadStatus', statuses: ['poison', 'saignement'], ratio: 0.5 }]` |
| Texte | « Prochaine Attaque : +2 coups. » | « Moitié du Poison et du Saignement de la cible sur les autres ennemis. » |
| Amélioré | délai 2 | délai 3 |
| Plus proches | transformation Projectile instable (+1 coup, Hérétique), Dague (3×2), Mille lames (3×5), Rage (bonus par coup de la prochaine Attaque) | Nuage toxique (Poison 3 à tous, Hérétique), relique Goutte de venin (Poison 3 à tous au départ), Danse macabre |
| Pourquoi ce n'est pas la même chose | aucune carte n'ajoute de coup à une autre (la transformation change pour toujours les Projectiles de l'Hérétique) ; les coups en plus portent tout ce qui agit par coup (Force, Rage, Saignement de la cible, Dague venimeuse, Lacération). Aucun nœud de l'arbre ne donne de Fantôme (une première version le donnait à tous les héros) | la Contagion ne crée aucun cumul, elle propage ce que l'Ombre a accumulé sur une cible ; elle répond à sa faiblesse connue contre plusieurs ennemis (Hydre, `EQUILIBRAGE.md`) |

**La Traqueuse** (arc, perce-armure, Marque, pièges)

| | Récupération (emplacement 1) | Mise à mort (emplacement 2) |
|---|---|---|
| Glyphe | flèche qui revient en arc de cercle | cible barrée d'une croix |
| Coût, délai, cible | 0 mana, 3 tours, aucune | 0 mana, 4 tours, un ennemi |
| Effet (moteur) | `[{ kind: 'recall', cardType: 'attaque' }]` | `[{ kind: 'detonate', status: 'marque', perStack: 1 }]` |
| Texte | « Reprends en main ta dernière Attaque défaussée. » | « Retire la Marque de la cible : elle perd autant de PV. » |
| Amélioré | délai 2 | délai 3 |
| Plus proches | aucune carte ne reprend une carte de la défausse ; Arsenal crée des Lances, Concentration pioche à l'aveugle | Marquage (Marque 3), Flèche fatale (Marque 4 puis gros coup), passif Œil du chasseur (+3 contre une cible marquée), nœud Traque (Marque +1 par application) |
| Pourquoi ce n'est pas la même chose | la carte revenue est connue (son nom s'affiche au survol) mais doit être payée : c'est un choix de plus, pas du mana ni des dégâts | aucune carte ne consomme la Marque : c'est un finisseur en perte directe (ni armure, ni Esquive). Utilisée en dernier dans le tour, elle ne coûte rien (la Marque tombe à la fin du round) : sa borne est la Marque qu'un tour peut poser, 3 à 7 d'habitude, une dizaine avec Traque |

**L'Hérétique** (feu, glace, foudre, poison, mana)

| | Écho (emplacement 1) | Canalisation (emplacement 2) |
|---|---|---|
| Glyphe | orbe entouré de deux ondes | losange de mana dans un anneau |
| Coût, délai, cible | 0 mana, 4 tours, aucune | 0 mana, 3 tours, aucune |
| Effet (moteur) | `[self('echo', 1)]` : le prochain bonus élémentaire du joueur (Catalyse, Résonance, effet `elementProc`) est doublé | `[self('reserve', 2)]` : en fin de tour, jusqu'à 2 mana inutilisé passe au tour suivant |
| Texte | « Double ton prochain bonus élémentaire. » | « Garde jusqu'à 2 mana inutilisé pour le prochain tour. » |
| Amélioré | délai 3 | jusqu'à 3 mana (`self('reserve', 3)`) |
| Plus proches | passif Catalyse et carte Résonance (le bonus lui-même), Convergence (+1 par coup aux éléments), Pyromane et Hiver éternel (+1 cumul), Sang bouillant (autre doublement) | Méditation (+2 mana, Éphémère), Surcharge (+2 mana contre 4 PV), Maîtrise (+1 mana par tour), reliques Sablier et Cœur de braise |
| Pourquoi ce n'est pas la même chose | Écho ne crée aucun bonus : sans carte élémentaire jouée, il ne fait rien. Il récompense l'ordre (Écho, puis Flammèche : Brûlure 6 au lieu de 3) et prend la valeur du bonus qui suit (Gel plafonné à 3, foudre 8 dégâts, Poison 6) | aucun mana n'est créé, il est déplacé d'un tour à l'autre : il prépare un tour de Météore (3) ou d'Orage (2) |

**Unicité : verdict.** Contenu le plus proche de chaque pouvoir dans tout le jeu (cartes, forges, transformations,
reliques, nœuds de l'arbre et cartes débloquées) :

| Pouvoir | Le plus proche | Verdict |
|---|---|---|
| Sang bouillant | carte Rage ; Pierre à aiguiser ; Premier sang | gardé : il double, il ne donne pas |
| Charge | Coup de bouclier ; Lance | gardé : seul effet qui vide l'armure du joueur |
| Lame fantôme | transformation Projectile instable | gardé ; aucun nœud ne donne de Fantôme |
| Contagion | Nuage toxique ; Goutte de venin | gardé : il déplace, il ne crée pas |
| Récupération | Arsenal ; Concentration | gardé : seul retour de la défausse |
| Mise à mort | Marquage ; Flèche fatale | gardé : seul effet qui consomme une altération ennemie |
| Rémanence (première idée) | passif Catalyse ; carte Résonance | **écarté** : même bonus élémentaire, sans carte |
| Écho | Résonance ; Sang bouillant | retenu : il double un bonus qui doit venir d'une carte |
| Canalisation | Méditation ; Maîtrise ; Sablier | gardé : il déplace le mana, il n'en crée pas |

Le pouvoir 1 de chaque héros doit être utile avec le deck de départ : la Rage de la Sentinelle (carte Rage, Élan), les Dagues de l'Ombre (deux coups de plus), les Tirs de
la Traqueuse, Flammèche et Givre de l'Hérétique (Écho double leur Catalyse). Les pouvoirs 2 demandent une construction
(armure en trop, Poison accumulé, Marques empilées, sorts chers) : ils arrivent avec le nœud Éveil.

### 2.3 Équilibre

Intention : un pouvoir vaut nettement moins que le même mana mis dans une bonne carte, mais il est toujours là (il
ne dépend pas de la pioche). Repères du modèle du bot (`src/game/sim/value.ts`, « PV équivalents ») : une bonne
carte à 1 mana vaut 9 à 13 (Coup de bouclier 10,8, Éclair 11,5, Fiole de venin 10,8, Combustion 13), une carte de
départ 4 à 9,5, une carte à 0 mana 5 à 6 (Rage 5,2, Marquage 5,1, Étincelle 5,8), les deux meilleures 8,8 et 10,5
(Surcharge, Instinct, rares et Éphémères).

| Pouvoir | Coût, délai | Usages par combat (commun / élite / boss) | Valeur d'un usage (modèle) | Meilleure carte du héros au même coût | Comparaison |
|---|---|---|---|---|---|
| Sang bouillant | 0, 4 | 1,2 / 1,7 / 2,3 | Rage +4 : 5,2 ; Rage +6 : 7,8 | Rage 5,2 | une carte Rage gratuite, si on a déjà de la Rage |
| Charge | 0, 3 | 1,5 / 2,1 / 3,0 | armure A convertie : 0,15 × A si l'armure servait, A si elle ne servait plus | Rage 5,2 | rien sans armure en trop |
| Lame fantôme | 1, 3 | 1,5 / 2,1 / 3,0 | deux coups de plus : 6 à 10, plus les effets par coup | Méditation 12 ; Fiole de venin 10,8 | au mieux une bonne carte à 1 mana, rien sans Attaque en main |
| Contagion | 0, 4 | 1,2 / 1,7 / 2,3 | Poison 6 et Saignement 2 sur la cible, 2 ennemis : 7,1 | Attaque rapide 6,5 | rien contre un ennemi seul |
| Récupération | 0, 3 | 1,5 / 2,1 / 3,0 | une Attaque connue en main, à payer : 3 à 4,5 | Instinct 10,5 ; Marquage 5,1 | moins que Concentration (9, deux cartes) |
| Mise à mort | 0, 4 | 1,2 / 1,7 / 2,3 | Marque 4 : 4 PV | Instinct 10,5 ; Marquage 5,1 | moins que Marquage, sauf avec beaucoup de Marque |
| Écho | 0, 4 | 1,2 / 1,7 / 2,3 | un bonus élémentaire de plus : 3 (Brûlure) à 5,4 (Poison) | Surcharge 8,8 ; Étincelle 5,8 | moins qu'Étincelle, rien sans carte élémentaire |
| Canalisation | 0, 3 | 1,5 / 2,1 / 3,0 | mana gardé × 6, environ 3 | Surcharge 8,8 ; Étincelle 5,8 | rien quand tout le mana sert |

Lecture : par usage, aucun pouvoir ne vaut la meilleure carte de son coût ; par combat, un pouvoir vaut à peu près
une carte moyenne de plus dans le deck (une carte d'un deck de 15 est piochée environ 1,2 fois par combat commun). Le
délai empêche l'abus : 1,2 à 2 usages en moyenne par combat commun, et hors Résurgence (une fois par combat) aucun
pouvoir ne sert deux tours de suite (délai 2 au moins).

Mesures du prototype, avec l'ancien système (trois améliorations par niveau) : écart de victoire avec le même contenu
sans pouvoir (moyenne 42,1 %), un seul emplacement actif à la fois, nouveaux lieux non compris. Les versions écartées
sont gardées : elles disent où sont les seuils. Les cibles de la section 6 se mesurent à nouveau sur le profil neuf
du nouveau système.

| Pouvoir, version | Victoire | Écart |
|---|---|---|
| Garde haute, armure = dégâts annoncés (max 10), 1 mana, délai 3 | Sentinelle 71,0 % | +29 |
| Garde haute, max 6, 1 mana | 54,0 % | +12 |
| Garde haute, moitié des dégâts annoncés (max 8), 1 mana | 59,0 % | +17 |
| Garde haute, max 12, 2 mana | 62,5 % | +20,5 |
| **Sang bouillant**, 0 mana, délai 4 (retenu, emplacement 1) | 47,5 % | +5,5 |
| Sang bouillant, 1 mana, délai 4 | 38,5 % | −3,5 (dans la marge) |
| **Charge**, 0 mana, délai 3 (retenu, emplacement 2) | 44,0 % | +2 |
| Lame fantôme (+1 coup), 0 mana, délai 3 | Ombre 61,5 % | +20 |
| Lame fantôme (+1 coup), 0 mana, délai 5 | 60,0 % | +18,5 |
| Lame fantôme (+1 coup), 1 mana, délai 3 | 43,5 % | +2 |
| Contagion (copie entière), 0 mana, délai 4 | 55,5 % | +14 |
| Contagion (copie entière), 1 mana, délai 3 ou 4 | 42,0 à 42,5 % | +0,5 à +1 |
| **Contagion** (moitié), 0 mana, délai 4 (retenu) | 44,5 % | +3 |
| **Récupération**, 0 mana, délai 3 (retenu) | Traqueuse 45,5 % | +4,5 |
| Mise à mort (coup d'attaque de base Marque), 0 mana, délai 4 | 54,0 % | +13 |
| Mise à mort (coup de base 1 ou 2 × Marque), 1 mana, délai 3 | 41,0 à 42,5 % | 0 à +1,5 |
| **Mise à mort** (perte directe = Marque), 0 mana, délai 4 (retenu) | 48,0 % | +7 |
| Rémanence, 0 mana, délai 3 | Hérétique 57,5 % | +13,5 |
| Rémanence, 0 mana, délai 5 (écartée à la relecture : copie de Catalyse) | 52,0 % | +8 |
| Rémanence, 1 mana, délai 3 (avec ou sans Pioche 1) | 42,5 à 45,5 % | −1,5 à +1,5 |
| **Canalisation**, 0 mana, délai 3 (retenu) | 46,0 % | +2 |

Profil de l'ancien système avec le pouvoir 1, les lieux corrigés et la Chance de base, deux plages de graines ;
contenu actuel : Sentinelle 42,0, Ombre 41,5, Traqueuse 41,0, Hérétique 44,0 (plage 1000) :

| Pouvoir 1 | Plage 1000 | Plage 5000 | Moyenne |
|---|---|---|---|
| Sentinelle, Sang bouillant | 53,0 % | 54,0 % | 53,5 % |
| Ombre, Lame fantôme +1 coup (première version, lieux du document) | 40,0 % | 40,0 % | 40,0 % |
| Ombre, Lame fantôme +1 coup (lieux corrigés) | 43,0 % | 43,5 % | 43,3 % |
| **Ombre, Lame fantôme +2 coups (retenu)** | 45,5 % | 48,0 % | 46,8 % |
| Traqueuse, Récupération | 57,0 % | 47,5 % | 52,3 % |
| Hérétique, Rémanence (première version) | 51,5 % | 51,5 % | 51,5 % |
| **Hérétique, Écho** (retenu) | 47,0 % | 50,0 % | 48,5 % |
| Moyenne retenue, écart entre héros | | | 50,3 %, 6,8 points |

Ce que ces mesures apprennent, et qui doit guider tout réglage futur :

- **Le coût est le levier principal.** Le même effet passe de +13 à 20 points (gratuit) à 0 à 2 points (1 mana) : à
  1 mana, le pouvoir prend la place d'une carte qui vaut à peu près autant. Le délai ne compte qu'ensuite : un délai
  de 3 donne 45 % d'usages de plus qu'un délai de 5, mais Lame fantôme gratuite ne perd que 1,5 point en passant de
  3 à 5 (le bot garde le pouvoir pour le meilleur moment). Entre les deux paliers, c'est la valeur de l'effet qui
  règle : Lame fantôme à 1 mana passe de +1 à +2 coups pour sortir l'Ombre du retrait (+3,5 points).
- **La protection vaut deux fois l'attaque.** Le bot gagne ses runs avec les PV qu'il garde jusqu'à l'acte 3 : 2,8 PV
  économisés par combat (Garde haute) valent +29 points. D'où l'abandon de Garde haute, et des pouvoirs qui
  convertissent ou propagent plutôt qu'ils ne protègent.
- **Un pouvoir n'est pas indispensable** quand il vaut moins qu'une bonne carte par usage : c'est le cas des huit
  pouvoirs retenus (tableau du modèle) ; le bot les utilise 1,1 à 1,5 fois par combat, pas à chaque tour.
- **L'Ombre** : avec la première version (+1 coup) et les lieux du document, elle restait à 40,0 % sur 400 runs quand
  les autres étaient à 51 à 55 % (écart 14,5 points, hors cible). Deux causes : Miasmes posait jusqu'à Poison 6 sur
  elle avec ses propres bonus de Poison (corrigé en 3.2), et +1 coup à 1 mana ne vaut pas une carte. Avec +2 coups
  et les lieux corrigés : 46,8 %, écart 6,8 points.
- Mise à mort (+7) reste un peu au-dessus de la cible. Premier réglage si un héros dépasse les autres de plus de 6
  points : Mise à mort délai 5. Sang bouillant délai 5 si la Sentinelle dépasse les autres de plus de 8 points.

### 2.4 Nouveaux éléments du moteur pour les pouvoirs

| Élément | Forme | Règle | Texte généré (chaîne exacte) |
|---|---|---|---|
| Effet `blockToDamage` | `{ kind: 'blockToDamage'; bonus?: number }` | L'armure du joueur tombe à 0 (événement `block` négatif), puis un coup d'attaque sur la cible, de base l'armure perdue + `bonus` (Force, bonus de dégâts, Marque, coup double s'appliquent ; pas la Rage). Sans armure : refus `nothing`. | « Perds ton armure, inflige autant de dégâts » ; en combat « Perds ton armure, inflige 9 dégâts » |
| Effet `multiplyStatus` | `{ kind: 'multiplyStatus'; status: StatusId; factor: number }` | Sur soi : cumuls × `factor`, plafonds normaux, sans `statusBonus`. Sans cumul : refus `nothing`. | « Double ta Rage » (factor 2) ; en combat « Double ta Rage (4 → 8) » |
| Effet `spreadStatus` | `{ kind: 'spreadStatus'; statuses: StatusId[]; ratio?: number }` | Chaque autre ennemi vivant gagne `floor(cumuls de la cible × ratio)` de chaque altération (ratio 1 par défaut). Pas de `statusBonus` (source nulle), plafonds normaux. Tout à 0 : refus `nothing`. | « Moitié du Poison et du Saignement de la cible sur les autres ennemis » (ratio 0,5) |
| Effet `recall` | `{ kind: 'recall'; cardType: CardType }` | La carte de ce type la plus récemment défaussée (la plus proche de la fin de `discardPile`) revient en main si la main n'est pas pleine. Les cartes éphémères ne sont jamais en défausse. Événement `{ t: 'recall'; uid }`. | « Reprends en main ta dernière Attaque défaussée » ; en combat « Reprends Tir en main » |
| Effet `detonate` | `{ kind: 'detonate'; status: StatusId; perStack: number }` | L'altération de la cible est retirée, puis la cible perd `cumuls × perStack` PV (cumuls lus avant le retrait ; perte directe comme `loseHp` : ni armure, ni Esquive, ni bonus de dégâts). | « Retire la Marque de la cible : elle perd autant de PV » ; en combat « … : elle perd 4 PV » |
| Altération `fantome` | cumuls 1 à 3 (`RULES.maxFantome`) | La prochaine carte Attaque ajoute ce nombre de coups à chacun de ses effets `damage`, puis l'altération est retirée (comme la Rage). Reste d'un tour à l'autre tant qu'aucune Attaque n'est jouée. | Effet sur soi : « Prochaine Attaque : +2 coups » ; mot-clé « Fantôme : la prochaine Attaque frappe 1 fois de plus, par cumul. » |
| Altération `reserve` | cumuls 1 à 3 (`RULES.maxReserve`) | Fin du tour du joueur (après `turnEnd`, avant la défausse) : `min(cumuls, mana restant)` passe au tour suivant (compteur `energy:banked` existant), puis l'altération est retirée. | Effet sur soi : « Garde jusqu'à 2 mana inutilisé pour le prochain tour » ; mot-clé « Réserve : garde jusqu'à N mana inutilisé pour le prochain tour. » |
| Altération `echo` | 1 cumul au plus (`RULES.maxEcho = 1`) | La prochaine résolution d'un `elementProc` dont la source est le joueur double la valeur de base du bonus (Brûlure 3 → 6, Gel 2 → 4 puis plafond 3, foudre 4 → 8 dégâts en un coup, Poison 3 → 6, arcane Pioche 1 → 2) ; les bonus d'altération (Pyromane, Hiver éternel, Toxines) s'ajoutent ensuite une fois ; puis l'Écho est retiré. Reste d'un tour à l'autre tant qu'aucun bonus n'a lieu. | Effet sur soi : « Double ton prochain bonus élémentaire » ; mot-clé « Écho : le prochain bonus élémentaire est doublé. » |
| Effet `resetPowers` | `{ kind: 'resetPowers' }` | Tous les pouvoirs du joueur sont prêts (`wait = 0`). Sert au nœud Résurgence. | « Tes pouvoirs sont prêts » |

Une altération sur soi des pouvoirs (Fantôme, Réserve, Écho) s'écrit par sa tournure propre, pas « Fantôme 2 » : le
mot-clé de la tournure porte la définition au survol.

### 2.5 Le type de carte « Pouvoir » s'affiche « Aura » (décision 6)

Le jeu a déjà un type de carte « Pouvoir » (Bastion, Fureur, Danse macabre, Maître toxique, Chasseur, Convergence,
Résonance, Maîtrise ; Cuirasse s'y ajoute). Pour ne pas le confondre avec les pouvoirs du héros, il s'affiche
**« Aura »** (carte qui reste active tout le combat) : « Aura · rare », « Après une Aura ». L'identifiant `pouvoir`
du code ne change pas (types, données, sauvegardes). Deux endroits : `TYPE_NOUNS` de `src/game/engine/text.ts`
(« Après une Aura ») et `src/ui/components/labels.ts`. L'origine d'une source posée par une telle carte reste
`'power'` dans le code ; seul le texte affiché change.

## 3. Lieux

### 3.1 Règle

- Chaque lieu a une liste ordonnée de 1 à 3 effets. Un combat de l'acte N applique et affiche les
  `min(N, nombre d'effets)` premiers, boss compris. Un lieu de l'acte 1 seulement a un effet, un lieu des actes 1 et 2
  en a deux, les autres trois.
- **Texte généré.** Le panneau en haut à gauche (`TopLeft`) est un bloc au style des infobulles : le nom du lieu
  seul en titre (sans le mot « Lieu »), puis un rond par effet, dessiné comme une relique (rond crème, icône d'effet à l'encre),
  sa ligne et ses mots-clés en infobulle ; les reliques du héros ont leur propre bloc dessous (demande du concepteur,
  2026-12-10). Les lignes sont tirées de `describePlace(place, act)` dans `src/game/engine/placeText.ts`. Cette vague
  active le paramètre `act` et les tournures des nouveaux effets (3.3). Chaque ligne fait **28 caractères au plus**
  et se lit sans connaître le moteur : « Héros : Gel 1 au départ » plutôt que « Tour 1 : coût +1 (cartes à 2+) », jugé
  obscur par le concepteur. Les mots-clés de la ligne gardent leur définition au survol, comme sur les cartes.
- Couleur d'une pastille d'effet de lieu (planche du kit) : celle de l'altération ou de l'élément de son glyphe
  (`glyphTone`), sinon le ton de l'effet (favorable cyan, mixte crème, hostile corail) ; en combat, le rond est crème
  comme une relique. Quand un déclencheur du lieu part (événement `trigger` dont
  `sourceId` vaut `place:<id>:<i>`), son rond pulse (rien en animations réduites).
- **Source neutre.** Une altération posée par un déclencheur de lieu ne reçoit aucun bonus d'altération
  (`statusBonus` du héros, de l'arbre, de ses reliques ou du lieu lui-même) : le lieu pose exactement le nombre écrit.
  Sans cette règle, Miasmes donnait Poison 1 + 1 (Marais) + 2 (deux Toxines) + 2 (Maître toxique) = 6 à l'Ombre,
  l'héroïne qui investit dans le Poison.
- Les altérations du héros (Saignement, Épines, Fantôme, Réserve, Écho…) et le compteur du passif (« Rage 2/3 »)
  utilisent le même rond : un seul langage visuel pour « ce qui agit sur moi ».

### 3.2 Données

```ts
export interface PlaceEffectDef {
  /** Ton de l'effet : couleur du rond quand son glyphe n'en a pas. */
  tone: 'favorable' | 'mixte' | 'hostile'
  /** Un seul modificateur ou un seul déclencheur par effet : une ligne de panneau par effet (testé). */
  modifiers?: Modifier[]
  triggers?: Trigger[]
}

export interface PlaceDef {
  id: string
  name: string
  art: ArtKey
  acts: (1 | 2 | 3)[]
  /** Ton d'ensemble (ambiance de la table). */
  tone: 'favorable' | 'mixte' | 'hostile'
  /** Effets dans l'ordre : l'acte N applique les N premiers. 1 à 3. Remplace text, modifiers, triggers. */
  effects: PlaceEffectDef[]
}
```

Pas de texte ni de glyphe dans les données : `describePlace` les tire des effets (glyphes `EffectGlyph`, plus le
nouveau `chance`), comme pour les cartes. Le nom `PlaceEffect` reste celui de la ligne générée (`placeText.ts`).

Moteur : `createCombat` reçoit `CombatSetup.act` et crée **une source par effet actif** (`id: 'place:<id>:<i>'`,
`origin: 'place'`, `name` = nom du lieu) : chaque effet a ses compteurs de déclencheur et son rond peut pulser seul.
`CombatState.act` garde l'acte (le panneau en déduit les lignes). Source neutre : `runTrigger` passe
`neutral: true` dans l'origine quand la source est un lieu, et l'effet `status` appelle alors
`addStatus(ctx, null, …)` (même chemin que la Contagion).

### 3.3 Les huit lieux

« Moteur » donne les modificateurs et déclencheurs exacts (aides de `src/game/data/fx.ts`). « Panneau » est la chaîne
exacte que `describePlace` doit produire (test de chaînes). Les effets 1 reprennent les règles actuelles quand elles
existent : le joueur les connaît déjà. Ce document garde un nom court à trois effets, que le panneau n'affiche pas :
Brume (Forêt, 2), Miasmes (Marais, 2), Herse (Citadelle, 3).

| Lieu (actes) | # | Panneau | Moteur | Glyphe | Ton |
|---|---|---|---|---|---|
| Ruines (1) | 1 | Chance +3 | `modifiers: [{ kind: 'luck', amount: 3 }]` | chance | favorable |
| Bibliothèque interdite (1) | 1 | XP +50 % | `modifiers: [{ kind: 'xpPct', pct: 50, source: 'all' }]` ; `combatFinish` compte aussi ce bonus sur l'XP de victoire (aujourd'hui : XP des cartes +100 %) | xp | favorable |
| Forêt ancienne (1, 2) | 1 | Soins +50 % pour tous | `modifiers: [{ kind: 'healPct', pct: 50, side: 'all' }]` (inchangé) | soin | mixte |
| | 2 | Un ennemi esquive 1 coup | `triggers: [{ on: 'combatStart', effects: [status('esquive', 1, 'randomEnemy')] }]` | esquive | hostile |
| Marais toxiques (2) | 1 | Poison +1 par application | `modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 1, side: 'all' }]` (inchangé) | poison | mixte |
| | 2 | Héros : Poison 2 au départ | `triggers: [{ on: 'combatStart', effects: [self('poison', 2)] }]` (source neutre : 2 exactement) | poison | hostile |
| Cavernes glacées (2, 3) | 1 | Glace +2 | `modifiers: [{ kind: 'damageBonus', amount: 2, element: 'glace', side: 'all' }]` (inchangé) | glace | mixte |
| | 2 | Héros : Gel 1 au départ | `triggers: [{ on: 'combatStart', effects: [self('gel', 1)] }]` (remplace « coût +1 au tour 1 ») | gel | hostile |
| | 3 | Ennemis : 6 armure au départ | `triggers: [{ on: 'combatStart', side: 'enemies', effects: [block(6)] }]` | armure | hostile |
| Cimetière maudit (2, 3) | 1 | Un mort se relève | déclencheur actuel (`enemyDied`, `notSummon`, `notLeader`, `limit: 1`, `summon('squelette-invoque')`) | invocation | hostile |
| | 2 | Ennemi vaincu : +2 XP | `triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [xp(2)] }]` (dans le plafond d'XP des cartes) | xp | favorable |
| | 3 | Un 2e mort se relève | `triggers: [{ on: 'enemyDied', filter: { notSummon: true, notLeader: true, everyN: 2 }, limit: 1, effects: [summon('squelette-invoque')] }]` | invocation | hostile |
| Terres volcaniques (3) | 1 | Feu +2 | `modifiers: [{ kind: 'damageBonus', amount: 2, element: 'feu', side: 'all' }]` (inchangé) | feu | mixte |
| | 2 | −2 PV par round pour tous | `triggers: [{ on: 'roundEnd', side: 'all', effects: [loseHp(2, 'self')] }]` (inchangé) | perte-pv | hostile |
| | 3 | Tous : Force 1 au départ | `triggers: [{ on: 'combatStart', side: 'all', effects: [self('force', 1)] }]` | force | mixte |
| Citadelle damnée (3) | 1 | Ennemis : +1 dégât par coup | `modifiers: [{ kind: 'damageBonus', amount: 1, side: 'enemies' }]` (inchangé) | degats | hostile |
| | 2 | Chance +4 | `modifiers: [{ kind: 'luck', amount: 4 }]` | chance | favorable |
| | 3 | Héros : −1 mana au tour 1 | `triggers: [{ on: 'combatStart', effects: [self('entrave', 1)] }]` | mana | hostile |

Tournures à ajouter à `describePlace` (celles qui existent déjà ne changent pas) :

| Effet | Tournure |
|---|---|
| modificateur `luck` | « Chance +N » |
| `combatStart`, altération sur soi, côté joueur | « Héros : <Altération> N au départ » ; l'Entrave s'écrit « Héros : −N mana au tour 1 » |
| `combatStart`, altération sur soi, côté `all` | « Tous : <Altération> N au départ » |
| `combatStart`, Esquive sur un ennemi au hasard | « Un ennemi esquive N coup » (« coups » au-delà de 1) |
| `combatStart`, armure, côté `enemies` | « Ennemis : N armure au départ » |
| `enemyDied`, invocation, `limit: 1` | « Un mort se relève » (le nom du squelette est sur sa carte ; la tournure actuelle « … en squelette » dépasse 28 caractères) ; avec `everyN: k`, « Un ke mort se relève » |
| `enemyDied`, XP | « Ennemi vaincu : +N XP » |

Notes :

- La Brume vise **un** ennemi au hasard : une première version donnait Esquive 1 à tous les ennemis, et l'Hydre
  (quatre têtes) esquivait quatre coups au tour 1 ; avec aussi Miasmes à Poison 2, la part des runs qui franchissent
  l'acte 2 tombait de 76,6 à 64,0 % (prototype). Version retenue : 70,6 %.
- L'Esquive, l'armure et les Épines posées au départ durent le premier tour du joueur (elles disparaissent au début
  du tour de leur porteur) ; le Gel du héros aussi (il baisse de 1 à la fin de son tour). Ce sont des effets « tour
  1 ».
- La Herse passe par l'Entrave : elle est retirée au début du tour 1 après avoir réduit le mana (`REGLES` §2.2
  étape 6).
- Cavernes glacées : « Héros : Gel 1 au départ » retire 1 dégât à chaque coup du tour 1 (thème de la glace, mot-clé
  connu) ; l'ancien « coût +1 des cartes à 2 et plus au tour 1 » pesait à peu près autant (part des runs qui
  franchissent l'acte 2 inchangée, 3.4) mais ne se disait pas en 28 caractères clairs. Le modificateur `costDelta`
  n'a plus d'utilisateur ; il reste dans le moteur.
- Cimetière : l'effet 3 a son propre compteur `everyN` (deuxième mort qui n'est ni invocation ni chef) ; aucune
  boucle, les squelettes relevés sont des invocations.

### 3.4 Impact attendu

Prototype de l'ancien système, nouveaux lieux seuls (sans pouvoir ni Chance du héros), version du document :

| | Contenu actuel | Nouveaux lieux |
|---|---|---|
| Victoire (moyenne) | 42,1 % | 40,6 % |
| Runs qui franchissent l'acte 2 | 76,6 % | 70,6 % |
| Hydre (létalité) | 15,8 % | 18,4 % |
| Souverain damné (létalité) | 35,3 % | 33,0 % |

Les lieux corrigés (source neutre, Gel des Cavernes) ne changent pas la part des runs qui franchissent l'acte 2 sur le
profil de l'ancien système (78,6 % avant et après), et l'Ombre y gagne 3 points (Miasmes ne double plus sur elle).

- **Acte 1** : un peu plus facile (Ruines Chance +3, Bibliothèque XP +50 % sur toute l'XP). Les combats y coûtent
  toujours 7 PV en moyenne ; l'XP en plus avance un peu les niveaux, donc les points d'arbre.
- **Acte 2** : plus dur, comme voulu (−6 points de runs franchies) : Brume et Miasmes coûtent un tour de mise en
  route.
- **Acte 3** : à peu près neutre : les effets hostiles (armure au départ, deuxième squelette, Herse) compensent les
  favorables (Chance +4, Force pour tous, XP). C'est le levier pour durcir l'acte 3 si l'arbre le rend trop facile :
  passer « Tous : Force 1 au départ » en « Ennemis : Force 1 au départ » ou « Ennemis : 6 armure au départ » à 8.

## 4. Arbre de compétences

### 4.1 Principes

- **Un arbre pour les quatre héros, gardé d'une run à l'autre.** L'arbre vit dans le profil du joueur
  (`cardshero.profile.v1`), pas dans la run : il survit aux défaites, aux abandons et aux runs des autres héros. Ses
  quatre branches communes (Force, Armure, Chance, Pouvoirs) agissent de la même façon pour tous ; la cinquième, la
  branche **Héros**, donne à chaque héros sa propre version de chaque nœud (4.3), et les nœuds Pouvoirs nomment les
  pouvoirs du héros joué.
- **Points.** Chaque niveau gagné dans une run donne `RULES.treePointsPerLevel` = 1 point, versé au profil au moment
  où le niveau est gagné (fin de combat, issue d'événement) et dépensable aussitôt. Victoire, défaite ou abandon :
  un point versé reste au profil.
- **Rangs, coûts, fourches.** Une branche a des rangs empilés, le rang 1 en bas. Un nœud du rang k s'achète si un
  nœud du rang k − 1 de la même branche est acheté (le rang 1 : toujours) et si le profil a assez de points ; son coût
  est dans la table (le rang, sauf dans la branche Héros). Un rang qui a deux nœuds est une **fourche** : un seul des
  deux à la fois. Cliquer sur l'autre nœud d'une fourche les **échange** sans frais (même rang, même coût) ; les nœuds
  au-dessus restent valides, puisqu'ils demandent « un nœud du rang k − 1 », quel qu'il soit.
- **Ce que l'arbre remplace.** La montée de niveau ne propose plus de choix. Les trois améliorations par niveau
  portaient la run : sans elles et sans arbre, le bot tactique passe de 51,0 % à 1,6 % de victoires (4.10). Le
  **rang 1** des branches Héros, Armure, Force et Pouvoirs vaut donc à peu près une ancienne amélioration et ne coûte
  qu'un point (celui de la Chance, Trèfle, sert le butin) : une première run, qui dépense ses 4 à 5 points au fil des
  niveaux, en retrouve une partie.
- **Au-dessus du rang 1, du choix plus que de la puissance.** Dans les branches communes, les rangs 2 et 3 donnent
  surtout de la variété (cartes débloquées, Forgeron, XP, améliorations des pouvoirs) ; les gains de combat les plus
  forts sont aux rangs 4 à 6, en fourches, et coûtent cher. Dans la branche Héros, les talents coûtent 3 et 5 points
  pour la même raison. Une première version qui empilait toutes les anciennes améliorations sans
  fourche gagnait 63 % des runs avec 20 points, 94 % avec 40 et 100 % complète : la progression aurait été finie en
  cinq runs.
- **Effets lus en direct.** La run garde l'allocation en vigueur (`RunState.tree`) ; tout ce qu'un nœud donne est
  recalculé depuis elle au moment où on s'en sert : PV max, Chance, sources de combat, pouvoirs, transformations et
  forges de cartes, pools de cartes, butin, repos, marchand. Rien n'est inscrit dans le deck ni dans les PV ; un
  oubli suivi de la même allocation redonne exactement le même état (4.7).
- **À partir du prochain combat** (décision 2, appliquée à la lettre). Acheter, échanger ou oublier se fait hors
  combat (carte de l'acte, tout écran de run hors combat, montée de niveau, entre deux runs) et modifie le profil tout
  de suite. La run en cours garde son allocation jusqu'au début de son prochain combat, où elle prend celle du profil
  (`RunState.nextTree`, 4.6). Une nouvelle run part de l'allocation du profil. Sans cette règle, un échange juste
  avant un repos (Alchimiste au lieu de Forteresse) ou un marchand (Marchandage au lieu de Fortune) donnerait les
  deux côtés d'une fourche.
- **Le moteur ne connaît pas l'arbre.** La run traduit l'allocation en ce que le moteur sait déjà recevoir : sources
  passives (`tree:<id>`, origine `'tree'`), PV et PV max, pouvoirs et délai (`CombatSetup`), deck du combat aux cartes
  transformées ou forgées. Le filtre par sorte de combat (`combatKinds`) reste côté run.
- **Règles gardées de la version précédente.** Aucun nœud ne donne une Force qui grandit ni un gain qui revient à
  chaque tour, sauf Riposte (Épines au début du tour, qui ne servent que si l'ennemi frappe) ; un bonus réservé aux
  boss reste modeste (les boss décident des runs) ; aucun nœud ne copie un pouvoir de héros ni une relique à
  l'identique (l'ancienne amélioration Cœur ardent, copie de la relique Cœur de braise, ne devient pas un nœud, 4.4).
- **Pourquoi une branche Héros** plutôt que des nœuds de héros dans chaque branche : les quatre branches communes
  restent identiques pour tous, donc un point qui y est mis veut dire la même chose quel que soit le héros ; tout ce
  qui change d'un héros à l'autre tient dans une seule colonne (et dans les glyphes des nœuds Pouvoirs), qui se lit
  d'un coup d'œil quand on change de héros ; et l'équilibre entre héros se règle dans une seule branche, à coût égal.
  Les anciennes améliorations de héros ne se rangent pas dans les branches communes (un Poison +1 n'est ni de la
  Force ni de l'Armure pour l'Ombre).

### 4.2 Nœuds communs

Aides de `src/game/data/fx.ts` : `self`, `block`, `draw`, `energy`, `dmg`, `heal`. « Glyphe » : nom d'icône de
l'interface (`src/ui/icons/glyphs.tsx`) ; `effect-chance` est le nouveau trèfle de la Chance. Texte : 40 caractères
au plus (testé). Les fourches sont notées 4a / 4b.

**Force** (en-tête `effect-force`, corail) : frapper plus fort, sans Force qui grandit.

| Rang | Id | Nom | Glyphe | Texte | Coût | Moteur | Vient de |
|---|---|---|---|---|---|---|---|
| 1 | `force-affutage` | Affûtage | `effect-degats` | +1 dégât par coup | 1 | `modifiers: [{ kind: 'damageBonus', amount: 1 }]` | amélioration Affûtage (un cumul au lieu de trois) |
| 2 | `force-armurerie` | Armurerie | `effect-carte` | Débloque Échauffement et Coup de bélier | 2 | cartes `unlock: 'force-armurerie'` (4.5) | ancien nœud |
| 3 | `force-rage` | Premier sang | `effect-rage` | Début de combat : Rage 2 | 3 | `triggers: [{ on: 'combatStart', effects: [self('rage', 2)] }]` | ancien nœud |
| 4a | `force-predateur` | Prédateur | `effect-perte-pv` | Cible à 50 % PV ou moins : +2 dégâts | 4 | `modifiers: [{ kind: 'damageBonus', amount: 2, vsTargetHpBelowPct: 50 }]` | amélioration Prédateur (+3 → +2) ; absorbe l'ancien Achèvement |
| 4b | `force-berserker` | Berserker | `coeur` | Tes PV à 50 % ou moins : +2 dégâts | 4 | `modifiers: [{ kind: 'damageBonus', amount: 2, whenSelfHpBelowPct: 50 }]` | amélioration Berserker (+3 → +2) |
| 5a | `force-coups` | Coups redoublés | `effect-coup-double` | Coup double +5 % | 5 | `modifiers: [{ kind: 'critChance', pct: 5 }]` | amélioration Chance insolente (10 → 5 %) et ancien Coup d'éclat |
| 5b | `force-rancune` | Rancune | `effect-epines` | Coup subi : 3 dégâts au hasard | 5 | `triggers: [{ on: 'playerHit', effects: [dmg(3, { target: 'randomEnemy' })] }]` | amélioration Rancune |
| 6a | `force-geants` | Tueur de géants | `node-boss` | Combats de boss : +1 dégât par coup | 6 | `combatKinds: ['boss'], modifiers: [{ kind: 'damageBonus', amount: 1 }]` | ancien nœud |
| 6b | `force-vaincre` | Rage de vaincre | `node-elite` | Ennemi vaincu : Rage 2 | 6 | `triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [self('rage', 2)] }]` | ancien nœud |

**Armure** (en-tête `effect-armure`, anthracite) : durer.

| Rang | Id | Nom | Glyphe | Texte | Coût | Moteur | Vient de |
|---|---|---|---|---|---|---|---|
| 1 | `armure-peau` | Peau dure | `coeur` | +6 PV max | 1 | `maxHp: 6` | ancien nœud (+2) et amélioration Vigueur (+8) |
| 2 | `armure-fonderie` | Fonderie | `effect-carte` | Débloque Garde de fer et Cuirasse | 2 | cartes `unlock: 'armure-fonderie'` (4.5) | ancien nœud |
| 3 | `armure-forgeron` | Forgeron | `node-repos` | Repos : forge 1 carte de plus au hasard | 3 | `restForgeBonus: 1` (après la carte choisie) | ancien nœud ; absorbe Aiguisage |
| 4a | `armure-forteresse` | Forteresse | `effect-armure` | Premier tour : 4 armure | 4 | `triggers: [{ on: 'turnStart', limit: 1, effects: [block(4)] }]` | amélioration Forteresse (8 → 4) |
| 4b | `armure-alchimiste` | Alchimiste | `intent-soin` | Soins reçus +50 % | 4 | `modifiers: [{ kind: 'healPct', pct: 50 }]` | amélioration Alchimiste |
| 5a | `armure-vampire` | Vampire | `node-elite` | Ennemi vaincu : soigne 3 | 5 | `triggers: [{ on: 'enemyDied', filter: { notSummon: true }, effects: [heal(3)] }]` | amélioration Vampire |
| 5b | `armure-constitution` | Constitution | `coeur` | +2 PV max | 5 | `maxHp: 2` | ancien nœud |
| 6a | `armure-robustesse` | Robustesse | `node-boss` | +1 PV max par boss vaincu | 6 | `maxHpPerBoss: 1` (boss vaincus de la run, lus en direct) | ancien nœud |
| 6b | `armure-vigilance` | Vigilance | `effect-armure` | Combats de boss : 6 armure au tour 1 | 6 | `combatKinds: ['boss'], triggers: [{ on: 'turnStart', limit: 1, effects: [block(6)] }]` | ancien nœud (4 → 6) |

**Chance** (en-tête `effect-chance`, cyan) : mieux piocher, mieux choisir, mieux s'enrichir.

| Rang | Id | Nom | Glyphe | Texte | Coût | Moteur | Vient de |
|---|---|---|---|---|---|---|---|
| 1 | `chance-trefle` | Trèfle | `effect-chance` | Chance +1 | 1 | `modifiers: [{ kind: 'luck', amount: 1 }]` | ancien nœud |
| 2a | `chance-erudit` | Érudit | `effect-xp` | XP +25 % | 2 | `modifiers: [{ kind: 'xpPct', pct: 25, source: 'all' }]` | amélioration Érudit |
| 2b | `chance-bourse` | Bourse | `or` | Or des victoires +25 % | 2 | `goldPct: 25` (or tiré à la fin du combat, arrondi bas) | amélioration Pécule |
| 3a | `chance-tripot` | Tripot | `effect-carte` | Débloque Bonne pioche et Coup de dés | 3 | cartes `unlock: 'chance-tripot'` (4.5) | ancien nœud |
| 3b | `chance-colporteur` | Colporteur | `deck` | Marchand : 1 carte de plus | 3 | `shopExtraCards: 1` (une carte de plus du pool commun) | nouveau |
| 4 | `chance-fer` | Fer à cheval | `effect-chance` | Chance +2 | 4 | `modifiers: [{ kind: 'luck', amount: 2 }]` | anciens Fer à cheval et Patte de lapin |
| 5a | `chance-flair` | Flair | `node-tresor` | Élites et boss : 4 cartes au choix | 5 | `rewardCards: 4` (aucun coup de chance n'en ajoute une 5e) | ancien nœud |
| 5b | `chance-tacticien` | Tacticien | `effect-pioche` | Élites et boss : Pioche 2 au tour 1 | 5 | `combatKinds: ['elite', 'boss'], triggers: [{ on: 'turnStart', limit: 1, effects: [draw(2)] }]` | amélioration Tacticien (élites et boss seulement) |
| 6a | `chance-fortune` | Fortune | `effect-chance` | Chance +2 | 6 | `modifiers: [{ kind: 'luck', amount: 2 }]` | ancien nœud |
| 6b | `chance-marchandage` | Marchandage | `node-marchand` | Marchand : prix −20 % | 6 | `shopDiscountPct: 20` (cartes, relique, retrait ; arrondi au plus proche) | nouveau |

**Pouvoirs** (en-tête : glyphe du pouvoir 1 du héros affiché, crème) : le second emplacement et la maîtrise des
pouvoirs. `{pouvoir 1}` et `{pouvoir 2}` sont remplacés par le nom du pouvoir du héros (« Améliore Sang bouillant »,
23 caractères ; le nom le plus long, Sang bouillant, tient dans 40).

| Rang | Id | Nom | Glyphe | Texte | Coût | Moteur | Vient de |
|---|---|---|---|---|---|---|---|
| 1 | `pouvoirs-eveil` | Éveil | `pouvoir-2` | Débloque {pouvoir 2} | 1 | `powerSlot: true` | ancien nœud |
| 2 | `pouvoirs-discipline` | Discipline | `pouvoir-1` | Améliore {pouvoir 1} | 2 | `upgradePower: 1` | ancien nœud |
| 3 | `pouvoirs-transcendance` | Transcendance | `pouvoir-2` | Améliore {pouvoir 2} | 3 | `upgradePower: 2` | ancien nœud |
| 4a | `pouvoirs-ferveur` | Ferveur | `effect-mana` | Combats de boss : +1 mana au tour 1 | 4 | `combatKinds: ['boss'], triggers: [{ on: 'turnStart', limit: 1, effects: [energy(1)] }]` | ancien nœud ; absorbe Adrénaline |
| 4b | `pouvoirs-vivacite` | Vivacité | `node-boss` | Combats de boss : délais −1 | 4 | `combatKinds: ['boss'], cooldownDelta: -1` (jamais sous `RULES.minPowerCooldown`) | ancien nœud |
| 5 | `pouvoirs-resurgence` | Résurgence | `pouvoir-1` | 1er ennemi vaincu : pouvoirs prêts | 5 | `triggers: [{ on: 'enemyDied', filter: { notSummon: true }, limit: 1, effects: [{ kind: 'resetPowers' }] }]` | ancien nœud |

Notes :

- Tueur de géants, Vigilance, Ferveur et Vivacité ne valent que dans les combats de boss (têtes de l'Hydre et gardes
  du Souverain compris) ; Flair et Tacticien, après ou pendant les élites et les boss. C'est la run qui filtre
  (`combatKinds`, `rewardCardCount`) ; le texte du nœud le dit.
- Robustesse lit `stats.bossesWon` : achetée après deux boss, elle donne aussitôt (au combat suivant) +2 PV max.
- Rage de vaincre ne grandit pas : la Rage est consommée par la prochaine Attaque, et les invocations ne comptent pas
  (pas de ferme contre un invocateur). Vampire non plus (invocations exclues).
- Plus proches, à titre de contrôle : Premier sang et Pierre à aiguiser (Rage 3) ; Tueur de géants et Affûtage ; Coups
  redoublés (aucun autre coup double dans le jeu) ; Prédateur et Croc de loup (+2 contre le Saignement) ; Rage de
  vaincre et Trophée de chasse (mana) ; Vampire et Fiole de sang (soin au départ) ; Peau dure, Constitution et
  Robustesse (aucune relique ne donne de PV max) ; Forteresse et Plume noire (Esquive) ; Tacticien et Lanterne sourde
  (+1 carte, tous les combats) ; Érudit et Livre des secrets (+20 %) ; Ferveur et Sablier. Aucun n'est la copie d'une
  relique.

### 4.3 Branche Héros

En-tête : le nom du héros affiché, dans la teinte de sa carte (Sentinelle crème, Ombre anthracite, Traqueuse corail,
Hérétique cyan). Chaque nœud a quatre versions ; l'achat est commun (un nœud Héros acheté sert aux quatre héros,
chacun avec sa version). La version de la run vient de `run.heroId` ; entre deux runs, l'écran montre celle du héros
choisi. Les transformations et les forges s'appliquent en direct (4.6) ; les autres versions sont des passifs (source
`tree:<id>`).

| Rang | Id (nom générique) | Coût | La Sentinelle | L'Ombre | La Traqueuse | L'Hérétique |
|---|---|---|---|---|---|---|
| 1a | `heros-arme-a` (Arme) | 1 | **Lame embrasée** `effect-feu` « Épées : +3 dégâts, feu, Brûlure 2 » ; `cardMod: 'embrasee'` | **Lame de givre** `effect-gel` « Dagues : glace, Gel 1 par coup » ; `cardMod: 'de-givre'` | **Tir incendiaire** `effect-feu` « Tirs : feu, Brûlure 2 par coup » ; `cardMod: 'incendiaire'` | **Projectile instable** `effect-foudre` « Projectiles : foudre, −2 dégâts, +1 coup » ; `cardMod: 'instable'` |
| 1b | `heros-arme-b` (Arme) | 1 | **Lame vampirique** `intent-soin` « Épées : vol de vie 2 (10 PV par combat) » ; `cardMod: 'vampirique'` | **Dague venimeuse** `effect-poison` « Dagues : poison, Poison 1 par coup » ; `cardMod: 'venimeuse'` | **Tir barbelé** `effect-saignement` « Tirs : Saignement 1 par coup » ; `cardMod: 'barbele'` | **Égide gelée** `effect-gel` « Égides : glace, Gel 1 à tous les ennemis » ; `cardMod: 'gelee'` |
| 2 | `heros-talent` (Talent) | 3 | **Riposte** `effect-epines` « Début de tour : Épines 2 » ; `triggers: [{ on: 'turnStart', effects: [self('epines', 2)] }]` | **Hémorragie** `effect-saignement` « Saignement : +1 cumul par application » ; `modifiers: [{ kind: 'statusBonus', status: 'saignement', amount: 1 }]` | **Pisteuse** `effect-marque` « Premier tour : Marque 3 à tous » ; `triggers: [{ on: 'turnStart', limit: 1, effects: [status('marque', 3, 'allEnemies')] }]` | **Conducteur** `effect-foudre` « Dégâts de foudre +2 » ; `modifiers: [{ kind: 'damageBonus', amount: 2, element: 'foudre' }]` |
| 3a | `heros-garde` (Garde) | 5 | **Bouclier épineux** `effect-armure` « Boucliers : + Épines 2 » ; `cardMod: 'epineux'` | **Insaisissable** `effect-esquive` « Premier tour : Esquive 2 » ; `triggers: [{ on: 'turnStart', limit: 1, effects: [self('esquive', 2)] }]` | **Ronces** `effect-epines` « Épines : +2 cumuls par application » ; `modifiers: [{ kind: 'statusBonus', status: 'epines', amount: 2 }]` | **Hiver éternel** `effect-gel` « Gel : +1 cumul par application » ; `modifiers: [{ kind: 'statusBonus', status: 'gel', amount: 1 }]` |
| 3b | `heros-maitrise` (Maîtrise) | 5 | **Colosse** `effect-force` « Début de combat : Force 1 » ; `triggers: [{ on: 'combatStart', effects: [self('force', 1)] }]` | **Toxines** `effect-poison` « Poison : +1 cumul par application » ; `modifiers: [{ kind: 'statusBonus', status: 'poison', amount: 1 }]` | **Traque** `effect-marque` « Marque : +1 cumul par application » ; `modifiers: [{ kind: 'statusBonus', status: 'marque', amount: 1 }]` | **Pyromane** `effect-brulure` « Brûlure : +1 cumul par application » ; `modifiers: [{ kind: 'statusBonus', status: 'brulure', amount: 1 }]` |
| 4 | `heros-savoir` (Savoir-faire) | 6 | `node-repos` « Rage et Parade forgées » ; `forgeCards: ['rage', 'parade']` | `node-repos` « Lame enduite et Fumigène forgées » ; `forgeCards: ['lame-enduite', 'fumigene']` | `node-repos` « Marquage et Piège forgés » ; `forgeCards: ['marquage', 'piege']` | `node-repos` « Flammèche et Givre forgées » ; `forgeCards: ['flammeche', 'givre']` |

Pourquoi cette répartition :

- **Rang 1, la transformation** : c'est le gain le plus visible (il se voit sur quatre cartes du deck) et le plus
  fort à petit prix ; en fourche, parce qu'une carte n'a qu'une transformation. Pour l'Hérétique, les deux côtés
  touchent deux cartes différentes (Projectile, Égide) : le choix reste réel (attaque foudre ou contrôle par le Gel).
- **Rang 2, le talent qui va avec la transformation A** : Conducteur avec les Projectiles de foudre, Pisteuse avec
  l'Œil du chasseur, Hémorragie avec les Lames sanglantes, Riposte avec les Épines de la Parade. Une première
  version mettait Toxines au rang 2 de l'Ombre : avec la Dague venimeuse, chaque coup de Dague posait 2 Poison, et
  l'Ombre gagnait 94 % des runs avec 20 points quand l'Hérétique en gagnait 42.
- **Rang 3, une fourche entre la défense et l'amplification** : Garde (Bouclier épineux, Insaisissable, Ronces,
  Hiver éternel) ou Maîtrise (Colosse, Toxines, Traque, Pyromane).
- **Rang 4, Savoir-faire** : les deux cartes « signature » du deck de départ (celles qui ne sont pas en quatre
  exemplaires) comptent comme forgées. Contenu nouveau, sans nouvelle règle de moteur (le deck du combat reçoit
  `upgraded: true`, comme il reçoit les transformations) ; il remplace, pour chaque héros, l'amélioration Aiguisage
  (forger au hasard) par une forge choisie et égale entre héros.
- Conducteur demandait une carte de foudre pour être proposé (`requiresElement`) ; dans l'arbre, c'est le joueur qui
  le choisit, après Projectile instable ou avec Éclair, Étincelle, Orage : la condition disparaît.

### 4.4 Ce que deviennent les améliorations et les transformations

Les 36 améliorations de `src/game/data/upgrades.ts` (16 communes, 20 de héros) et les 9 transformations de
`src/game/data/cardMods.ts`. Aucune n'est plus proposée à la montée de niveau ; `upgrades.ts` reste pour les runs v1
migrées (5.6).

| Amélioration | Devient |
|---|---|
| Adrénaline (`adrenaline`, premier tour +1 mana, 2 cumuls) | fondue dans **Ferveur** (`pouvoirs-ferveur`), réservée aux combats de boss : +1 mana au premier tour de chaque combat faisait partie de la première version de l'arbre, qui gagnait 100 % des runs complète ; aux boss seulement, c'est un bonus de boss modeste |
| Vampire (`vampire`) | nœud **Vampire** (`armure-vampire`, rang 5a) |
| Prédateur (`predateur`) | nœud **Prédateur** (`force-predateur`, rang 4a), +2 au lieu de +3 ; absorbe l'ancien nœud Achèvement (même idée, seuil plus bas) |
| Érudit (`erudit`) | nœud **Érudit** (`chance-erudit`, rang 2a) |
| Chance insolente (`chance-insolente`, coup double 10 %) | nœud **Coups redoublés** (`force-coups`, rang 5a), 5 % ; absorbe l'ancien Coup d'éclat ; le nom évite de la prendre pour de la Chance |
| Forteresse (`forteresse`, premier tour 8 armure) | nœud **Forteresse** (`armure-forteresse`, rang 4a), 4 armure |
| Berserker (`berserker`) | nœud **Berserker** (`force-berserker`, rang 4b), +2 au lieu de +3 |
| Alchimiste (`alchimiste`) | nœud **Alchimiste** (`armure-alchimiste`, rang 4b) |
| Tacticien (`tacticien`, premier tour +2 cartes) | nœud **Tacticien** (`chance-tacticien`, rang 5b), élites et boss seulement |
| Rancune (`rancune`) | nœud **Rancune** (`force-rancune`, rang 5b) |
| Affûtage (`affutage`, 3 cumuls) | nœud **Affûtage** (`force-affutage`, rang 1), un seul cumul |
| Carapace (`carapace`, fin de tour 2 armure) | **abandonnée comme nœud** : son effet existe en carte, Cuirasse (Aura débloquée par Fonderie), qu'il faut piocher et payer ; un nœud qui rend de l'armure à chaque tour de chaque combat serait pris par tous (une version de l'arbre à armure par tour gagnait 99,5 %) |
| Vigueur (`vigueur`, +8 PV max, repli des tirages) | fondue dans **Peau dure** (+6) et **Constitution** (+2) |
| Cœur ardent (`coeur-ardent`, +1 mana max, épique) | **retirée de l'arbre** : +1 mana à chaque tour de chaque combat était l'effet le plus fort du jeu (+25 points quand elle était prise tôt, `EQUILIBRAGE.md`), elle copie la relique de boss Cœur de braise, et l'arbre complet doit rester sous 90 %. Le mana max ne vient plus que de Cœur de braise (et des runs migrées) |
| Pécule (`pecule`, +60 or) | devient **Bourse** (`chance-bourse`, or des victoires +25 %) : un gain d'or à l'achat se rejouerait à chaque oubli ; une part de l'or des victoires est un gain continu, lu au moment de la victoire |
| Aiguisage (`aiguisage`, forge 2 cartes au hasard) | fondue dans **Forgeron** (une carte de plus à chaque repos qui forge) et, pour chaque héros, dans **Savoir-faire** : une forge à l'achat se rejouerait à chaque oubli |
| Lame embrasée, Lame vampirique (Sentinelle) | Héros 1a et 1b de la Sentinelle |
| Bouclier épineux (Sentinelle) | Héros 3a (Garde) de la Sentinelle |
| Riposte (Sentinelle) | Héros 2 (Talent) de la Sentinelle ; seul nœud qui agit à chaque tour (ses Épines ne servent que si l'ennemi frappe) |
| Colosse (Sentinelle) | Héros 3b (Maîtrise) de la Sentinelle, un seul cumul |
| Lame de givre, Dague venimeuse (Ombre) | Héros 1a et 1b de l'Ombre |
| Hémorragie (Ombre) | Héros 2 de l'Ombre, un cumul |
| Insaisissable (Ombre) | Héros 3a de l'Ombre |
| Toxines (Ombre) | Héros 3b de l'Ombre, un cumul |
| Tir incendiaire, Tir barbelé (Traqueuse) | Héros 1a et 1b de la Traqueuse |
| Pisteuse (Traqueuse) | Héros 2 de la Traqueuse |
| Ronces (Traqueuse) | Héros 3a de la Traqueuse, un cumul |
| Traque (Traqueuse) | Héros 3b de la Traqueuse, un cumul |
| Projectile instable, Égide gelée (Hérétique) | Héros 1a et 1b de l'Hérétique |
| Conducteur (Hérétique) | Héros 2 de l'Hérétique, un cumul, sans condition d'élément |
| Hiver éternel (Hérétique) | Héros 3a de l'Hérétique |
| Pyromane (Hérétique) | Héros 3b de l'Hérétique, un cumul |

| Transformation (`cardMods.ts`) | Nœud |
|---|---|
| `embrasee`, `vampirique` (Épée) | Héros 1a, 1b de la Sentinelle |
| `epineux` (Bouclier) | Héros 3a de la Sentinelle |
| `de-givre`, `venimeuse` (Dague) | Héros 1a, 1b de l'Ombre |
| `incendiaire`, `barbele` (Tir) | Héros 1a, 1b de la Traqueuse |
| `instable` (Projectile), `gelee` (Égide) | Héros 1a, 1b de l'Hérétique |

Les 24 nœuds de la version précédente : Premier sang, Armurerie, Tueur de géants, Rage de vaincre, Peau dure,
Vigilance, Fonderie, Constitution, Forgeron, Robustesse, Trèfle, Tripot, Fer à cheval, Flair, Fortune, Éveil,
Discipline, Ferveur, Transcendance, Vivacité et Résurgence restent (parfois à un autre rang, parfois en fourche) ;
Coup d'éclat, Achèvement et Patte de lapin sont fondus dans Coups redoublés, Prédateur et Fer à cheval. L'amélioration
« Bonne étoile » (Chance +1) prévue par la version précédente n'est pas créée.

### 4.5 Cartes débloquées

Six cartes du pool commun, absentes des récompenses, du marchand et des tirages d'événements tant que leur nœud n'est
pas en vigueur dans la run (`CardDef.unlock`, l'identifiant du nœud). Elles respectent `REGLES` §6 (une carte à 0
qui pioche ou donne du mana est Éphémère). Une carte débloquée déjà prise reste dans le deck après un oubli.

| Carte | Nœud | Type, coût, rareté | Effet | Forgée | Moteur |
|---|---|---|---|---|---|
| Échauffement | `force-armurerie` | Compétence, 0, rare | Force 1, Éphémère | Force 1, Pioche 1, Éphémère | `[self('force', 1)]` ; forgée `[self('force', 1), draw(1)]` ; art `poing` |
| Coup de bélier | `force-armurerie` | Attaque, 2, commune | 11 dégâts, Rage 3 | 14 dégâts, Rage 4 | `[dmg(11), self('rage', 3)]` ; art `masse` |
| Garde de fer | `armure-fonderie` | Défense, 2, commune | 11 armure, Épines 3 | 14 armure, Épines 4 | `[block(11), self('epines', 3)]` ; art `bouclier` |
| Cuirasse | `armure-fonderie` | Aura, 1, rare | Fin de tour : 2 armure | Fin de tour : 3 armure | `power: { triggers: [{ on: 'turnEnd', effects: [block(2)] }] }` ; art `main` |
| Bonne pioche | `chance-tripot` | Compétence, 0, commune | Pioche la meilleure des 3 prochaines cartes, Éphémère | la meilleure des 5 | `[{ kind: 'drawBest', among: 3 }]` (pioche choisie, 1.3 a) ; art `trefle` |
| Coup de dés | `chance-tripot` | Compétence, 0, commune | 50 % : +1 mana, sinon Pioche 1, Éphémère | 50 % : +1 mana et Pioche 1, sinon Pioche 2 | `[{ kind: 'gamble', pct: 50, success: [energy(1)], failure: [draw(1)] }]` (pari relevé par la Chance, 1.3 e) ; art `de` |

Valeurs du modèle du bot (`value.ts`, score par mana) : Échauffement 7,2, Coup de bélier 7,5 à 8,2, Garde de fer 6,5,
dans la moyenne du pool (7 à 10) ; Cuirasse 3,7 (le modèle sous-estime toutes les Auras, voir `EQUILIBRAGE.md`) ;
Bonne pioche et Coup de dés ne sont pas lus par le modèle (effets nouveaux). Coup de bélier donne Rage 3 et non
Force 1 : réutilisable, il faisait grandir la Force à chaque passage, ce que l'arbre s'interdit. Aucune ne double une
carte existante : Échauffement est un Cri de guerre réduit et gratuit pour tous, Garde de fer la seule Défense
commune à 2 mana, Cuirasse l'équivalent en carte de l'ancienne amélioration Carapace et une version commune et plus
faible de Bastion (prendre la carte coûte une pioche et 1 mana). Bonne pioche rend volontaire, une fois, ce que le
coup de chance fait au hasard.

### 4.6 Application en direct

L'allocation en vigueur est `RunState.tree`. Toutes les fonctions ci-dessous la lisent ; aucune ne modifie le deck
ou les PV stockés de la run.

- **Quand elle change.** `newRun(heroId, seed, { tree })` part de l'allocation du profil. Ensuite, toute
  modification du profil hors combat est envoyée à la run par `setTree` et attend dans `RunState.nextTree` ; au
  début du combat suivant (`startCombat`), `nextTree` devient `tree`, puis `syncRun` recalcule les PV. Les effets
  hors combat (repos, marchand, butin, événements, PV max affichés sur la carte) lisent donc l'allocation du dernier
  combat. L'écran de l'arbre le dit en une ligne quand `nextTree` attend (4.9).
- **Transformations** (nœuds Arme et Garde de la Sentinelle). `activeCardMods(run)` donne `defId → CardMod.id` pour
  le héros de la run. Une carte du deck dont l'instance n'a pas de `mod` prend celle de l'arbre : `runCard(run, inst)`
  renvoie `{ ...inst, mod: inst.mod ?? mods[inst.defId] }`. Toutes les copies sont touchées, celles obtenues plus tard
  aussi (le lien se fait par `defId`, au moment de la lecture). En combat : `startCombat` passe au moteur le deck
  effectif (`run.deck.map((c) => runCard(run, c))`), donc la pioche, la main, le rang de qualité du coup de chance et
  le texte des cartes voient la transformation ; le deck du combat n'est jamais recopié dans la run. Hors combat :
  visionneuse du deck, choix d'une carte à retirer ou à forger, écran de fin passent par `runCard` (ou
  `resolvedDeck(run)`, qui l'utilise). Un oubli retire la transformation au combat suivant ; la carte redevient celle
  du deck de départ. Une ancienne transformation (run migrée, `inst.mod` déjà écrit) passe avant celle de l'arbre :
  une carte n'a qu'une transformation. Aucune carte du jeu ne crée en combat une copie d'une carte transformable
  (test de contenu, 5.8).
- **Forges en direct** (Savoir-faire). `activeForges(run)` donne les `defId` comptés comme forgés ; `runCard` met
  `upgraded: true` sur leurs instances. La forge du repos ne les propose pas, et Forgeron ne les tire pas. Une carte
  forgée pour de bon au repos reste forgée après un oubli (c'est le repos qui l'a forgée).
- **Cartes débloquées.** Une carte qui porte `unlock: '<nœud>'` n'entre dans les pools (récompenses, marchand,
  tirages d'événements) que si ce nœud est en vigueur. Seuls les pools changent : une carte déjà dans le deck y reste
  après un oubli.
- **PV : modèle des PV perdus.** La run stocke `hpLost` (PV perdus, ≥ 0) et `baseMaxHp` (PV max sans l'arbre), et
  dérive le reste :
  - `maxHp = baseMaxHp + Σ maxHp des nœuds + maxHpPerBoss × stats.bossesWon` ;
  - `hp = clamp(maxHp − hpLost, 1, maxHp)` (plancher 0 sur l'écran `defeat`).
  `syncRun(run)` recopie ces deux valeurs dans `run.hp` et `run.maxHp` à la fin de chaque action du réducteur, dans
  `newRun` et au chargement : l'interface et le simulateur les lisent sans changement, et personne ne les écrit.
  Opérations : soin de N (repos, issue d'événement, changement d'acte) → `hpLost = max(0, hpLost − N)`, le soin du
  repos étant d'abord borné aux PV perdus ; perte de N hors combat → `hpLost = min(hpLost + N, max(hpLost,
  baseMaxHp − 1))` (une perte hors combat ne tue pas ; le plafond se lit sans l'arbre, sinon les PV perdus stockés
  dépendraient de l'allocation en vigueur au moment de la perte, contre l'invariant 3) ; gain de N PV max (événement, relique) → `baseMaxHp += N`, PV actuels
  relevés d'autant sans rien écrire d'autre ; perte de N PV max → `baseMaxHp −= N` (plancher 1) et `hpLost = max(0,
  hpLost − N)` (PV actuels inchangés s'ils tiennent sous le nouveau maximum) ; fin de combat → `hpLost += PV au
  départ du combat − PV à la fin` (plancher 0) ; changement d'acte → soin de `floor(hpLost × RULES.actHealMissingPct %)` (100 % dans le jeu livré, 75 % au
  départ).
  Conséquences : un nœud de PV max relève aussi les PV actuels, et un oubli les retire d'autant ; si un oubli fait
  passer les PV max sous les PV perdus, les PV s'affichent à 1 et l'excédent reste dans `hpLost`, rendu tel quel si
  le nœud revient. **Un oubli suivi de la même allocation redonne exactement les mêmes PV**, quel que soit le chemin.
- **Mana max** : aucun nœud n'en donne (Cœur ardent n'est pas devenu un nœud, 4.4) ; `run.maxEnergy` garde son sens
  actuel.
- **Chance** : les nœuds Chance sont des modificateurs `luck` dans les sources (`runLuck` hors combat, `combatLuck`
  en combat) : rien de stocké.
- **Pouvoirs** : `equippedPowers(run)` = emplacement 1 du héros (amélioré si Discipline), plus l'emplacement 2 si
  Éveil (amélioré si Transcendance) ; `treeCooldownDelta(run, kind)` = somme des `cooldownDelta` des nœuds dont
  `combatKinds` contient la sorte du combat. Le moteur applique le plancher `RULES.minPowerCooldown`.
- **Sources de combat** : `treeSources(run, kind)` fait une source par nœud en vigueur qui porte des modificateurs
  ou des déclencheurs : `{ id: 'tree:<id>', name: <nom de la version>, origin: 'tree' }`, filtrée par `combatKinds`.
- **Effets ponctuels hors combat** : Bourse (or de la victoire), Flair (cartes proposées), Forgeron (repos qui
  forge), Marchandage (prix lus et payés au marchand), Érudit (XP gagnée) agissent au moment de l'événement, avec
  l'allocation en vigueur. Ce qu'ils ont donné reste (or gagné, carte prise, carte forgée) : un événement passé ne se
  rejoue pas, donc un oubli n'a rien à reprendre ni à redonner.

### 4.7 Oubli, échange, invariants

- **Actions** (profil, `profile.ts`) : acheter un nœud achetable et payable ; **échanger** les deux nœuds d'une
  fourche (un clic sur l'autre côté, gratuit, possible même sans point libre) ; **oublier** tout l'arbre
  (`resetTree` : `nodes = []`, `points = earned`), gratuit, sans limite. Pas de remboursement d'un nœud seul : l'oubli
  et l'échange suffisent, et l'arbre reste lisible (un nœud acheté ne se « désachète » pas par erreur).
- **Où et quand** : hors combat seulement, c'est-à-dire sur la carte de l'acte, sur tout écran de run hors combat
  (récompense, montée de niveau, marchand, événement, repos, trésor, sélection de carte, fin d'acte, fin de run) et
  entre deux runs (accueil). L'arbre passe en lecture seule pendant le combat de la run qui se joue. Une partie
  gardée sur l'écran `combat` (une partie par héros) ne le bloque pas : elle garde l'allocation de ce combat et reçoit
  la nouvelle au suivant, comme une run qui se joue. Le réducteur refuse `setTree` en combat.
- **Invariants** (testés par tirages au hasard, 5.8) :
  1. `points ≥ 0` et `points + coût(nodes) = earned` après toute suite d'achats, d'échanges, d'oublis et de
     versements ;
  2. l'allocation du profil et celle de la run sont toujours valides (rang inférieur présent, un nœud par fourche) ;
  3. tout ce que la run tire de l'arbre (PV, PV max, Chance, sources, pouvoirs, délai, deck effectif, pools, prix) ne
     dépend que de l'allocation en vigueur et de l'état stocké (`hpLost`, `baseMaxHp`, boss vaincus) : appliquer une
     allocation B puis revenir à A donne exactement l'état obtenu en appliquant A directement ;
  4. rien de ce que l'arbre donne n'est écrit dans `run.deck`, `hpLost` ou `baseMaxHp` ;
  5. un point versé ne se perd jamais : ni oubli, ni défaite, ni abandon, ni profil abîmé (réparation, 5.6).
- **Exploits fermés** : PV gagnés en boucle (oubli puis rachat d'un nœud de PV max : neutre par le modèle des PV
  perdus) ; deux côtés d'une fourche (échange juste avant un repos ou un marchand : sans effet avant le combat
  suivant) ; gain ponctuel rejoué (aucun nœud ne donne d'or, de carte ou de forge à l'achat : Pécule et Aiguisage ne
  sont pas devenus des nœuds tels quels) ; recharger la sauvegarde (le butin est tiré une fois et sauvegardé ; le
  versement des points est idempotent, `credit`).

### 4.8 Points, rythme, politique des bots

- **Points par run** (prototype, 1 point par niveau) : 4,8 pour une première run (3,8 si mort à l'acte 2, 6,0 en cas
  de victoire), 6,4 avec un profil de 20 points, 7,1 avec l'arbre complet (Érudit et les victoires font
  monter plus de niveaux).
- **Coût de l'arbre complet** (un nœud par rang, un côté par fourche) : 93 points avec les coûts de ce document (153
  dans le jeu livré, 8.0), soit environ
  15 ou 16 runs d'un joueur qui progresse comme le bot ; un joueur qui gagne moins souvent met plus longtemps.
- **Liste de priorité des bots** (`treePolicy.ts`), un côté par fourche, dans cet ordre ; « Arme » et le rang 3 de la
  branche Héros dépendent du héros :

| # | Nœud | Coût | Cumul |
|---|---|---|---|
| 1 | Arme (Héros, rang 1, côté du héros) | 1 | 1 |
| 2 | Peau dure | 1 | 2 |
| 3 | Affûtage | 1 | 3 |
| 4 | Éveil | 1 | 4 |
| 5 | Trèfle | 1 | 5 |
| 6 | Discipline | 2 | 7 |
| 7 | Armurerie | 2 | 9 |
| 8 | Fonderie | 2 | 11 |
| 9 | Érudit | 2 | 13 |
| 10 | Talent (Héros, rang 2) | 3 | 16 |
| 11 | Premier sang | 3 | 19 |
| 12 | Forgeron | 3 | 22 |
| 13 | Transcendance | 3 | 25 |
| 14 | Tripot | 3 | 28 |
| 15 | Forteresse | 4 | 32 |
| 16 | Prédateur | 4 | 36 |
| 17 | Ferveur | 4 | 40 |
| 18 | Fer à cheval | 4 | 44 |
| 19 | Maîtrise (Héros, rang 3b) | 5 | 49 |
| 20 | Savoir-faire (Héros, rang 4) | 6 | 55 |
| 21 | Coups redoublés | 5 | 60 |
| 22 | Constitution | 5 | 65 |
| 23 | Résurgence | 5 | 70 |
| 24 | Tacticien | 5 | 75 |
| 25 | Tueur de géants | 6 | 81 |
| 26 | Robustesse | 6 | 87 |
| 27 | Fortune | 6 | 93 |

Côté de l'Arme : Sentinelle `heros-arme-a` (Lame embrasée), Ombre `heros-arme-b` (Dague venimeuse), Traqueuse
`heros-arme-a` (Tir incendiaire), Hérétique `heros-arme-a` (Projectile instable). Rang 3 de la branche Héros :
Maîtrise pour les quatre (Colosse, Toxines, Traque, Pyromane). Fourches communes : Prédateur, Coups redoublés,
Tueur de géants, Forteresse, Constitution, Robustesse, Érudit, Tripot, Tacticien, Fortune, Ferveur. La liste
s'écrit pour la puissance (le bot ne compte pas le butin) ; un joueur humain prendra plus tôt la Chance et Flair.

### 4.9 Écran de l'arbre

```
 (o)(o)(o)(o)                     ARBRE                            [↺ RÉINITIALISER]  (×)
    FORCE        ARMURE        CHANCE       POUVOIRS     SENTINELLE
  (6a)(6b)     (6a)(6b)      (6a)(6b)                                       rang 6 en haut
  (5a)(5b)     (5a)(5b)      (5a)(5b)         (5)
  (4a)(4b)     (4a)(4b)        (4)          (4a)(4b)         (4)
    (3)          (3)         (3a)(3b)         (3)         (3a)(3b)
    (2)          (2)         (2a)(2b)         (2)            (2)
    (1)          (1)           (1)            (1)         (1a)(1b)          rang 1 en bas
 PREND EFFET AU PROCHAIN COMBAT    ◆ 4                                  [ 1 ] [🔒 2] [🔒 3]
                                                                               ‾‾‾ progression vers la page 2
```

- **Accès** : bouton « Arbre » du HUD de la run (carte de l'acte et tout écran de run hors combat), avec une pastille
  qui donne les points à dépenser ; écran de montée de niveau ; écran titre et choix du héros (entre deux runs) ;
  écran de fin de run. Jamais à l'écran du combat. Échap ferme l'écran.
- **Mise en page minimale** : une colonne par branche, dans la zone sûre de 1600 × 900 ; en tête de colonne, le
  glyphe et le nom de la branche (la branche Héros porte le nom du héros, dans la teinte de sa carte). Rang 1 en bas,
  lecture vers le haut comme la carte de l'acte ; une fourche montre ses deux nœuds côte à côte, reliés au rang du
  dessous par un trait en Y. En haut : entre deux runs, les pastilles des héros à gauche ; le titre « Arbre » au
  centre ; « Réinitialiser » (avec son symbole, une flèche qui tourne à rebours) et la croix à droite. En bas : les
  points à dépenser (losange et nombre) au centre, et sur la même ligne les onglets des pages, alignés à droite. Rien d'autre à l'écran : nom,
  texte, coût et état sont au survol ou au focus.
- **Pages de l'arbre** (affichage seulement, décision du 2026-12-10) : trois onglets en bas, « 1 », « 2 », « 3 ». La
  page 1 porte tout l'arbre actuel et s'affiche (aplat crème). Chaque page suivante se débloque après 50 points
  dépensés dans la précédente (la page 1 en absorbe 153 au plus) ; fermée, elle est au trait avec un cadenas, et la
  prochaine à débloquer porte une fine barre de progression cyan. Infobulle : « Se débloque après 50 points dépensés
  en page 1 », puis « 32 / 50 » (ou « Débloque d'abord la page 2 »). Un clic sur une page fermée est refusé comme un
  nœud verrouillé. Les arbres des pages 2 et 3 ne sont pas faits : débloquée, une page reste « À venir ». Seuils et
  pages : `TREE_PAGES` (`treeLook.ts`).
- **Jeton de nœud** : un rond (même composant que les ronds d'effet, `EffectBadge`), un glyphe. États : acheté (plein,
  couleur de la branche) ; achetable (cerclé, coût en petit dessous) ; trop cher (cerclé, coût en ton `down`) ;
  verrouillé (estompé) ; côté non pris d'une fourche dont l'autre est acheté (estompé, petite flèche d'échange au
  survol). Couleurs : Force corail, Armure anthracite, Chance cyan, Pouvoirs crème, Héros teinte du héros.
- **Infobulle** : nom en capitales, texte de la version du héros affiché, puis une ligne d'état : « Coût 3 »,
  « Acheté », « Il manque 2 points », « Prends d'abord un nœud du rang 2 », « Échanger avec Lame embrasée (gratuit) ».
  Pour Discipline et Transcendance, le texte amélioré du pouvoir (`describePower(def, true)`) suit, en ton `up`.
- **Gestes** : un clic sur un nœud achetable l'achète ; sur l'autre côté d'une fourche, l'échange ; un éclat bref et
  un son (rien en animations réduites, juste le changement d'état). « Réinitialiser » ouvre une confirmation en une
  ligne, « Rendre les 23 points ? », et un second clic confirme. Clavier : flèches pour aller de nœud en nœud, Entrée
  pour acheter ou échanger.
- **Héros affiché** : en run, celui de la run. Entre deux runs : le dernier joué s'il a une partie en cours, sinon
  le premier qui en a une ; quatre petites pastilles de héros, en haut à gauche, changent les versions affichées (rien d'autre
  ne change : l'arbre est le même).
- **Lecture seule** pendant un combat en cours (run sauvegardée sur l'écran `combat`) : une ligne « Combat en cours :
  l'arbre se modifie hors combat », gestes désactivés.
- **En run**, quand l'allocation du profil diffère de celle en vigueur : une ligne discrète en bas à gauche, « Prend
  effet au prochain combat » (la ligne de lecture seule s'y place aussi).
- **Fin de run** : « +5 points d'arbre » sous le résultat (`RunRecord.points`), puis le bouton « Arbre ».

### 4.10 Mesures

Prototype de cette révision : la copie de la relecture (pouvoirs retenus, lieux corrigés, Chance de base, règle de la
décision 4), **sans aucune amélioration de niveau**, plus l'arbre ; bot tactique, graines 1000 à 1199 (200 runs par
héros) sauf les lignes marquées « 100 » (graines 1000 à 1099). S Sentinelle, O Ombre, T Traqueuse, H Hérétique.
« Première run » : profil vide, points dépensés au fil des niveaux par la liste du bot ; « N points » : N points déjà
dépensés par la liste avant la run, plus ceux de la run. Le prototype n'a ni les six cartes débloquées, ni
Colporteur ; il applique un achat tout de suite au lieu du combat suivant (sans effet sur ces mesures, faites sans
oubli) ; son bot simple n'utilise pas les pouvoirs.

| Profil | S | O | T | H | Moyenne | Acte 2 franchi |
|---|---|---|---|---|---|---|
| Ancien système : trois améliorations par niveau | 52,5 | 46,0 | 57,5 | 48,0 | 51,0 | 79,0 % |
| Ni amélioration ni arbre | 0,5 | 1,5 | 4,5 | 0,0 | 1,6 | 18,6 % |
| Première structure (rangs 1 faibles, peu de fourches), première run | 5,5 | 9,5 | 13,0 | 0,0 | 7,0 | 37,0 % |
| idem, 20 points | 72,0 | 94,0 | 42,0 | 43,5 | 62,9 | 96,3 % |
| idem, 40 points | 97,0 | 100 | 88,0 | 89,5 | 93,6 | 100 % |
| idem, complète | 100 | 100 | 100 | 100 | 100 | 100 % |
| Deuxième structure (rangs 1 forts, fourches), première run | 26,0 | 13,5 | 14,0 | 13,5 | 16,8 | 59,5 % |
| idem, 20 points | 72,5 | 94,5 | 52,0 | 42,0 | 65,3 | 96,8 % |
| idem, 40 points | 89,5 | 99,5 | 67,0 | 83,0 | 84,8 | 99,6 % |
| idem, complète | 100 | 100 | 91,0 | 96,0 | 96,8 | 100 % |
| Troisième structure (combat aux rangs 4 à 6, gains réduits), première run | 26,0 | 13,5 | 14,0 | 14,0 | 16,9 | 59,5 % |
| idem, 20 points | 48,5 | 61,5 | 27,5 | 20,5 | 39,5 | 85,9 % |
| idem, 40 points | 76,5 | 88,5 | 51,0 | 61,5 | 69,4 | 98,0 % |
| Structure retenue (talents de héros réordonnés, Savoir-faire, sans Cœur ardent), première run (mêmes nœuds qu'à la troisième) | 26,0 | 13,5 | 14,0 | 14,0 | 16,9 | 59,5 % |
| idem, 20 points, 100 | 48,0 | 47,0 | 23,0 | 61,0 | 44,8 | 88,8 % |
| idem, 40 points, 100 | 77,0 | 86,0 | 50,0 | 90,0 | 75,8 | 98,3 % |
| idem, 60 points, 100 | 98,0 | 98,0 | 79,0 | 94,0 | 92,3 | 99,8 % |
| idem, complète, 100 | 100 | 100 | 79,0 | 96,0 | 93,8 | 100 % |

Bot simple (modèle du débutant), part des runs qui franchissent l'acte 1 : 52,3 % avec l'ancien système (S 75, O 41,
T 67, H 26), 66,5 % à la première run de l'arbre (S 97, O 61, T 71,5, H 36,5).

Points gagnés par run (niveaux gagnés) : 5,4 avec l'ancien système ; 4,0 sans rien ; 4,8 à la première run de
l'arbre retenu, 6,4 avec 20 points, 6,8 avec 40, 7,1 complet.

Ce qu'il faut en retenir :

- **Les améliorations de niveau étaient la moitié du jeu.** Les retirer sans rien mettre à la place fait tomber le
  bot de 51 à 1,6 % : l'Hydre gagne 60 % de ses combats. D'où des rangs 1 forts à un point : avec eux, la première
  run remonte de 7 à 17 %, et le débutant franchit l'acte 1 plus souvent qu'avant.
- **Le coût ne règle que le rythme, la place règle la puissance.** Les deux premières structures avaient les mêmes
  nœuds forts aux rangs 2 et 3 : à 20 points, elles gagnaient déjà 63 à 65 %, et la progression aurait été finie en
  quatre ou cinq runs. Mettre la variété (cartes, Forgeron, XP, améliorations des pouvoirs) aux rangs 2 et 3 et le
  combat aux rangs 4 à 6 ramène 20 points à 39,5 % et 40 points à 69,4 % sans toucher à la première run.
- **Les fourches plafonnent l'arbre complet, pas encore assez.** Avec toutes les anciennes améliorations à la fois,
  l'arbre complet gagnait tout ; en fourches, avec des chiffres réduits (Prédateur +2, Coups redoublés 5 %,
  Forteresse 4) et sans Cœur ardent, il tombe à 93,8 % (100 runs par héros). C'est encore au-dessus de la cible de
  90 %, parce que trois héros saturent à 96 à 100 % quand la Traqueuse reste à 79 % : le dernier réglage se fait
  héros par héros, sur le vrai code (6.5).
- **L'équilibre entre héros se joue dans la branche Héros.** Avec Toxines au rang 2, l'Ombre gagnait 94 % des runs à
  20 points (Dague venimeuse et Toxines : 2 Poison par coup) quand l'Hérétique en gagnait 42. Les talents du rang 2
  sont réordonnés (4.3) : à 20 points, l'Ombre redescend à 47 % et l'Hérétique monte à 61 %, mais la Traqueuse reste
  la plus faible à tous les stades (14 % à la première run, 23 % à 20 points, 50 % à 40, 79 % complète) et
  l'Hérétique passe en tête à 40 points (90 %). C'est le premier chantier du lot équilibrage, dans les versions des
  nœuds Héros.
- **La progression va trop vite à partir de 40 points** : 75,8 % à 40, 92,3 % à 60, presque autant que l'arbre
  complet (93,8 %). Les rangs 4 à 6 donnent encore trop pour leur prix, et l'arbre est complet vers la run 15 ou 16 :
  le premier réglage est de relever leurs coûts (6.5), le second de baisser leurs gains de combat.
- **Les PV restent la monnaie du bot** (1 PV max ≈ 1,6 point de victoire, mesure de la version précédente) : Peau
  dure à +6 est parmi les premiers achats de toutes les listes, et le premier levier si la première run est trop
  dure.

## 5. Plan d'implémentation

Lots : **moteur** (combat : pouvoirs, Chance en combat, lieux, altérations et effets nouveaux, Aura ; sections 1.3 a,
2, 3, 5.4), **run-arbre** (arbre, profil, montée de niveau, Chance hors combat, sauvegarde ; sections 4, 5.1 à 5.3
pour leur part, 5.5 à 5.8), **interface** (5.9), **équilibrage** (section 6). Les sections 4, 5.5, 5.6, 5.7, 5.8
(partie run) et 6 sont la spécification du lot run-arbre.

### 5.1 Types (`src/game/types.ts`)

```ts
// Héros et pouvoirs (lot moteur) : HeroDef.luck?, HeroDef.powers: [string, string], HeroPowerDef, PowerState (2.1)
// Effets, altérations, modificateurs, lieux (lot moteur) : 2.4, 3.2 ; Modifier += { kind: 'luck'; amount: number }

// Cartes
interface CardDef {
  // …champs actuels
  /** Nœud de l'arbre qui met la carte dans les pools (récompenses, marchand, événements). Absent : toujours. */
  unlock?: string
}

// Arbre
export type TreeBranch = 'force' | 'armure' | 'chance' | 'pouvoirs' | 'heros'
export type CombatKind = 'combat' | 'elite' | 'boss'

/** Ce que donne un nœud. Tout est relu depuis l'allocation en vigueur : rien n'est inscrit dans la run. */
export interface TreeGain {
  /** PV max en plus. */
  maxHp?: number
  /** PV max en plus par boss vaincu dans la run (Robustesse). */
  maxHpPerBoss?: number
  /** Passif de combat (une source `tree:<id>`), lu aussi hors combat pour l'XP, les soins et la Chance. */
  modifiers?: Modifier[]
  triggers?: Trigger[]
  /** Sortes de combat où modifiers, triggers et cooldownDelta agissent. Absent : toutes ; hors combat : jamais. */
  combatKinds?: CombatKind[]
  /** Transformation (CardMod.id) appliquée en direct à toutes les cartes qu'elle concerne. */
  cardMod?: string
  /** Cartes (CardDef.id) comptées comme forgées, en direct (Savoir-faire). */
  forgeCards?: string[]
  /** Emplacement 2 de pouvoir (Éveil). */
  powerSlot?: true
  /** Pouvoir amélioré : 1 (Discipline) ou 2 (Transcendance). */
  upgradePower?: 1 | 2
  /** Délais des pouvoirs (Vivacité : −1), dans CombatSetup.cooldownDelta. */
  cooldownDelta?: number
  /** Cartes proposées après une élite ou un boss (Flair : 4). */
  rewardCards?: number
  /** Cartes forgées au hasard en plus quand le repos forge (Forgeron : 1). */
  restForgeBonus?: number
  /** Or des victoires +X % (Bourse). */
  goldPct?: number
  /** Prix du marchand −X % (Marchandage). */
  shopDiscountPct?: number
  /** Cartes de plus au marchand, tirées du pool commun (Colporteur). */
  shopExtraCards?: number
}

export interface TreeNodeVersion extends TreeGain {
  name: string
  /** Une ligne, 40 caractères au plus. */
  text: string
  /** Nom d'icône de l'interface, ou 'pouvoir-1' / 'pouvoir-2' : le glyphe du pouvoir du héros joué. */
  glyph: string
}

export interface TreeNodeDef extends TreeNodeVersion {
  id: string
  branch: TreeBranch
  /** Rang, 1 en bas. Deux nœuds du même rang d'une branche forment une fourche (un seul des deux). */
  tier: number
  cost: number
  /** Branche Héros : la version de chaque héros remplace nom, texte, glyphe et gains de base. */
  heroes?: Record<HeroId, TreeNodeVersion>
}

/** Profil du joueur, hors run. Clé de stockage 'cardshero.profile.v1'. */
export interface Profile {
  version: 1
  /** Points non dépensés. */
  points: number
  /** Points gagnés en tout. Invariant : points + coût des nœuds = earned. */
  earned: number
  /** Allocation : nœuds achetés, dans l'ordre d'achat. */
  nodes: string[]
  /**
   * Versements idempotents : points déjà versés par chaque run récente (les 20 dernières), et sa clôture (`closed`,
   * pour compter la run une fois dans `runs`). Le document prévoyait un seul versement (`credit`) : une liste tient
   * aussi deux onglets et une clôture unique ; `repairProfile` lit encore l'ancienne forme.
   */
  credits: { runId: string; points: number; closed?: true }[]
  /** Runs terminées (victoire ou défaite). */
  runs: number
}

// Content += powers (lot moteur) ; tree: TreeNodeDef[]
// PassiveOrigin += 'tree'
// RunState (version 2) :
//   id: string                     identité de la run (versement des points)
//   tree: string[]                 allocation en vigueur dans la run
//   nextTree: string[] | null      allocation du profil qui attend le prochain combat
//   treePoints: number             points gagnés dans la run
//   hpLost: number                 PV perdus, ≥ 0 (vérité des PV)
//   baseMaxHp: number              PV max sans l'arbre (héros, événements, reliques, anciennes améliorations)
//   hp, maxHp                      copies dérivées, recalculées par syncRun : jamais écrites ailleurs
//   maxEnergy                      inchangé (aucun nœud ne donne de mana max)
//   luck: number                   Chance permanente gagnée en route (événements), 0 à 10
//   upgrades: string[]             anciennes améliorations, runs migrées seulement
//   upgradeChoices                 supprimé ; pendingLevelUps gardé (niveaux à montrer)
// RunAction : − pickUpgrade ; + { type: 'closeLevelUp' } ; + { type: 'setTree'; nodes: string[] }
// RewardState += lucky?: boolean ; ShopState.cards[i].lucky?: boolean
// RunOutcome += { kind: 'luck'; amount: number } ; KeywordId += 'chance' ; EffectGlyph += 'chance'
```

Le moteur ne reçoit rien de plus pour l'arbre que ce que la version précédente prévoyait (`CombatSetup.luck`,
`powers`, `cooldownDelta`, `act`, sources) : pas de filtre de déclencheur `combatKind`, pas de champ `vsTier`, pas de
champ d'arbre dans `CombatState`.

### 5.2 Règles chiffrées (`src/game/config.ts`)

```ts
// Chance et pouvoirs (lot moteur, déjà dans config.ts) : maxLuck 10, luckRollPct 4, luckyDrawAmong 3,
// luckRarityPct { rare: 5, legendaire: 12 }, luckGamblePts 2, luckGambleCap 90, luckBargainPct 50,
// powerSlots 2, minPowerCooldown 2, maxFantome 3, maxReserve 3, maxEcho 1
// Arbre
/** Points d'arbre par niveau gagné dans une run. */
treePointsPerLevel: 1,
```

Disparaissent avec les améliorations de niveau : `upgradeChoices`, `maxCardModsPerChoice`, `heroUpgradeWeight`,
`upgradeRarityWeights`. Les coûts des nœuds sont dans les données (`TreeNodeDef.cost`), pas dans `RULES`.

### 5.3 Contenu (`src/game/data`)

- `tree.ts` (nouveau) : les 40 nœuds de 4.2 et 4.3, `TREE_NODES` ; `index.ts` : `tree` dans `CONTENT`.
- `cards.ts` : les six cartes de 4.5, avec `unlock`.
- `upgrades.ts` : gardé tel quel pour les runs migrées (5.6), plus jamais proposé ; « Chance insolente » s'affiche
  « Coups redoublés », texte « 10 % de coup double » (identifiant inchangé). À retirer dans une vague suivante, quand
  plus aucune sauvegarde v1 ne peut exister.
- `cardMods.ts` : inchangé (les neuf transformations servent aux nœuds Héros).
- `heroes.ts`, `powers.ts`, `places.ts`, `relics.ts` (Dé pipé, As de trèfle), `events.ts` (`{pct}`, Vieux puits) :
  lot moteur et sections 1 à 3.
- `catalog.ts` : sections Pouvoirs, Arbre (une table par branche ; la branche Héros avec ses quatre versions), Lieux
  (un effet par ligne, avec l'acte d'apparition) ; la section des améliorations devient « Anciennes améliorations
  (runs v1) ». Puis `npm run catalog`. Ne jamais écrire `docs/CONTENU-GENERE.md` à la main.
- Nouvelles clés d'illustration : `trefle`, `de` (`ART_KEYS`, dessins dans `src/ui/art`).

### 5.4 Moteur (`src/game/engine`), lot moteur

| Fichier | Changement |
|---|---|
| `luck.ts` (nouveau) | `combatLuck(state)` ; `luckRoll(state)` (aucun tirage si la Chance vaut 0) ; `luckyRoll(holder, luck)` et `luckGamble(pct, luck)`, que la run réutilise hors combat ; `cardQuality(inst)` et `compareQuality(a, b)` (rang de 1.3 a). |
| `draw.ts` | Pioche choisie (`drawBestCard(ctx, among, extra, lucky)`) : sert à l'effet `drawBest` et au coup de chance du début de tour (`luckyDraw(ctx)`). |
| `turns.ts` | `createCombat` : `state.luck`, `state.powers` (délai de base ou amélioré, plus `CombatSetup.cooldownDelta`, jamais sous `minPowerCooldown` ; `wait = 0`), `state.act`, une source par effet de lieu actif. `openPlayerTurn` : coup de chance après la pioche de la main, **meilleure des `luckyDrawAmong` cartes du dessus** (1.3 a). `startPlayerTurn` : `wait − 1` (plancher 0) juste après `turn += 1`. `endPlayerTurn` : Réserve mise de côté après `turnEnd`, avant la défausse. |
| `cards.ts` | Attaque : `fantome` ajoute des coups à chaque effet `damage`, retiré après la carte comme la Rage. |
| `powers.ts` (nouveau) | `canUsePower(state, slot, targetUid?)`, `powerNeedsTarget(state, slot)`, `usePower(state, slot, targetUid?)` (2.1), refus `nothing`. |
| `effects.ts` | Les nouveaux effets (2.4 et 4.5). `elementProc` : Écho (2.4). Effet `status` : source nulle quand `origin.neutral` (3.2). `gamble` : `luckGamble(pct, combatLuck(state))`, tirage avec le générateur du combat, puis la liste d'effets correspondante. |
| `triggers.ts` | `runTrigger` : `neutral: true` dans l'origine quand la source est un lieu. |
| `statuses.ts` | Plafonds `fantome`, `reserve`, `echo`. |
| `placeText.ts` | `describePlace(place, act)` lit `place.effects.slice(0, act)` et les tournures de 3.3 ; `PLACE_TEXT_MAX = 28`. |
| `text.ts` | `describeEffect` des nouveaux effets (chaînes de 2.4 et 4.5), `describeModifier` de `luck` (« Chance +3 »), `describePower(def, upgraded, ctx?)` avec valeurs effectives en combat (2.1), coups du Fantôme dans `describeDamage` (ton `up`), `TYPE_NOUNS.pouvoir` = Aura (2.5). |
| `index.ts` | Exporter `canUsePower`, `usePower`, `powerNeedsTarget`, `describePower`, `combatLuck`, `compareQuality`, `luckyRoll`, `luckGamble`. |
| `../keywords.ts` | Entrées `chance`, `fantome`, `reserve`, `echo`. |

### 5.5 Run (`src/game/run`), lot run-arbre

| Fichier | Changement |
|---|---|
| `tree.ts` (nouveau) | `treeNode(id)`, `nodeVersion(node, heroId)`, `isValidAllocation(nodes)` (identifiants connus, sans doublon, chaque nœud de rang k > 1 a un nœud du rang k − 1 de sa branche, au plus un nœud par rang et par branche), `allocationCost(nodes)`, `activeVersions(run)` (versions du héros de la run pour `run.tree`), `nodeText(node, heroId)` (remplace `{pouvoir 1}` et `{pouvoir 2}` par les noms des pouvoirs du héros), `treeSources(run, kind?)` (4.6), `treeMaxHp(run)`, `equippedPowers(run)`, `treeCooldownDelta(run, kind)`, `activeCardMods(run)` (`defId → modId`), `activeForges(run)`, `runCard(run, inst)` (instance effective, 4.6), `unlockedNodes(run)`, `rewardCardCount(run, kind)`, `restForgeBonus(run)`, `treeGoldPct(run)`, `shopDiscountPct(run)`, `shopExtraCards(run)`, `effectivePrice(run, price)`. |
| `profile.ts` (nouveau) | `PROFILE_KEY`, `emptyProfile()`, `loadProfile()`, `saveProfile(profile)`, `repairProfile(raw)` (5.6), `creditRun(profile, run)`, `closeRunInProfile(profile, run)`, `canBuyNode(profile, nodeId)` (`'ok' \| 'swap' \| 'owned' \| 'locked' \| 'points' \| 'unknown'`), `buyNode(profile, nodeId)` (achat ou échange de fourche), `resetTree(profile)`. Fonctions pures, sauf lecture et écriture protégées comme les sauvegardes. |
| `state.ts` | `newRun(heroId, seed, options?: { id?: string; tree?: string[] })` : version 2, `id` (défaut `run-<seed>`), `tree` (copie validée de `options.tree`, sinon vide), `nextTree: null`, `treePoints: 0`, `hpLost: 0`, `baseMaxHp` = PV du héros, `luck: 0`, puis `syncRun`. `syncRun(run)` (4.6). `actHealAmount` et `nextAct` sur `hpLost`. |
| `reducer.ts` | Actions `closeLevelUp` (écran `levelup` : `pendingLevelUps = 0`, puis `continueFlow`) et `setTree` (refusée sur l'écran `combat` ou pour une allocation invalide ; met `nextTree`, ou `null` si elle égale `tree`). `pickUpgrade` disparaît. `syncRun` après toute action acceptée. |
| `flow.ts` | Niveaux en attente → écran `levelup`, sans tirage. |
| `progression.ts` | Le tirage et l'application des améliorations disparaissent (fichier supprimé, ou réduit à ce qui sert aux runs migrées). |
| `xp.ts` | `gainXp` : à chaque niveau, `treePoints += RULES.treePointsPerLevel`. |
| `combat.ts` | `startCombat` : `nextTree` devient `tree` (puis `syncRun`) ; `CombatSetup` : PV et PV max dérivés, mana max de la run, `luck` = Chance du héros + `run.luck`, `powers = equippedPowers(run)`, `cooldownDelta = treeCooldownDelta(run, kind)`, `act`, `sources = buildSources(run, kind)`, `deck = run.deck.map((c) => runCard(run, c))`. `finishCombat` : `hpLost += PV au départ − PV à la fin` (plancher 0) ; boss vaincu compté avant `syncRun` (Robustesse) ; or × (1 + `treeGoldPct` / 100), arrondi bas ; XP de victoire × (1 + `xpPct` 'all' des sources du lieu / 100) ; Chance du butin = `combatLuck(combat)` ; cartes proposées : `rewardCardCount(run, kind)`. |
| `rewards.ts` | `heroPool(heroId, unlocked)` et `commonPool(unlocked)` écartent les cartes dont `unlock` n'est pas en vigueur. `rollCardChoices(rng, heroId, kind, { count, luck, unlocked })` : poids, puis coup de chance → 4 cartes au plus, renvoie aussi `lucky`. `rollRelic` reçoit la Chance (poids). |
| `shop.ts` | Raretés avec `runLuck`, pools débloqués, `shopExtraCards(run)` cartes de plus du pool commun (Colporteur), puis bonne affaire. Les prix gardés dans `ShopState` sont ceux sans Marchandage ; achat et affichage (cartes, relique, retrait) passent par `effectivePrice(run, price)`. |
| `rest.ts` | Soin : `min(soin calculé, hpLost)` retiré de `hpLost`. Forge : après la carte choisie, `restForgeBonus(run)` cartes de plus, au hasard parmi celles qui restent à forger (aucune : rien). Les cartes forgées en direct (Savoir-faire) ne se proposent pas à la forge. |
| `outcomes.ts` | `changeHp` et `changeMaxHp` sur `hpLost` et `baseMaxHp` (4.6) ; `changeMaxEnergy` inchangé. Issue `chance` : `luckGamble`. Nouvelle issue `luck` (ajoute à `run.luck`, borne 10). Reliques sans rareté écrite tirées avec la Chance. |
| `luck.ts` (nouveau) | `runLuck(run)`, `luckWeights(weights, luck)` ; le tirage (`luckyRoll`) et le pari (`luckGamble`) sont ceux du moteur (`engine/luck.ts`), avec le générateur de la run. |
| `sources.ts` | `buildSources(run, kind?)` : héros, anciennes améliorations (runs migrées), une source `tree:<id>` (origine `'tree'`) par nœud en vigueur qui porte des modificateurs ou des déclencheurs et dont `combatKinds` contient `kind` (ou n'existe pas), reliques. Sans `kind` (sommes hors combat : XP, soins, Chance) : seulement les nœuds sans `combatKinds`. |
| `nodes.ts` | Trésor avec la Chance. |
| `events.ts` | `eventChoiceLabel(run, eventId, index)` : remplace `{pct}` par le pourcentage effectif. Une issue qui exige des PV lit `run.hp` (dérivé). |
| `select.ts` | `selectableCards(run, purpose)` : pour la forge, écarte les cartes déjà forgées, en direct comprises. |
| `save.ts` | Version 2, migration, profil (5.6). `RunRecord` gagne `points?: number` (points gagnés dans la run). |
| `index.ts` | Exporter `syncRun`, `runCard`, `equippedPowers`, `eventChoiceLabel`, `runLuck`, `effectivePrice`, `isValidAllocation`, et tout `profile.ts`. |

### 5.6 Sauvegarde et profil

- **Run** : `RunState.version` passe à 2 et la clé à `cardshero.run.v2` (`REGLES` §7.12). `isRunState` valide aussi
  `id` (texte), `tree` et `nextTree` (allocations valides, `nextTree` peut valoir `null`), `treePoints`, `hpLost`
  (≥ 0), `baseMaxHp` (≥ 1), `luck` (0 à 10), `upgrades` (identifiants connus), et pour un combat
  les champs du lot moteur (`luck`, `act`, `powers` : pouvoirs connus, `wait` et `cooldown` numériques). Après
  validation, `syncRun` recalcule `hp` et `maxHp` : leurs valeurs écrites ne sont jamais crues.
- **Migration des runs v1**, au chargement : si `cardshero.run.v2` est absente et `cardshero.run.v1` valide (ancien
  validateur gardé tel quel), on construit la v2 : `id` = `v1-<seed>`, `tree: []` et `nextTree` = rien (le magasin
  synchronise l'allocation du profil hors combat, 5.9), `baseMaxHp` = `maxHp`, `hpLost` = `maxHp − hp`,
  `luck: 0`, `upgrades` gardées (leurs passifs continuent d'agir par `buildSources` jusqu'à la fin de la run ; leurs
  PV max et leur mana max sont déjà dans `maxHp` et `maxEnergy`), cartes transformées gardées (`mod` des
  instances : une carte n'a qu'une transformation, l'ancienne passe avant celle de l'arbre), `upgradeChoices`
  retiré. Sur l'écran `levelup`, les montées en attente deviennent des points : `treePoints = pendingLevelUps ×
  treePointsPerLevel`, versés par le magasin, et l'écran de montée s'affiche dans sa nouvelle forme. Les niveaux
  suivants donnent des points comme pour toute run. En combat : `powers` = emplacement 1 du héros, non amélioré et
  prêt, `luck` = Chance de base du héros, `act` = `run.act` ; les sources de lieu déjà copiées restent celles de
  l'ancien lieu jusqu'à la fin de ce combat. On écrit la v2, puis on efface la v1. Une v1 illisible est ignorée.
- **Profil** : clé `cardshero.profile.v1`, à part ; effacer ou finir une run n'y touche pas. Lecture protégée et
  réparée (`repairProfile`), jamais d'exception : objet absent ou illisible → profil vide ; nombres non entiers ou
  négatifs → 0 ; nœuds inconnus ou en double retirés ; `earned` relevé au moins à `points + coût des nœuds` (on ne
  perd jamais de points) ; allocation invalide, ou `points + coût ≠ earned` (coûts changés par une vague suivante) →
  oubli complet, `nodes: []`, `points = earned`. Pas de points rétroactifs : un profil créé par cette vague part de
  zéro, même si l'historique contient des runs.
- **Historique** : `cardshero.history.v1` inchangé, `RunRecord.points?` facultatif (pas de nouvelle version).

### 5.7 Simulation (`src/game/sim`)

- **Politique d'achat des bots** (`treePolicy.ts`, nouveau) : une liste de priorité fixe par héros (4.8), un seul côté
  par fourche. Après chaque versement de points, hors combat, le bot achète le premier nœud de sa liste qui n'est pas
  acheté, s'il est achetable (rang inférieur pris) et payable ; s'il ne l'est pas, il attend (il ne saute pas au
  suivant). Il n'oublie jamais et n'échange jamais. Ses achats passent par `setTree` et prennent effet au combat
  suivant, comme pour le joueur. Le bot simple suit la même liste (modèle du débutant qui prend ce qu'on lui
  conseille).
- `bot.ts` : `PlayOptions.profile?: Profile` ; `playRun` renvoie aussi le profil après la run ; l'écran `levelup`
  se ferme par `closeLevelUp`. `CombatMove` gagne `{ type: 'power'; slot; targetUid? }` (lot moteur) : bot simple,
  chaque pouvoir prêt et payable qui a une prise, au début du tour. `CombatReport` gagne `powerUses` et
  `luckyDraws`.
- `tactics.ts` (lot moteur) : les options de la recherche comprennent les pouvoirs prêts (une option par cible) ;
  l'empreinte d'état ajoute les `wait` ; `evaluate` ajoute la Réserve (mana gardé × 0,8 × dégâts par mana), le
  Fantôme en attente (cumuls × dégâts moyens d'un coup × 0,7) et l'Écho en attente (3,5 × 0,7).
- `strategy.ts` : plus de choix d'amélioration ; Marchandage dans les prix lus ; `value.ts` : valeur d'un point de
  Chance pour une relique (étalonnée sur 1.5), `outcomeValue` lit le pourcentage effectif des paris.
- `cli.ts` : `--profile empty|full|<points>` (profil préparé : rien, tout, ou N points dépensés par la liste du héros,
  puis les points de la run dépensés au fil des niveaux ; défaut `empty`), `--campaign <runs>` avec `--players <n>`
  (chaque joueur simulé enchaîne `runs` runs d'un même héros avec un profil qui persiste ; graines
  `seed + 1000 × joueur + run`), `--tree <ids>` (allocation imposée, pour mesurer un nœud), `--powers 0|1|2`,
  `--luck N`. `stats.ts` : en campagne, victoires par indice de run (1, 2 et 3, 4 à 6, 7 à 10, 11 à 15, 16 à 20),
  points gagnés par run, points du profil au départ de chaque tranche ; partout, lignes « pouvoirs par combat »,
  « coups de chance par combat » et « nœuds en vigueur les plus fréquents ».
- **Garde-fou du mana** : `ALERTS.energy` vaut 6. `CombatReport.maxEnergy` compte le mana du tour sans le mana venu
  de la Réserve, et une ligne à part donne le mana gardé (moyenne, maximum). L'alerte reste à 6.
- `balance.test.ts` : profil vide, points dépensés au fil des niveaux par la liste du héros (la première run d'un
  joueur), mêmes seuils de garde-fous ; bornes de défaite contre les boss à revoir sur la mesure du profil neuf.

### 5.8 Tests à écrire

Moteur (lot moteur) :

- Chance 0 : `rngState` identique à aujourd'hui après `createCombat` et un tour complet (aucun tirage). Main pleine,
  ou pioche et défausse vides : aucun tirage non plus.
- Coup de chance forcé (graine de test) : une carte de plus, la meilleure des 3 du dessus (une rare passe avant deux
  cartes de départ ; à rareté égale, la moins chère, puis la forgée, puis la plus proche du dessus) ; les deux autres
  restent dans leur ordre ; pioche de 2 cartes : la meilleure des 2 ; pioche vide : remélange d'abord ; événement
  `draw` avec `lucky` ; jamais au-delà de `maxHandSize`.
- `compareQuality` : injouable < départ < commune < rare < légendaire ; à rareté égale le coût bas l'emporte, puis la
  forge, puis l'ordre ; une carte transformée compte son coût transformé.
- Pouvoirs, effets nouveaux, lieux et textes : comme la version précédente du document (refus, délais, ordre des
  événements, un test par effet, sources de lieu par acte, source neutre, chaînes exactes, lignes de lieu de 28
  caractères au plus).

Run et profil (lot run-arbre) :

- **Arbre** : `isValidAllocation` (rang manquant, deux nœuds d'une fourche, doublon, inconnu : faux) ; achat refusé
  sans le rang inférieur, sans points, déjà acheté ; échange de fourche gratuit, les rangs supérieurs restent ;
  `resetTree` rend tous les points ; chaque nœud de 4.2 et 4.3 produit l'effet écrit (une run, une allocation d'un
  seul nœud, la valeur lue : PV max, sources, pouvoirs, délai, transformation, forge, pools, butin, repos, prix) ;
  nœud `combatKinds: ['boss']` présent dans les sources d'un boss, absent d'un combat commun et des sommes hors
  combat ; Vivacité jamais sous 2 ; Robustesse compte les boss déjà vaincus de la run ; Flair : 4 cartes après une
  élite ou un boss, jamais 5 ; cartes `unlock` absentes des pools sans leur nœud, présentes avec ; une carte déjà dans
  le deck y reste après un oubli.
- **En direct** : une transformation de l'arbre touche toutes les copies, y compris une copie ajoutée après l'achat,
  dans le deck du combat comme dans `runCard` ; `run.deck` ne porte jamais `mod` ni `upgraded` venus de l'arbre ; un
  oubli les retire ; une ancienne transformation (run migrée) passe avant celle de l'arbre.
- **À partir du prochain combat** : `setTree` sur la carte ne change ni PV max, ni sources, ni prix, ni soin du repos
  avant le combat suivant ; `startCombat` prend `nextTree` ; `setTree` refusé en combat.
- **Points** : un niveau gagné donne `treePointsPerLevel` points (`treePoints`) ; `creditRun` est idempotent
  (appliqué deux fois au même état, il verse une fois ; une run plus ancienne rechargée ne reprend rien) ; une
  nouvelle run (autre `id`) verse ses propres points.
- **Invariants par tirages au hasard** (test de propriété, graines fixes, 500 suites de 1 à 40 opérations) :
  opérations tirées parmi achat, échange, oubli, achat refusé, versement de points, `setTree` puis début de combat,
  soin, perte de PV hors combat, gain ou perte de PV max, boss vaincu. Après chaque opération : `points ≥ 0`,
  `points + coût(nœuds) = earned`, allocation valide, `hpLost ≥ 0`, `1 ≤ hp ≤ maxHp` hors défaite. Et la
  **neutralité** : depuis tout état atteint, appliquer une allocation B puis revenir à l'allocation A (chacune prise
  au début d'un combat) donne exactement les mêmes `hp`, `maxHp`, Chance, sources, pouvoirs, deck effectif et pools
  qu'appliquer A directement ; en particulier, **un oubli suivi de la même allocation redonne exactement les mêmes
  PV**.
- **Sauvegarde** : validation v2 (chaque champ nouveau absent ou faux : sauvegarde ignorée) ; `hp` et `maxHp`
  écrits faux sont recalculés ; migration v1 sur la carte, en combat, sur l'écran `levelup` (points
  versés, choix retirés), avec d'anciennes améliorations (leurs passifs agissent encore) ; v1 illisible ignorée.
- **Profil** : `repairProfile` sur des profils abîmés (absent, texte, nombres négatifs, nœuds inconnus, allocation
  invalide, coûts changés) ; jamais d'exception, jamais de points perdus.

Contenu (`content.test.ts`) :

- Arbre : chaque branche a des rangs consécutifs depuis 1, un ou deux nœuds par rang ; coûts entiers de 1 à 6 ;
  textes de 40 caractères au plus (versions de héros comprises) ; chaque nœud Héros a les quatre versions ; chaque
  `cardMod` existe et chaque `forgeCards` désigne des cartes du deck de départ du héros ; chaque carte qui porte un
  `unlock` désigne un nœud existant, et chaque nœud qui débloque a au moins une carte ; aucun nœud n'a les mêmes
  déclencheurs et modificateurs qu'une relique ; aucun effet `addCard` ne crée une carte qu'une transformation
  concerne (sinon la copie créée en combat échapperait à la transformation de l'arbre).
- Pouvoirs, lieux, nouvelles cartes : comme la version précédente du document (deux pouvoirs par héros, aucun pouvoir
  qui reprend une liste d'effets d'une carte, d'une relique ou d'un nœud, 1 à 3 effets par lieu, `REGLES` §6).

### 5.9 Interface (`src/ui`), lot interface

- **Boutons de pouvoir** : deux jetons ronds aux places déjà réservées à gauche du compteur de mana, sous la main
  (`powerSlots` de `screens/combat/layout.ts`). Dans le jeton : le glyphe du pouvoir ; au-dessus : son coût en
  losanges (pleins si payable, comme les cartes ; rien pour un pouvoir gratuit). Pendant le délai : jeton estompé,
  grand chiffre des tours restants au centre. Prêt : retour à la pleine couleur avec un éclat bref (rien en
  animations réduites). Survol ou focus : infobulle (nom en capitales, texte généré sur 2 lignes avec les valeurs
  effectives, « Délai 3 tours ») et aperçu du mana dépensé sur le compteur, comme pour une carte. Emplacement 2 vide :
  rond en pointillé, infobulle « Se débloque dans l'arbre (Éveil) ». Ciblage et file de gestes comme les cartes ;
  touches A et Z.
- **Altérations Fantôme, Réserve et Écho** : trois glyphes pour les ronds d'effets sous le héros (lame doublée d'un
  contour ; losange de mana dans un anneau ; orbe et deux ondes), icônes `effect-fantome`, `effect-reserve`,
  `effect-echo`, tons bénéfiques dans `STATUS_TONES`.
- **Panneau de stats du héros** : ligne Chance et son infobulle (1.6) ; PV lus sur `run.hp` et `run.maxHp` (dérivés,
  donc arbre compris).
- **Coups de chance** : trèfle sur la carte piochée en plus, sur la 4e carte proposée, sur la bonne affaire (1.6).
- **Panneau du lieu** : `TopLeft` passe l'acte à `describePlace` ; depuis le 2026-12-10, ses ronds ont le style des
  reliques (crème, icône à l'encre) et ne portent plus la couleur du ton (3.1).
- **Aura** : `labels.ts` affiche le type `pouvoir` « Aura » (2.5).
- **Écran de l'arbre** (4.9) : `src/ui/screens/tree/TreeScreen.tsx`, ouvert par-dessus l'écran courant ; jetons de
  nœud (composant rond partagé avec `EffectBadge`), infobulles, achat et échange en un clic, « Réinitialiser » avec
  confirmation, sélecteur de héros entre deux runs, mode lecture seule pendant un combat ; onglets des pages en bas
  (affichage seulement).
- **Montée de niveau** (`screens/levelup`) : plus de cartes d'amélioration ; le tampon « Niveau N », une ligne
  « +1 point d'arbre » (« +N points » pour plusieurs niveaux d'un coup), un bouton « Arbre » et un bouton
  « Continuer » (action `closeLevelUp`). `upgradeLook.ts` ne sert plus qu'aux runs migrées, s'il sert encore.
- **Accès à l'arbre** : bouton « Arbre » dans le HUD de la run (`RunHud`, sur la carte et tout écran de run hors
  combat), avec une pastille du nombre de points à dépenser ; sur l'écran de montée de niveau ; à l'accueil, l'arbre
  dessiné au milieu des héros (un nœud allumé par point à dépenser) ; sur l'écran de fin de run, sous « +N points
  cette run ».
- **Magasin de l'application** (`src/ui/store.ts`) : `GameState.profile: Profile` ; `GameDeps` gagne
  `loadProfile` et `saveProfile`. À chaque `commitRun(next)` : `profile = creditRun(profile, next)` (écrit avant la
  run, qu'un arrêt brutal ne fasse jamais perdre un point) ; si la run est finie, `closeRunInProfile`. Actions
  nouvelles `buyNode(nodeId)`, `resetTree()` : refusées quand un combat est en cours (run courante ou sauvegardée sur
  l'écran `combat`) ; sinon le profil change, puis, si une run est en mémoire, `dispatch({ type: 'setTree', nodes })`.
  `startRun` passe `{ id, tree: profile.nodes }` à `newRun` (`id` tiré comme la graine). `continueRun` et la
  migration : `creditRun` (points en attente d'une run migrée), puis `setTree` si l'allocation du profil diffère.
- À l'écran du combat, rien de plus : les deux boutons, les ronds d'altérations et les lignes du lieu ; le bouton
  « Arbre » n'y apparaît pas. Tout le reste (Chance, délais, textes complets) est au survol.
- Tous les nouveaux jetons, tailles, durées et calques dans `src/ui/styles/tokens.css`.

### 5.10 Ordre de réalisation

1. **Lot moteur** (en cours) : Chance en combat (1.3 a), pouvoirs, lieux, altérations et effets, Aura, tests.
2. **Lot run-arbre** : types et contenu de l'arbre, `tree.ts`, `profile.ts`, PV dérivés (`hpLost`, `syncRun`),
   montée de niveau, Chance hors combat (1.3 b à e), sauvegarde v2 et migration, politique d'achat des bots et
   campagnes du simulateur, tests (5.8). Il peut commencer sans attendre le moteur : les champs de `CombatSetup` du
   moteur sont déjà fixés (5.1).
3. **Lot interface** : écran de l'arbre, accès, montée de niveau, magasin, boutons de pouvoir, trèfles, Aura.
4. **Lot équilibrage** : mesures de la section 6 sur trois plages de graines, réglages dans l'ordre de 6.5, puis
   `REGLES.md` (arbre, profil, montée de niveau, PV dérivés), `CONTENU.md`, `EQUILIBRAGE.md`,
   `DECISIONS-OUVERTES.md`, `README.md` (touches A et Z, écran Arbre) et `npm run catalog`.

## 6. Cibles d'équilibrage de la vague d'implémentation

Bot tactique, 200 runs par héros sur les trois plages habituelles (graines 1000, 5000 et 9000), contenu complet de la
vague, plus aucune amélioration de niveau. Le profil est préparé par `--profile` ou par une campagne (`--campaign`,
5.7), et les points de la run sont dépensés au fil des niveaux par la liste de priorité du héros (4.8).
« Prototype » : la mesure de ce document (4.10), plage 1000 sauf mention.

### 6.1 Profil neuf : la première run

| Mesure | Cible | Prototype |
|---|---|---|
| Victoire, moyenne des héros | 15 à 30 % | 16,9 % |
| Écart entre héros | 12 points au plus | 12,5 points (S 26, O 13,5, T 14, H 14) |
| Runs qui franchissent l'acte 1, l'acte 2 | 95 % au moins ; 50 à 70 % | 100 % ; 59,5 % |
| Points gagnés dans la run | 4 à 6 | 4,8 |
| Bot simple : acte 1 franchi | 50 % au moins (52,3 % avec les anciennes améliorations, même prototype) | 66,5 % |

Le profil neuf est plus dur qu'aujourd'hui (51 % avec les trois améliorations par niveau) : c'est le point de départ
de la progression, pas un défaut. Le débutant, lui, n'y perd rien : le bot simple, qui prenait la première
amélioration venue, franchit plus souvent l'acte 1 avec les rangs 1 achetés dans l'ordre de la liste.

### 6.2 Progression sur 20 runs (campagne)

`--campaign 20 --players 50` par héros. Le profil au départ de chaque run est celui que la campagne a construit ;
la colonne « Points » donne l'ordre de grandeur attendu (4,8 points à la première run, puis 6 à 7).

| Runs | Points du profil au départ | Cible de victoire | Prototype (profil de même nombre de points) |
|---|---|---|---|
| 1 | 0 | 15 à 30 % | 16,9 % |
| 2 et 3 | 5 à 11 | 20 à 40 % | (entre les deux mesures voisines) |
| 4 à 6 | 17 à 30 | 30 à 55 % | 44,8 % (100 runs par héros ; S 48, O 47, T 23, H 61) à 20 points |
| 7 à 10 | 37 à 58 | 45 à 70 % | 75,8 % (100 runs par héros ; S 77, O 86, T 50, H 90) à 40 points |
| 11 à 15 | 64 à 90 | 60 à 85 % | 92,3 % (100 runs par héros ; S 98, O 98, T 79, H 94) à 60 points |
| 16 à 20 | arbre complet (93 points, vers la run 15 ou 16) | 75 à 90 % | 93,8 % (100 runs par héros) |

Et sur chaque tranche : écart entre héros de 15 points au plus (10 au plus à partir de la run 7) ; aucune tranche ne
perd plus de 3 points sur la précédente.

### 6.3 Arbre complet

| Mesure | Cible | Prototype |
|---|---|---|
| Victoire, moyenne | **90 % au plus** (décision 7 : pas de palier de difficulté dans cette vague) | 93,8 % (100 runs par héros) |
| Écart entre héros | 8 points au plus | 21 points (S 100, O 100, T 79, H 96) |
| Boss de l'acte 3 | létalité de 5 % au moins (il doit rester une menace) | 6,0 % (Souverain, 5,4 tours) |
| Garde-fous (`ALERTS`) | mana > 6 pendant un tour hors Réserve : aucun combat de plus qu'au profil neuf ; 15 cartes par tour au plus ; aucun combat au-delà de 25 tours ; mains injouables < 5 % | 15 combats sur 5 684 à plus de 6 mana (Réserve comprise, 8 au plus) ; aucune autre alerte |
| Chaque branche commune seule (profil neuf + la branche) | +5 à +25 points sur la première run | à mesurer |
| Branche Héros seule | +10 à +30 points, écart entre héros 12 points au plus | à mesurer |

### 6.4 Pouvoirs et Chance

| Mesure | Cible | Prototype |
|---|---|---|
| Emplacement 1 contre aucun pouvoir, profil de 20 points | +2 à +8 points par héros | +2 à +8 sur l'ancien profil (2.3) |
| Éveil seul (emplacement 2 en plus, même profil) | +2 à +6 points | +1,4 en moyenne sur l'ancien profil |
| Usage | chaque pouvoir utilisé 0,8 à 2,5 fois par combat ; aucun à chaque tour | 2,1 pouvoirs par combat à la première run, 3,6 avec l'arbre complet (1,8 par pouvoir) |
| Pas indispensable | sans pouvoir, un profil de 20 points ne perd pas plus de 8 points | ancien profil : +2 à +8 dans l'autre sens |
| Chance 10 contre Chance 0, règle de la décision 4 | +3 à +8 points | +8,7 points (46,3 → 55,0 %, ancien profil, 100 runs par héros) : à la limite haute ; au-dessus de +8 sur le vrai code, `luckRollPct` 4 → 3 |
| Coup de chance : rareté de la carte piochée en plus | plus d'une carte sur trois au moins rare dès que le deck en a cinq | à mesurer (`luckyDraws` par rareté) |
| Cartes débloquées | aucune prise dans plus de 60 % des runs où elle est proposée (Cuirasse et Échauffement d'abord) | à mesurer (absentes du prototype) |
| Lieux, acte 2 | 50 à 75 % des runs franchissent l'acte 2 à la première run (l'acte 2 reste le premier mur d'un profil neuf) | 59,5 % |
| Boss de l'acte 3, profil de 20 points | létalité de 25 à 45 % | 40,7 % |

### 6.5 Si une mesure sort de sa cible

- **Première run trop dure** (sous 15 %) : d'abord Peau dure (+6 → +8), puis les transformations les plus faibles
  (côté que la liste choisit), puis seulement les ennemis des actes 2 et 3 (PV −5 %). Ne jamais donner de points au
  départ : la décision 2 veut que tout vienne des niveaux.
- **Progression trop rapide** (une tranche au-dessus de sa cible ; le prototype l'est dès 40 points) : relever
  d'abord les coûts des rangs 4 à 6 à 5, 7 et 9 points (Héros : 6 et 9 pour les rangs 3 et 4), ce qui porte l'arbre
  complet à 118 points, atteint vers la run 19 au lieu de la run 15 ou 16 ; le coût ne change pas la puissance
  finale, seulement le moment où on l'atteint. Puis baisser les gains de combat des rangs 4 à 6 (Prédateur,
  Coups redoublés, Forteresse en tête).
- **Arbre complet au-dessus de 90 %** : dans l'ordre, Forteresse (4 → 3), Premier sang (Rage 2 → 1), Robustesse
  (réservée aux boss d'acte 3), Résurgence (combats de boss seulement), Tacticien (Pioche 1 au tour 1 des boss
  seulement) ; puis les effets 3 des lieux de l'acte 3 (3.4). Jamais un réglage qui fasse d'un nœud un piège à
  éviter.
- **Écart entre héros** (21 points sur l'arbre complet, la Traqueuse en bas à tous les stades) : la branche Héros
  d'abord, version par version, jamais les branches communes. Premiers essais : relever la Traqueuse (Tir
  incendiaire Brûlure 3 par coup, Pisteuse Marque 4) et baisser l'Hérétique (Conducteur +1) ; si l'Ombre reste
  devant, son rang 3 est le suivant (Toxines avec la Dague venimeuse : 2 Poison par coup de Dague). Ensuite le
  pouvoir du héros (2.3 : coût, puis délai).
- **Pouvoirs** : d'abord le coût (0 ou 1 mana : 10 à 15 points d'écart), puis le délai (±1 tour : environ ±25 %
  d'usages), puis le chiffre de l'effet. Ne jamais compenser un pouvoir trop fort par un autre réglage du même héros.
- **Chance** : `luckRollPct` (4 % par point) d'abord, `luckyDrawAmong` (3) ensuite, les poids de rareté enfin.

## 7. Questions ouvertes

Trois au plus, chacune avec la valeur retenue par défaut (le lot run-arbre l'implémente sans attendre la réponse).

1. **La première run d'un profil neuf est plus dure qu'aujourd'hui** (16,9 % pour le bot tactique contre 51 % avec
   les trois améliorations par niveau) : la garder comme point de départ de la progression ? **Défaut : oui**, cible
   15 à 30 % ; le débutant franchit l'acte 1 aussi souvent qu'avant (bot simple 66,5 % contre 52,3 %). Si le
   concepteur veut une première run proche d'aujourd'hui, le levier est Peau dure à +8 et les rangs 1 plus forts,
   pas des points offerts au départ.
2. **Fourches : un seul des deux nœuds à la fois** (échange gratuit hors combat). Sans cette limite, l'arbre complet
   donne toutes les anciennes améliorations à la fois et gagne 100 % des runs (4.10). **Défaut : oui**, un seul
   côté ; « finir l'arbre » veut dire avoir pris chaque rang de chaque branche (93 points), et les fourches restent le
   choix de construction de chaque run.
3. **Points rétroactifs** pour les joueurs qui ont déjà des runs dans l'historique : **défaut : non**, un profil
   neuf part de zéro (simple, et la progression se vit dès la première run de la vague ; l'historique n'a que les 50
   dernières runs et ne dit pas tout).

## 8. Révisions

### 8.0 Ce que l'implémentation a changé (jeu livré)

Les règles livrées sont celles de `docs/REGLES.md` ; ce qui suit liste, pour mémoire, les écarts avec les sections 1 à
7. Les mesures et les raisons sont dans `docs/EQUILIBRAGE.md`, les valeurs exactes dans `docs/CONTENU-GENERE.md`.

- **Coûts de l'arbre** (équilibrage) : 1 au rang 1 de chaque branche, puis par rang Force 2, 3, 4, 5, 11 ; Armure 2, 6,
  7, 8, 11 ; Chance 3, 6, 7, 9, 11 ; Pouvoirs 3, 6, 7, 9 ; Héros 8, 9, 11. Arbre complet : **153 points** (93 ici),
  une trentaine de runs au lieu de 15 ou 16. La liste d'achat des bots (4.8) garde son ordre.
- **Gains de l'arbre** réduits au sommet : Premier sang Rage 1 (2), Prédateur +1 (+2), Coups redoublés 3 % (5),
  Forteresse 2 armure (4), Constitution +1 PV max (+2), Résurgence dans les seuls combats de boss (texte « Boss : 1er
  ennemi vaincu, pouvoirs prêts »), Savoir-faire une seule carte forgée (Rage, Lame enduite, Marquage, Flammèche),
  Conducteur +1 (+2). Transformations : Lame embrasée Brûlure 1 (2), Dague venimeuse Poison 2 par Dague (1 par coup),
  Projectile instable −1 dégât (−2).
- **Héros, pouvoirs, règles chiffrées** : Ombre 70 PV, Traqueuse 80, Hérétique 74 (Sentinelle 80) ; Récupération au
  délai 4 (amélioré 2) ; courbe d'XP 12, 19, 26, 32, 38, 45, 51, 58, 64, 70 (4 points à la première run, 5 ensuite) ;
  soin entre deux actes de 100 % des PV perdus (`RULES.actHealMissingPct`, 75 % ici). Ennemis des actes 2 et 3 adoucis,
  Souverain damné à 365-383 PV et Force 2 en phase 2.
- **Résultats** (bot tactique, trois plages de graines) : première run **42 %** (15 à 30 % visés ici ; l'équilibrage a
  visé 35 à 45 %), progression de 42 à 86 % sur 20 runs, arbre complet **95 %** (cible 90 % au plus : limite connue,
  pistes dans `docs/DECISIONS-OUVERTES.md`).
- **Profil** : `credits`, la liste des versements des 20 runs les plus récentes avec leur clôture, au lieu d'un
  versement unique (`credit`) ; `repairProfile` lit encore l'ancienne forme. Deux onglets : le magasin relit le profil
  enregistré avant chaque écriture et écoute l'événement `storage` (`REGLES` §7.15) ; un point versé par l'un n'est
  jamais effacé par l'autre.
- **PV** : une perte hors combat se plafonne sur `baseMaxHp − 1` et non `maxHp − 1` (4.6) : avec l'ancien plafond,
  oublier un nœud de PV max avant un événement coûteux puis le racheter rendait des PV, contre l'invariant 3. Le test
  de propriété compte maintenant une perte d'événement entre les deux allocations.
- **Moteur** : une Attaque ne retire que la Rage (et le Fantôme) présente à son début ; celle qu'elle pose reste (Coup de
  bélier, 4.5, garde sa Rage 3). Le mana d'un déclencheur `turnStart` (Maîtrise, Sablier) sert au tour même ; il
  partait au tour suivant à partir du tour 2 (défaut d'avant cette vague).
- **Interface** : la ligne Chance du panneau se lit « Chance 3/10 », ses deux lignes de détail suivent (le panneau est
  lui-même l'infobulle du héros, 1.6) ; le trèfle a une infobulle dans les trois cas (main, récompense, marchand) ;
  l'emplacement 2 vide dit « Se débloque dans l'arbre (Éveil) » ; Échap ferme l'écran de l'arbre d'un seul appui ; les
  illustrations `trefle` et `de` (5.3) sont dessinées et servent à Bonne pioche, Coup de dés, As de trèfle et Dé pipé.

### 8.1 Révision finale : les décisions du concepteur

- **Section 0** : les décisions remplacent les variantes ; plus de « variante recommandée », plus d'arbre par héros
  ni d'arbre remis à zéro à chaque run (anciennes variantes A2, B et B').
- **Chance en combat** (1.3 a) : la carte en plus est la meilleure des 3 du dessus (décision 4), au lieu de la carte
  du dessus ; aucun tirage main pleine ou sans carte à piocher, comme l'a écrit le lot moteur dans `REGLES.md` §2.9 ;
  infobulle du panneau de stats et retour visible du coup de chance écrits mot pour mot (1.6). Le poids des
  améliorations disparaît de la Chance, avec les améliorations.
- **Aura** (2.5) : décidé.
- **Arbre** (section 4), réécrit : cinq branches dont une branche Héros, 40 nœuds, rangs et fourches, coûts, versions
  des quatre héros, sort de chaque amélioration et de chaque transformation, application en direct, modèle des PV
  perdus, règle « à partir du prochain combat » (`nextTree`), oubli et échange, invariants, rythme, écran et accès.
  Ses chiffres viennent d'une nouvelle copie du prototype, sans améliorations de niveau (4.10) : la première
  structure (une version des anciennes améliorations presque toutes reprises) gagnait 100 % des runs complète et 94 %
  avec 40 points ; la structure retenue met le combat aux rangs 4 à 6, en fourches, et la variété aux rangs 2 et 3.
- **Montée de niveau** : plus de choix, un écran « +1 point d'arbre » ; `upgrades.ts` ne sert plus qu'aux runs v1.
- **Plan** (section 5) : types du profil et de la run v2, PV dérivés (`hpLost`, `syncRun`), actions `closeLevelUp` et
  `setTree`, migration des runs v1 (montées en attente converties en points), réparation du profil, politique d'achat
  des bots, campagnes du simulateur, tests de propriété des invariants.
- **Cibles** (section 6) : par stade du profil (première run, progression sur 20 runs, arbre complet jusqu'à 90 %),
  plus les cibles des pouvoirs et de la Chance.
- **Questions** : trois, avec leur valeur par défaut.

### 8.2 Relecture de la version précédente (pour mémoire)

Relecture contre les données et le moteur, avec une copie du prototype. Ce qui en reste dans ce document :

- **Unicité des pouvoirs** : Rémanence (le bonus de Catalyse sur un bouton) remplacée par Écho ; un nœud qui donnait
  le Fantôme de l'Ombre à tous et un autre qui copiait la Lanterne sourde, remplacés ; tableau d'unicité (2.2) et test
  de contenu élargi aux reliques et aux nœuds.
- **Ombre** : Lame fantôme à +2 coups (toujours 1 mana) et lieux à source neutre, pour la sortir du retrait (2.3).
- **Mise à mort** : utilisée en dernier, elle ne coûte rien ; sa borne est la Marque d'un tour.
- **Chance** : reliques d'événement à rareté écrite, règles « pas de ferme » et « Chance et coup double », jamais plus
  de 4 cartes proposées.
- **Lieux** : textes générés par `describePlace`, 28 caractères au plus ; « Héros : Gel 1 au départ » au lieu d'un
  coût +1 obscur ; source neutre, sans laquelle Miasmes posait jusqu'à Poison 6 sur l'Ombre.
- **Arbre** : leçons gardées en 4.1 (pas de gain à chaque tour, bonus de boss modestes, pas de Force qui grandit) ;
  Coup de bélier donne de la Rage et non de la Force ; filtre « combats de boss » porté par la run (`combatKinds`).
- **Garde-fou du mana** : `ALERTS.energy` vaut 6 ; le mana venu de la Réserve est compté à part.
