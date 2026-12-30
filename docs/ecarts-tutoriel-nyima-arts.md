# Refaire le tutoriel de Nyima Arts dans SplatShaper

Comparaison du [tutoriel Dreams sur PS4 et PS5](https://www.youtube.com/watch?v=3cRqBRBKf_k) avec l’interface de SplatShaper à la révision `824a214`. Les liens ouvrent la vidéo au moment indiqué. L’inventaire porte sur ce qu’on peut faire dans l’éditeur sans modifier le code ou le JSON.

## Avancement dans l’éditeur

Les tableaux qui suivent conservent les observations de la révision `824a214`. Les phases 1 à 3 ont depuis modifié les gestes suivants.

| Passage | Accès actuel |
| --- | --- |
| 0 min 53 et 1 min 27 | Sélectionner un objet, un groupe ou des formes à regrouper puis **Cadrer** (**C**). L’orbite prend le centre de la sélection comme pivot. **Vue précédente** (**Maj + C**) restaure le cadrage. La manette pilote la caméra d’édition. Par choix, elle ne pilote pas le curseur et ne modifie jamais la scène. |
| 1 min 54 | Sur le plateau de création ou de modification avec décor, **Réglages → Décor de l’atelier → Visible, Atténué ou Masqué**. |
| 2 min 21 et 2 min 57 | **Modeler** offre la bascule **Continu / Tampon** dans la palette et la touche **T**. Pour une bande, ouvrir la forme puis **Régler la forme → Ruban**. La torsion suit la distance. La molette, **R** et **Maj + R** ou un glissement sur **Tordre** infléchissent le geste. |
| 3 min 30 et 9 min 14 | **Objets → Plusieurs** permet de sélectionner, déplacer, tourner, redimensionner, dupliquer et grouper les pièces. **Entrer** et **Sortir** changent le niveau de sélection. |
| 3 min 48 et 4 min 14 | **Afficher la grille** et **Aimanter** sont indépendants. Le pas de 0,10 à 1 m s’applique au pivot commun, aux poses et aux extrémités des séries. Le tracé continu reste libre. |
| 4 min 52 et 6 min 53 | **Régler la forme** donne les trois proportions et les trois angles. Les poignées et les valeurs restent ajustables tant que l’empreinte attend **Poser**. |
| 5 min 24 | Le cône et la pyramide se sculptent, se creusent et se réutilisent dans un modèle. **Dune** aplatit une sphère. Pour obtenir une dune pointue avec les mêmes proportions, choisir ensuite le cône. |

**Essai de la phase 3** — Ouvrir **Scènes de départ → Sanctuaire des vents** pour voir les dunes, cônes, pyramides et le ruban turquoise. Dans **Objets → Grouper**, sélectionner le ruban et le transformer en modèle. Les deux traits de décoration doivent suivre la bande.

Dans l’Atelier vide, choisir **Dune**, faire varier Y, passer au cône et placer une dune en miroir. Allonger une planche avec X, puis tracer deux rubans à 90°/m sur la même distance avec des vitesses différentes. Contrôler les extrémités et la torsion, annuler, rétablir et rouvrir le JSON. Voir le [mode d’emploi](../README.md#régler-la-forme-et-tordre-un-ruban), les [mesures de géométrie](../tests/sculptForm.test.mjs) et les [essais dans le studio](../tests/browser/sculptForm.spec.mjs).

**Essai de la phase 2** — Raccorder deux tronçons de six planches sur une pente avec **Surface** et un pas de **0,50 m**. Couper l’aimantation, tourner autour de la sélection puis revenir à la vue précédente. Vérifier que le raccord tient, qu’une annulation remet le tronçon à sa place et que les liens sont intacts à la réouverture. Voir le [mode d’emploi](../README.md#aligner-les-pièces-et-cadrer-la-vue), les [calculs de placement](../tests/placement.test.mjs) et le [parcours tactile](../tests/browser/placement.spec.mjs).

## Comparaison initiale à la révision `824a214`

**Le pont illustre la principale limite.** Dans Dreams, on peut sculpter une bande, la dupliquer puis reprendre plusieurs bandes ensemble. Dans SplatShaper, **Modeler** ajoute les formes à une même sculpture. **Objets** permet de manipuler des copies du catalogue ou de scans importés, une à la fois.

## Gestes sans équivalent direct

| Passage | Ce qui manque | Conséquence dans SplatShaper |
| --- | --- | --- |
| [0:53](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=53s) et [1:27](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=87s) | Piloter le curseur de création au gyroscope ou aux sticks, régler sa sensibilité et prendre l’objet pointé comme pivot de caméra avec R1. | La manette sert en jeu. En édition, le clic droit tourne autour du pivot courant, le bouton central déplace la vue et la molette zoome. |
| [1:54](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=114s) | Choisir le niveau de retour visuel pour atténuer le décor autour de l’objet actif. | La scène reste en couleur, ce qui correspond déjà au résultat recherché dans la vidéo. **Ciel → Studio** change l’éclairage de toute la scène. |
| [2:57](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=177s) | Faire tourner manuellement la forme pendant un tracé continu. | Le cube suit l’orientation de la surface si **Surface** est actif. On ne peut pas contrôler la torsion du ruban comme à [3:03](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=183s). |
| [3:09](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=189s) et [7:19](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=439s) | Rouvrir les propriétés d’une sculpture et régler séparément son aspect extérieur et sa couleur intérieure. | **Teinter** agit au pinceau. Il manque notamment le réglage intérieur qui renforce le contraste du motif sur le bloc. |
| [3:30](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=210s) et [9:14](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=554s) | Tout sélectionner, créer un groupe, entrer dedans et manipuler son contenu ensemble. | Sur les six bandes du pont, on ne peut pas déplacer, faire pivoter ou dupliquer les six d’un coup après la pose. |
| [3:48](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=228s) et [4:14](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=254s) | Aimanter les pièces sur une grille 3D et agrandir ou réduire le pas de placement. | **G** montre un quadrillage fixe au sol. **S** suit une surface. Les deux laissent les coordonnées libres entre les lignes. |
| [4:52](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=292s) et [6:53](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=413s) | Étirer un tampon sur un seul axe pour aplatir une sphère ou allonger un cube. | **Taille du pinceau** redimensionne les trois axes ensemble. **Étirement** agit sur les traits de peinture. |
| [5:24](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=324s) | Utiliser la forme pointue de la démonstration pour les dunes. | Le sélecteur propose sphère, cube, cylindre, capsule et anneau. Il manque le cône visible à l’écran et la pyramide mentionnée dans le doublage. |
| [6:07](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=367s) | Réduire le détail d’une seule sculpture ou cibler automatiquement la plus détaillée. | **Précision** recalcule toutes les formes de **Modeler**. Impossible d’alléger seulement les dunes du fond tout en gardant le premier plan détaillé. |
| [6:58](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=418s) | Faire varier la taille des touches sur les faces tout en conservant les arêtes nettes avec *Varying Looseness*. | **Épaisseur** et **Relief** modifient les touches. Aucun réglage ne protège spécifiquement les contours. |
| [8:06](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=486s) | Suivre une leçon vidéo par étapes en continuant à construire dans sa scène d’exercice. | Les scènes de démonstration sont modifiables, sans lecteur pédagogique intégré. |
| [10:02](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=602s) et [10:18](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=618s) | Chercher les créations de la communauté par mot-clé, les trier par popularité et en intégrer une à la scène. | **Mes créations** reste local au navigateur. On peut ajouter un fichier PLY ou SPLAT reçu séparément. Ouvrir un JSON charge une scène entière. |

## Gestes possibles en partie

| Passage | Ce qui fonctionne | Limite |
| --- | --- | --- |
| [2:21](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=141s) | **Modeler → Tampon / En continu** donne les deux modes. | Aucun raccourci direct pour passer de l’un à l’autre. **X** alterne entre **Ajouter** et **Creuser**. |
| [2:34](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=154s) | **Couleur → Mélangeur** accepte jusqu’à sept couleurs et les fait défiler. | Impossible d’affecter une couleur à une case personnalisée précise puis de la rappeler d’un geste sur la roue. |
| [7:27](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=447s) | **Teinter → Texture** permet de changer le motif d’une forme existante. | Cinq profils sont disponibles, dont **Mosaïque** pour le bloc et **Gouache** pour un effet de matière. La vidéo montre aussi des hachures et d’autres motifs absents. |
| [8:38](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=518s) | Dans **Objets**, choisir **Dalle** puis régler **Copies** et **Courbure** permet d’approcher le pont. **Miroir** fonctionne en sculpture. | Impossible de transformer directement une sculpture en objet clonable. L’[export PLY ou SPLAT](../src/editor/editorController.ts#L241) prend toute la scène. Pour réimporter une seule pièce comme objet statique, il faut l’avoir isolée dans une scène à part. |

## Autres réglages visibles à l’écran

Ces commandes apparaissent dans les menus sans faire l’objet d’une démonstration complète.

- [1:56 — Interface](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=116s) · Dreams propose plusieurs tailles d’interface et le choix de placer le menu en haut ou en bas. SplatShaper adapte la disposition à la fenêtre sans proposer ces préférences.
- [3:13 — Éclairage](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=193s) · Dreams affiche des commandes pour projeter des ombres ou éclairer le voisinage à partir de la lueur d’une sculpture. Dans SplatShaper, **Lueur** éclaircit la surface elle-même. Ces choix par sculpture sont absents.

## Ce qui est déjà possible

- [4:45 — Fusion douce](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=285s) · **Fusion** adoucit les raccords entre formes sculptées, en ajout comme en creux. Le réglage fonctionne au tampon et en continu.
- [6:15 — Capacité de la scène](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=375s) · Dans SplatShaper, cliquer sur **Scène** donne la consommation en splats pour la sculpture, la peinture et les objets. On peut suivre le gain après avoir réduit **Précision**.
- [10:33 — Références](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=633s) · On peut garder une image ouverte à côté du studio. La vidéo ne démontre pas l’import d’une photo comme calque.
- [11:27 — Pratique](https://www.youtube.com/watch?v=3cRqBRBKf_k&t=687s) · Le dernier conseil porte sur la persévérance et ne demande aucun outil supplémentaire.

## Vérifications initiales à la révision `824a214`

La comparaison s’appuie sur la transcription intégrale, des extraits audio et les menus visibles dans la vidéo. Les essais ci-dessous ont été exécutés en mémoire avec le moteur de l’éditeur.

| Essai | Résultat | Code |
| --- | --- | --- |
| Pointer le même endroit avec puis sans grille | Le cube reste à la même position entre les lignes. | [Grille](../src/editor/viewport/editorGuides.ts#L112) et [position du curseur](../src/editor/viewport/editorCursor.ts#L32) |
| Passer de 1,55× à 0,65× sur deux cubes séparés | Le premier passe de 1 514 à 256 splats, le second de 1 556 à 266. | [Précision](../src/sdf/sdfEngine.ts#L55) |
| Poser six dalles par glissement puis supprimer la sélection | Seule la dernière est supprimée. Les cinq autres restent en place. | [Sélection des clones](../src/editor/assemblySystem.ts#L128) |
| Faire varier la fusion de deux sphères | Le raccord change dans les quatre combinaisons de geste et d’opération. | [Pose des formes](../src/editor/tools/brushDabs.ts#L24) et [fusion](../src/sdf/field.ts#L308) |
