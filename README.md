# Ashenvale

Roguelike deck-builder solo, jouable dans le navigateur. Les combats s'inspirent de Slay the Spire, la
lisibilité et l'identité visuelle de Balatro. Le style reprend des cartes imprimées en sérigraphie : encre,
crème, anthracite, corail et cyan, avec un œil rouge. À l'écran il n'y a que la table, les cartes, des
chiffres et des icônes ; les détails s'affichent en infobulle au survol.

Une run se joue en trois actes. Chaque acte est une carte de huit étages : combats, élites, événements,
marchand, repos, trésor, puis un boss. Le joueur choisit l'un des quatre héros : Sentinelle, Ombre,
Traqueuse ou Hérétique.

**L'arbre de compétences** remplace les choix de la montée de niveau : chaque niveau gagné dans une run donne un
point d'arbre, versé aussitôt au profil du joueur et gardé d'une run à l'autre, défaites comprises. Un seul arbre
pour les quatre héros (`src/game/data/tree.ts`) : quatre branches communes (Force, Armure, Chance, Pouvoirs) et une
branche Héros dont chaque nœud donne au héros joué sa propre version. Un rang à deux nœuds est une fourche (un seul
des deux, échange gratuit). On achète, on échange et on oublie tout gratuitement hors combat ; une modification agit
sur la run en cours à partir de son prochain combat. Tout ce que l'arbre donne est relu en direct depuis
l'allocation, jamais inscrit dans le deck ni dans les PV : un oubli ne s'exploite pas. Règles : `docs/REGLES.md` §7.7
et §7.15.

Le nom est décidé : **Ashenvale**. Il est défini dans `src/ui/brand.ts` (`GAME_TITLE`, utilisé par l'écran titre, la
planche `?kit` et le titre de l'onglet) ; le `<title>` d'`index.html` ne sert qu'au premier affichage et change en
même temps. Le logo fourni par le concepteur est `src/ui/assets/ashenvale-logo.webp`. Les clés de sauvegarde du
navigateur gardent l'ancien préfixe (`cardshero.run.v2.<héros>`, `cardshero.profile.v1`, `cardshero.settings.v1`…) :
une partie par héros. L'ancienne sauvegarde unique (`cardshero.run.v2`, ou `cardshero.run.v1` migrée en v2) rejoint son
héros au chargement.

La ressource dépensée pour jouer les cartes s'appelle le **mana** (« 2 mana », « +1 mana ») ; le code garde les
noms `energy`, `maxEnergy`. Chaque héros a deux **pouvoirs** hors deck (le second vient du nœud Éveil de l'arbre),
chacun avec un coût en mana et un délai. Le type de carte « Pouvoir » du code (`pouvoir`) s'affiche **« Aura »**
(« Aura · rare », « Après une Aura ») pour ne pas le confondre avec ces pouvoirs. La **Chance** (0 à 10, `luck` dans
le code) donne des coups de chance : en combat, au début du tour, une carte de plus, la meilleure des 3 du dessus de
la pioche ; au butin, une 4e carte proposée ou une bonne affaire au marchand, des raretés relevées et des paris
plus sûrs. Règles : `docs/REGLES.md` §2.8 et §2.9.

## Commandes

| Commande | Effet |
|---|---|
| `npm install` | Installe les dépendances. |
| `npm run dev` | Lance le serveur de développement Vite. |
| `npm test` | Lance tous les tests Vitest, en environnement node, sans navigateur. |
| `npm run build` | Vérifie les types (`tsc -b`) puis construit le jeu dans `dist/`. |
| `npm run sim` | Simule des runs complètes jouées par un bot. Les options sont décrites plus bas. |
| `npm run catalog` | Régénère `docs/CONTENU-GENERE.md` à partir des vraies données. |
| `npm run typecheck` | Vérifie les types, sans construire. |
| `npm run lint` | Lance oxlint. |
| `npm run preview` | Sert le dossier `dist/` déjà construit. |

Options de la simulation (`npm run sim -- …`) :

```sh
npm run sim -- 200                        # 200 runs par héros, avec le bot tactique
npm run sim -- 100 --bot simple           # avec le bot simple, qui donne un « plancher » de difficulté
npm run sim -- --runs 100 --hero ombre,traqueuse --seed 1000 --detail
npm run sim -- --lab 1                    # deck de départ contre chaque rencontre de l'acte 1, hors run
npm run sim -- 200 1000 --out runs.json   # écrit aussi le résumé de chaque run, pour une analyse à part
npm run sim -- 200 1000 --patch essai.mts # charge un module qui modifie le contenu ou RULES avant les runs
npm run sim -- 200 1000 --profile full    # profil au départ de chaque run : empty (défaut), full, N points, runs:N
npm run sim -- 20 1000 --campaign 20 --players 50  # progression : 50 joueurs par héros, 20 runs chacun
npm run sim -- 200 1000 --tree armure-peau --powers 1 --luck 10  # allocation, pouvoirs et Chance imposés
```

Sans option, la simulation joue 20 runs par héros avec le bot tactique, à partir de la graine 1, avec un profil neuf
(la première run d'un joueur : les points gagnés sont dépensés au fil des niveaux par la liste du héros,
`src/game/sim/treePolicy.ts`). Les runs sont réparties sur plusieurs processus ; `--jobs N` fixe leur nombre.
`--patch` permet un essai d'équilibrage sans toucher à `src/game/data` (exemple et précautions dans
`docs/EQUILIBRAGE.md`). Les autres options (`--branch`, `--add`, `--without`, `--no-spend`) sont décrites en tête de
`src/game/sim/cli.ts`.

## Architecture

```
src/
  main.tsx              point d'entrée : polices, jetons CSS, contenu, <App />
  game/                 le jeu, en TypeScript pur, sans React ni navigateur
    types.ts            types partagés (contrat)
    config.ts           règles chiffrées globales (RULES, ELEMENT_PROC, courbe d'XP)
    rng.ts              aléatoire à graine (tout l'aléatoire passe par ici)
    engine/             moteur de combat pur : createCombat, playCard, endTurn, previewIntent, describeCard…
    run/                progression d'une run : newRun, runReducer, carte, récompenses, marchand, sauvegarde,
                        arbre en vigueur (tree.ts), profil du joueur (profile.ts), Chance hors combat (luck.ts)
    data/               contenu : héros, pouvoirs, arbre, cartes, transformations, ennemis, rencontres, lieux,
                        reliques, événements, actes, anciennes améliorations des runs v1 (plus catalog.ts)
    sim/                bots (simple, tactique, explorateur aléatoire), statistiques et CLI de simulation
  ui/                   l'interface React
    App.tsx             aiguillage de l'accueil et des planches ?kit, ?fx et ?ecrans ; runScreen.tsx : écran de la run
    store.ts            état de l'application : run courante, parties des héros, profil (arbre), réglages, historique
    Stage.tsx, stage.ts scène qui remplit la fenêtre, zone sûre de 1600 × 900 au centre (SafeArea,
                        useStageSize) ; zone de la barre globale
    scene.ts            ambiance de table et nappe sonore selon l'écran
    settings.ts         réglages du joueur : animations, son, vitesse
    screens/            un dossier par écran (accueil, carte, combat, récompense, niveau, marchand,
                        événement, repos, sélection de cartes, trésor, fin d'acte, fin de run, arbre)
    overlays/           barre globale (réglages, arbre, deck, accueil, abandon) et visionneuse de deck
    components/         kit de présentation : CardView, Portrait, Gauge, EffectBadge, HeroStatsPanel, Tooltip, Table…
    art/                illustrations SVG à l'encre ; <InkDefs /> monté une seule fois par la scène
    icons/              icônes
    fx/                 effets visuels (particules, chiffres flottants, secousses, voiles)
    backdrop/           lieu en fond du combat : illustration animée en WebGL 2 (lumière, brume, vent, particules),
                        réactions aux coups et aux morts, arrivée et départ du combat ; illustrations dans assets/places
    audio/              sons synthétisés avec WebAudio et nappes d'ambiance
    styles/             tokens.css (toutes les couleurs, polices, tailles, durées) et global.css
    kit/                planche de contrôle du kit (?kit)
    preview/            planche des écrans (?ecrans) : scènes et run factice (scenes.ts)
```

Le jeu (`src/game`) ne dépend jamais de l'interface. L'interface appelle seulement les API publiques
`src/game/engine/index.ts` et `src/game/run/index.ts`. L'écran de combat anime une à une les étapes renvoyées par
le moteur. Il ne sauvegarde que les états où c'est au joueur de jouer, ou ceux où le combat est gagné ou perdu.

## Où régler les valeurs

- **Règles globales** (mana, main, plafonds, XP, or, carte d'acte, repos, prix) : `src/game/config.ts`.
- **Contenu** (cartes, ennemis, rencontres, héros, pouvoirs, arbre, reliques, événements, lieux) : `src/game/data/*.ts`.
  Les coûts des nœuds de l'arbre sont dans `src/game/data/tree.ts` ; les points par niveau dans
  `RULES.treePointsPerLevel`.
  Après une modification, lancer `npm test` (qui valide le contenu), `npm run catalog` et `npm run sim`.
- **Apparence** (couleurs, polices, tailles, ombres, durées) : `src/ui/styles/tokens.css`, et nulle part ailleurs.
  Le rythme du combat se règle dans les jetons `--combat-*`, les effets dans les jetons `--fx-*`.
- **Son** : `src/ui/audio/engine.ts` (volume maître), `voices.ts` (timbres, anti-rafale) et `ambience.ts` (nappes).

## Pages de contrôle

- `?kit` (par exemple `http://localhost:5173/?kit`) : planche du kit, avec cartes, portraits, intentions, pastilles
  d'effet, boutons de pouvoir, jetons de l'arbre dans chaque état, jauges, icônes (dont les icônes d'effet) et
  ambiances de table.
- `?fx` : chaque effet visuel, son et ambiance a son bouton, avec les réglages « animations réduites »,
  vitesse ×1, ×1,5 ou ×2, et son. Le lieu en fond y a un bouton par lieu et par réaction (arrivée, coup par élément,
  héros touché, mort, invocation, effet du lieu, rage du boss, départ gagné ou perdu).
- `?ecrans` : les vrais écrans du jeu sur une partie factice (carte de l'acte, repos, trésor, marchand, chaque
  événement, un combat par lieu de l'acte, ses élites et son boss), au choix du héros et de l'acte. Un panneau
  flottant à gauche, repliable en bouton rond, passe d'un écran à l'autre (Page précédente / Page suivante aussi) ;
  « Rejouer » rouvre l'écran à neuf. Chaque écran se joue comme en partie ; rien n'est sauvegardé.

## Jouer : écrans et commandes

- **Écrans visés** : navigateur d'ordinateur ou de tablette. La scène remplit la fenêtre sans bande vide :
  l'échelle fait tenir une zone sûre de 1600 × 900, la dimension en trop agrandit la surface autour. Le contenu
  central (ennemis, main, carte d'acte, marchand) reste dans la zone sûre ; la barre globale, le lieu, la zone du
  héros, les piles et les boutons du bas suivent les bords de la fenêtre. Une fenêtre de 1280 × 720 ou plus est
  conseillée. Sous l'échelle 0,73 (fenêtre de 1024 × 768 par exemple), les plus petits textes grandissent pour rester
  lisibles. Le téléphone n'est pas une cible : la scène y devient trop petite pour être lue. Tenu verticalement, il
  affiche « Tournez l'appareil ». Sur ordinateur, une fenêtre haute et étroite garde la scène, réduite.
- **Lieu en fond** : derrière les ennemis, l'illustration du lieu couvre le haut de la table et se fond dans la table
  avant la zone du héros, la main et les piles (jetons `--place-*`). Elle vit (lumière qui respire ou vacille, brume,
  vent, particules propres au lieu) et réagit au combat : un ennemi touché lance une onde depuis lui avec la teinte de
  l'élément, sa mort une onde plus forte qui avive la lumière, une perte de PV du héros fait trembler le lieu et
  décaler son encre vers le rouge. On entre dans le lieu en marchant (travelling avant avec parallaxe) ; à la victoire on
  repart en avançant, à la défaite le lieu pâlit et s'éteint. Animations réduites : l'illustration fixe. Sans WebGL 2 :
  l'illustration fixe, fondue au même endroit.
- **Table de combat** : ennemis en haut, leur intention au-dessus de leur carte, l'armure et les PV dessous. En bas à
  gauche, la zone du héros : une rangée de pastilles rondes (compteur du passif, Auras posées, altérations ; « +N »
  au-delà de 8), la carte du héros, puis trois grands cercles sur la largeur de la carte : PV et armure, qui se
  remplissent par le bas et ne montrent que la valeur actuelle, et un emplacement en pointillé pour une mécanique à
  venir. Survoler la carte du héros (ou la focaliser au
  clavier) la soulève un peu et ouvre son panneau de statistiques, qui se survole : niveau et XP, PV, armure, Force,
  coup double, mana et cartes par tour, Chance (« Chance 3/10 » ; ce qu'elle donne au survol du mot), passif, pouvoirs. Au centre, la main en éventail et, dessous, le mana
  (chiffre à la hauteur des losanges, centré avec eux sur la main) : survoler une carte allume les losanges qu'elle dépenserait, et montre en pointillé ceux qui manquent. À gauche du
  mana, rien d'autre. À droite de la carte du héros, les deux pouvoirs en cartes, l'une sous l'autre : nom, coût en
  losanges, illustration ; utilisée, la carte s'imprime en sombre avec le nombre de tours restants et la crème remonte d'un
  cran par tour ; une carte en pointillé tant que le second n'est pas débloqué ; effet en valeurs du moment et délai
  en infobulle, à droite. Une carte piochée par un coup de chance porte un petit trèfle cyan tant qu'elle est en
  main (« Coup de chance : la meilleure des 3 prochaines cartes » au survol). En bas à droite, la pioche, la défausse
  et les éphémères (ces deux piles montrent leur dernière carte), avec « Fin du tour » au-dessus, de toute leur
  largeur, qui s'allume quand plus rien ne se joue. En haut à gauche, le lieu : son nom, puis une
  pastille et une ligne par effet (trois au plus, un seul au premier acte), et les reliques. Chaque ligne d'effet d'une
  carte commence par une petite icône (l'écu devant l'armure, la lame devant les dégâts). Une carte qui agit sur le
  héros s'anime sur lui.
- **Souris** : clic sur une carte pour la jouer, ou pour viser quand plusieurs ennemis sont possibles ; glisser
  une carte vers le haut la joue aussi. Clic droit ou clic sur la table (n'importe où, même hors de la zone sûre) :
  annuler. Les détails (mots-clés, pastilles, piles, reliques) s'affichent en infobulle au survol.
- **Clavier** : 1 à 9 et 0 choisissent une carte (le focus la suit) ; les flèches passent à la carte voisine, ou à
  la cible voisine quand la carte vise un ennemi, comme Tab (Maj+Tab dans l'autre sens) ; Entrée joue la carte
  choisie ; Échap annule (il ferme d'abord une infobulle ouverte au clavier, ou la visionneuse du deck) ; E finit le
  tour. A utilise le premier pouvoir, Z le second (lus sur la lettre de la touche : les mêmes en AZERTY et en QWERTY) ;
  un pouvoir qui vise un ennemi s'arme comme une carte : flèches ou Tab pour la cible, Entrée pour l'utiliser, Échap
  pour annuler. Une carte focalisée montre les définitions de ses mots-clés dans une bulle posée sur son illustration.
  Un geste donné pendant l'animation d'une carte attend la fin de l'animation, puis s'exécute.
- **Limite de tours** : à partir du tour 30, « Tour N/50 » s'affiche au-dessus du bouton « Fin du tour » et chaque ennemi
  gagne Force 2 par round ; après le tour 50, le combat est perdu (« Le temps est écoulé »).
- **Toucher** (tablette) : un premier appui lève la carte pour la lire, un second la joue ; le pincement zoome.
- **Arbre de compétences** : il s'ouvre par-dessus l'écran courant, hors combat seulement : bouton à trois nœuds de la
  barre globale (sa pastille cyan donne les points à dépenser ; absent à l'écran du combat), « Ouvrir l'arbre » de la
  montée de niveau, l'arbre dessiné de l'accueil, « Arbre » de la fin de run. Une
  colonne par branche (Force, Armure, Chance, Pouvoirs, puis celle du héros), rang 1 en bas ; un jeton rond par nœud :
  plein s'il est acheté, cerclé avec son coût dessous s'il est achetable, estompé s'il est verrouillé. Nom, effet et
  coût en infobulle au survol ou au focus. Un clic achète (ou échange les deux côtés d'une fourche, gratuitement) ;
  « Réinitialiser » rend tous les points après une question en une ligne. Clavier : flèches de nœud en nœud, Entrée
  pour acheter, Échap pour fermer (d'un seul appui, même quand une infobulle ouverte au clavier est affichée). En run, l'achat agit à partir du prochain combat (« Prend effet au prochain
  combat ») ; entre deux runs, quatre pastilles de héros en haut à droite montrent la version de chaque héros. Pendant
  le combat de la run qui se joue, l'arbre se lit seulement ; une partie gardée en plein combat garde l'allocation de ce
  combat et reçoit la nouvelle au suivant. Deux onglets
  ouverts sur le jeu partagent le même profil : chaque écriture repart du profil enregistré, et un achat fait dans l'un
  apparaît dans l'autre.
- **Montée de niveau** : « Niveau N », les points d'arbre gagnés, puis « Ouvrir l'arbre » ou « Continuer » : plus de
  choix d'amélioration. **Fin de run** : les points d'arbre gagnés sous le résultat, puis retour à l'accueil.
- **Accueil** : les quatre héros debout dans la brume autour de l'arbre de compétences, dessiné à l'encre (un nœud
  allumé en cyan par point à dépenser ; un clic l'ouvre). Chaque héros garde sa partie : en cours, il se tient devant,
  l'œil rouge allumé, son acte, son niveau et ses PV au-dessus de la tête, et un clic la continue ; sans partie (jamais
  joué, mort ou vainqueur), il attend en retrait, estompé, l'œil éteint, et un clic en commence une. « Recommencer »
  (flèche à rebours au coin de son état) se maintient 1,2 s pour effacer la partie : le héros s'éteint pendant l'appui
  et repart de zéro. Au coin haut droit, seulement là : Lieux, Kit et FX (icône et nom), puis Paramètres (icône seule)
  qui s'ouvrent dessous. En partie, le bouton maison de la barre globale (hors combat) ramène à l'accueil sans rien
  effacer.

## Documentation

- [docs/REGLES.md](docs/REGLES.md) : règles exactes du moteur et de la run. C'est la référence.
- [docs/DIRECTION_ARTISTIQUE.md](docs/DIRECTION_ARTISTIQUE.md) : palette, typographie, anatomie des cartes, mouvement.
- [docs/CONTENU-GENERE.md](docs/CONTENU-GENERE.md) : catalogue généré par `npm run catalog`. Ne pas le modifier à la main.
- [docs/EQUILIBRAGE.md](docs/EQUILIBRAGE.md) : résultats de simulation et repères d'équilibrage.
- [docs/CONTENU.md](docs/CONTENU.md) : notes de conception du contenu.
- [docs/DECISIONS-OUVERTES.md](docs/DECISIONS-OUVERTES.md) : choix laissés au concepteur, valeur retenue et où la changer.
