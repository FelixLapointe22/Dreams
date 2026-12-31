# Qualité visuelle dans SplatShaper

Les 18 fonctions sont intégrées à l’atelier partagé par le web et l’app iPad. Les mesures ci-dessous décrivent des essais sur Mac. Les cases des fiches restent disponibles pour la [recette complète](recette.md), en particulier les gestes sur appareil et l’évaluation par un artiste.

## Essayer la scène

Depuis la racine du dépôt, avec Chrome installé et les dépendances du projet disponibles, lancer les commandes suivantes.

```sh
PLAYWRIGHT_CHANNEL=chrome npm run preview:quality -- /tmp/oasis
npm run dev
```

Ouvrir `/tmp/oasis/oasis.json` dans l’atelier. La [scène de démonstration](../../tests/fixtures/oasis.mjs) s’appelle **La porte du couchant**. Le script enregistre le projet, le relit et rend chacun de ses plans à 1 440 × 900. Ouvrir aussi `/tmp/oasis/comparaison.html` dans un navigateur. Faire glisser la séparation ou utiliser les flèches du clavier. Le menu isole l’effet choisi sur la partie gauche. Les deux plans finaux sont enregistrés en PNG à côté du JSON. Le sous-dossier `temoins` contient les treize variantes nécessaires au comparateur. Le glissement, les extrémités au clavier et les treize bascules ont été essayés dans Chrome et WebKit, avec un contrôle de mise en page à 390 px de large. Sans la variable `PLAYWRIGHT_CHANNEL`, le script utilise WebKit de Playwright.

1. Regarder **Vue de la rive**. La dalle du premier plan porte une retouche privée. Déplacer la frise de la porte pour voir sa lampe la suivre.
2. Dans **Réglages → Caméra et gestes → Plans**, rappeler **Lotus**. Ouvrir **Mise au point**, choisir **Toucher le sujet** et toucher le pilier. Annuler pour retrouver la distance enregistrée.
3. Dans **Ciel et lumière**, masquer successivement les deux brumes locales puis comparer les ambiances. Les réglages provisoires se valident en une opération.

## Où trouver chaque fonction

| Fiche | Accès et comportement |
| --- | --- |
| QV-01 | **Teinter → Zone** applique couleur, rugosité, métal ou lueur autour du point touché. La gomme agit sur les canaux choisis. **Objet entier** garde la portée initiale. |
| QV-02 | Toucher un exemplaire sculpté pose la retouche dans son repère local. Les exemplaires partagent la géométrie. Les marques privées s’appliquent après la teinte. **Retouches par exemplaire** permet de les retirer tout en conservant celles des autres copies. |
| QV-03 | La cible **Trait peint** suit un segment du ruban et sa distance le long du trait. Les échantillons, le mouvement et le fini initial sont conservés. |
| QV-04 | **Masque** propose les arêtes, les creux et les faces supérieures. L’aperçu montre la sélection et l’inversion avant le geste. |
| QV-05 | **Ciel et lumière → Ombres de contact** règle la portée et la force autour des surfaces visibles. |
| QV-06 | Régler la douceur du soleil ou de chaque lampe qui projette une ombre. La valeur zéro garde le filtrage initial. |
| QV-07 | **Éclairer autour** crée une lampe. Une lampe existante peut suivre un support avec un décalage local. Délier conserve la position dans la scène. |
| QV-08 | **Teinter → Zone → Peigne** règle alignement et dispersion. Les flèches de direction et les autres guides restent dans l’éditeur. |
| QV-09 | **Texture** propose Hachures, Fibres, Écailles et Brosse sèche, une seconde touche, des variations et l’empâtement. La boule et le ruban montrent la recette éclairée. |
| QV-10 | **Modeler → Préserver les arêtes** ajoute une bande de détail aux changements de normale. Le détail manuel est prioritaire. On peut annuler le calcul avant publication. |
| QV-11 | **Image → Étalonnage** règle exposition, température, contraste, saturation et hautes lumières. Comparer avant de valider. |
| QV-12 | **Image → Halo lumineux** règle seuil, intensité et étendue. Le diagnostic isole les sources. |
| QV-13 | **Caméra et gestes → Plans** conserve douze cadrages, leur angle vertical et un éventuel plan d’ouverture. Un simple rappel laisse l’historique du projet intact. |
| QV-14 | **Mise au point** dans un plan règle distance nette et flou. La distance provient du tampon de profondeur au toucher. Le jeu garde sa propre optique. |
| QV-15 | **Ciel et lumière → Brumes locales** place jusqu’à quatre boîtes ou ellipsoïdes et associe les rayons au soleil ou à un projecteur. |
| QV-16 | **Ciel et lumière → Rebond de couleur** calcule une diffusion du soleil sur les donneurs statiques dans un worker. Effet expérimental, éteint par défaut. |
| QV-17 | **Ambiances** propose trois cartes et une bibliothèque locale. Choisir les groupes à appliquer. Le projet conserve les valeurs actives indépendamment de la carte. |
| QV-18 | **Objets → Rives de l’oasis** offre douze modèles. Six matières complètent la palette. Une copie modifiable se crée dans **Mes objets**. |

## Fichiers et coût du contenu

Les projets v3 et v4 restent lisibles. L’[écriture du projet](../../src/io/sceneFile.ts) conserve le format v4 lorsque les données le permettent. Les extensions utilisent la v5 avec une liste des [capacités requises](../../src/io/visualSchema.ts). Une capacité obligatoire inconnue, une ancre ambiguë ou un lien absent bloquent le chargement avant remplacement de la scène. Préférer le JSON pour conserver matériaux, liens, plans et effets. Les sorties de points PLY et SPLAT ne restituent pas ces réglages.

Les aperçus WebP de la collection pèsent ensemble 43 328 octets. Leurs dimensions et leurs coûts proviennent du [manifeste local](../../src/catalog/riverbank/manifest.json), régénérable avec `PLAYWRIGHT_CHANNEL=chrome npm run catalog:previews`. Les sources se construisent à la demande.

| Rive | Points | Végétation | Points | Ruines | Points | Eau et accents | Points |
| --- | ---: | --- | ---: | --- | ---: | --- | ---: |
| Dalle | 1 833 | Palmier | 5 795 | Pilier | 2 485 | Bassin | 3 493 |
| Bloc fendu | 2 226 | Roseaux | 370 | Linteau | 2 530 | Rides | 124 |
| Galet | 906 | Lotus | 258 | Muret | 2 547 | Éclats | 58 |

Le parcours de référence avec un bassin, trois pierres, deux palmiers, deux touffes, un pilier et les éclats représente 23 331 points. La démonstration complète en utilise 83 461, sol, porte et dunes compris.

## Vérifications

La suite compte 232 tests unitaires réussis. Les [tests unitaires dédiés à la qualité](../../tests/quality.test.mjs) exercent notamment les mires D et E, le ruban de 101 points, une trajectoire en U, les masques, les recettes, les liens et le retour au format v4. Sur la dalle D, 20 des 3 324 centres changent de rugosité, dont 8 au cœur du geste. Aucun centre extérieur au rayon ne change. Sur E, le point à 1,35 m du pivot modifie uniquement la première des dix copies. La réouverture et l’annulation sont vérifiées.

Les suites complètes ont réussi sur Chrome (153 tests) et WebKit (126 tests en profils Tablette, Accessoires et Ordinateur). Elles comprennent chacune les 13 [parcours Playwright de qualité visuelle](../../tests/browser/quality.spec.mjs) qui passent par les commandes de l’atelier, l’export et l’historique. Les [mesures de rendu](../../scripts/check-quality.mjs) utilisent les programmes WebGL de production dans un navigateur local. Les chiffres suivants ont été obtenus à 1 280 × 720 sur Chrome 159 et WebKit 26.5, avec les effets temporels figés.

| Mire | Mesure |
| --- | --- |
| Cube à 0, 5 et 50 cm du sol | Assombrissement de la bande proche de 7,88 %, 3,99 % puis 0 %. Bande distante inchangée. Retour à l’image initiale après désactivation. |
| Plaques à 5 cm et 1,50 m | À 60 % de douceur, transitions de 7,2 et 22,5 cm. À zéro, les deux mesures initiales de 5,7 et 10,8 cm sont retrouvées. |
| Cinq marches en Gouache | À 60 % et 40°, le débordement au 95e centile passe de 9,49 à 7,07 px, soit −25,46 %. De 5 284 à 6 271 centres, soit +18,68 %. La surface intérieure manquante baisse de 371 à 325 px. |
| Panneau blanc, brume noire à 20 % | Transmission de 80,23 % à 1 m et 64,02 % à 2 m. |
| Exposition et halo | À −1 IL, rapport de luminance de 0,499. Le rayon contenant 90 % du gain vaut 16 puis 15,5 px après normalisation des deux résolutions. Le bord opposé et l’image suivante restent intacts. |
| Trois panneaux de mise au point | Contraste relatif de 23 %, 100 % et 5 %. Deux lectures sur le panneau à 5 m donnent 4,999998 m. |
| Réflexion diffuse | Sur la grille témoin, contribution rouge de 76, bleue de 76 après échange du panneau et nulle derrière la cloison. Doubler la densité du donneur conserve la valeur. |
| Visibilité en jeu | Sur 500 000 points, deux inclinaisons produisent 75 025 et 119 477 points visibles. Pour chaque pose, la comparaison avec le dessin intégral retrouve exactement les mêmes pixels. |

Les valeurs de contact et de brume proviennent de pixels convertis en luminance linéaire. Sur la cible flottante, un gris de 0,18 donne 0,08997 à −1 IL et 0,35986 à +1 IL. La rampe de 0 à 4 reste croissante. À compression maximale, les gris 1,5 et 2 donnent 227 et 233 sur 255. À saturation nulle, les trois canaux de la plage colorée valent 202. Le test force aussi une sortie sans HDR et vérifie le message de repli, la présence d’une image et la conservation de la consigne de halo. La mire de mise au point est synthétique. Le test du panneau coloré mesure les cellules calculées par le worker. Ces mesures ciblées complètent les comparaisons artistiques prévues dans les fiches.


L’essai de perte de contexte emploie `WEBGL_lose_context`. Il compare une image avec contacts et halo avant la perte puis après restauration. La scène reste en mémoire. Les textures, les cartes d’ombres et les cibles intermédiaires sont reconstruites. L’inversion de la liste des deux brumes redonne la même image. Une nappe entièrement derrière le panneau n’en modifie aucunement la luminance centrale. Quatre volumes hors champ ne déclenchent aucune passe supplémentaire.

### Coût de l’image

```sh
PLAYWRIGHT_CHANNEL=chrome npm run test:quality -- --timings
npm run test:quality -- --timings
```

La pyramide contient 665 280 points. Chaque ligne utilise 15 images de chauffe puis mesure 90 intervalles de rafraîchissement, sans lecture de pixels. Les colonnes donnent la médiane et le 95e centile en millisecondes. Ce sont des intervalles observés par le navigateur. Ils ne mesurent pas le temps GPU isolé. Les octets indiquent le stockage estimé des textures et cibles supplémentaires, hors mémoire de travail du navigateur, des pilotes et du worker.

| Configuration | Chrome en ms | WebKit en ms | Passes ajoutées | Octets |
| --- | ---: | ---: | ---: | ---: |
| Témoin fixe | 16,7 / 16,7 | 17 / 18 | 0 | 0 |
| Contact | 16,7 / 16,8 | 17 / 19 | 2 | 2 764 800 |
| Étalonnage | 16,7 / 16,8 | 17 / 18 | 2 | 11 059 200 |
| Halo | 16,7 / 16,7 | 17 / 19 | 5 | 17 203 200 |
| Mise au point | 16,7 / 16,7 | 17 / 19 | 4 | 20 275 200 |
| Une brume | 16,7 / 16,7 | 17 / 19 | 4 | 20 275 200 |
| Quatre brumes | 16,7 / 16,8 | 17 / 19 | 4 | 20 275 200 |
| Rebond stabilisé | 16,7 / 16,8 | 17 / 19 | 0 | 21 784 320 |
| Ensemble fixe | 16,7 / 16,8 | 17 / 18 | 9 | 49 125 120 |
| Témoin en orbite | 16,7 / 16,8 | 17 / 18 | 0 | 0 |
| Ensemble en orbite | 16,7 / 16,8 | 17 / 20 | 9 | 49 125 120 |

L’ensemble comprend contacts, étalonnage, halo, mise au point, rebond et quatre brumes sans faisceau. Sur WebKit, la hausse du 95e centile en orbite est de 11,1 %. Elle dépasse le seuil de discussion de 10 % et mérite une reprise sur appareil. La durée médiane du code de soumission en orbite passe de 4,3 à 4,5 ms sur Chrome et de 4 à 5 ms sur WebKit.

Le rebond a demandé 442 ms sur Chrome et 1 264 ms sur WebKit, délai de stabilisation inclus. Une région centrale de 128 × 96 px reste identique pendant 48 images figées. Le champ de lumière est réutilisé. Sur cinq cycles, les cibles d’image alternent entre 27 340 800 octets et zéro. Le compteur de textures de Three.js revient à quatre après chaque cycle.

### Reproduire les contrôles complémentaires

```sh
npm run check
PLAYWRIGHT_CHANNEL=chrome npm run test:browser
npm run test:tablet
IPAD_MOTION=1 PLAYWRIGHT_CHANNEL=chrome npm run test:performance
PLAYWRIGHT_CHANNEL=chrome npm run test:charges
PLAYWRIGHT_CHANNEL=chrome npm run test:tenue
npm run test:fusion
npm run build:ipad
npm run package:ipad
```

Les 16 scénarios de performance ont réussi, y compris les deux charges animées à un million de points aux résolutions 1× et 2×. Le [scénario à 500 000 points](../../tests/performance/studio.spec.mjs) effectue désormais une orbite horizontale vers le côté dégagé de l’atelier. Le jeu hérite de l’inclinaison de l’éditeur et rapproche la caméra en présence d’un obstacle. L’ancien geste en diagonale donnait 93 051 et 90 882 instances sur la révision initiale `9d2910b`. Le nouveau cadrage conserve les seuils de 130 000 à 160 000 instances. La série finale donne 135 691 et 136 818 instances en jeu. Les [contrôles de visibilité](../../scripts/check-visibility.mjs) retrouvent les mêmes pixels sans filtrage sur trois scènes de 36 vues par moteur. La région fixe de la scène animée reste inchangée pendant 48 prises.

Lancer les essais de cadence l’un après l’autre. Sur les 24 essais de charge initiaux, trois ont manqué leur objectif pendant des exécutions simultanées. Les trois cas ont réussi isolément, sans changement de seuil. Le test de tenue a dépassé les 9 000 dessins requis à chacun de ses cinq cycles de trois minutes, avec un minimum de 10 694. Les deux scénarios WebKit de douze gestes de sculpture superposés ont réussi.

### Vérification du paquet iPad

La construction web et le typage passent. Vite signale un module JavaScript principal au-dessus du seuil indicatif de 500 ko après minification.

Le projet Xcode 0.1.13, build 15, compile en configuration Release pour la destination iOS générique avec Xcode 27.3 et `CODE_SIGNING_ALLOWED=NO`. Les 17 fichiers du dossier `StudioWeb` embarqué sont identiques à la sortie de construction et représentent 3 365 967 octets. Le script vérifie que le worker de rebond part avec ceux des fichiers et de la projection. Le [projet Xcode autonome](../installation-ipad.md) contient les ressources hors ligne. Une seconde compilation Release a réussi depuis l’archive extraite dans un dossier vierge. La signature et l’installation sur un iPad ne font pas partie de cette vérification.

### Limites et contrôles sur appareil

- Les contacts et la profondeur de champ utilisent les surfaces visibles à demi-résolution. Les brins fins, les croisements transparents et les bords du champ restent à examiner sur écran Retina. Les effets optiques plafonnent leur tampon principal à environ 2,1 millions de pixels et signalent le repli dans le panneau de réglage.
- Le rebond utilise les surfaces statiques éclairées par le soleil. Les donneurs animés et les scans restent exclus. La cellule s’élargit avec l’étendue du décor. Vérifier les cloisons fines à l’échelle de la scène, la consommation et la chauffe avant d’envisager une activation par défaut.
- Les tests tactiles et la perte de contexte simulée sur Mac ne couvrent pas le contact de la paume, la pression réelle du Pencil, les interruptions d’iPadOS ni l’autonomie. La [recette iPad](../validation-ipad.md) et l’essai chronométré avec une personne découvrant la collection restent ouverts. Les temps par effet ci-dessus sont un relevé court. Il reste à répéter les parcours longs avec effets actifs, notamment sur la charge animée.
