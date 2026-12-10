# Direction artistique

Référence : des cartes imprimées façon sérigraphie, posées sur une table sombre. Illustrations à l'encre en
niveaux de gris, un seul accent rouge (un œil, une goutte), titres en capitales grasses, texte minuscule.
L'interface entière reprend ce langage : **la table, les cartes, et presque rien d'autre.**

## 1. Règle d'or : minimalisme

- Aucun panneau, aucune fenêtre décorée, aucun journal de combat, aucun libellé quand une icône et un chiffre suffisent.
- Une information n'apparaît que si elle sert la décision du moment. Le reste passe en infobulle au survol.
- Les chiffres priment : PV, armure, mana, dégâts prévus. Grands, nets, sans unité.
- Les textes d'effet tiennent en une à deux lignes très courtes (« 6 dégâts », « 3×2 dégâts », « 5 armure »),
  trois au plus (une carte Éphémère qui fait deux choses).
- Les mots-clés sont soulignés en pointillé ; leur définition s'affiche au survol. Au clavier, quand une carte
  a le focus, les définitions de ses mots-clés s'affichent dans une bulle posée au-dessus de son texte, sur son
  illustration : elle ne couvre jamais ce qui est au-dessus de la carte (ennemis et leurs jauges, barre d'XP).
- Une infobulle ne couvre jamais une information de décision : l'intention d'un ennemi a sa propre bulle,
  posée au-dessus de la pastille (nom de l'ennemi, coup, détail) ; survoler le portrait n'ouvre rien.
- Les infobulles suivent l'échelle de la scène sur un grand écran, sans descendre sous leur taille de base.
- Mouvement des infobulles : simple et fluide. Une seule bulle à l'écran : elle paraît en montant de 4 px depuis son
  ancre avec un fondu bref (170 ms) et repart de même (220 ms). Si on survole une autre info pendant qu'elle est
  encore là ou qu'elle part, elle ne se ferme pas : elle glisse jusqu'à la nouvelle info en prenant sa taille
  (280 ms), et son texte passe de l'ancien au nouveau en fondu enchaîné ; juste après une bulle, la suivante s'ouvre
  sans délai de survol. Animations réduites : elle paraît, saute et part sans mouvement.

## 2. Palette

Toutes les valeurs sont dans `src/ui/styles/tokens.css`. Ne jamais écrire une couleur ailleurs.

| Rôle | Jeton | Usage |
|---|---|---|
| Table | `--c-table` | fond de jeu, grain et vignettage |
| Crème | `--c-creme` | cartes Attaque, boutons clairs |
| Anthracite | `--c-sombre` | cartes Défense, dos de carte |
| Corail | `--c-rouge` | cartes Compétence, danger |
| Cyan | `--c-cyan` | cartes Aura, héros, cartes légendaires, soins, Chance (trèfle), points d'arbre |
| Encre | `--c-encre` | aplats d'illustration, texte sur cyan |
| Accent | `--c-accent` | l'œil rouge : un seul point focal par élément |

Les couleurs d'éléments (`--c-feu`, `--c-glace`, `--c-foudre`, `--c-poison`) ne servent qu'aux effets
visuels et aux petits glyphes, jamais aux fonds de cartes.

## 3. Typographie

Une seule famille : **Rubik** (variable). Titres en capitales, graisse 800, interlettrage serré (−0,01 em).
Grands titres (nom des ennemis et héros sur leur portrait, tampons) en graisse 900, avec un léger filtre
de rugosité pour l'effet tampon. Texte d'effet en 13 px, graisse 420.

**Écran titre (10/12)**, au lancement seulement, avant l'accueil (`src/ui/screens/title/SplashScreen.tsx`), sur le
même décor que l'accueil (la route, choisie par le concepteur pour la cohérence ; un premier essai sur la citadelle a
été écarté) : il reste en place d'un écran à l'autre. Le décor vit en boucle : herbes au vent, pluie, brume qui coule,
lanterne, orage du menu, et une dérive lente de la caméra (×1,6, cadence ×2, aussi sur l'accueil). Le logo en grand
(60 % de la largeur, 1040 px au plus, son milieu à 40 % de la hauteur), puis « Continuer » au style de « Fin du tour »
(papier crème tamponné, coins de carte). Arrivée : on sort de la brume épaisse en marchant pendant que le décor
s'avance ; le logo émerge du flou (0,7 s puis 1,5 s), un éclair le salue quand il se pose, le bouton paraît (2,1 s).
Entrée ou Espace continuent aussi. Sortie : le bouton s'efface, on fait quelques pas dans le voile de brume et le logo
monte se réduire exactement à sa place sur l'accueil (0,9 s), où celui de l'accueil le relaie. Jetons `--splash-*`.

**Arrivée de l'accueil (10/12)** : chaque élément sort de la brume (il monte un peu, son flou se dissipe), l'un après
l'autre : la nappe du sol, l'arbre, les deux héros les plus proches de lui, puis les deux des bords, l'état au-dessus
d'un héros en cours de partie, enfin les boutons du coin (`HOME_ENTRY`, homeLook.ts, en durées de `--t-slow`).

L'accueil montre le logo du concepteur (`src/ui/assets/ashenvale-logo.webp`) en haut, détouré par un filtre SVG qui
rend son fond noir transparent, à 36 % de la largeur de la surface, 660 px au plus (jetons `--title-logo-*`). Dessous,
au sol et dans la brume, l'arbre de compétences dessiné à l'encre (silhouette comme celles des décors, nœuds ronds au
bout des rameaux, cyan quand un point attend) et les héros debout autour de lui : leur portrait détouré (sans brume,
trame ni éclats), le bas du buste perdu dans une nappe claire. En cours de partie : devant, l'œil rouge allumé, une
légère respiration, l'état au-dessus de la tête au style des infobulles (acte, étoile et niveau, jauge de PV). Sans
partie : en retrait, plus petit, gris et estompé, l'œil éteint ; il s'éveille au survol (l'œil se rallume). Jetons
`--home-*`.

## 4. Anatomie d'une carte

Proportion 63 × 88. Coins arrondis 7 px. Bord extérieur fin et sombre (l'épaisseur du carton).

```
┌──────────────────────────┐
│ ÉPÉE EMBRASÉE            │  titre, capitales, aligné à gauche
│ ◇◇                       │  coût : losanges rouges au trait (pleins si payables)
│ ┌──────────────────────┐ │
│ │                      │ │  illustration à l'encre dans un cadre au trait fin
│ │      (encre + œil)   │ │
│ │                      │ │
│ └──────────────────────┘ │
│ 9 dégâts                 │  texte d'effet, 1 à 2 lignes
│ Brûlure 2 par coup       │
└──────────────────────────┘
```

- Couleur de fond selon le type : Attaque crème, Défense anthracite, Compétence corail, Aura cyan.
  Le type et la rareté s'écrivent seulement en infobulle, au survol du titre (« Attaque · rare », « Aura · rare »). Le
  type de carte `pouvoir` s'affiche « Aura » partout : « pouvoir » désigne les pouvoirs du héros (§7).
- Coup de chance (carte piochée en plus, 4e carte proposée, bonne affaire) : un trèfle à l'encre sur une pastille cyan,
  dans le coin haut gauche de l'illustration (le côté qui reste visible dans l'éventail de la main), et un bref éclat
  cyan quand la carte apparaît (`CardView`, prop `lucky`, jetons `--lucky-*`) ; en animations réduites, le trèfle seul,
  fixe. Au survol, le trèfle dit ce que le coup de chance a donné (`luckyTip`, `LUCKY_TIPS` de `labels.ts`) : « Coup de
  chance : la meilleure des 3 prochaines cartes » en main, « Coup de chance : une 4e carte au choix » à la récompense,
  « Coup de chance : bonne affaire, prix −50 % » au marchand ; le nom accessible de la carte le dit aussi.
  Au marchand, un prix réduit (la bonne affaire, ou tous les prix avec le nœud Marchandage) s'écrit en ton `up`
  (corail clair sur la table) ; sur une carte de choix d'événement, la probabilité changée par la Chance, avec un
  petit trèfle.
- Chaque ligne d'effet commence par une petite icône d'effet (§10) : l'écu devant l'armure gagnée, la lame devant
  les dégâts. Une ligne d'un mot-clé seul (Éphémère, Injouable) n'en a pas.
- Rare : un liseré de trame (points de la couleur des losanges) autour du cadre d'illustration.
- Légendaire : fond cyan avec trame de points, quel que soit le type, et une fine bordure d'accent.
  Le cadre d'illustration garde la couleur de son type : le type se lit encore d'un coup d'œil.
- Carte forgée : un « + » après le titre et un filet rouge sous le titre.
- Carte transformée : le suffixe de transformation dans le titre et un glyphe d'élément en haut à droite.
- Grain de papier et mouchetures discrètes sur toute la carte.
- Dos de carte : anthracite, cadre au trait, l'œil du logo au centre (amande rouge à pointes, pupille en losange
  vertical, cinq rayons crème en éventail au-dessus).
- L'œil du logo est le motif récurrent de l'interface (`src/ui/art/BrandEye.tsx`, jetons `--brand-eye-*`) : position
  courante sur la carte d'acte, dos de carte, icône d'onglet (`public/favicon.svg`). Les illustrations gardent leurs
  propres yeux.

## 5. Illustrations

SVG dessinés à la main dans `src/ui/art`, viewBox 0 0 200 200, sans texte.
- Silhouettes en aplats d'encre (`--art-ink`), volumes en lavis de gris (`--art-mid`, `--art-light`, `--art-pale`),
  brume froide en fond (`--art-wash`), un seul accent (`--art-accent`), quelques rehauts (`--art-hi`).
- Bords irréguliers par le filtre `ink-rough`, lavis par `ink-wash`, grain par `ink-grain`, trames par `halftone`.
- Composition centrée, sujet lisible en vignette de 60 px, avec des éclats, fumées ou étincelles autour.
- Les héros et ennemis ont toujours un **œil rouge** (ou deux) comme point focal.
- Symboles de la Chance : le **trèfle** (`trefle`, quatre feuilles en cœur en croix, comme le glyphe de la Chance, une
  goutte de rosée en accent ; carte Bonne pioche, relique As de trèfle) et le **dé** (`de`, cube en perspective au
  dessus éclairé, le 1 du dessus en accent comme sur les dés anciens ; carte Coup de dés, relique Dé pipé).

## 6. Portraits (héros et ennemis)

Grandes cartes affiche, comme la carte cyan de référence : fond de la palette du personnage avec trame de points,
nom géant en capitales graisse 900 en bas de la carte (depuis le 10/12 : le visage reste dégagé), sur deux lignes au plus, à toutes les tailles de portrait (la taille du nom se
calcule pour tenir sur deux lignes, coupé au mot ou à la césure ; un liseré de la couleur du fond détache les lettres
du dessin), illustration de la créature qui déborde légèrement du cadre, œil rouge. Autour, uniquement : la jauge
d'armure (fine, toujours là, éteinte à 0) collée au-dessus de la jauge de PV, les altérations en pastilles rondes
(§10), et pour l'ennemi son intention au-dessus (icône + chiffre). Chez l'ennemi, les jauges et les pastilles sont
sous la carte ; chez le héros, en combat, les pastilles sont au-dessus et les cercles de vie dessous (§7). Les
pastilles d'altérations d'un ennemi ont la grande taille de celles du héros (demande du 10/12/2026).

Rang d'un ennemi, lu dans le contour de sa carte (10/12) : commun et invocation, le filet seul ; élite, un filet épais
doublé d'un filet fin et un losange à chaque coin ; boss, le même cadre double, une étoile à cœur rouge à chaque coin, le
sceau de l'œil rouge de la marque à cheval sur le haut du cadre et un anneau rouge autour de la carte. Sur la carte d'un
boss, un reflet blanc couché sur la diagonale de la carte la balaie du coin bas gauche au coin haut droit (traversée
d'environ 3,6 s puis 0,6 s de repos, boucle de 4,2 s ; cœur blanc plein, renforcé le 10/12 car la première version, à 45 % et
toutes les 14 s, ne se voyait pas), fondu en
incrustation (overlay) : il avive le crème et laisse l'encre noire, l'image reste celle du visuel, nette. Essayés puis
écartés le même jour : le moteur des décors (sa brume et son grain voilaient la carte) et une distorsion de l'image
(elle dégradait la netteté).

## 7. Table et mise en scène

- Fond anthracite avec grain, vignettage, et une teinte d'ambiance très légère selon le lieu (forêt verdâtre,
  volcan braise, caverne glacée, cimetière violacé, bibliothèque sépia).
- Lieu en fond (src/ui/backdrop) : chaque lieu a son illustration, de toute la largeur de la surface, qui s'arrête au
  niveau des ennemis et se fond dans la table avant la zone du héros, la main et les piles. Style de référence : la
  Forêt ancienne fournie par le concepteur. Les sept autres ont été générées (Figma, fichier « Ashenvale · Lieux »,
  modèle gpt-image) avec la même consigne de style : affiche linogravure ou sérigraphie usée ; trois plans (premier
  plan en silhouettes noires plates, plan moyen en gris chaud texturé de rayures diagonales et de grain, fond sombre
  brumeux) ; formes simples, peu de détail, ni contour, ni trame de points, ni couleur ; éléments seulement sur les
  bords, centre et tiers bas presque noirs et vides. La couleur vient du rendu, jamais de l'image : halo de la source
  de lumière (lune crème, fenêtre et bougies or, cratère braise, faille glacée, lune verdâtre du marais), particules
  (lucioles, poussière, neige, braises, spores, feux follets, cendre), teinte de l'élément d'un coup.
- Ennemis en haut, debout en légère perspective, centrés dans la zone sûre. Main en éventail en bas, inclinée en 3D,
  centrée, qui suit le bas de la surface.
- Zone du héros au coin bas gauche de la surface (carte 12 % plus grande qu'au départ, jauges et pastilles aussi),
  de haut en bas : rangée de pastilles rondes, carte du héros, trois cercles de vie (demande du 10/12/2026 : PV,
  armure, puis un emplacement en pointillé pour une mécanique à venir ; à eux trois, écarts compris, la largeur de la
  carte). Un cercle se remplit par le bas de la couleur de sa jauge (PV corail, armure brume ; même échelle que les
  anciennes barres : les PV max), bord haut en trame de points, et ne montre que la valeur actuelle, cernée d'encre,
  sous une petite icône (le crâne si l'aperçu tue). La rangée
  montre, dans cet ordre, le compteur du passif (Élan « 1/3 »), les Auras posées pendant le combat (une pastille
  par Aura, au double liseré, les copies en valeur), puis chaque altération (Rage, Force, Épines, Saignement…, et
  Fantôme, Réserve, Écho posés par les pouvoirs ; l'Écho, d'un seul cumul, sans chiffre).
  Elle part du bord gauche de la carte et peut la dépasser à droite, sur la table vide, jusqu'à 8 pastilles ; au-delà,
  une pastille « +N » regroupe les altérations en trop (leur détail en infobulle) : la rangée n'atteint jamais la main.
  Chaque élément a sa place réservée : gagner de l'armure ou une altération ne déplace ni ne rétrécit rien.
- Survoler ou focaliser la carte du héros la soulève un peu (le geste d'une carte de la main, en bien plus léger :
  montée, légère rotation, échelle) et ouvre, au-dessus d'elle et sur les jauges qu'il reprend, le panneau de
  statistiques (`HeroStatsPanel`) : nom, niveau et jauge d'XP, PV (cœur corail), armure, Force, coup double, mana et
  cartes par tour, Chance (« Chance 3/10 »), passif, puis une ligne par pouvoir (glyphe, nom, état en combat « Prêt »
  ou « Dans 2 tours », coût et délai en petit ; l'emplacement encore verrouillé en ligne éteinte, « Se débloque dans
  l'arbre (Éveil) »). Le panneau se survole : il reste ouvert tant que le pointeur est sur la carte ou sur lui. Le nom
  « Chance », souligné en pointillé, ouvre à droite du panneau une bulle avec ce qu'elle donne, valeurs calculées
  (« Début de tour : 12 % de piocher en plus la meilleure des 3 prochaines cartes », « Butin : 12 % d'une 4e carte ou
  d'une bonne affaire, raretés relevées, paris +6 % » ; à 0, « Aucun coup de chance. ») ; rien de ce détail tant
  qu'on ne survole pas le mot. L'XP n'est plus sur la table, seulement dans ce panneau.
  Même panneau au survol du mini portrait du HUD de run (carte, événement, repos, trésor), où restent la jauge de PV
  (celle du combat) et l'or.
- Piles au coin bas droit, de gauche à droite : pioche (dos de carte), défausse et éphémères, face visible (la
  dernière carte arrivée en petit), chacune avec son chiffre ; une pile vide garde sa place, en pointillé. Le bouton
  de fin de tour, une pastille crème « FIN DU TOUR » en capitales précédée d'un sablier, est au-dessus d'elles, de
  toute leur largeur (`PILES_W`). Quand plus rien ne se joue (aucune carte jouable, gratuites comprises, aucun pouvoir
  prêt), il s'allume : liseré et halo d'accent, une lueur fixe qui ne clignote pas. À partir du tour 30 seulement,
  « TOUR 31/50 » en petites capitales corail au-dessus du bouton, à droite (limite de tours).
- Mana centré sous la main : un grand chiffre et un losange rouge par point (cinq par rangée au plus). Survoler ou
  choisir une carte allume en crème les losanges qu'elle dépenserait (coût effectif, modificateurs compris) ; si le
  mana manque, les losanges manquants s'ajoutent au trait pointillé corail. Un losange ajouté ne déplace rien.
- Aperçu des effets sur les jauges (`forecast.ts`) : la carte survolée, glissée ou choisie (ou le pouvoir survolé ou
  armé) est jouée à blanc par le moteur ; ce qu'elle changera à coup sûr s'annonce sur les jauges d'armure et de PV du
  héros et des ennemis. Gain : le bout de barre à venir en hachures de sa couleur (armure en brume, soin en cyan) qui
  battent ; perte : le bout qui partira bat entre plein et vide ; le chiffre montre la valeur à venir, teinté (gain de
  sa couleur, perte corail clair). Coup mortel : le cœur de la jauge devient un crâne et un crâne rouge bat sur
  l'illustration de l'ennemi. Altérations (pastilles au-dessus du héros et sous les ennemis) : une altération à venir s'ajoute
  au bout de la rangée (sans déplacer les autres) et bat avec un halo de son ton ; une qui partira (Rage consumée)
  bat, éteinte en gris ; une valeur qui change montre déjà la valeur à venir, qui bat. Une carte qui vise un ennemi parmi plusieurs n'annonce ses dégâts qu'une fois l'ennemi
  visé. Jamais de coup double, ni de pari, ni de cible au hasard : seul le certain s'affiche. Rien si la carte ne se
  joue pas (mana, tour ennemi) ni pendant une animation ; animations réduites : segment fixe.
- Pouvoirs du héros : deux cartes l'une sous l'autre à droite de la carte du héros ; à elles deux, écart compris,
  elles ont sa hauteur (`POWERS` et `powerSlots` dans layout.ts ; bouton `PowerButton`, §10). Emplacement 1 en haut
  (touche A), emplacement 2 en bas (touche Z), lus sur la lettre : les mêmes en AZERTY et en QWERTY. Un clic ou la touche l'utilise ; un pouvoir qui vise un ennemi
  parmi plusieurs s'arme comme une carte à cibler (trait d'encre depuis le haut du bouton, seuls les ennemis où il
  sert sont en évidence, Entrée ou un clic sur l'ennemi, Échap annule). Survol ou focus : infobulle à droite de la
  carte (nom, effet avec les valeurs du moment, « Délai 3 tours · touche A », motif d'un blocage) et aperçu du mana
  sur le compteur, comme une carte. Rien d'autre à l'écran : la Chance, les délais et les textes complets sont au survol.
- Lieu : au coin haut gauche de la surface, deux sections titrées pour ne pas confondre ce que fait le lieu et ce
  que font les reliques. Titre « Lieu » (petites capitales espacées, encre douce, suivi d'un filet ; centré sur la
  hauteur des boutons de la barre globale), le nom du lieu en capitales, puis une pastille d'effet et une ligne
  courte par effet actif (`describePlace` avec l'acte du combat : l'acte N montre les N premiers, 3 au plus) ; puis
  titre « Reliques » et les reliques en petites icônes rondes. Une section sans contenu n'est pas affichée. La pastille prend la
  couleur de son altération ou de son élément, sinon le ton de l'effet (favorable cyan, mixte crème, hostile
  corail), jamais celui du lieu entier. Quand un effet se déclenche (source `place:<id>:<rang>`), son rond pulse seul
  (rien en animations réduites).
- Rencontres hors combat (événement, marchand, trésor, repos), un même cadre (`EncounterScene`) : un décor en fond,
  à la place et avec le rendu d'un lieu de combat (il entre en marchant, et on repart en avançant dedans, comme après
  une victoire) ; la nature de la rencontre au coin haut gauche (« Événement », « Marchand », « Trésor », « Repos »,
  capitales espacées suivies d'un filet, à la place du titre « Lieu » du combat). Le reste est une colonne centrée sur
  la hauteur de la zone sûre :
  - un personnage (marchand, colporteur, lanterne, miroir, trône) : son nom tamponné en petit (titre tamponné, taille
    `sm`) en haut au centre, sur la ligne des boutons et du titre de page ; sa carte ronde (la face imprimée des
    cartes carrées en disque, crème, l'illustration dans un cadre rond au filet d'encre, lueur corail derrière) ; sous
    elle, une petite bulle de papier crème, sa pointe vers lui, la réplique entre guillemets et centrée ;
  - un lieu ou un objet (repos, trésor, fontaine, statue...) : ni carte ni bulle ; son nom tamponné comme « ACTE I »
    sur la carte d'acte (taille `md`), puis sa phrase en italique claire, centrée ;
  - dessous, les choix, sur une ou deux rangées. La phrase et la bulle réservent deux lignes : la réplique du résultat
    les remplace sans déplacer les choix. Décors générés avec la recette des lieux (fichier Figma
  « Ashenvale · Lieux ») : campement du marchand, crypte au trésor, campement du repos, chapelle en ruine, place de
  village, route des landes ; certains événements reprennent un lieu de combat (marais, bibliothèque, ruines, volcan).
  Le choix du décor de chaque événement est dans `encounter.ts`.
  - Événement : un seul dilemme, deux cartes face cachée (largeur des cartes de la victoire). Leur verso est le dos
    des cartes (anthracite en dégradé, double filet gris) : à gauche le choix (verbe, illustration de la décision,
    lignes « Gain », « Prix », « Risque » et probabilité à droite), à droite « Partir » (l'œil de la marque), qui
    repart aussitôt. Accepter retourne la carte en 3D (elle se soulève à mi-course) : son recto crème écrit ce qui est
    tombé (« Gagné », « Perdu », « Suite »), un cachet « Réussi » (cyan) ou « Raté » (corail) sur fond d'encre pour
    un pari ; « Partir » s'en va et la relique gagnée (carte carrée) ou la carte gagnée ou forgée au hasard (telle
    qu'elle entre dans le deck) arrive à sa place, un niveau gagné se tamponne près de « Continuer » (« Combattre »
    quand un combat suit), et la bulle (ou la phrase) donne la réplique.
  - Marchand : première rangée, les cartes à vendre ; seconde, la relique (carte carrée) et le retrait d'une carte ;
    chaque prix dessous ; « Partir » au coin bas droit ; l'or dans le HUD de la run.
  - Trésor : une carte carrée face cachée, le coffre à l'encre dans une fenêtre crème sur le dos des cartes ; un
    clic la retourne sur la relique (carte carrée), gagnée aussitôt, puis « Continuer » ramène à la carte. Coffre
    vide : sa phrase et « Partir ».
  - Repos : « Repos » (+N PV, ramène à la carte) et « Forge » (sélection d'une carte).
- Une seule action quand il n'y a plus rien à voir : un niveau gagné
  se tamponne sur la récompense (à droite de la barre d'XP, avec l'accès à l'arbre) ou sur l'événement, sans écran
  de niveau à passer ; un retrait ou une forge ouverts par un événement mènent droit à la carte, sa réplique écrite à
  côté du titre de la sélection (retour à l'événement seulement s'il reste un cachet, une relique ou une carte à voir).
- Barre globale au coin haut droit, à la même marge que le lieu : son, animations, vitesse, arbre (hors combat
  seulement, §12), deck, abandon, sans espace vide au-dessus des boutons.

## 8. Mouvement

- Lieu en fond : il respire (caméra qui dérive très lentement, premier plan plus mobile que le fond), le feuillage et
  les étoffes des bords ondulent, la brume glisse. Ennemi touché : onde depuis lui, rafale, teinte de l'élément (la
  foudre fait un éclair). Mort : onde forte qui écarte la brume, lumière avivée, particules qui s'envolent. Héros qui
  perd des PV : tremblement bref, encre décalée (rouge et cyan, comme un repérage qui glisse), teinte rouge depuis son
  coin. Arrivée : on entre en marchant, face au lieu et centré sur l'écran (aucune dérive de côté), le noir et la brume
  se lèvent. Départ : victoire, on avance
  dans le lieu qui s'assombrit ; défaite, il s'affaisse, pâlit, rougit et s'éteint. La Citadelle a son orage.
- Survol d'une carte : elle se soulève, se redresse et s'incline vers le curseur ; ombre portée qui s'allonge.
- Pioche : les cartes glissent depuis la pioche. Défausse et éphémères : elles s'y posent droites, à la taille de la
  pile, et en deviennent la carte du dessus.
- Carte jouée : elle part vers sa cible, puis l'impact (secousse de la cible, chiffre de dégâts qui saute), puis elle
  se pose sur sa pile. Une carte qui agit sur le héros (armure, altération sur soi, pioche, mana, soin) ne passe plus
  par lui (10/12) : elle file droit sur sa défausse ou ses éphémères, et son effet se joue sur la carte du héros ; une
  Aura, sans pile, s'installe encore sur lui. Une carte sur tous les ennemis vise le milieu de leur ligne ; une carte
  mixte (attaque et armure) file vers sa cible, et sa part sur le héros s'anime sur lui (aim.ts).
- Gains sur la carte d'un combattant, héros ou ennemi (10/12) : armure, deux bandes blanches filent très vite du bas
  vers le haut (0,19 s chacune) ; Rage, les mêmes en rouge (l'icône de l'altération monte toujours) ; soin, un fond
  rouge uni apparaît puis s'efface (0,75 s, le chiffre vert monte toujours). Animations réduites : pas de bande, la
  carte se teinte brièvement. Ils remplacent l'éclat d'armure et le halo de soin. XP : des étincelles sur la carte du
  héros.
- Pouvoir utilisé : sa carte s'allume, un anneau crème s'ouvre autour d'elle, puis une traînée file de la carte vers
  ce qu'elle touche, selon la règle des cartes (aim.ts : sa cible, ou le héros pour un effet sur lui), avant ses effets
  (coups, altérations, carte reprise qui revient de la défausse), et l'encre la recouvre. Délai écoulé : la carte
  repasse de l'encre à la crème (l'encre se retire vers le haut), rebondit, un reflet blanc la traverse et un anneau
  cyan bref s'ouvre ; le son de recharge accompagne le tout (souffle qui monte, petit choc mat, deux tintements).
  Refus (pas prêt, mana, aucun effet) : la carte tremble et un mot court en corail monte d'elle (« PAS PRÊT », « AUCUN EFFET »), annoncé aussi aux lecteurs d'écran ; le mana pulse s'il manque.
- Coup de chance : la carte piochée en plus arrive avec son trèfle et un bref éclat cyan (§4) ; un tintement.
- Éléments : feu (braises, traînée orange), glace (éclats, givre), foudre (arc zigzag blanc), poison (fumée verte).
- Effets courts (0,2 à 0,65 s ; seul le tampon VICTOIRE ou DÉFAITE dure 0,8 s, jetons `--fx-*` et `--combat-*`),
  jamais bloquants : un geste donné pendant l'animation d'une carte (chiffre, A, Z, Entrée, E, clic) attend la fin de
  l'animation puis s'exécute ; pendant le tour ennemi, il est ignoré.
- Option « animations réduites » qui coupe secousses et particules. La préférence du système l'impose aussi :
  le réglage du jeu et celle-ci donnent une seule valeur, partagée par toute l'interface. Pour les pouvoirs : ni
  secousse, ni traînée, ni éclat de retour ; le bouton clignote à l'usage, le mot d'un refus reste (en fondu), le
  trèfle d'un coup de chance est fixe, le rond d'un effet de lieu ne pulse pas.

## 9. Scène

- La scène remplit toute la fenêtre, sans bande vide, de 4:3 à 21:9 et au-delà. L'échelle fait tenir une boîte de
  1600 × 900 ; la dimension en trop (fenêtre plus large ou plus haute que 16:9) agrandit la surface autour d'elle.
- Zone sûre : cette boîte de 1600 × 900, au centre de la surface (`SafeArea`, `useStageSize().safe`). Le contenu
  central de chaque écran y reste : carte d'acte, table de combat, cartes du marchand. Rien n'y est jamais coupé.
- Ancrage : les éléments du haut collent au bord haut de la surface, ceux du bas au bord bas, ceux des côtés aux
  bords latéraux, avec les mêmes marges sur tous les écrans (`--hud-top`, `--hud-side`, `--hud-bottom`). Barre
  globale au coin haut droit ; lieu du combat, titre d'acte et retour au coin haut gauche ; HUD de run au coin bas
  gauche ; « Partir » au coin bas droit. La barre globale et le lieu du combat sont donc toujours alignés.
- Voiles et visionneuses (deck, piles, tampon de fin) couvrent toute la surface, pas seulement la zone sûre.

## 10. Icônes d'effet, pastilles et jauges

Trois primitives partagées par tous les écrans (`src/ui/components`), jetons `--effect-badge-*` et `--gauge-*`, et le
bouton de pouvoir du héros (jetons `--power-*`). Planche de contrôle : `?kit`.

### Icônes d'effet

- Chaque ligne d'effet d'un texte généré (cartes, pouvoirs, passifs, reliques, améliorations, lieux, coups ennemis)
  commence par une icône choisie par l'effet principal de la ligne. Le moteur l'écrit (partie
  `{ t: '', tone: 'icon', icon }`, union `EffectGlyph` de `src/game/types.ts`), l'interface la dessine
  (`<Icon name="effect-…" />`). Une ligne de déclencheur prend l'icône de son premier effet (« Début de tour :
  3 armure » : l'écu).
- Sans icône : une ligne faite d'un seul mot-clé (Éphémère, Injouable : des propriétés de la carte, pas des effets)
  et le texte libre d'une carte. Elles gardent la colonne d'icône vide pour s'aligner sur le texte des autres lignes.
- Une même chose garde un seul dessin : l'altération a son icône de statut, les dégâts la lame des intentions,
  l'armure leur écu, l'invocation la leur, le soin le cœur, le mana le losange, l'XP l'étoile, les éléments leurs
  glyphes, le coup double les deux épées croisées. Quatre dessins propres : l'écu fendu, le cœur fêlé, la carte au
  « + » et la rosace des quatre éléments. Une altération posée par un pouvoir garde le dessin de ce pouvoir : la dague
  doublée de son contour décalé (Fantôme, Lame fantôme), le losange de mana dans un anneau (Réserve, Canalisation),
  l'orbe et ses deux ondes (Écho).

| Glyphe | Ligne |
|---|---|
| `degats` | dégâts, bonus de dégâts, « +N par allié » |
| `brise-armure` | « +N si la cible a de l'armure » (écu fendu) |
| `armure` | armure gagnée |
| `soin` | soin, vol de vie, soins augmentés |
| `perte-pv` | perte de PV directe (cœur fêlé) |
| `pioche` | cartes piochées |
| `mana` | mana gagné ou perdu, coût modifié |
| `xp` | expérience, XP augmentée |
| `carte` | carte ajoutée en main ou en défausse (carte au « + ») |
| `invocation` | ennemi invoqué |
| `elementaire` | bonus élémentaire, même bonus aux quatre éléments (rosace) |
| `feu`, `glace`, `foudre`, `arcane` | bonus de dégâts d'un élément (poison : l'icône Poison ; physique : la lame) |
| `coup-double` | chance de coup double |
| `chance` | Chance, pari (trèfle à quatre feuilles en cœur, cyan de nature) |
| une altération (`force`, `rage`, `marque`…) | altération posée ou renforcée (« +1 cumul de Poison ») |

### Pastille d'effet (`EffectBadge`)

- Un rond façon jeton sérigraphié : aplat d'encre, liseré, icône et trame de points de la couleur du ton. La valeur
  (cumuls « 3 » ou compteur « 1/3 ») suit le rond, centrée sous lui, et ne mord que sur le bas du liseré (jeton
  `--effect-badge-bite`) : l'icône reste entièrement visible. Elle compte dans l'encombrement de la pastille, deux
  pastilles voisines ne se chevauchent jamais. Sous la carte du héros, les pastilles sont grandes (`lg`).
- Tons : neutre (crème), bénéfique (cyan), nuisible (corail), puis feu, glace, foudre et poison. Une altération prend
  le ton de sa nature (`STATUS_TONES` : Force, Rage, Esquive, Épines, Fantôme, Réserve, Écho bénéfiques ; Marque,
  Saignement, Entrave nuisibles ; Brûlure, Gel, Poison à la couleur de leur élément), le même chez le héros et chez
  les ennemis. Une altération d'un seul cumul (Écho) ne montre pas de chiffre.
- Tailles `sm`, `md`, `lg` (20, 26 et 34 px). Nom et définition en infobulle ; le rond prend le focus clavier
  quand on le demande.
- Sceau : une Aura posée, qui dure tout le combat, a un double liseré (un second anneau du ton, détaché par un filet
  d'encre, jeton `--effect-badge-seal-gap`) ; une altération, qui passe, n'en a pas.
- « +N » : dans une rangée bornée (`StatusRow`, `max`), la dernière place devient un rond d'encre au liseré gris qui
  compte les altérations sans place ; leur nom, leurs cumuls et leur définition sont dans son infobulle.
- Le rond seul (`EffectDisc`, décoratif, n'importe quelle icône) sert aux éléments qui portent déjà leur nom : jeton
  d'un nœud de l'arbre (taille `xl`, 48 px, §12), glyphe d'un pouvoir au choix du héros, marque de l'arbre sur une
  carte du deck. Variante pleine (`fill`) : le rond prend l'aplat du ton et l'icône l'encre (nœud acheté). Ton
  anthracite (`sombre`) : liseré et icône brume sur l'encre, aplat anthracite et icône crème quand il est plein.
- Usages : altérations du héros et des ennemis, compteur du passif du héros (Élan : une pastille Rage « 1/3 »),
  Auras posées (sous le héros, après le passif ; elles flashent quand elles se déclenchent), effets du lieu en haut à
  gauche (une pastille par effet, suivie de son texte ; elle pulse quand son effet se déclenche).

### Bouton de pouvoir (`PowerButton`)

- Une carte imprimée, comme celles de la main (papier crème, grain, mouchetures), à la proportion des cartes : son
  nom en capitales en haut, son coût en losanges rouges dessous (pleins si payable, au trait sinon, rien pour un
  pouvoir gratuit), et son illustration dans le cadre, au ton du héros (`pouvoir-<id>`, dans src/ui/art/objects/
  pouvoirs.tsx ; elle reprend l'idée du glyphe `power-<id>` des infobulles et du panneau : la goutte de sang qui bout
  sur les flammes et sa petite sœur au trait, l'écu lancé entre traits de vitesse et éclat d'impact, la dague et son
  double spectral, trois gouttes de poison reliées par des veines, la flèche qui revient au carquois en grand arc, le
  réticule sur le crâne barré d'une entaille de sang, l'orbe et ses ondes, le losange de mana dans son anneau). Survol :
  elle se soulève un peu.
- Bloqué (mana insuffisant, aucune prise sur la table) : éteinte comme une carte injouable ; le motif est dans
  l'infobulle.
- Utilisé : l'encre recouvre la carte d'un coup, du haut vers le bas (la même carte imprimée en sombre, nom gris,
  illustration au ton sombre passée en gris, sans coût) et le grand chiffre crème dit les tours restants, détaché par
  une ombre d'encre. À chaque tour, un lavis crème remonte d'un cran dans le cadre, sur l'illustration éteinte, bord
  haut en trame de points ; une
  graduation par tour du délai sur les deux bords du cadre. Au retour, l'encre se retire vers le haut, la carte
  rebondit, un reflet blanc la traverse et un anneau cyan bref s'ouvre (rien de cela en animations réduites, où les
  crans changent sans mouvement).
- Ciblage depuis cette carte : liseré blanc, comme une carte choisie, et le trait d'encre part de son haut.
- Emplacement verrouillé : une carte en pointillé, vide ; infobulle « Se débloque dans l'arbre (Éveil) ».

### Jauge (`Gauge`)

- Barre horizontale à place fixe : ni sa position ni sa largeur ne changent avec la valeur. Le chiffre (« 70/80 »)
  a une largeur réservée, en chiffres tabulaires (celle de « max/max ») ; une jauge vide (armure à 0) garde sa
  place, éteinte.
- Tons : PV (corail, comme le cœur, pour le héros comme pour les ennemis), armure (brume), XP (cyan). Le cyan reste
  au soin et à l'expérience. Tailles `sm`, `md`, `lg`.
  Une icône facultative se pose devant la barre. PV et armure : le chiffre à droite de la barre (demande du
  10/12/2026) ; XP : le chiffre devant la barre.
- La perte laisse une traîne claire qui rattrape la barre ; l'XP se remplit lentement, sans traîne.
- Héros, en combat : plus de jauges, des cercles de vie sous la carte (voir la zone du héros). Le HUD de la run, hors
  combat, garde sa jauge de PV.

### Boutons (`Button`)

- Un bouton à texte (ou texte et icône) a la hauteur des boutons ronds à icône (demande du 10/12/2026) : `sm` = 36 px
  (`--hud-button`, barre globale, croix de l'arbre), `md` = 40 px (`--hud-round`, boutons ronds des coins) ; `lg`
  (54 px) reste aux grandes actions (Fin du tour, Acte suivant, fin de run). Texte en `--fs-sm` en `sm` et `md`,
  icône à 45 % de la hauteur, dans un bouton à texte comme dans un bouton rond.
- « Fin du tour » prend le style des cartes (demande du 10/12/2026) : coins de carte (`--r-card`), papier crème au
  liseré d'encre fin, mouchetures et grain d'encre, papier et lettres passés au filtre tampon (`ui-stamp`) pour des
  bords un peu rongés.
- Un bouton rond à côté d'un bouton à texte est le même composant, sans texte (la croix de l'arbre à côté de
  « Réinitialiser »).

## 11. Carte d'acte

- La carte est une vraie carte d'exploration : une feuille de parchemin crème (bord déchiré, taches, trame aux bords,
  pliée en six), les chemins et les nœuds à l'encre, un décor griffonné à l'encre pâle entre les chemins (arbres,
  monts, herbes, roseaux, tombes, rochers : le paysage suit l'acte) et une rose des vents au nord rouge dans un coin
  libre (`src/ui/screens/map/mapSheet.ts`).
- Les nœuds sont des pastilles rondes (combat, élite, événement, marchand, repos, trésor). Le boss, étape finale de
  l'acte, est rond lui aussi, plus grand : un médaillon de son illustration, cerclé d'un liseré de papier, d'un anneau
  rouge et d'une couronne de rayons d'encre (le soleil rouge de la marque). La position courante est l'œil du logo.
- Chemins : sentiers en pointillé, chemin parcouru plein, routes ouvertes en tirets rouges qui avancent. Ils relient
  les nœuds sur l'axe des centres et s'arrêtent à 8 px du bord de chaque nœud (`--map-edge-gap`, anneau du boss
  compris). L'aspect imprimé vient d'un filtre sur le trait, pas du tracé.
- Sous le boss, l'écart entre son anneau et les pastilles est celui de deux rangées voisines.
- Au survol d'un nœud de combat, son lieu et les effets qu'il aura dans cet acte (l'acte N en montre les N premiers),
  écrits comme dans le panneau du lieu.
- Mise en scène : en quittant un lieu, une brume s'y installe (depuis les bords vers le centre) pendant qu'on avance
  dans le décor ; la carte se lève alors devant la brume, comme tenue devant les yeux (elle monte du bas en se
  redressant, puis respire à peine). Au choix, la route vers la destination se trace à l'encre rouge et un cercle de
  plume l'entoure ; la carte se baisse, puis la brume se dissipe (le centre d'abord) sur le nouveau lieu, qui arrive
  en marchant. Sons de papier : feuille dépliée, plume, feuille repliée. Jetons `--map-*` et `--mist-*`.
- La brume est faite de nappes floues : un fond gris sombre, plus dense aux bords, et une trentaine de nappes
  effilochées, claires (couleur brume) ou sombres, réparties en profondeur. On la traverse : les nappes naissent au
  loin, viennent vers nous en grandissant et nous dépassent. On marche en quittant un lieu, quand la carte se baisse et
  en arrivant (allure franche, léger balancement du pas) ; devant la carte, on se tient presque immobile. En
  s'installant, la brume gagne depuis les bords ; en se dissipant, le centre se libère d'abord. Elle est dessinée à la
  définition de l'écran (agrandie depuis une petite image, elle laissait voir des lignes). Animations réduites : ni
  marche ni dérive. Une variante en nuages dessinés a été essayée puis retirée (2026-12-10).
- Couches : la brume couvre les écrans (main du combat comprise), la carte se tient devant elle, la barre globale
  au-dessus des deux. Animations réduites : ni levée ni brume progressive, le choix part tout de suite.

## 12. Arbre de compétences

Un seul arbre pour les quatre héros, gardé d'une run à l'autre (`src/ui/screens/tree`, jetons `--tree-*`). Planche de
contrôle : `?kit` (jetons dans chaque état et chaque teinte, achat en démonstration, accès).

### Écran

- Ouvert par-dessus l'écran courant, posé sur la table : l'écran du dessous et la barre globale sont masqués et
  inertes pendant ce temps (ni focus ni lecteur d'écran dessous). Échap ou la croix le ferment ; le focus revient au
  bouton qui l'a ouvert.
- Une colonne par branche, centrées dans la zone sûre (pas de 280 px) : Force, Armure, Chance, Pouvoirs, puis la
  branche du héros. En tête de colonne, son glyphe et son nom en petites capitales dans sa teinte ; la branche Héros
  porte le nom du héros affiché (« L'Ombre »), sans glyphe ; l'en-tête des Pouvoirs prend le glyphe du pouvoir 1 du
  héros. Rang 1 en bas, lecture vers le haut comme la carte d'acte (un rang tous les 112 px, rang 1 à y = 770 de la
  zone sûre).
- Teintes : Force corail, Armure anthracite (liseré brume, lisible sur l'encre), Chance cyan, Pouvoirs crème, Héros la
  teinte de sa carte (Sentinelle crème, Ombre anthracite, Traqueuse corail, Hérétique cyan).
- Traits : chaque rang relié au rang du dessous, droit entre deux nœuds seuls ; une fourche s'ouvre en Y depuis une
  jonction sur l'axe de la colonne, sous le rang qu'elle ouvre (un Y renversé quand c'est le rang du dessous qui est une
  fourche). Ils s'arrêtent à 6 px des jetons et de leur pastille de coût. Trait fermé à peine visible, ouvert (rang du
  dessous pris) à moitié de la teinte, acheté (les deux bouts pris) plein.
- En haut, ancrés aux bords de la surface : le tampon « Arbre » à gauche, les points à dépenser au centre (losange
  cyan et grand chiffre ; gagnés en tout dans l'infobulle), à droite « Réinitialiser » puis la croix ; entre deux runs,
  quatre petites pastilles de héros (illustration dans un rond) avant eux, celle du héros affiché cerclée de crème.
- En bas, une seule ligne au besoin, en petites capitales : « Combat en cours : l'arbre se modifie hors combat »
  (lecture seule) ou « Prend effet au prochain combat » (en run, quand l'allocation du profil diffère de celle en
  vigueur). Rien d'autre à l'écran.

### Jeton de nœud

- Le rond des pastilles d'effet (`EffectDisc`, 48 px), un glyphe (celui du nœud ; pour les nœuds Pouvoirs, celui du
  pouvoir du héros). États :
  - acheté : plein, de l'aplat de sa branche, glyphe à l'encre (crème sur l'anthracite) ;
  - achetable : cerclé de la teinte, glyphe de la teinte, coût en petite pastille d'encre à cheval sur le bas du rond ;
  - trop cher : cerclé, un peu éteint, coût en ton `down` ;
  - verrouillé (rang du dessous manquant) : estompé, coût estompé ;
  - côté non pris d'une fourche dont l'autre est acheté : estompé, sans coût ; au survol ou au focus, une petite flèche
    d'échange au coin haut droit.
- Infobulle au survol ou au focus clavier : nom en capitales, texte de la version du héros affiché, puis la ligne d'état
  (« Coût 3 », « Acheté » et « Échanger avec Lame embrasée (gratuit) » en cyan, « Il manque 2 points » en corail,
  « Prends d'abord un nœud du rang 2 » en gris). Éveil montre en plus le second pouvoir du héros (glyphe, nom, texte,
  coût et délai) ; Discipline et Transcendance, la version améliorée de leur pouvoir (« Sang bouillant+ »), ce qui
  change en ton `up` (le délai, ou les chiffres de l'effet).
- Gestes : un clic sur un nœud achetable l'achète, sur l'autre côté d'une fourche les échange : un anneau de la teinte
  s'ouvre autour du jeton et s'efface (`--tree-flash`), un coup de tampon et deux cloches (son `treeBuy`) ; en
  animations réduites, ni éclat ni son, seulement le changement d'état. Un clic refusé (trop cher, verrouillé, combat
  en cours) fait trembler le jeton ; le motif est annoncé aux lecteurs d'écran. « Réinitialiser » ouvre une question en
  une ligne, « Rendre les 23 points ? », Oui (corail) ou Non, dans un petit panneau d'encre sous le bouton (comme
  « Abandonner ? ») : Oui n'est jamais sous le pointeur qui vient de cliquer (un triple clic ne rend pas les points) ;
  au clavier, Entrée puis Entrée. Oui rend tout, gratuitement (bruit de cartes mêlées). Éteint tant qu'aucun point
  n'est dépensé, absent pendant un combat.
- Clavier : un seul jeton dans l'ordre de tabulation (le premier nœud achetable à l'ouverture) ; les flèches vont de
  nœud en nœud (haut et bas dans la branche, gauche et droite d'un côté de fourche à l'autre puis à la colonne
  voisine), Entrée achète ou échange, Tab passe à la barre du haut, Échap ferme d'un seul appui, même quand la bulle
  d'un contrôle de la barre (points, Réinitialiser, pastilles de héros) est ouverte au clavier (`Tooltip`, prop
  `passEscape`) ; la question de l'oubli, elle, se referme d'abord.

### Accès

- Barre globale de la run : un bouton rond au glyphe de l'arbre (trois nœuds reliés en Y), entre la vitesse et le
  deck, sur tout écran de run hors combat ; une pastille cyan au coin donne les points à dépenser. Il n'apparaît pas à
  l'écran du combat.
- Montée de niveau : le tampon « Niveau N », la ligne « +1 point d'arbre » (« +2 points d'arbre » pour deux niveaux
  d'un coup), « Ouvrir l'arbre » (pastille crème, avec la pastille des points) et « Continuer » au trait. Plus aucune
  carte de choix.
- Accueil : l'arbre dessiné au milieu des héros ; son nom au pied, la pastille cyan des points à côté.
- Fin de run : « +5 points d'arbre » en cyan sous le tampon, puis « Nouvelle partie » et « Arbre ».

### Ailleurs

- Panneau de statistiques du HUD de run : Chance et pouvoirs de l'arbre en vigueur (celle du dernier combat).
- Visionneuse du deck et choix d'une carte (retrait, forge) : les cartes effectives, transformées ou forgées par
  l'arbre en vigueur ; dans la visionneuse, une carte changée par l'arbre porte au coin bas droit une petite marque
  ronde cyan au glyphe de l'arbre, « Transformée par l'arbre : Lame embrasée » en infobulle.

## 13. Visuels peints des héros

Depuis le 10/12, chaque héros peut avoir un visuel peint fourni par le designer (carte au cadre crème, fond noir, lune, œil rouge). Il remplace son dessin à l'encre partout :
- **Grande carte du héros** (combat, HUD de la run, kit) : l'intérieur du cadre de l'image remplit la carte, avec une marge d'encre et un liseré crème épais comme sur la source ; le nom géant passe en crème, bordé d'encre.
- **Accueil** : la silhouette détourée, sans le fond ni la lune ; les bords coupés par le cadre (bras, bouclier) sont fondus pour se perdre dans la brume. Sans partie, le héros passe en gris (l'œil rouge s'éteint avec).
- **Petits ronds de l'arbre** : le haut de la carte.

Fabrication (sur ce Mac, sans outil d'image installé) : les trois scripts Swift de `tools/visuels-heros/` (détourage par Vision, retrait de la lune, export ; réglages en tête de chaque script). Réglages utilisés pour L'Ombre, la Traqueuse et l'Hérétique : `moon.swift 6 2000 0.05` puis la zone du haut de la lune (200 760, 250 820, 200 740) et `300` ; pour la Sentinelle, graines du bord limitées à x < 740 (la lame touche la lune) et trois graines de poches. Les sources sont gardées dans `tools/visuels-heros/sources/`, les fichiers produits dans `src/ui/assets/heroes/`, et le branchement dans `src/ui/art/paintedArt.ts` (commun aux héros et aux ennemis).

**Arbre de l'accueil (10/12)** : le visuel peint de l'arbre remplace l'arbre dessiné. Son feuillage crème touche la lune crème sans trait d'encre, il ne se détoure donc pas : il est gardé entier, lune comprise, et seul le noir devient transparent (opacité selon la clarté moyenne, `tools/visuels-heros/arbre.swift`), ce qui efface aussi la trame des montagnes. Ses bords se perdent dans un ovale au contour rongé par un bruit doux, comme dans la brume, plutôt qu'en dégradé droit. Un nœud cyan s'allume sur une touffe du feuillage par point à dépenser ; sans point, aucun nœud. Libellé « Arbre de / compétences » sur deux lignes, le compteur de points centré dessous.

**Ennemis (10/12)** : même famille de visuels, la carte seule (pas de silhouette, aucun écran n'en montre). `tools/visuels-heros/carte.swift source.webp sortie.jpg` garde l'intérieur du cadre, un peu plus serré que pour les héros pour que les coins arrondis ne mordent pas, et sort un JPEG de 760 px de large dans `src/ui/assets/enemies/`. Faits : Squelette (aussi Squelette ancien, qui partage son dessin), Squelette invoqué par le Nécromancien (le sien, encapuchonné et enchaîné), Gobelin voleur, Spectre, Nécromancien. Un boss a aussi un cadrage serré (`focus` : point visé et grossissement) pour son médaillon rond sur la carte du monde ; Nécromancien : visage sous la capuche, x 0,5, y 0,25, ×2.

**Pouvoirs (10/12)** : même famille (fond noir, cadre crème), exportés comme les ennemis par `carte.swift` dans `src/ui/assets/powers/`. Le visuel remplit le cadre presque carré de la carte du pouvoir : centré (`focus` x 0,5, y 0,5, ×1) et débordant du carré de l'illustration pour ne laisser aucune bande au ton du héros. Utilisé, il passe en gris comme le dessin à l'encre. Faits : Sang bouillant et Charge (la Sentinelle). Les autres pouvoirs gardent leur dessin à l'encre en attendant leur visuel.

**Cartes (10/12)** : même famille, exportées par `carte.swift` dans `src/ui/assets/cards/`. Le cadre d'illustration d'une carte est plus large que haut et sa hauteur suit le texte : le visuel y est posé presque entier (118 % de la hauteur du cadre, ses marges noires débordent), sur l'encre, ses bords gauche et droit fondus dans l'encre, sans bande ni coupure du sujet. Une carte transformée peut avoir son propre visuel (`art` de la transformation). Faits : Épée embrasée (l'Épée transformée par Lame embrasée ; l'Épée de base garde son dessin à l'encre) et Bouclier (clé `carte-bouclier`, à lui seul : Coup de bouclier, Rempart, Bastion, Garde de fer et les autres gardent le bouclier à l'encre ; transformé en Bouclier épineux, il garde le visuel). Un visuel donné pour une carte précise prend une clé `carte-<id>` quand son dessin est partagé.

**Survol de l'accueil (10/12)** : pas de lueur. Le héros ou l'arbre survolé grandit à peine (×1,04), les autres reculent un peu dans la brume (opacité 0,5).

## 14. Son

- Bruitages et nappes d'ambiance sont synthétisés (WebAudio). Le seul fichier audio est la musique.
- **Thème principal (10/12)** : joué hors des étapes, c'est-à-dire sur l'écran titre, l'accueil (et l'arbre), la carte d'acte, la fin d'acte, la victoire et la défaite. Une étape (combat et sa récompense, montée de niveau, événement, repos, trésor, marchand, choix de cartes) garde sa nappe d'ambiance, sans musique. Le thème boucle du premier au dernier son audible (sans les silences du fichier), entre en 2 s, s'efface en 1,6 s quand une étape commence et reprend là où il s'était arrêté au retour sur la carte. Volume à 0,6 des bruitages (le morceau est mixé fort). Source WAV gardée dans `tools/audio/sources/`, exportée en AAC 192 kbit/s (`afconvert`) dans `src/ui/assets/audio/theme-principal.m4a`.
