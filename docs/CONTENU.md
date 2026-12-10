# Contenu du jeu : notes de conception

Ce document explique les choix de contenu. Il ne contient pas de table chiffrée : toutes les valeurs (héros, pouvoirs,
arbre de compétences, decks de départ, cartes, transformations, anciennes améliorations, ennemis, rencontres, lieux,
actes, reliques, événements) sont dans
[`docs/CONTENU-GENERE.md`](CONTENU-GENERE.md), régénéré depuis `src/game/data/` par `npm run catalog`. En cas d'écart,
ce sont les données qui font foi. Règles du moteur : `docs/REGLES.md`. Mesures et raisons de chaque réglage :
`docs/EQUILIBRAGE.md`. La validation automatique du contenu est dans `src/game/data/content.test.ts`.

Volumes : 4 héros et leurs 8 pouvoirs, 74 cartes (16 de départ, 10 à 12 par héros, 16 communes dont 6 à débloquer
dans l'arbre), 9 transformations, un arbre de 40 nœuds, 27 ennemis (dont 6 invocations), 27 rencontres, 8 lieux,
17 reliques, 12 événements ; les 36 anciennes améliorations de niveau ne servent plus qu'aux runs v1 migrées.

## Rythme des combats

PV moyens des ennemis d'une rencontre (milieu de leur plage de PV, invocations de départ comprises) :

| Acte | Combats | Élites | Boss |
|---|---|---|---|
| 1 | 33 à 70 (54 en moyenne) | 95 (Chevalier déchu, Loup alpha) | 154 (Nécromancien, plus les squelettes qu'il relève) |
| 2 | 76 à 89 (83) | 177 à 190 (Seigneur vampire, Sorcière des tourbes) | 279 (Hydre ancienne et ses trois têtes) |
| 3 | 108 à 156 (138) | 235 à 280 (Reine des toiles, Bourreau) | 374 (Souverain damné, plus ses gardes) |

Visé et mesuré (bot tactique, `docs/EQUILIBRAGE.md`) : 3 à 4 tours pour un combat, 5 à 6 pour une élite, 7 à 9 pour
un boss. Dans un acte, le boss coûte plus que l'élite, qui coûte plus que le combat. Les combats communs de l'acte 3
ont plus de PV que ceux de l'acte 2 mais frappent moins fort (dégâts −40 %) : sans améliorations de niveau, l'usure
avant le Souverain décidait seule de la première run ; l'escalade de l'acte 3 se lit surtout dans les PV et dans
ses élites et son boss. Les gros coups sont annoncés par l'intention (Décapitation 27, Exécution 16).

## Decks de départ

- 10 cartes par héros, toutes de coût 0 ou 1. Rage et Marquage coûtent 0 sans être Éphémères : elles ne piochent pas
  et ne donnent pas de mana (REGLES §6).
- Hérétique : Projectile est arcane, donc non élémentaire. Au départ, seules Flammèche (feu) et Givre (glace)
  déclenchent Catalyse. Les cartes élémentaires viennent ensuite (Étincelle, coût 0, sert d'amorce).

## Coûts, mana, pioche

- Seules deux cartes coûtent 3 : Coup dévastateur (Sentinelle, rare) et Météore (Hérétique, légendaire).
- Gagner du mana reste rare : Méditation, Instinct et Surcharge (Éphémères), Bâton arcanique (rend le mana
  qu'il coûte, 2 dégâts seulement : c'est une carte de relance), Maîtrise (Aura légendaire du pool commun :
  +1 mana au début de chaque tour, dès ce tour-ci), les reliques Sablier, Trophée de chasse et Cœur de braise (boss),
  le nœud Ferveur (premier tour des boss) et la carte Coup de dés (pari). La Canalisation de l'Hérétique ne crée pas
  de mana : elle garde jusqu'à 2 mana inutilisé pour le tour suivant. Aucun nœud de l'arbre ne donne de mana max
  (Cœur ardent, copie de Cœur de braise, n'est pas devenu un nœud).
- Aucune carte ne réduit les coûts. Maîtrise réduisait de 1 le coût des cartes de coût 2 et plus, mais deux copies
  rendaient ces cartes gratuites et réutilisables (le coût n'a qu'un plancher à 0, REGLES §6). Depuis la vague 3,
  elle donne du mana.
- Évasion (Ombre) reste à coût 2 une fois forgée et gagne Pioche 1 : à coût 1, Esquive 3 réutilisable annulait tout
  le tour d'un boss qui frappe 1 à 3 fois.
- Arsenal crée 2 Lances temporaires ; forgée, elle coûte 0. Elle ne pioche pas, donc la règle §6 ne l'oblige pas à
  être Éphémère.

## Soins et anti-abus

- Potion et Second souffle sont Éphémères (REGLES §6). Le nœud Vampire, le nœud Rage de vaincre et la relique Trophée
  de chasse ignorent les invocations : on ne peut pas se soigner, gagner de la Rage ni du mana à l'infini contre le
  Nécromancien ou la Reine des toiles.
- Le vol de vie (transformation Lame vampirique) soigne sur une carte non Éphémère : il est donc plafonné à
  `RULES.maxLifestealPerCombat` PV par combat (REGLES §3 et §6), car les invocations qui repoussent (squelettes du
  Nécromancien, têtes de l'Hydre) le rendraient sinon infini.
- Les PV max de l'arbre (Peau dure, Constitution, Robustesse) sont relus en direct : la run ne stocke que les PV perdus
  (`hpLost`), donc oublier puis racheter un nœud de PV max ne rend jamais de PV (REGLES §7.14).

## Ennemis

- Nécromancien : Malédiction avec Gel 1 (et non Gel 2), pour ne pas annuler les Dagues de l'Ombre. Il relève un seul
  squelette à la fois : un débutant qui tue d'abord les squelettes doit pouvoir le battre.
- Hydre ancienne : Morsure 9 + 3 par allié vivant (18 avec trois têtes, 9 sans), et ses Écailles frappent aussi :
  seule, elle n'attaquait qu'une action sur trois. Une tête repousse toutes les 3 actions, en alternant feu, glace et
  venin (plafond de 5 ennemis).
- Souverain damné : à 50 % de ses PV ou moins, il invoque 2 Gardes damnés et gagne Force 2, puis passe à un cycle
  plus dur ; son Ordre royal donne armure et Force à tous ses alliés, et l'intention de chacun le compte (REGLES §4.2).
- Bourreau : Chaînes (Entrave) juste avant Décapitation, pour qu'on ait un mana de moins face au gros coup annoncé.
- Le Gobelin voleur et l'Hydre utilisent des cycles où un même coup revient plusieurs fois
  (`['entaille', 'entaille', 'vol']`). Le moteur accepte les identifiants répétés dans `order`.

## Lieux

- Chaque lieu a 1 à 3 effets ; un combat de l'acte N applique et affiche les N premiers (un lieu de l'acte 1 a un
  effet, un lieu des actes 1 et 2 en a deux, les autres trois). Le premier effet reprend la règle d'origine du lieu
  quand elle existait ; les suivants durcissent l'acte (Brume de la Forêt, Miasmes du Marais, Herse de la Citadelle)
  ou le récompensent (Chance de la Citadelle, XP du Cimetière). Les textes sont générés (`describePlace`, 28 caractères
  au plus par ligne) et le panneau en haut à gauche du combat les montre.
- Source neutre : une altération posée par un lieu ne reçoit aucun bonus (Miasmes pose Poison 2 exactement, même sur
  l'Ombre aux Toxines).
- Cimetière maudit (`enemyDied`, côté joueur, `limit: 1`) : un seul Squelette se relève, une fois par combat, au premier
  ennemi tué qui n'est ni une invocation ni un chef, même si c'était le dernier (le combat continue alors contre le
  Squelette) ; à l'acte 3, un second au deuxième mort (compteur à part). La mort d'un chef gagne le combat (filtre
  `notLeader`).
- Cavernes glacées : « Héros : Gel 1 au départ » remplace l'ancien coût +1 des cartes chères au tour 1, jugé obscur.
- Forêt ancienne : la Brume donne Esquive 1 à un seul ennemi au hasard (à tous, l'Hydre esquivait quatre coups).
- Citadelle damnée : les ennemis gagnent +1 dégât par coup, invocations comprises ; l'intention le montre.
- Ruines, Bibliothèque interdite : acte 1 seulement ; Terres volcaniques et Citadelle damnée : acte 3 seulement.

## Pouvoirs, Chance, arbre

- **Pouvoirs** : deux par héros, hors deck, avec un coût et un délai ; aucun ne copie l'effet d'une carte, d'une relique
  ou d'un nœud (tableau d'unicité du document de conception, §2.2, et test de contenu). Le premier sert dès le deck de
  départ (Rage de la Sentinelle, Dagues de l'Ombre, Tirs de la Traqueuse, Flammèche et Givre de l'Hérétique) ; le
  second demande une construction et arrive avec le nœud Éveil.
- **Chance** : base 0 (Sentinelle), 2 (Ombre), 1 (Traqueuse, Hérétique) ; puis la branche Chance de l'arbre (+5 en
  tout), les reliques Dé pipé (+1) et As de trèfle (+2), les lieux Ruines (+3) et Citadelle damnée (+4) pour leur
  combat, et le vœu du Vieux puits (+1 pour la run, −25 or). Elle ne touche jamais un nombre de dégâts (le coup double
  est à part, nœud Coups redoublés).
- **Arbre** : un rang 1 à un point vaut à peu près une ancienne amélioration (une transformation, +6 PV max, +1 dégât
  par coup, le second pouvoir) ; les rangs 2 et 3 donnent surtout de la variété (cartes à débloquer, Forgeron, XP,
  améliorations des pouvoirs), les gains de combat les plus forts sont aux rangs 4 à 6, en fourches. La branche Héros
  porte tout ce qui change d'un héros à l'autre (transformations, talents, Savoir-faire).
- **Cartes à débloquer** : Échauffement et Coup de bélier (Armurerie), Garde de fer et Cuirasse (Fonderie), Bonne
  pioche et Coup de dés (Tripot). Coup de bélier pose Rage 3 et non Force 1 (une Force qui grandit à chaque passage,
  l'arbre se l'interdit) ; sa Rage reste après lui, même quand une Rage déjà posée a renforcé son coup.

## Événements

- Une seule issue `fight` (Os et or, acte 1), parce que les rencontres sont propres à un acte.
- Un personnage (Colporteur, Lanterne errante, Miroir terni, Trône de cendres : il tutoie, sa réplique est entre
  guillemets) ou un lieu (le texte le décrit) fait UNE proposition : une seule carte, puis « Partir ». Le titre
  d'une carte est un verbe court, son illustration montre la décision ; gain, prix et risque s'écrivent depuis les
  issues, jamais à la main. Les issues `chance` affichent leur probabilité sur les lignes de la carte, relevée par la
  Chance ; un pari a deux répliques, réussie (`result`) et ratée (`failResult`).
- Refonte du 10/12 : mêmes issues qu'avant (aucun changement d'équilibre), libellés raccourcis, « Refermer » et
  « Refuser » devenus « Partir ».
- Un seul dilemme (10/12, demande du designer) : chaque événement garde une seule carte, la plus tendue. Retirés :
  Prier (Autel), Boire et Remplir une fiole (Fontaine, qui prend le vœu du Puits : −25 or, Chance +1), S'incliner
  (Statue), Faire un vœu (Puits, qui garde Plonger), Acheter un paquet (Colporteur), La souffler (Lanterne),
  Arracher une page (Grimoire), Y jeter une carte (Portail), Le briser (Miroir). Plus aucun retrait ni forge au
  choix par un événement.
