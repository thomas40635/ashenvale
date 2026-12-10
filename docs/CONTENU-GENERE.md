# Contenu du jeu (catalogue généré)

> Fichier généré par `npm run catalog` (`src/game/data/catalog.ts`) depuis `src/game/data/` et les textes du moteur.
> Ne pas le modifier à la main. Règles : `docs/REGLES.md`. Notes de conception : `docs/CONTENU.md` ; mesures : `docs/EQUILIBRAGE.md`.

Volumes : 4 héros, 8 pouvoirs, 40 nœuds d'arbre, 74 cartes, 9 transformations, 36 anciennes améliorations, 27 ennemis, 27 rencontres, 8 lieux, 17 reliques, 12 événements.

## Héros

| Héros | Spécialité | PV | Chance | Passif (texte, puis texte généré) | Pouvoirs | Deck de départ |
| --- | --- | --- | --- | --- | --- | --- |
| **La Sentinelle** | Épée et bouclier | 80 | 0 | **Élan** : Chaque 3e Attaque : Rage 4<br>*Chaque 3e Attaque : Rage 4* | 1. Sang bouillant<br>2. Charge | 4× Épée, 4× Bouclier, 1× Rage, 1× Parade |
| **L’Ombre** | Dagues et poisons | 70 | 2 | **Lames sanglantes** : Chaque 3e Attaque : Saignement 1<br>*Chaque 3e Attaque : Saignement 1* | 1. Lame fantôme<br>2. Contagion | 4× Dague, 4× Voile, 1× Lame enduite, 1× Fumigène |
| **La Traqueuse** | Arc et pièges | 80 | 1 | **Œil du chasseur** : +3 dégâts contre une cible marquée ; 1re Attaque du tour : Marque 1<br>*Après une Attaque (1×/tour) : Marque 1<br>Dégâts +3 contre Marque* | 1. Récupération<br>2. Mise à mort | 4× Tir, 4× Repli, 1× Marquage, 1× Piège |
| **L’Hérétique** | Magie élémentaire | 74 | 1 | **Catalyse** : 1re carte élémentaire du tour, selon son élément : Brûlure 3 (feu), Gel 2 (glace), 4 dégâts (foudre), Poison 3 (poison)<br>*Après un élément (1×/tour) : bonus* | 1. Écho<br>2. Canalisation | 4× Projectile, 4× Égide, 1× Flammèche, 1× Givre |

## Pouvoirs

| Pouvoir | Héros | Emplacement | Coût | Délai | Cible | Texte | Amélioré |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Sang bouillant** | La Sentinelle | 1 | 0 | 4 | aucune | Double ta Rage | délai 3 |
| **Charge** | La Sentinelle | 2 | 0 | 3 | un ennemi | Perds ton armure, inflige autant de dégâts | délai 2 |
| **Lame fantôme** | L’Ombre | 1 | 1 | 3 | aucune | Prochaine Attaque : +2 coups | délai 2 |
| **Contagion** | L’Ombre | 2 | 0 | 4 | un ennemi | Moitié du Poison et du Saignement de la cible sur les autres ennemis | délai 3 |
| **Récupération** | La Traqueuse | 1 | 0 | 4 | aucune | Reprends en main ta dernière Attaque défaussée | délai 2 |
| **Mise à mort** | La Traqueuse | 2 | 0 | 4 | un ennemi | Retire la Marque de la cible : elle perd autant de PV | délai 3 |
| **Écho** | L’Hérétique | 1 | 0 | 4 | aucune | Double ton prochain bonus élémentaire | délai 3 |
| **Canalisation** | L’Hérétique | 2 | 0 | 3 | aucune | Garde jusqu’à 2 mana inutilisé pour le prochain tour | Garde jusqu’à 3 mana inutilisé pour le prochain tour |

## Arbre de compétences

40 nœuds, un arbre pour les quatre héros (gardé dans le profil). Rang 1 en bas ; deux nœuds au même rang forment une fourche (un seul des deux). Arbre complet (un nœud par rang) : 153 points.

### Force

| Rang | Nœud | Identifiant | Coût | Glyphe | Texte | Effet |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Affûtage** | `force-affutage` | 1 | effect-degats | +1 dégât par coup | Dégâts +1 |
| 2 | **Armurerie** | `force-armurerie` | 2 | effect-carte | Débloque Échauffement et Coup de bélier | débloque Échauffement, Coup de bélier |
| 3 | **Premier sang** | `force-rage` | 3 | effect-rage | Début de combat : Rage 1 | Début du combat : Rage 1 |
| 4a | **Prédateur** | `force-predateur` | 4 | effect-perte-pv | Cible à 50 % PV ou moins : +1 dégât | Dégâts +1 contre cible sous 50 % PV |
| 4b | **Berserker** | `force-berserker` | 4 | coeur | Tes PV à 50 % ou moins : +2 dégâts | Dégâts +2 sous 50 % PV |
| 5a | **Coups redoublés** | `force-coups` | 5 | effect-coup-double | Coup double +3 % | Coup double 3 % |
| 5b | **Rancune** | `force-rancune` | 5 | effect-epines | Coup subi : 3 dégâts au hasard | Coup subi : 3 dégâts au hasard |
| 6a | **Tueur de géants** | `force-geants` | 11 | node-boss | Combats de boss : +1 dégât par coup | Dégâts +1 (boss seulement) |
| 6b | **Rage de vaincre** | `force-vaincre` | 11 | node-elite | Ennemi vaincu : Rage 2 | Ennemi vaincu (hors invocation) : Rage 2 |

### Armure

| Rang | Nœud | Identifiant | Coût | Glyphe | Texte | Effet |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Peau dure** | `armure-peau` | 1 | coeur | +6 PV max | +6 PV max |
| 2 | **Fonderie** | `armure-fonderie` | 2 | effect-carte | Débloque Garde de fer et Cuirasse | débloque Garde de fer, Cuirasse |
| 3 | **Forgeron** | `armure-forgeron` | 6 | node-repos | Repos : forge 1 carte de plus au hasard | repos : +1 forge au hasard |
| 4a | **Forteresse** | `armure-forteresse` | 7 | effect-armure | Premier tour : 2 armure | Début de tour (max 1) : 2 armure |
| 4b | **Alchimiste** | `armure-alchimiste` | 7 | intent-soin | Soins reçus +50 % | Soins +50 % |
| 5a | **Vampire** | `armure-vampire` | 8 | node-elite | Ennemi vaincu : soigne 3 | Ennemi vaincu (hors invocation) : Soigne 3 |
| 5b | **Constitution** | `armure-constitution` | 8 | coeur | +1 PV max | +1 PV max |
| 6a | **Robustesse** | `armure-robustesse` | 11 | node-boss | +1 PV max par boss vaincu | +1 PV max par boss vaincu |
| 6b | **Vigilance** | `armure-vigilance` | 11 | effect-armure | Combats de boss : 6 armure au tour 1 | Début de tour (max 1) : 6 armure (boss seulement) |

### Chance

| Rang | Nœud | Identifiant | Coût | Glyphe | Texte | Effet |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Trèfle** | `chance-trefle` | 1 | effect-chance | Chance +1 | Chance +1 |
| 2a | **Érudit** | `chance-erudit` | 3 | effect-xp | XP +25 % | XP +25 % |
| 2b | **Bourse** | `chance-bourse` | 3 | or | Or des victoires +25 % | or des victoires +25 % |
| 3a | **Tripot** | `chance-tripot` | 6 | effect-carte | Débloque Bonne pioche et Coup de dés | débloque Bonne pioche, Coup de dés |
| 3b | **Colporteur** | `chance-colporteur` | 6 | deck | Marchand : 1 carte de plus | +1 carte au marchand |
| 4 | **Fer à cheval** | `chance-fer` | 7 | effect-chance | Chance +2 | Chance +2 |
| 5a | **Flair** | `chance-flair` | 9 | node-tresor | Élites et boss : 4 cartes au choix | 4 cartes proposées (élites, boss) |
| 5b | **Tacticien** | `chance-tacticien` | 9 | effect-pioche | Élites et boss : Pioche 2 au tour 1 | Début de tour (max 1) : Pioche 2 (élites, boss seulement) |
| 6a | **Fortune** | `chance-fortune` | 11 | effect-chance | Chance +2 | Chance +2 |
| 6b | **Marchandage** | `chance-marchandage` | 11 | node-marchand | Marchand : prix −20 % | prix du marchand −20 % |

### Pouvoirs

| Rang | Nœud | Identifiant | Coût | Glyphe | Texte | Effet |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Éveil** | `pouvoirs-eveil` | 1 | pouvoir-2 | Débloque le pouvoir 2 (Charge, Contagion, Mise à mort, Canalisation) | emplacement 2 de pouvoir |
| 2 | **Discipline** | `pouvoirs-discipline` | 3 | pouvoir-1 | Améliore le pouvoir 1 (Sang bouillant, Lame fantôme, Récupération, Écho) | pouvoir 1 amélioré |
| 3 | **Transcendance** | `pouvoirs-transcendance` | 6 | pouvoir-2 | Améliore le pouvoir 2 (Charge, Contagion, Mise à mort, Canalisation) | pouvoir 2 amélioré |
| 4a | **Ferveur** | `pouvoirs-ferveur` | 7 | effect-mana | Combats de boss : +1 mana au tour 1 | Début de tour (max 1) : +1 mana (boss seulement) |
| 4b | **Vivacité** | `pouvoirs-vivacite` | 7 | node-boss | Combats de boss : délais −1 | délais des pouvoirs −1 (boss seulement) |
| 5 | **Résurgence** | `pouvoirs-resurgence` | 9 | pouvoir-1 | Boss : 1er ennemi vaincu, pouvoirs prêts | Ennemi vaincu (hors invocation, max 1) : Tes pouvoirs sont prêts (boss seulement) |

### Héros (une version par héros)

| Rang | Nœud | Coût | La Sentinelle | L’Ombre | La Traqueuse | L’Hérétique |
| --- | --- | --- | --- | --- | --- | --- |
| 1a | **Arme** `heros-arme-a` | 1 | **Lame embrasée** : Épées : +3 dégâts, feu, Brûlure 1<br>*transforme Épée (embrasée)* | **Lame de givre** : Dagues : glace, Gel 1 par coup<br>*transforme Dague (de givre)* | **Tir incendiaire** : Tirs : feu, Brûlure 2 par coup<br>*transforme Tir (incendiaire)* | **Projectile instable** : Projectiles : foudre, −1 dégât, +1 coup<br>*transforme Projectile (instable)* |
| 1b | **Arme** `heros-arme-b` | 1 | **Lame vampirique** : Épées : vol de vie 2 (10 PV par combat)<br>*transforme Épée (vampirique)* | **Dague venimeuse** : Dagues : poison, Poison 2<br>*transforme Dague (venimeuse)* | **Tir barbelé** : Tirs : Saignement 1 par coup<br>*transforme Tir (barbelé)* | **Égide gelée** : Égides : glace, Gel 1 à tous les ennemis<br>*transforme Égide (gelée)* |
| 2 | **Talent** `heros-talent` | 8 | **Riposte** : Début de tour : Épines 2<br>*Début de tour : Épines 2* | **Hémorragie** : Saignement : +1 cumul par application<br>*+1 cumul de Saignement* | **Pisteuse** : Premier tour : Marque 3 à tous<br>*Début de tour (max 1) : Marque 3 à tous* | **Conducteur** : Dégâts de foudre +1<br>*Foudre +1* |
| 3a | **Garde** `heros-garde` | 9 | **Bouclier épineux** : Boucliers : + Épines 2<br>*transforme Bouclier (épineux)* | **Insaisissable** : Premier tour : Esquive 2<br>*Début de tour (max 1) : Esquive 2* | **Ronces** : Épines : +2 cumuls par application<br>*+2 cumuls d’Épines* | **Hiver éternel** : Gel : +1 cumul par application<br>*+1 cumul de Gel* |
| 3b | **Maîtrise** `heros-maitrise` | 9 | **Colosse** : Début de combat : Force 1<br>*Début du combat : Force 1* | **Toxines** : Poison : +1 cumul par application<br>*+1 cumul de Poison* | **Traque** : Marque : +1 cumul par application<br>*+1 cumul de Marque* | **Pyromane** : Brûlure : +1 cumul par application<br>*+1 cumul de Brûlure* |
| 4 | **Savoir-faire** `heros-savoir` | 11 | **Savoir-faire** : Rage forgée<br>*forge en direct : Rage* | **Savoir-faire** : Lame enduite forgée<br>*forge en direct : Lame enduite* | **Savoir-faire** : Marquage forgé<br>*forge en direct : Marquage* | **Savoir-faire** : Flammèche forgée<br>*forge en direct : Flammèche* |

## Cartes

### La Sentinelle (14)

| Carte | Coût | Type | Rareté | Élément | Texte | Texte forgé |
| --- | --- | --- | --- | --- | --- | --- |
| **Bouclier** | 1 | Défense | départ |  | 5 armure | 8 armure |
| **Épée** | 1 | Attaque | départ |  | 6 dégâts | 9 dégâts |
| **Parade** | 1 | Défense | départ |  | 4 armure<br>Épines 3 | 6 armure<br>Épines 4 |
| **Rage** | 0 | Compétence | départ |  | Rage 4 | Rage 6 |
| **Coup de bouclier** | 1 | Attaque | commune |  | 5 armure<br>5 dégâts | 7 armure<br>7 dégâts |
| **Frappe double** | 1 | Attaque | commune |  | 4×2 dégâts | 5×2 dégâts |
| **Hache** | 2 | Attaque | commune |  | 13 dégâts | 17 dégâts |
| **Rempart** | 2 | Défense | commune |  | 12 armure | 16 armure |
| **Tourbillon** | 1 | Attaque | commune |  | 5 dégâts à tous | 7 dégâts à tous |
| **Bastion** | 1 | Aura | rare |  | Début de tour : 3 armure | Début de tour : 5 armure |
| **Coup dévastateur** | 3 | Attaque | rare |  | 26 dégâts | 34 dégâts |
| **Cri de guerre** | 1 | Compétence | rare |  | Force 2<br>Éphémère | Force 3<br>Éphémère |
| **Second souffle** | 1 | Compétence | rare |  | 8 armure<br>Soigne 4<br>Éphémère | 10 armure<br>Soigne 6<br>Éphémère |
| **Fureur** | 1 → 0 | Aura | légendaire |  | Après une Attaque : Rage 2 | Après une Attaque : Rage 2 |

### L’Ombre (14)

| Carte | Coût | Type | Rareté | Élément | Texte | Texte forgé |
| --- | --- | --- | --- | --- | --- | --- |
| **Dague** | 1 | Attaque | départ |  | 3×2 dégâts | 4×2 dégâts |
| **Fumigène** | 1 | Défense | départ |  | Esquive 1<br>Pioche 1 | Esquive 2<br>Pioche 1 |
| **Lame enduite** | 1 | Attaque | départ | poison | 3 dégâts<br>Poison 3 | 4 dégâts<br>Poison 5 |
| **Voile** | 1 | Défense | départ |  | 5 armure | 8 armure |
| **Attaque rapide** | 0 | Attaque | commune |  | 2×2 dégâts<br>Éphémère | 3×2 dégâts<br>Éphémère |
| **Fiole de venin** | 1 | Compétence | commune | poison | Poison 6 | Poison 9 |
| **Lancer de dagues** | 1 | Attaque | commune |  | 2×3 dégâts au hasard | 2×4 dégâts au hasard |
| **Pas de côté** | 0 | Défense | commune |  | Esquive 1<br>Éphémère | Esquive 1<br>3 armure<br>Éphémère |
| **Saignée** | 1 | Attaque | commune |  | 4 dégâts<br>Saignement 2 | 5 dégâts<br>Saignement 3 |
| **Danse macabre** | 1 → 0 | Aura | rare |  | Après une Attaque : Saignement 1 | Après une Attaque : Saignement 1 |
| **Évasion** | 2 | Défense | rare |  | Esquive 3 | Esquive 3<br>Pioche 1 |
| **Lacération** | 2 | Attaque | rare |  | 4×3 dégâts<br>Saignement 1 par coup | 5×3 dégâts<br>Saignement 1 par coup |
| **Maître toxique** | 1 → 0 | Aura | rare |  | +2 cumuls de Poison | +2 cumuls de Poison |
| **Mille lames** | 2 | Attaque | légendaire |  | 3×5 dégâts | 4×5 dégâts |

### La Traqueuse (14)

| Carte | Coût | Type | Rareté | Élément | Texte | Texte forgé |
| --- | --- | --- | --- | --- | --- | --- |
| **Marquage** | 0 | Compétence | départ |  | Marque 3 | Marque 5 |
| **Piège** | 1 | Défense | départ |  | 2 armure<br>Épines 5 | 3 armure<br>Épines 7 |
| **Repli** | 1 | Défense | départ |  | 5 armure | 8 armure |
| **Tir** | 1 | Attaque | départ |  | 6 dégâts, Perce 3 | 9 dégâts, Perce 4 |
| **Arc puissant** | 2 | Attaque | commune |  | 14 dégâts, Perce 5 | 19 dégâts, Perce 6 |
| **Collet** | 1 | Compétence | commune |  | Gel 2<br>Marque 2 | Gel 3<br>Marque 3 |
| **Repérage** | 1 | Compétence | commune |  | Marque 2 à tous<br>Pioche 1 | Marque 3 à tous<br>Pioche 1 |
| **Tir précis** | 1 | Attaque | commune |  | Marque 2<br>4 dégâts | Marque 3<br>5 dégâts |
| **Volée** | 1 | Attaque | commune |  | 4 dégâts à tous, Perce 2 | 6 dégâts à tous, Perce 2 |
| **Chasseur** | 1 → 0 | Aura | rare |  | Début de tour : Marque 2 au hasard | Début de tour : Marque 2 au hasard |
| **Instinct** | 0 | Compétence | rare |  | +1 mana<br>Pioche 1<br>Éphémère | +1 mana<br>Pioche 2<br>Éphémère |
| **Piège à loup** | 2 | Défense | rare |  | 8 armure<br>Épines 8 | 10 armure<br>Épines 11 |
| **Tir en rafale** | 1 | Attaque | rare |  | 3×3 dégâts | 4×3 dégâts |
| **Flèche fatale** | 2 | Attaque | légendaire |  | Marque 4<br>14 dégâts, Perce 10 | Marque 6<br>16 dégâts, Perce 12 |

### L’Hérétique (16)

| Carte | Coût | Type | Rareté | Élément | Texte | Texte forgé |
| --- | --- | --- | --- | --- | --- | --- |
| **Égide** | 1 | Défense | départ |  | 5 armure | 8 armure |
| **Flammèche** | 1 | Attaque | départ | feu | 5 dégâts | 8 dégâts |
| **Givre** | 1 | Attaque | départ | glace | 4 dégâts<br>Gel 1 | 6 dégâts<br>Gel 2 |
| **Projectile** | 1 | Attaque | départ | arcane | 6 dégâts | 9 dégâts |
| **Boule de feu** | 2 | Attaque | commune | feu | 8 dégâts à tous | 11 dégâts à tous |
| **Éclair** | 1 | Attaque | commune | foudre | 3×3 dégâts au hasard | 4×3 dégâts au hasard |
| **Étincelle** | 0 | Attaque | commune | foudre | 3 dégâts au hasard | 5 dégâts au hasard |
| **Mur de glace** | 1 | Défense | commune | glace | 6 armure<br>Gel 1 à tous | 9 armure<br>Gel 1 à tous |
| **Nuage toxique** | 1 | Compétence | commune | poison | Poison 3 à tous | Poison 5 à tous |
| **Blizzard** | 2 | Attaque | rare | glace | 5 dégâts à tous<br>Gel 2 à tous | 7 dégâts à tous<br>Gel 2 à tous |
| **Combustion** | 1 | Attaque | rare | feu | 6 dégâts<br>Brûlure 4 | 8 dégâts<br>Brûlure 6 |
| **Convergence** | 1 | Aura | rare |  | Éléments +1 | Éléments +2 |
| **Orage** | 2 | Attaque | rare | foudre | 4×5 dégâts au hasard | 5×5 dégâts au hasard |
| **Surcharge** | 0 | Compétence | rare |  | +2 mana<br>Perds 4 PV<br>Éphémère | +2 mana<br>Perds 2 PV<br>Éphémère |
| **Météore** | 3 | Attaque | légendaire | feu | 24 dégâts<br>Brûlure 6 | 30 dégâts<br>Brûlure 8 |
| **Résonance** | 2 → 1 | Aura | légendaire |  | Après un élément : bonus | Après un élément : bonus |

### Pool commun (16)

| Carte | Coût | Type | Rareté | Élément | Texte | Texte forgé |
| --- | --- | --- | --- | --- | --- | --- |
| **Arsenal** | 1 → 0 | Compétence | commune |  | Ajoute 2 Lances en main | Ajoute 2 Lances en main |
| **Bonne pioche** | 0 | Compétence | commune (arbre : chance-tripot) |  | Pioche la meilleure des 3 prochaines cartes<br>Éphémère | Pioche la meilleure des 5 prochaines cartes<br>Éphémère |
| **Concentration** | 1 | Compétence | commune |  | Pioche 2 | Pioche 3 |
| **Coup de bélier** | 2 | Attaque | commune (arbre : force-armurerie) |  | 11 dégâts<br>Rage 3 | 14 dégâts<br>Rage 4 |
| **Coup de dés** | 0 | Compétence | commune (arbre : chance-tripot) |  | 50 % : +1 mana, sinon Pioche 1<br>Éphémère | 50 % : +1 mana et Pioche 1, sinon Pioche 2<br>Éphémère |
| **Coup de masse** | 2 | Attaque | commune |  | 10 dégâts<br>Gel 2 | 13 dégâts<br>Gel 3 |
| **Garde de fer** | 2 | Défense | commune (arbre : armure-fonderie) |  | 11 armure<br>Épines 3 | 14 armure<br>Épines 4 |
| **Lance** | 1 | Attaque | commune |  | 5 dégâts<br>+6 si la cible a de l’armure | 6 dégâts<br>+9 si la cible a de l’armure |
| **Posture** | 1 | Défense | commune |  | 4 armure<br>Pioche 1 | 7 armure<br>Pioche 1 |
| **Potion** | 1 | Compétence | commune |  | Soigne 8<br>Éphémère | Soigne 12<br>Éphémère |
| **Volonté** | 1 → 0 | Compétence | commune |  | +3 XP<br>Éphémère | +3 XP<br>Éphémère |
| **Bâton arcanique** | 1 | Attaque | rare | arcane | 2 dégâts<br>+1 mana | 5 dégâts<br>+1 mana |
| **Cuirasse** | 1 | Aura | rare (arbre : armure-fonderie) |  | Fin de tour : 2 armure | Fin de tour : 3 armure |
| **Échauffement** | 0 | Compétence | rare (arbre : force-armurerie) |  | Force 1<br>Éphémère | Force 1<br>Pioche 1<br>Éphémère |
| **Méditation** | 1 → 0 | Compétence | rare |  | +2 mana<br>Éphémère | +2 mana<br>Éphémère |
| **Maîtrise** | 2 → 1 | Aura | légendaire |  | Début de tour : +1 mana | Début de tour : +1 mana |

## Transformations

| Carte transformée | Nœud de l'arbre | Coût | Élément | Texte |
| --- | --- | --- | --- | --- |
| **Épée embrasée** | Lame embrasée (La Sentinelle, heros-arme-a) | 1 | feu | 9 dégâts<br>Brûlure 1 par coup |
| **Épée vampirique** | Lame vampirique (La Sentinelle, heros-arme-b) | 1 | physique | 6 dégâts<br>Vol de vie 2 |
| **Bouclier épineux** | Bouclier épineux (La Sentinelle, heros-garde) | 1 | physique | 5 armure<br>Épines 2 |
| **Dague de givre** | Lame de givre (L’Ombre, heros-arme-a) | 1 | glace | 3×2 dégâts<br>Gel 1 par coup |
| **Dague venimeuse** | Dague venimeuse (L’Ombre, heros-arme-b) | 1 | poison | 3×2 dégâts<br>Poison 2 |
| **Tir barbelé** | Tir barbelé (La Traqueuse, heros-arme-b) | 1 | physique | 6 dégâts, Perce 3<br>Saignement 1 par coup |
| **Tir incendiaire** | Tir incendiaire (La Traqueuse, heros-arme-a) | 1 | feu | 6 dégâts, Perce 3<br>Brûlure 2 par coup |
| **Projectile instable** | Projectile instable (L’Hérétique, heros-arme-a) | 1 | foudre | 5×2 dégâts |
| **Égide gelée** | Égide gelée (L’Hérétique, heros-arme-b) | 1 | glace | 5 armure<br>Gel 1 à tous |

## Anciennes améliorations (runs v1)

Plus jamais proposées : la montée de niveau donne des points d'arbre. Une run v1 migrée garde les siennes jusqu'à sa fin (passifs actifs ; PV max, mana max, or, forges et transformations déjà inscrits).

| Amélioration | Identifiant | Héros | Sorte | Texte | Passif (texte généré) |
| --- | --- | --- | --- | --- | --- |
| **Adrénaline** | `adrenaline` | tous | passive | Premier tour : +1 mana | Début de tour (max 1) : +1 mana |
| **Affûtage** | `affutage` | tous | passive | +1 dégât par coup | Dégâts +1 |
| **Aiguisage** | `aiguisage` | tous | stat | Forge 2 cartes au hasard | déjà appliquée |
| **Alchimiste** | `alchimiste` | tous | passive | Soins +50 % | Soins +50 % |
| **Berserker** | `berserker` | tous | passive | +3 dégâts si vos PV ≤ 50 % | Dégâts +3 sous 50 % PV |
| **Carapace** | `carapace` | tous | passive | Fin de tour : 2 armure | Fin de tour : 2 armure |
| **Cœur ardent** | `coeur-ardent` | tous | stat | +1 mana max | déjà appliquée |
| **Coups redoublés** | `chance-insolente` | tous | passive | 10 % de coup double | Coup double 10 % |
| **Érudit** | `erudit` | tous | passive | XP +25 % | XP +25 % |
| **Forteresse** | `forteresse` | tous | passive | Premier tour : 8 armure | Début de tour (max 1) : 8 armure |
| **Pécule** | `pecule` | tous | stat | +60 or | déjà appliquée |
| **Prédateur** | `predateur` | tous | passive | +3 dégâts contre une cible à 50 % PV ou moins | Dégâts +3 contre cible sous 50 % PV |
| **Rancune** | `rancune` | tous | passive | Coup subi : 3 dégâts à un ennemi au hasard | Coup subi : 3 dégâts au hasard |
| **Tacticien** | `tacticien` | tous | passive | Premier tour : +2 cartes | Début de tour (max 1) : Pioche 2 |
| **Vampire** | `vampire` | tous | passive | Ennemi tué (hors invocation) : Soigne 3 | Ennemi vaincu (hors invocation) : Soigne 3 |
| **Vigueur** | `vigueur` | tous | stat | +8 PV max | déjà appliquée |
| **Conducteur** | `conducteur` | L’Hérétique | passive | Dégâts de foudre +2 | Foudre +2 |
| **Égide gelée** | `egide-gelee` | L’Hérétique | cardMod | Égides : glace, Gel 1 à tous les ennemis | transforme Égide (déjà inscrite) |
| **Hiver éternel** | `hiver-eternel` | L’Hérétique | passive | Gel : +1 cumul par application | +1 cumul de Gel |
| **Projectile instable** | `projectile-instable` | L’Hérétique | cardMod | Projectiles : foudre, −2 dégâts, +1 coup | transforme Projectile (déjà inscrite) |
| **Pyromane** | `pyromane` | L’Hérétique | passive | Brûlure : +1 cumul par application | +1 cumul de Brûlure |
| **Dague venimeuse** | `dague-venimeuse` | L’Ombre | cardMod | Dagues : poison, Poison 1 par coup | transforme Dague (déjà inscrite) |
| **Hémorragie** | `hemorragie` | L’Ombre | passive | Saignement : +1 cumul par application | +1 cumul de Saignement |
| **Insaisissable** | `insaisissable` | L’Ombre | passive | Premier tour : Esquive 2 | Début de tour (max 1) : Esquive 2 |
| **Lame de givre** | `lame-de-givre` | L’Ombre | cardMod | Dagues : glace, Gel 1 par coup | transforme Dague (déjà inscrite) |
| **Toxines** | `toxines` | L’Ombre | passive | Poison : +1 cumul par application | +1 cumul de Poison |
| **Bouclier épineux** | `bouclier-epineux` | La Sentinelle | cardMod | Boucliers : + Épines 2 | transforme Bouclier (déjà inscrite) |
| **Colosse** | `colosse` | La Sentinelle | passive | Début de combat : Force 1 | Début du combat : Force 1 |
| **Lame embrasée** | `lame-embrasee` | La Sentinelle | cardMod | Épées : +3 dégâts, feu, Brûlure 2 par coup | transforme Épée (déjà inscrite) |
| **Lame vampirique** | `lame-vampirique` | La Sentinelle | cardMod | Épées : vol de vie 2 (10 PV max par combat) | transforme Épée (déjà inscrite) |
| **Riposte** | `riposte` | La Sentinelle | passive | Début de tour : Épines 2 | Début de tour : Épines 2 |
| **Pisteuse** | `pisteuse` | La Traqueuse | passive | Premier tour : Marque 3 à tous les ennemis | Début de tour (max 1) : Marque 3 à tous |
| **Ronces** | `ronces` | La Traqueuse | passive | Épines : +2 cumuls par application | +2 cumuls d’Épines |
| **Tir barbelé** | `tir-barbele` | La Traqueuse | cardMod | Tirs : Saignement 1 par coup | transforme Tir (déjà inscrite) |
| **Tir incendiaire** | `tir-incendiaire` | La Traqueuse | cardMod | Tirs : feu, Brûlure 2 par coup | transforme Tir (déjà inscrite) |
| **Traque** | `traque` | La Traqueuse | passive | Marque : +1 cumul par application | +1 cumul de Marque |

## Ennemis

### Communs (12)

| Ennemi | Rang | PV | Départ | Motif et coups | Phases |
| --- | --- | --- | --- | --- | --- |
| **Squelette** | commun | 30 à 34 |  | cycle Coup d’os → Garde osseuse (départ aléatoire)<br>**Coup d’os** : 8 dégâts<br>**Garde osseuse** : 6 armure, 5 dégâts |  |
| **Gobelin voleur** | commun | 33 à 37 |  | cycle Entaille → Entaille → Vol<br>**Entaille** : 7 dégâts<br>**Vol** : 5 dégâts, Entrave 1 |  |
| **Rat des cryptes** | commun | 15 à 18 |  | cycle Morsure → Furie (départ aléatoire)<br>**Morsure** : 6 dégâts<br>**Furie** : 3×2 dégâts |  |
| **Cultiste** | commun | 56 à 60 |  | cycle Incantation → Frappe rituelle → Frappe rituelle → Frappe rituelle<br>**Incantation** : Force 3 (soi)<br>**Frappe rituelle** : 6 dégâts |  |
| **Spectre** | commun | 36 à 40 | esquive 1 | cycle Frisson → Évanescence<br>**Frisson** : 10 dégâts<br>**Évanescence** : Esquive 2 (soi), 6 dégâts |  |
| **Araignée** | commun | 38 à 41 |  | cycle Crochets → Morsure → Toile<br>**Crochets** : 6 dégâts, Poison 2 par coup<br>**Morsure** : 10 dégâts<br>**Toile** : Gel 2, 8 armure |  |
| **Goule** | commun | 45 à 49 |  | cycle Griffes → Dévorer<br>**Griffes** : 5×2 dégâts, Saignement 1 par coup<br>**Dévorer** : 10 dégâts, Vol de vie 5 |  |
| **Gargouille** | commun | 49 à 52 | 14 armure | cycle Pétrification → Écrasement<br>**Pétrification** : 16 armure, Force 1 (soi)<br>**Écrasement** : 16 dégâts |  |
| **Démon** | commun | 75 à 81 |  | cycle Flammes → Griffes → Rugissement<br>**Flammes** : 5 dégâts, Brûlure 3 par coup<br>**Griffes** : 4×2 dégâts<br>**Rugissement** : Force 2 (soi), 10 armure |  |
| **Golem de cendres** | commun | 105 à 111 | 12 armure | cycle Poing de pierre → Carapace → Séisme<br>**Poing de pierre** : 8 dégâts<br>**Carapace** : 18 armure<br>**Séisme** : 14 dégâts |  |
| **Squelette ancien** | commun | 64 à 67 |  | cycle Coup d’os → Garde osseuse (départ aléatoire)<br>**Coup d’os** : 8 dégâts<br>**Garde osseuse** : 10 armure, 5 dégâts |  |
| **Fanatique** | commun | 69 à 73 |  | cycle Incantation → Frappe rituelle → Frappe rituelle → Frappe rituelle<br>**Incantation** : Force 3 (soi)<br>**Frappe rituelle** : 3×2 dégâts |  |

### Élites (6)

| Ennemi | Rang | PV | Départ | Motif et coups | Phases |
| --- | --- | --- | --- | --- | --- |
| **Chevalier déchu** | elite | 92 à 98 | 8 armure | cycle Taille → Rempart → Fente → Rempart<br>**Taille** : 13 dégâts<br>**Rempart** : 12 armure, 7 dégâts<br>**Fente** : 7×2 dégâts |  |
| **Loup alpha** | elite | 92 à 98 |  | cycle Lacérer → Morsure → Hurlement<br>**Lacérer** : 5×2 dégâts, Saignement 1 par coup<br>**Morsure** : 12 dégâts<br>**Hurlement** : Force 2 (soi), 8 armure |  |
| **Seigneur vampire** | elite | 172 à 182 |  | cycle Morsure → Nuée → Festin<br>**Morsure** : 15 dégâts, Vol de vie 8<br>**Nuée** : 5×3 dégâts<br>**Festin** : Soigne 18, Force 2 (soi) |  |
| **Sorcière des tourbes** | elite | 185 à 195 |  | cycle Maléfice → Éclat → Entraves → Éclat<br>**Maléfice** : Poison 5<br>**Éclat** : 13 dégâts<br>**Entraves** : 8 dégâts, Entrave 1 |  |
| **Bourreau** | elite | 275 à 285 |  | cycle Taille → Chaînes → Décapitation<br>**Taille** : 12 dégâts<br>**Chaînes** : 8 dégâts, Entrave 1<br>**Décapitation** : 27 dégâts |  |
| **Reine des toiles** | elite | 230 à 240 | chef | cycle Ponte → Morsure → Toile → Morsure<br>**Ponte** : Invoque 2 Araignon<br>**Morsure** : 14 dégâts, Poison 2 par coup<br>**Toile** : Gel 2, 12 armure |  |

### Boss (3)

| Ennemi | Rang | PV | Départ | Motif et coups | Phases |
| --- | --- | --- | --- | --- | --- |
| **Nécromancien** | boss | 150 à 158 | chef | cycle Relever les morts → Drain → Malédiction → Drain<br>**Relever les morts** : Invoque Squelette<br>**Drain** : 11 dégâts, Vol de vie 4<br>**Malédiction** : 7 dégâts, Gel 1 |  |
| **Hydre ancienne** | boss | 202 à 212 | chef | cycle Morsure → Écailles → Repousse → Morsure → Écailles → Repousse → Morsure → Écailles → Repousse<br>**Morsure** : 9 dégâts, +3 par allié<br>**Écailles** : 12 armure, 8 dégâts<br>**Repousse** : Invoque Tête de feu<br>**Repousse** : Invoque Tête de glace<br>**Repousse** : Invoque Tête de venin |  |
| **Le Souverain damné** | boss | 365 à 383 | chef | cycle Jugement → Châtiment → Décret<br>**Jugement** : 15 dégâts<br>**Châtiment** : 5×3 dégâts<br>**Décret** : 20 armure, Entrave 1 | **≤ 50 % PV** ; à l'entrée : Invoque 2 Garde damné, Force 2 (soi) ; cycle Exécution → Tempête d’acier → Ordre royal<br>**Exécution** : 16 dégâts<br>**Tempête d’acier** : 4×3 dégâts<br>**Ordre royal** : 10 armure (alliés), Force 1 (alliés) |

### Invocations (6)

| Ennemi | Rang | PV | Départ | Motif et coups | Phases |
| --- | --- | --- | --- | --- | --- |
| **Tête de feu** | invocation | 22 à 26 |  | cycle Souffle ardent → Crocs<br>**Souffle ardent** : 3 dégâts, Brûlure 3 par coup<br>**Crocs** : 7 dégâts |  |
| **Tête de glace** | invocation | 22 à 26 |  | cycle Crocs → Souffle gelé<br>**Souffle gelé** : 3 dégâts, Gel 1<br>**Crocs** : 7 dégâts |  |
| **Tête de venin** | invocation | 22 à 26 |  | cycle Crachat → Crocs<br>**Crachat** : 3 dégâts, Poison 2 par coup<br>**Crocs** : 7 dégâts |  |
| **Araignon** | invocation | 12 à 14 |  | cycle Piqûre<br>**Piqûre** : 3 dégâts, Poison 1 par coup |  |
| **Garde damné** | invocation | 34 à 38 |  | cycle Hallebarde → Protection (départ aléatoire)<br>**Hallebarde** : 7 dégâts<br>**Protection** : 6 armure (alliés) |  |
| **Squelette** | invocation | 11 à 13 |  | cycle Coup d’os → Garde osseuse (départ aléatoire)<br>**Coup d’os** : 5 dégâts<br>**Garde osseuse** : 4 armure, 3 dégâts |  |

### Rencontres (27)

| Acte | Sorte | Identifiant | Ennemis | Poids |
| --- | --- | --- | --- | --- |
| 1 | boss | a1-necromancien | Nécromancien | 1 |
| 1 | combat | a1-cultiste | Cultiste | 1 |
| 1 | combat | a1-gobelin | Gobelin voleur, Rat des cryptes | 1 |
| 1 | combat | a1-gobelins | Gobelin voleur, Gobelin voleur | 0.5 |
| 1 | combat | a1-rats | Rat des cryptes, Rat des cryptes | 1 |
| 1 | combat | a1-squelette-rat | Squelette, Rat des cryptes | 1 |
| 1 | combat | a1-squelettes | Squelette, Squelette | 1 |
| 1 | elite | a1-chevalier | Chevalier déchu | 1 |
| 1 | elite | a1-loup | Loup alpha | 1 |
| 2 | boss | a2-hydre | Tête de feu, Hydre ancienne, Tête de glace, Tête de venin | 1 |
| 2 | combat | a2-araignees | Araignée, Araignée | 1 |
| 2 | combat | a2-gargouille | Rat des cryptes, Gargouille, Rat des cryptes | 1 |
| 2 | combat | a2-gargouille-spectre | Gargouille, Spectre | 1 |
| 2 | combat | a2-goule-araignee | Goule, Araignée | 1 |
| 2 | combat | a2-spectre-goule | Spectre, Goule | 1 |
| 2 | combat | a2-spectres | Spectre, Spectre | 1 |
| 2 | elite | a2-sorciere | Sorcière des tourbes | 1 |
| 2 | elite | a2-vampire | Seigneur vampire | 1 |
| 3 | boss | a3-souverain | Le Souverain damné | 1 |
| 3 | combat | a3-demon-fanatique | Fanatique, Démon | 1 |
| 3 | combat | a3-demon-squelette | Squelette ancien, Démon | 1 |
| 3 | combat | a3-demons | Démon, Démon | 1 |
| 3 | combat | a3-fanatiques | Fanatique, Fanatique | 1 |
| 3 | combat | a3-golem | Golem de cendres | 1 |
| 3 | combat | a3-squelettes | Squelette ancien, Squelette ancien | 1 |
| 3 | elite | a3-bourreau | Bourreau | 1 |
| 3 | elite | a3-reine | Reine des toiles | 1 |

## Reliques

| Relique | Rang | Texte | Texte généré |
| --- | --- | --- | --- |
| **Clé rouillée** | commune | +75 or | +75 or |
| **Dé pipé** | commune | Chance +1 | Chance +1 |
| **Fiole de sang** | commune | Début de combat : Soigne 3 | Début du combat : Soigne 3 |
| **Lanterne sourde** | commune | Premier tour : +1 carte | Début de tour (max 1) : Pioche 1 |
| **Pierre à aiguiser** | commune | Début de combat : Rage 3 | Début du combat : Rage 3 |
| **Plume noire** | commune | Premier tour : Esquive 1 | Début de tour (max 1) : Esquive 1 |
| **As de trèfle** | rare | Chance +2 | Chance +2 |
| **Croc de loup** | rare | +2 dégâts par coup contre une cible en Saignement | Dégâts +2 contre Saignement |
| **Goutte de venin** | rare | Début de combat : Poison 3 à tous les ennemis | Début du combat : Poison 3 à tous |
| **Livre des secrets** | rare | XP +20 % | XP +20 % |
| **Orbe de givre** | rare | Début de combat : Gel 2 à tous les ennemis | Début du combat : Gel 2 à tous |
| **Sablier** | rare | Chaque 3e tour : +1 mana | Chaque 3e tour : +1 mana |
| **Trophée de chasse** | rare | Ennemi tué (hors invocation) : +1 mana | Ennemi vaincu (hors invocation) : +1 mana |
| **Ailes de cendre** | boss | Début de tour : 4 armure | Début de tour : 4 armure |
| **Cœur de braise** | boss | +1 mana max | +1 mana max |
| **Couronne damnée** | boss | +2 dégâts par coup | Dégâts +2 |
| **Lune noire** | boss | +1 carte à chaque tour | Début de tour : Pioche 1 |

## Lieux

Un combat de l'acte N applique et affiche les N premiers effets du lieu.

| Lieu | Actes | Ton | Effet | Dès | Panneau | Ton de l'effet |
| --- | --- | --- | --- | --- | --- | --- |
| **Ruines** | 1 | favorable | 1 | acte 1 | Chance +3 | favorable |
| **Forêt ancienne** | 1, 2 | favorable | 1 | acte 1 | Soins +50 % pour tous | mixte |
|  |  |  | 2 | acte 2 | Un ennemi esquive 1 coup | hostile |
| **Bibliothèque interdite** | 1 | favorable | 1 | acte 1 | XP +50 % | favorable |
| **Marais toxiques** | 2 | mixte | 1 | acte 2 | Poison +1 par application | mixte |
|  |  |  | 2 | acte 2 | Héros : Poison 2 au départ | hostile |
| **Cavernes glacées** | 2, 3 | mixte | 1 | acte 2 | Glace +2 | mixte |
|  |  |  | 2 | acte 2 | Héros : Gel 1 au départ | hostile |
|  |  |  | 3 | acte 3 | Ennemis : 6 armure au départ | hostile |
| **Cimetière maudit** | 2, 3 | mixte | 1 | acte 2 | Un mort se relève | hostile |
|  |  |  | 2 | acte 2 | Ennemi vaincu : +2 XP | favorable |
|  |  |  | 3 | acte 3 | Un 2e mort se relève | hostile |
| **Terres volcaniques** | 3 | hostile | 1 | acte 3 | Feu +2 | mixte |
|  |  |  | 2 | acte 3 | −2 PV par round pour tous | hostile |
|  |  |  | 3 | acte 3 | Tous : Force 1 au départ | mixte |
| **Citadelle damnée** | 3 | hostile | 1 | acte 3 | Ennemis : +1 dégât par coup | hostile |
|  |  |  | 2 | acte 3 | Chance +4 | favorable |
|  |  |  | 3 | acte 3 | Héros : −1 mana au tour 1 | hostile |

### Actes

| Acte | Nom | Sous-titre | Lieux |
| --- | --- | --- | --- |
| 1 | Les terres oubliées | Là où tout commence | Ruines, Forêt ancienne, Bibliothèque interdite |
| 2 | Les terres maudites | Rien n’y pousse sans prix | Forêt ancienne, Marais toxiques, Cavernes glacées, Cimetière maudit |
| 3 | Le royaume des damnés | Le trône attend | Terres volcaniques, Citadelle damnée, Cavernes glacées, Cimetière maudit |

## Événements

| Événement | Actes | Texte | Choix |
| --- | --- | --- | --- |
| **Autel sanglant** | 1, 2 | Lieu : Une pierre noire, encore tiède. Elle réclame du sang. | **Offrir son sang** : −8 PV, relique commune → « L’autel boit. Un objet apparaît. »<br>**Partir** : rien |
| **Fontaine claire** | 1, 2 | Lieu : L’eau scintille au creux des ruines. On dit qu’elle exauce ceux qui paient. | **Faire un vœu** (requiert 25 or) : −25 or, Chance +1 → « La pièce sombre. L’eau a entendu. »<br>**Partir** : rien |
| **Statue brisée** | 1, 2, 3 | Lieu : Un guerrier de pierre tend son épée vers vous. Il attend un geste. | **Prendre l’épée** : 50 % : carte rare aléatoire ; sinon : −12 PV → « La lame se détache sans un bruit. » ; raté : « Le bras de pierre s’abat sur vous. »<br>**Partir** : rien |
| **Coffre scellé** | 1, 2, 3 | Lieu : Un coffre cerclé de fer. La serrure semble piégée. | **Forcer** : 60 % : +90 or ; sinon : −10 PV → « Clic. Le coffre est plein d’or. » ; raté : « Une aiguille jaillit de la serrure. »<br>**Partir** : rien |
| **Os et or** | 1 | Lieu : Un coffre ouvert, entouré d’os qui frémissent. | **Se servir** : relique commune, combat (Squelette, Squelette) → « Les os se relèvent. »<br>**Partir** : rien |
| **Vieux puits** | 1, 2, 3 | Lieu : Des pièces brillent au fond de l’eau noire. Le froid, lui, ne pardonne pas. | **Plonger** : 50 % : +70 or ; sinon : −8 PV → « Vous remontez, les poches pleines. » ; raté : « L’eau glacée vous coupe le souffle. Rien au fond. »<br>**Partir** : rien |
| **Colporteur** | 1, 2, 3 | Personnage : Ton or ne m’intéresse pas. Ton sang, si. Je le paie bien. | **Vendre son sang** : −10 PV, +50 or → « Il compte les pièces sans un mot. »<br>**Partir** : rien |
| **Lanterne errante** | 1, 2, 3 | Personnage : Suis-moi. Je connais un trésor… si tu as le pied sûr. | **La suivre** : 50 % : relique commune ; sinon : −10 PV → « La flamme s’éteint sur un objet oublié. » ; raté : « Elle vous mène droit dans les ronces. »<br>**Partir** : rien |
| **Grimoire oublié** | 1, 2, 3 | Lieu : Ses pages bruissent d’elles-mêmes. Les mots brûlent les yeux. | **Lire** : −6 PV, +8 XP → « Vous en savez plus. Trop, peut-être. »<br>**Partir** : rien |
| **Portail instable** | 2, 3 | Lieu : Une déchirure bleue grésille dans l’air. De l’autre côté, quelque chose brille. | **Traverser** : 50 % : relique rare ; sinon : −15 PV → « Vous revenez, un trésor en main. » ; raté : « Le portail vous recrache, brûlé. »<br>**Partir** : rien |
| **Miroir terni** | 2, 3 | Personnage : Regarde-moi bien. Tu en sauras plus, mais tu y laisseras un peu de toi. | **Le contempler** : −5 PV max, forge aléatoire, forge aléatoire → « Le reflet vous a appris quelque chose. »<br>**Partir** : rien |
| **Trône de cendres** | 3 | Personnage : La puissance est à toi. Le prix est juste : un peu de ta vie. | **Accepter** : −10 PV max, relique rare → « Quelque chose en vous s’éteint. »<br>**Partir** : rien |
