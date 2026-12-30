# Vérification de l’atelier 3D sur écran tactile

## Cible et conditions

La référence graphique est [l’image retenue](docs/UI-v2/assets/atelier-ipad.png) de 1 501 × 1 048 pixels. Pour comparer les interfaces à taille égale, j’ai ouvert [la planche interactive](docs/UI-v2/planche.html) et [l’éditeur](index.html) à 1 194 × 834 pixels CSS, avec `deviceScaleFactor` à 1. Les deux captures font donc 1 194 × 834 pixels, sans cadre de tablette ni barre de navigateur. Les mesures suivent [les cotes de la planche](docs/UI-v2/01-atelier.md), qui adaptent le dessin initial à cet écran.

État de référence — Jardin des orbes, crépuscule, Modeler, sphère, ajout continu, rayon 0,46, palette à gauche, fiches fermées et historique vide. Le survol de la pelouse affiche la visée. La vue sans pointeur a également été contrôlée.

### Reproduire les captures

Lancer `PLAYWRIGHT_CHANNEL=chrome npm run test:browser` depuis la racine du dépôt. Le serveur de test utilise la version de production. Les fichiers suivants sont générés dans `test-results` et renouvelés à chaque exécution des tests navigateur.

| État | Fichier | Taille |
| --- | --- | --- |
| [Atelier au repos](test-results/atelier-iPad-shell-matches-dd079-hout-clipping-or-collisions/atelier-paysage.png) | `atelier-paysage.png` | 1 194 × 834 |
| [Fiche Modeler et palette à droite](test-results/atelier-iPad-shell-matches-dd079-hout-clipping-or-collisions/atelier-portrait.png) | `atelier-portrait.png` | 834 × 1 194 |
| [Jeu tactile](test-results/atelier-play-supports-simu-040c5-mp-pause-respawn-and-return/atelier-jeu.png) | `atelier-jeu.png` | 1 194 × 834 |

## Comparaison visuelle

Les vues complètes ont été comparées ensemble, puis les régions de l’en-tête, de la palette et de la barre du bas ont été rapprochées deux à deux. La scène remplit la fenêtre. L’arbre, l’arche, le relais et les deux îlots à droite restent dégagés. Le moteur calcule le ciel, les surfaces et les mouvements. La brume est plus contrastée que dans le dessin et les positions des éléments animés varient entre les captures.

| Groupe | Origine X et Y en pixels CSS | Taille en pixels CSS | Mesure dans l’éditeur |
| --- | --- | --- | --- |
| Projet | 32, 29 | 200 × 36 | Conforme |
| Historique | 244, 29 | 88 × 36 | Conforme |
| Réglages | 998, 27 | 44 × 40 | Conforme |
| Jouer | 1 058, 29 | 104 × 36 | Conforme |
| Palette | 34, 242 | 54 × 300 | Conforme |
| Modes | 341, 729 | 512 × 68 | Conforme |

Ces six rectangles occupent 66 888 des 995 796 pixels CSS de la fenêtre, soit **6,72 %**. Le calcul exclut les ombres et les marges tactiles. Les tests vérifient séparément les rectangles de mise en page et les interactions.

- **En-tête** — les flèches restent en place quand l’historique est vide. La comète, le nom complet du jardin, les deux curseurs et le bouton pêche restent lisibles. Le nom se réduit au symbole sur écran étroit et reste accessible par son libellé.
- **Palette** — la sphère, le chevron, les signes + et −, la poignée à mi-course, la virgule décimale et le pigment bordé de blanc correspondent à la planche. Le côté se choisit dans Réglages.
- **Modes** — les six motifs proviennent de l’image fournie. Les libellés, la sélection et les zones tactiles sont des contrôles HTML. Les noms en police système tiennent sur une ligne. Le fond de l’outil actif s’éclaircit lorsque sa fiche est ouverte.
- **Fiches et jeu** — la fiche se défile indépendamment du canevas. Les réglages plus nombreux de l’éditeur sont regroupés en sections repliables. Le jeu libère le bas de l’écran pour le déplacement, la course et le saut.

## Écarts corrigés et contrôles répétés

| Priorité initiale | Constat et effet | Correction et résultat observé |
| --- | --- | --- |
| P1 | Le curseur vertical était rogné. Une partie de sa course devenait difficile à atteindre. | La piste dispose d’une cible de 44 × 80 à X 39 et Y 374. Le rapprochement de la palette avec la source montre la poignée entière. Le pouce peut modifier le rayon au cours d’un trait au stylet. |
| P2 | Le cadrage initial du moteur plaçait l’île trop près de la barre inférieure. | La caméra d’ouverture et le recentrage partagent le cadrage corrigé. Sur la nouvelle capture paysage, le bas de l’île est vers Y 605 et la barre commence à Y 729. |
| P2 | La première empreinte blanche s’amincissait sur les surfaces inclinées. | L’épaisseur est calculée à l’écran sur le plan tangent. Une nouvelle comparaison sur la pelouse, autour de X 721 et Y 416, montre le contour continu, le point central et, en mode Creuser, les tirets et le signe moins. |
| P2 | Les anciennes cibles de logique étaient étroites et deux boîtiers superposés étaient ambigus. | Les zones de contact ont été agrandies autour des boîtiers. Une pose clé et un moteur exactement superposés ont été proposés par nom. Seule la destination choisie a reçu le fil. |

Aucun écart P0, P1 ou P2 ouvert dans les états examinés. En P3, une planche d’icônes dédiée permettrait de réduire le poids du fichier graphique chargé pour les six motifs.

## Couverture et limites

Les 85 identifiants de commandes et indicateurs relevés dans le HTML de la révision `0657895` sont conservés. Le contrôle du ciel est devenu l’en-tête d’une section dépliable. Les bornes des réglages préexistants sont conservées ou élargies. Cette comparaison est complétée par les [tests de l’atelier](tests/browser/atelier.spec.mjs) et [les parcours du studio](tests/browser/studio.spec.mjs).

- Fenêtres supplémentaires de 1 024 × 768, 834 × 1 194, 768 × 1 024, 600 × 800, 480 × 744, 390 × 844, 320 × 568 et 844 × 390. Sur la plus étroite, les six fiches, les sélecteurs et les fichiers ont été ouverts sans débordement horizontal.
- Essais du second appui, de l’appui long, de la fermeture sans dépôt, du retour de focus, du clavier, de l’annulation, de la galerie, des formats JSON, PLY et SPLAT, des poses et des signaux. Les panneaux inactifs quittent l’ordre de navigation. Les fenêtres de confirmation utilisent des dialogues natifs.
- Vingt pincements avec décalages de 0, 50, 120 et 250 ms, interruption sur rotation, contact de paume, réglage au pouce et commandes de jeu simultanées simulés dans Chromium. L’historique et le JSON sont comparés avant et après les gestes.
- À la souris, un trait de 290 pixels sans événement de déplacement intermédiaire reste continu. Les deux extrémités apparaissent dans l’export SPLAT après calcul de la surface. Les tests vérifient aussi un arc de peinture envoyé en rafale, une perte de capture suivie d’un relâchement sur la barre des modes, un redimensionnement d’un pixel et l’annulation par Échap.
- Sur le Jardin des orbes intact, les exports SPLAT comptent 68 289 points à 1,00 ×, 118 761 à 1,40 × et 148 213 à 1,55 ×. À 1,00 ×, la sculpture seule occupe 52 232 points. Les cinq scènes de départ utilisent cette même précision.
- Les cinq scènes ont été exportées en JSON puis rouvertes. Les exports JSON et SPLAT sont identiques octet par octet avant et après cette opération. Le nombre de points du PLY correspond à celui du SPLAT. Les parcours de la Cascade et de l’Archipel sont simulés avec le contrôleur du personnage et les collisions des décors.
- Trois traits enregistrés avec les rayons 0,46, 0,16 et 0,08 passent de 4 300 à 24 163 points en rejouant les 127 mêmes empreintes à 1,00 ×. Un cylindre aplati vérifie que les points du bord restent sur la surface. Le nombre de points varie selon les volumes et la texture.
- Console vérifiée sur le jardin et la logique, sans erreur de rendu. Les tests de l’atelier contrôlent aussi les exceptions de page. Un test distinct simule volontairement l’indisponibilité de WebGL 2 pour vérifier la récupération des fichiers.

La vérification de production a réussi avec `npm run check` (81 tests Node, TypeScript et compilation), `PLAYWRIGHT_CHANNEL=chrome npm run test:browser` (31 scénarios) et `PLAYWRIGHT_CHANNEL=chrome npm run test:performance` (6 scénarios). Les essais de fluidité sur ce Mac utilisent une fenêtre de 1 440 × 900 en densités 1× et 2×, jusqu’à 500 000 splats dans la scène. Les séquences continues atteignent 60 images par seconde. Les essais contrôlent aussi que le premier aperçu à froid apparaît en moins de 34 ms.

La [recette sur appareil](docs/UI-v2/06-recette.md) reste nécessaire pour Safari sur iPad, le rejet physique de la paume, le Pencil, le clavier logiciel, VoiceOver, le texte à 200 % et la manette. Le contrôle sur ordinateur ne mesure ni la latence de la dalle ni l’ergonomie en main.

final result: passed
