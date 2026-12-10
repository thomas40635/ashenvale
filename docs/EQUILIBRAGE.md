# Équilibrage

Résultats mesurés par simulation sur le contenu de la vague 5 d'Ashenvale (pouvoirs du héros, Chance, lieux à effets
par acte, arbre de compétences gardé dans le profil du joueur). Toutes les valeurs restent des décisions ouvertes du
concepteur (`docs/DECISIONS-OUVERTES.md`) : chaque réglage ci-dessous dit pourquoi il a été fait et ce qu'il a changé,
pour pouvoir le défaire en connaissance de cause.

## Reproduire

```
npm run sim -- 200 1000                         première run (profil neuf), bot tactique, graines 1000 à 1199
npm run sim -- 200 1000 --bot simple            bot simple (modèle du débutant)
npm run sim -- 200 1000 --profile full          arbre complet (toute la liste d'achat du héros)
npm run sim -- 200 1000 --profile 20            20 points dépensés par la liste avant la run
npm run sim -- 200 1000 --profile runs:10       profil d'un joueur qui a déjà joué 10 runs de ce héros
npm run sim -- --seed 1000 --campaign 20 --players 20   progression : 20 joueurs par héros, 20 runs chacun
npm run sim -- 200 1000 --branch force          une branche complète en plus du profil neuf
npm run sim -- 200 1000 --add heros-arme-a,heros-talent   ces nœuds en plus du profil neuf
npm run sim -- 100 1000 --profile full --no-spend --without heros-talent   l'arbre complet sans un rang
npm run sim -- 200 1000 --tree force-affutage   allocation imposée, aucun achat pendant la run
npm run sim -- 200 1000 --powers 0              aucun pouvoir (1 : le pouvoir 1 seul ; 2 : les deux, sans Éveil)
npm run sim -- 200 1000 --luck 10               Chance imposée, exactement 10 partout
npm run sim -- 200 1000 --detail                ajoute le tableau de chaque rencontre
npm run sim -- 200 1000 --patch essai.mts       essai sans toucher aux données (voir plus bas)
npm run sim -- 200 1000 --out runs.json         résumés des runs, pour une analyse à part
```

Le rapport donne, par héros : victoires, runs qui franchissent chaque acte, niveau ; les points d'arbre gagnés par run
et le profil au départ ; l'usage de chaque pouvoir (par combat, par sorte de combat, par tour, deux tours de suite) ;
la Chance du combat, les coups de chance par combat et la rareté de la carte piochée en plus ; par acte et sorte de
combat : tours, PV perdus, défaites ; la létalité de chaque élite et de chaque boss ; les cartes prises et les nœuds en
vigueur avec les victoires associées ; les alertes (durées, cartes par tour, mana hors Réserve, mana gardé par la
Réserve, soins, armure, Épines, Esquive, mains injouables). En campagne (`--campaign`), il donne les victoires par
tranche de runs (1, 2 et 3, 4 à 6, 7 à 10, 11 à 15, 16 à 20) et par rang de run, avec les points du profil au départ.
Joueur p, run r (à partir de 0) : graine `seed + R × p + r` ; trois campagnes de graines 1000, 5000 et 9000 ne se
recouvrent pas tant que `R × p` reste sous 4 000.

`--patch` charge un module avant les runs, dans chaque processus. Il modifie le contenu en mémoire, par exemple :

```ts
import '/chemin/vers/src/game/data/index.ts'
import { getContent } from '/chemin/vers/src/game/content.ts'
getContent().enemies.hydre.hp = [220, 230]
```

Le fichier doit être un module ES (extension `.mts`), sinon il charge une autre copie du contenu et l'essai n'a aucun
effet. Les essais de cette vague ont tourné sur une copie figée des sources, pour ne pas mélanger deux versions des
fichiers pendant une mesure.

## Méthode

- Avec 200 runs, un taux de victoire par héros a une marge d'environ ±7 points (intervalle à 95 %), la moyenne des
  quatre héros environ ±3,5. Les résultats finaux portent sur trois plages de graines (1000, 5000, 9000) ; la plage
  1000 donne 2 à 4 points de victoire de plus que les deux autres, avant comme après : c'est du hasard de tirage.
- « Avant » : le contenu livré par les lots moteur et run-arbre, avec les bots de cette vague (qui savent utiliser les
  pouvoirs). « Après » : le contenu actuel.
- La première run et l'arbre complet se lisent mieux en logit (log(p / (1 − p))) qu'en points : un changement de
  contenu qui touche tout le monde déplace les deux du même nombre de logits. Écart de départ : 4,5 logits (10,8 % à la
  première run, 91,7 % arbre complet) ; la cible (35 à 45 %, 90 % au plus) en demande 2,6 à 2,8. C'est la contrainte
  qui a guidé tous les réglages (voir « Ce qui a changé »).

## Les deux bots

- **Tactique** (`tactics.ts`, `strategy.ts`, `value.ts`) : en combat, il cherche la meilleure suite de coups du tour,
  cartes et pouvoirs prêts compris (une option par cible pour un pouvoir qui vise), avec le vrai moteur ; il ne lit que
  les intentions affichées. Il compte ce qui attend la suite : le Fantôme (cumuls × dégâts moyens d'un coup × 0,7),
  l'Écho (3,5 × 0,7) et la Réserve (mana gardé × 0,8 × dégâts par mana), et un pouvoir utilisé lui coûte 0,5 par tour
  de délai (au plus les tours que le combat devrait encore durer) : il le garde pour un vrai gain. L'empreinte d'état
  compte les délais. Hors combat : chemin, cartes, marchand (prix Marchandage compris), repos (forge des seules cartes
  qui ne sont pas déjà forgées par l'arbre), événements (pourcentage des paris relevé par la Chance). C'est la cible
  d'un bon joueur.
- **Simple** (`bot.ts`) : au début de son tour, il appuie sur chaque pouvoir prêt, payable et qui a une prise (sur
  l'ennemi le plus faible s'il y sert), puis joue ses Attaques sur l'ennemi le plus faible, puis ses Défenses ; il prend
  toujours le premier nœud de la carte, la première carte proposée, et se soigne à chaque repos. Modèle du débutant.
- Les deux dépensent leurs points d'arbre dès qu'ils en ont, hors combat, par la liste de leur héros
  (`treePolicy.ts`) : le premier nœud de la liste qui n'est pas pris, s'il est payable ; sinon ils attendent (ils ne
  sautent pas au suivant). Les achats passent par `setTree` et agissent au combat suivant ; ils n'oublient ni
  n'échangent jamais.

### Liste d'achat dans l'arbre

Commune aux quatre héros (doc de conception §4.8), sauf les deux choix de la branche Héros : côté de l'Arme (Sentinelle
Lame embrasée, Ombre Dague venimeuse, Traqueuse Tir incendiaire, Hérétique Projectile instable) et rang 3 (Maîtrise
pour les quatre : Colosse, Toxines, Traque, Pyromane). Coûts actuels et cumul :

| # | Nœud | Coût | Cumul | # | Nœud | Coût | Cumul |
|---|---|---|---|---|---|---|---|
| 1 | Arme (Héros 1) | 1 | 1 | 15 | Forteresse | 7 | 51 |
| 2 | Peau dure | 1 | 2 | 16 | Prédateur | 4 | 55 |
| 3 | Affûtage | 1 | 3 | 17 | Ferveur | 7 | 62 |
| 4 | Éveil | 1 | 4 | 18 | Fer à cheval | 7 | 69 |
| 5 | Trèfle | 1 | 5 | 19 | Maîtrise (Héros 3) | 9 | 78 |
| 6 | Discipline | 3 | 8 | 20 | Savoir-faire (Héros 4) | 11 | 89 |
| 7 | Armurerie | 2 | 10 | 21 | Coups redoublés | 5 | 94 |
| 8 | Fonderie | 2 | 12 | 22 | Constitution | 8 | 102 |
| 9 | Érudit | 3 | 15 | 23 | Résurgence | 9 | 111 |
| 10 | Talent (Héros 2) | 8 | 23 | 24 | Tacticien | 9 | 120 |
| 11 | Premier sang | 3 | 26 | 25 | Tueur de géants | 11 | 131 |
| 12 | Forgeron | 6 | 32 | 26 | Robustesse | 11 | 142 |
| 13 | Transcendance | 6 | 38 | 27 | Fortune | 11 | 153 |
| 14 | Tripot | 6 | 44 |  |  |  |  |

La liste s'écrit pour la puissance : le bot ne compte pas le butin, un humain prendra plus tôt la Chance et Flair.

## Résultats : avant et après

Bot tactique sauf mention, 200 runs par héros et par plage (graines 1000, 5000, 9000), moyenne des trois plages.
S Sentinelle, O Ombre, T Traqueuse, H Hérétique.

### (a) Première run (profil neuf, points dépensés au fil des niveaux)

Cible : 35 à 45 % par héros, écart de 8 points au plus ; bot simple : acte 1 franchi dans 45 % des runs au moins.

| Héros | Avant (moyenne) | Après, 1000 | 5000 | 9000 | Après (moyenne) |
|---|---|---|---|---|---|
| Sentinelle | 17,2 % | 46,0 % | 40,5 % | 44,5 % | 43,7 % |
| Ombre | 9,0 % | 39,5 % | 37,0 % | 41,0 % | 39,2 % |
| Traqueuse | 11,7 % | 43,0 % | 35,0 % | 46,0 % | 41,3 % |
| Hérétique | 5,2 % | 46,0 % | 43,0 % | 45,5 % | 44,8 % |
| Moyenne | 10,8 % | 43,6 % | 38,9 % | 44,3 % | 42,3 % |
| Écart entre héros | 11,5 à 14 points | 6,5 | 8,0 | 5,0 | 5,7 points |

Points d'arbre gagnés à la première run : 4,6 avant, 4,0 après (courbe d'XP plus lente). La Traqueuse a été mesurée
de nouveau avec Récupération au délai 4 (41,5 % au délai 3) ; ses mesures de Chance, de branches et du bot simple
datent du délai 3.

Bot simple, part des runs qui franchissent l'acte 1 : avant 66,8, 72,1 et 71,9 %, moyenne 70,3 % (S 98, O 61, T 70,
H 52) ; après 69,8, 71,0 et 74,0 %, moyenne 71,6 % (S 92, O 57, T 73, H 64). Il ne gagne presque jamais (0,5 % des
runs) : c'est voulu, il ne sait ni se défendre ni choisir ses cartes.

### (b) Progression sur 20 runs (campagne)

Cible : 20 runs d'affilée par héros, le profil gardant ses points ; la victoire monte régulièrement, vers 60 à 70 % après
dix runs. Trois campagnes (graines 1000, 5000, 9000), 20 joueurs par héros chacune : 60 joueurs par héros, 240 runs par
rang de run.

| Runs | Victoires (moyenne) | S | O | T | H | Points du profil au départ | Avant (plage 1000) |
|---|---|---|---|---|---|---|---|
| 1 | 42,1 % | 56,7 % | 35,0 % | 41,7 % | 35,0 % | 0 | 8,8 % |
| 2 et 3 | 50,4 % | 50,8 % | 51,7 % | 49,2 % | 50,0 % | 4 | 17,5 % |
| 4 à 6 | 50,5 % | 51,7 % | 52,8 % | 38,9 % | 58,9 % | 12 | 43,8 % |
| 7 à 10 | 66,7 % | 61,7 % | 76,3 % | 61,3 % | 67,5 % | 26 | 69,7 % |
| 11 à 15 | 78,3 % | 73,3 % | 86,0 % | 72,7 % | 81,0 % | 46 | 88,5 % |
| 16 à 20 | 85,6 % | 82,7 % | 91,0 % | 84,0 % | 84,7 % | 70 | 91,8 % |

Par rang de run (moyenne des héros) : 60,0 % à la run 7, 64,6 % à la 8, 70,0 % à la 9, 72,1 % à la 10, 73,4 % à la 11 ;
aucune tranche ne recule, mais les runs 2 à 6 restent vers 50 % : les nœuds bon marché du début (Trèfle, Discipline,
Armurerie, Fonderie, Érudit) pèsent peu, et le Talent (8 points, 23 en cumul) n'agit qu'à partir de la run 6, d'où le
saut de 50 à 67 %. Points gagnés par run : 4,0 à la première, 5,0 ensuite (les victoires montent plus de niveaux) ; le
profil compte 41 points au départ de la run 10, 91 au départ de la run 20, et l'arbre complet en demande 153 (une
trentaine de runs). L'Ombre progresse plus vite que les autres (Hémorragie, achetée vers la run 6), la Traqueuse plus
lentement. Avant : 6 à 7 points par run, 86,3 % de victoires à la dixième run, arbre (93 points) complet au départ de
la run 16 ; la progression tenait en dix runs.

### (c) Arbre complet

Cible : 90 % au plus, écart entre héros de 8 points au plus. 100 runs par héros et par plage.

| Héros | Avant (moyenne) | Après, 1000 | 5000 | 9000 | Après (moyenne) |
|---|---|---|---|---|---|
| Sentinelle | 94,5 % | 95 % | 93 % | 94 % | 94,0 % |
| Ombre | 91,0 % | 99 % | 98 % | 98 % | 98,3 % |
| Traqueuse | 90,3 % | 92 % | 96 % | 93 % | 93,7 % |
| Hérétique | 91,0 % | 95 % | 91 % | 94 % | 93,3 % |
| Moyenne | 91,7 % | 95,2 % | 94,5 % | 94,8 % | 94,8 % |

**Hors cible de 5 points** (voir « Limites ») : la première run est passée de 10,8 à 42,3 %, l'arbre complet de 91,7
à 94,8 %. Létalité du Souverain contre l'arbre complet : 3,8 à 5,3 % (avant 5,9 à 7,6 %).

### (d) Chaque branche seule

Profil neuf plus une branche complète (côtés de la liste du héros), les points de la run dépensés ensuite par la liste.
Plage 1000, 200 runs par héros. Cible du document de conception : +5 à +25 points pour une branche commune, +10 à +30
pour la branche Héros, avec 12 points d'écart au plus entre héros.

| Branche | S | O | T | H | Moyenne | Gain | Avant (100 runs) |
|---|---|---|---|---|---|---|---|
| Aucune (première run) | 46,0 % | 39,5 % | 43,0 % | 46,0 % | 43,6 % | | 12,0 % |
| Force | 71,0 % | 61,0 % | 60,0 % | 80,0 % | 68,0 % | +24,4 | +25,3 |
| Armure | 62,5 % | 60,0 % | 57,5 % | 65,5 % | 61,4 % | +17,8 | +11,0 |
| Chance | 53,0 % | 48,5 % | 49,5 % | 47,0 % | 49,5 % | +5,9 | +2,2 |
| Pouvoirs | 52,5 % | 48,5 % | 49,0 % | 41,0 % | 47,8 % | +4,2 | +1,8 |
| Héros | 73,0 % | 74,0 % | 76,5 % | 64,5 % | 72,0 % | +28,4 | +36,0 |

La Force et la branche Héros restent les plus fortes ; la Chance et les Pouvoirs, à la limite basse, servent surtout le
butin et le confort (le bot ne compte pas le butin, et l'Hérétique tire peu de Canalisation).

### (e) Pouvoirs

Cible : emplacement 1 contre aucun pouvoir +2 à +8 points par héros ; emplacement 2 en plus +2 à +6 ; chaque pouvoir
utilisé 0,8 à 2,5 fois par combat, jamais à chaque tour. Première run, emplacements imposés (`--powers`).

| Héros | Sans pouvoir | Pouvoir 1 seul | Écart | Les deux | Écart |
|---|---|---|---|---|---|
| Sentinelle | 32,3 % | 42,5 % | +10,2 | 46,0 % | +3,5 |
| Ombre | 34,2 % | 36,3 % | +2,1 | 44,2 % | +7,9 |
| Traqueuse | 27,7 % | 37,5 % | +9,8 | 39,7 % | +2,2 |
| Hérétique | 39,3 % | 44,5 % | +5,2 | 44,7 % | +0,2 |
| Moyenne | 33,4 % | 40,2 % | +6,8 | 43,6 % | +3,4 |

Avant (plage 1000, même profil) : sans pouvoir 5,6 %, pouvoir 1 seul 10,4 % (+4,8), les deux 12,0 % (+1,6) ; l'effet
d'un pouvoir grandit avec le taux de victoire (un écart de logit fixe vaut plus de points près de 50 %). La marge d'un
écart est d'environ ±5 points.

Utilisations par combat (première run, trois plages) : Sang bouillant 1,3 (boss 2,2), Charge 1,1 à 1,4, Lame fantôme
0,9, Contagion 0,75, Récupération 1,0, Mise à mort 1,0 à 1,1, Écho 1,3, Canalisation 0,55 à 0,7. Aucun pouvoir n'a
servi deux tours de suite (le délai minimum est 2, Résurgence n'agit qu'aux boss) ; 0,2 à 0,3 utilisation par tour.

**Sang bouillant et Récupération restent au-dessus de la cible** (environ +10). Essais, pouvoir 1 seul, trois plages :

| Essai | Pouvoir 1 seul | Écart | Utilisations par combat |
|---|---|---|---|
| Récupération, délai 3 (d'origine) | 39,2 % | +11,5 | 1,12 |
| Récupération, délai 4 (retenu) | 37,5 % | +9,8 | 1,03 |
| Récupération, 1 mana, délai 3 | 29,3 % | +1,6 | 0,44 |
| Sang bouillant, délai 4 (actuel) | 42,5 % | +10,2 | 1,31 |
| Sang bouillant, délai 5 | 43,3 % | +11,0 | 1,18 |
| Sang bouillant, 1 mana | 32,5 % | +0,2 | 0,71 |

Le délai ne règle presque rien : un combat commun dure 3 à 5 tours, et un pouvoir prêt dès le premier tour sert une fois
par combat, quel que soit son délai. Un mana de plus le rend presque inutile. Ce qui reste est une règle (pouvoirs
prêts au deuxième tour seulement) ou l'effet (Sang bouillant, Rage × 1,5) : à trancher par le concepteur.

### (f) Chance

Cible : Chance 10 contre Chance 0 (imposée à tous les héros, `--luck`) : +4 à +8 points. Première run.

| Héros | Chance 0 | Chance 10 | Écart |
|---|---|---|---|
| Sentinelle | 43,8 % | 48,3 % | +4,5 |
| Ombre | 39,0 % | 41,7 % | +2,7 |
| Traqueuse | 39,2 % | 47,0 % | +7,8 |
| Hérétique | 46,7 % | 46,2 % | −0,5 |
| Moyenne | 42,2 % | 45,8 % | +3,6 |

Avant (plage 1000) : 9,3 % et 14,4 % (+5,1). À Chance 10, 1,64 coup de chance par combat (aucun à Chance 0, aucun
tirage) ; quand le deck compte cinq rares ou plus, la carte piochée en plus est au moins rare deux fois sur trois.
**À la limite basse** (+3,6, marge d'environ ±3) : la Chance de base des héros (0 à 2) et les lieux à Chance changent
peu la première run (42,3 % contre 42,2 % à Chance 0 partout). Premier réglage si le concepteur veut une Chance plus
sensible : `luckRollPct` 4 → 5 (50 % de coup de chance à Chance 10 ; un test de l'interface écrit 12 % à Chance 3) ;
la meilleure des 3 cartes est une décision du concepteur.

### (g) Lieux et boss

Cible : 65 à 75 % des runs franchissent l'acte 2 (première run) ; létalité du boss de l'acte 3 de 25 à 40 % (profil
de 20 points, document de conception §6.4).

| Mesure | Avant | Après |
|---|---|---|
| Acte 2 franchi, première run | 51,9 / 48,5 / 49,9 % (50,1) | 80,5 / 76,4 / 76,9 % (77,9) |
| Hydre, létalité, première run | 35,6 / 38,7 / 38,1 % | 16,3 / 18,8 / 18,8 % |
| Souverain, létalité, première run | 61,6 / 68,5 / 67,2 % | 45,2 / 48,2 / 42,0 % |
| Souverain, létalité, profil de 20 points | 44,0 % (1000) | 31,5 / 32,9 / 32,8 % (32,4) |
| Victoires, profil de 20 points | 38,0 % (1000) | 62,0 / 58,8 / 59,5 % (60,1) |

L'acte 2 est un peu trop facile en moyenne (77,9 % pour 75 au plus) mais pas pour l'Ombre (55 à 64 %), que l'Hydre
arrête plus que les autres : la durcir pour tous faisait tomber l'Ombre à 47 % d'acte 2 franchi et à 30 % de victoires
(essai à 220-230 PV).

### (h) Garde-fous (`ALERTS`)

Première run (30 376 combats sur les trois plages) et arbre complet (17 358 combats) :

- Durée : aucun combat au-delà de 20 tours ; la limite de 50 tours n'est jamais atteinte.
- Cartes jouées en un tour : 9 au plus (10 avec l'arbre complet).
- Mana hors Réserve : 6 au plus, sauf 3 combats à 7 à la première run et 6 avec l'arbre complet (Ferveur au premier tour
  d'un boss, plus Instinct) ; la Réserve garde 2 mana au plus en un tour (3 avec Canalisation améliorée).
- Mains injouables : 0 %. Soins : 9 PV au plus en un combat. Armure : 2,7 dégâts absorbés par tour en moyenne, 15 au
  plus. Épines : 0,9 par tour, 39 au plus. Esquive : 8 à 10 % des coups ennemis ; 0,1 % des combats au-delà de 60 %
  esquivés.

`src/game/sim/balance.test.ts` joue 12 runs du bot tactique par héros (graines 300 à 311) au profil neuf et au profil
de 40 points, et échoue si : un combat dépasse 25 tours ou la limite de durée, un tour dépasse 15 cartes ou 7 mana hors
Réserve, la Réserve garde plus que son plafond, un héros a plus de 5 % de mains injouables, un combat soigne plus de
30 PV ou dépasse les seuils d'armure et d'Épines par tour, plus de 2 % des combats sont presque entièrement esquivés,
un pouvoir sert moins de 0,3 ou plus de 3 fois par combat (ou plus d'un tour sur deux), un pouvoir sert deux tours de
suite au profil neuf, ou si la part de défaites contre un boss sort de ses bornes (profil neuf : acte 1 jusqu'à 15 %,
acte 2 de 5 à 45 %, acte 3 de 25 à 80 % ; profil de 40 points : 10 %, 30 %, 5 à 60 %). Il vérifie aussi que chaque
héros franchit l'acte 1 dans trois runs sur quatre au moins et gagne parfois au profil neuf, et qu'au profil de 40
points chacun gagne et perd au moins une run.

## Ce qui a changé, et pourquoi

Les mesures d'exploration ont été faites sur la plage 1000 (100 à 150 runs par héros), chaque paquet de changements
mesuré à la première run et à l'arbre complet, puis en campagne. Elles ont appris trois choses, qui expliquent tous
les réglages :

- **L'arbre faisait presque toute la différence** : 10,8 % de victoires à la première run, 92,4 % arbre complet. La
  branche Héros seule valait +36 points sur la première run, la Force +25, l'Armure +11 ; au sommet, retirer les
  rangs 2 à 4 de la branche Héros faisait tomber l'arbre complet de 92 à 70 %. Remonter la première run en touchant
  les ennemis remonte l'arbre complet d'autant (en logits) : une baisse de 10 % des PV et des dégâts des actes 2 et 3
  portait la première run de 12 à 41 %, et l'arbre complet de 92 à 99,8 %.
- **Ce qui rapproche les deux, c'est l'usure avant le boss.** Un arbre avancé finit ses combats communs presque sans
  perte ; une première run arrive au Souverain avec la moitié de ses PV. Des communs de l'acte 3 qui frappent moins, et
  un soin complet entre deux actes, aident beaucoup la première run et presque pas l'arbre complet. À l'inverse,
  l'escalade de la phase 2 du Souverain (gardes, Force) est ce qui fait perdre un arbre complet : l'adoucir le rendait
  trivial (97,7 % d'arbre complet), elle reste et se renforce un peu.
- **Les nœuds les plus forts au sommet** (mesure « arbre complet sans ce nœud ») : Talent −8 points, Éveil −5,
  Forteresse −5, Prédateur, Maîtrise, Forgeron et Coups redoublés −2,5 chacun ; Premier sang, Tacticien, Savoir-faire,
  la branche Chance et les améliorations de pouvoirs presque rien. Les nœuds se remplacent les uns les autres au
  sommet : chacun pèse peu seul, beaucoup ensemble.

Changements retenus (données et règles ; le moteur et la run n'ont pas changé) :

1. **Ennemis de l'acte 2** (`enemies.ts`) : Spectre, Araignée, Goule, Gargouille à −10 % de PV et de dégâts ; Hydre à
   202-212 PV (au lieu de 220-230), têtes à 22-26 (au lieu de 24-28). Raison : sans les améliorations de niveau, un
   combat commun de l'acte 2 coûtait 17 PV à une première run et l'Hydre en arrêtait 37 %. L'Hydre reste le premier
   mur de l'Ombre, qui frappe une cible à la fois (essai à 220-230 : l'Ombre ne franchissait plus l'acte 2 qu'une fois
   sur deux).
2. **Ennemis communs de l'acte 3** : PV −15 %, dégâts −40 % (Squelette ancien −33 % : il frappe encore autant que le
   Squelette de l'acte 1). Raison : l'usure avant le Souverain (ci-dessus). Essai rejeté : −25 % de PV et de dégâts,
   plus lisible mais 4 points de moins à la première run pour le même arbre complet.
3. **Souverain damné** : 365-383 PV (au lieu de 405-425), Force 2 en entrant en phase 2 (au lieu de 1). Essais rejetés :
   une seule garde et sans Force (première run 51 %, arbre complet 97,7 %), Force 3 (première run −4 points pour −1 à
   l'arbre complet).
4. **Élites** : inchangées. Essai rejeté : +15 % de PV et de dégâts (l'arbre complet en affronte plus, mais la première
   run perdait 5 points).
5. **Arbre** (`tree.ts`) : coûts relevés (arbre complet 153 points au lieu de 93 : Talent 8, rangs 3 à 6 de 6 à 11),
   pour que la progression s'étale sur une vingtaine de runs ; gains de combat réduits au sommet : Prédateur +1 (au lieu
   de +2), Coups redoublés 3 % (5), Premier sang Rage 1 (2), Forteresse 2 armure (4), Constitution +1 PV max (+2),
   Résurgence dans les seuls combats de boss, Savoir-faire une seule carte forgée (deux), Conducteur +1 (+2 : avec les
   quatre Projectiles instables, il valait à lui seul 28 points). Tacticien garde Pioche 2 : Pioche 1 serait la copie
   exacte de la relique Lanterne sourde (test de contenu).
6. **Transformations** (`cardMods.ts`) : Lame embrasée Brûlure 1 (au lieu de 2), Dague venimeuse Poison 2 par Dague (au
   lieu de 1 par coup : avec la Lame fantôme et Toxines, chaque coup en plus empoisonnait encore), Projectile instable
   −1 dégât (au lieu de −2 : l'Hérétique était la plus faible à la première run).
7. **Héros** (`heroes.ts`) : Ombre 70 PV (64), Traqueuse 80 (74), Hérétique 74 (70) ; Sentinelle inchangée (80).
8. **Pouvoirs** (`powers.ts`) : Récupération (Traqueuse) au délai 4 (au lieu de 3 ; amélioré, toujours 2) : elle valait
   11,5 points de victoire à la première run, 9,8 au délai 4, pour +2 à +8 visés (voir (e) : le délai pèse peu). Sang
   bouillant (Sentinelle, +10) est au-dessus aussi ; ni le délai 5 ni 1 mana ne le ramènent dans la cible, et ses
   chiffres sont fixés par des tests du moteur et de l'interface : il reste tel quel.
9. **Règles** (`config.ts`) : courbe d'XP 12, 19, 26, 32, 38, 45, 51, 58, 64, 70 (au lieu de 8, 12, 16 … 44) : 4 points
   d'arbre à la première run, 5 ensuite, pour que l'arbre ne soit pas presque complet en dix runs ; soin entre deux actes
   100 % des PV perdus (75 %) : chaque acte commence aux PV max.
10. **Bots** (`src/game/sim`) : pouvoirs dans les deux bots ; forge du repos sur le deck effectif (une run du bot
   tactique se bloquait au repos quand Savoir-faire avait forgé les dernières cartes non forgées) ; paris des
   événements lus avec la Chance ; rapports des pouvoirs, des coups de chance, des points et des campagnes.

Essais rejetés aussi : Peau dure +4 (sans effet mesurable sur l'écart entre la première run et l'arbre complet) ;
toute baisse de l'acte 1 (le bot simple le franchit déjà deux fois sur trois).

## Limites connues

- **L'arbre complet gagne 94,8 % des runs** (cible : 90 % au plus). Avec la première run à 42 %, l'écart entre les
  deux vaut 3,2 logits, pour 2,6 à 2,8 demandés : au sommet, l'arbre donne encore environ 0,5 logit de trop. Les
  leviers de valeurs sont épuisés : les nœuds forts du sommet (Talent, Maîtrise, Éveil) sont des « +1 cumul par
  application » ou des pouvoirs, qu'aucun chiffre ne réduit sans les vider ; durcir le jeu pour tous déplace la première
  run autant que l'arbre complet. Pistes, à trancher par le concepteur (`DECISIONS-OUVERTES.md`) : des talents et
  maîtrises de la branche Héros en bonus du premier tour plutôt qu'à chaque application (Hémorragie, Toxines, Traque,
  Pyromane, Hiver éternel, Ronces : retirer le Talent de l'arbre complet lui faisait perdre 8 points), ou un palier de
  difficulté une fois l'arbre complet (exclu de cette vague, décision 7).
- **L'Ombre est la plus forte avec l'arbre complet (98 %) et la plus faible à la première run** : elle franchit l'acte 2
  moins souvent que les autres (55 à 64 % contre 78 à 88 %) parce que l'Hydre et ses têtes dispersent ses coups, puis
  son Saignement (Hémorragie) et son Poison écrasent le Souverain une fois l'arbre avancé.
- **Acte 3 : des communs moins dangereux que ceux de l'acte 2**, un Souverain qui décide de la run. C'est voulu (l'usure
  avant le boss est le seul levier qui aide la première run plus que l'arbre complet), mais l'escalade d'un acte à
  l'autre se lit désormais surtout dans les PV des ennemis, pas dans leurs coups.
- **Sang bouillant et Récupération valent environ 10 points de victoire** à la première run (cible +2 à +8), Lame
  fantôme surtout en second emplacement (+7,9) et Canalisation presque rien (+0,2) : voir (e). Aucun chiffre du
  pouvoir ne les ramène dans la cible sans les vider ; le levier est une règle ou l'effet.
- **Les runs 2 à 6 plafonnent vers 50 %** avant le saut du Talent (voir (b)) : un Talent moins cher (6 points) ou des
  nœuds du début plus forts lisseraient la courbe, au prix d'un arbre complet atteint plus tôt.
- **Canalisation et Contagion servent un peu moins de 0,8 fois par combat** : le bot tactique ne garde du mana que
  quand ses cartes ne le valent pas (Canalisation), et la Contagion n'a de prise que contre plusieurs ennemis
  empoisonnés ou en Saignement. Un joueur qui prépare un tour de Météore s'en servira plus.
- **Le bot sous-estime la Chance et le butin** : il ne compte pas la rareté des cartes proposées et ne vise pas les
  coups de chance. La branche Chance pèse peu dans ses mesures ; un humain en tirera plus.
- **Le bot tactique n'est qu'un modèle** : il ne prévoit pas les cartes qu'il piochera et évite les élites tardives
  quand ses PV sont bas. Un humain expérimenté peut gagner plus souvent ; il faut confirmer en jeu la difficulté de la
  première run.
- Les tests de la run lisent les valeurs de l'arbre dans les données (gains, coûts, soin entre deux actes) : un
  réglage de `tree.ts` ou de `config.ts` ne casse plus de test, seule sa forme est vérifiée.

## Relecture finale : trois règles corrigées

Après les réglages ci-dessus, la relecture a corrigé trois règles du moteur et de la run (`REGLES.md` §2.2, §2.3,
§7.14) :

- le mana d'un déclencheur `turnStart` (Maîtrise, Sablier) sert au tour même ; à partir du tour 2, il partait au tour
  suivant (Maîtrise donnait 4, 3, 4 mana aux tours 1 à 3) : un mana de plus par combat avec Maîtrise, celui du Sablier
  un tour plus tôt ;
- une Attaque ne retire que la Rage présente à son début : Coup de bélier garde sa Rage 3 quand une Rage déjà posée a
  renforcé son coup ;
- une perte de PV hors combat se plafonne sur les PV max sans l'arbre : avec des nœuds de PV max, elle laisse au moins
  1 PV plus ceux de l'arbre (un oubli suivi d'un rachat ne rend plus de PV).

Mesure après ces corrections, première run, bot tactique, 200 runs par héros :

| Plage | S | O | T | H | Moyenne | Avant la relecture |
|---|---|---|---|---|---|---|
| 1000 | 45,0 % | 40,0 % | 41,5 % | 43,5 % | 42,5 % | 43,6 % |
| 5000 | 40,0 % | 38,0 % | 33,5 % | 42,5 % | 38,5 % | 38,9 % |
| 9000 | 44,0 % | 41,5 % | 45,0 % | 45,0 % | 43,9 % | 44,3 % |
| Moyenne | 43,0 % | 39,8 % | 40,0 % | 43,7 % | 41,6 % | 42,3 % |

Arbre complet, plage 1000, 100 runs par héros : 95,5 % (S 95, O 99, T 93, H 95), contre 95,2 % avant. L'écart (−0,7
point en moyenne à la première run, +0,3 à l'arbre complet) est dans la marge (environ ±2 points pour la moyenne des
trois plages) : les tables des sections (a) à (h) restent valables.

## Où régler

- `src/game/config.ts` : courbe d'XP (rythme des points d'arbre), or, prix, soins de repos et entre actes, plafonds
  (vol de vie, Gel, invocations, limite de tours), Chance (`luckRollPct`, `luckyDrawAmong`, `luckRarityPct`,
  `luckGamblePts`), pouvoirs (`powerSlots`, `minPowerCooldown`).
- `src/game/data/tree.ts` : coûts et gains des 40 nœuds ; `src/game/sim/treePolicy.ts` : liste d'achat des bots.
- `src/game/data/powers.ts` : coût, délai et amélioration des huit pouvoirs ; leviers dans l'ordre : coût, délai, effet.
- `src/game/data/enemies.ts` : PV et coups des ennemis ; `encounters.ts` : composition des rencontres ;
  `places.ts` : effets des lieux par acte.
- `src/game/data/cards.ts`, `heroes.ts`, `cardMods.ts`, `relics.ts` : puissance du joueur.
- `src/game/sim/stats.ts` (`ALERTS`) et `src/game/sim/balance.test.ts` : seuils d'alerte et bornes testées.
- Le détail de toutes les valeurs est dans `docs/CONTENU-GENERE.md` (régénéré par `npm run catalog`).
