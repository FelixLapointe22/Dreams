# Quatre démos pour la galerie de SplatShaper

[Ouvrir l’atlas interactif](demos.html) pour comparer les quatre scènes et agrandir chaque image. La page fonctionne directement depuis le dossier local, hors ligne.

Chaque vue générale montre le terrain entier, du départ jusqu’au chemin du retour. Ouvrir le dossier d’une scène pour suivre les neuf repères du plan, comparer les hauteurs de profil et voir le parcours à l’échelle du pantin.

| **01 · [La forêt des veilleuses](foret-des-veilleuses/README.md)** | **02 · [Le moulin des nuages](moulin-des-nuages/README.md)** |
| --- | --- |
| ![Vallée complète, de l’arche à l’étang, avec un ruisseau et une souche creuse.](foret-des-veilleuses/images/ensemble.png) | ![Archipel entier avec les îles du parcours et les deux quais du bac.](moulin-des-nuages/images/ensemble.png) |
| **24 × 32 m** · Suivre les lueurs jusqu’à l’étang, entrer dans la pépinière et rentrer par les troncs. | **20 × 32 m** · Franchir cinq intervalles, regarder les îles depuis les blés et embarquer sur le bac à farine. |
| [Plan au sol](foret-des-veilleuses/images/plan.svg) · [Profil](foret-des-veilleuses/images/profil.svg) · [Trois vues](foret-des-veilleuses/images/parcours.png) | [Plan au sol](moulin-des-nuages/images/plan.svg) · [Profil](moulin-des-nuages/images/profil.svg) · [Trois vues](moulin-des-nuages/images/parcours.png) |
| **03 · [Le sommet framboise](sommet-framboise/README.md)** | **04 · [Le grand hublot](grand-hublot/README.md)** |
| ![Table de pique-nique vue en entier avec ascension du gâteau et descente par la serviette.](sommet-framboise/images/ensemble.png) | ![Station en coupe avec ses deux ailes et le canyon derrière le hublot.](grand-hublot/images/ensemble.png) |
| **22 × 24 m** · Monter sur les sucres, gravir le gâteau et redescendre jusqu’à la nappe par l’ourlet. | **34 × 30 m** · Visiter les cuves et la cloche, puis ouvrir la baie au passage de la baleine. |
| [Plan au sol](sommet-framboise/images/plan.svg) · [Profil](sommet-framboise/images/profil.svg) · [Trois vues](sommet-framboise/images/parcours.png) | [Plan au sol](grand-hublot/images/plan.svg) · [Profil](grand-hublot/images/profil.svg) · [Trois vues](grand-hublot/images/parcours.png) |

## Lire les plans

Les **vues générales** donnent le relief et la disposition des lieux. Les **cartes** fixent les distances et les passages praticables. Un carreau vaut 2 m. Le trait brique suit le premier trajet, les pointillés verts indiquent des chemins secondaires. Les **profils** reportent les hauteurs et les courses des objets sur les axes Z et Y. Les éléments décalés en X y apparaissent en projection. Les trois vues supplémentaires se lisent de haut en bas. Chaque dossier précise le point de vue et la cible à essayer dans l’éditeur.

Les illustrations réalisées avec ImageGen développent la [planche d’ambiance initiale](demos.png). Les cartes et les profils sont des dessins vectoriels cotés en mètres. Utiliser leurs mesures pour le montage, en particulier si un passage est masqué sur l’illustration. Les cinq liens vidéo horodatés dans les dossiers renvoient aux créations originales dans *Dreams*.

## État des quatre démos

Les durées supposent qu’on prend le temps de regarder autour de soi. Les budgets de points incluent les détours. **La forêt des veilleuses est jouable** depuis la Galerie et le lien `/?scene=foret-des-veilleuses`. Elle contient 569 121 points. [Voir les captures du moteur et le guide de jeu](foret-des-veilleuses/README.md#promenade). Le sommet framboise reste un plan de réalisation.

[![Le vrai sentier dans le moteur de SplatShaper](../src/assets/gallery/foret-des-veilleuses.webp)](foret-des-veilleuses/README.md)

| Plan détaillé | Trajet direct | Avec les détours | Cible de points | Premier geste dans l’éditeur |
| --- | --- | --- | --- | --- |
| [Forêt](foret-des-veilleuses/README.md) | 20 à 40 s | 1 à 2 min | 570 000 | Peindre un motif sur les trois chapeaux liés. |
| [Moulin](moulin-des-nuages/README.md) | 30 à 60 s | 1 à 2 min | 650 000 | Ralentir la navette sans modifier le bac. |
| [Framboise](sommet-framboise/README.md) | 30 à 60 s | 1 à 2 min | 590 000 | Comparer le métal et l’argile sur la cuillère. |
| [Hublot](grand-hublot/README.md) | 20 à 40 s | 1 à 2 min | 710 000 | Déplacer la zone de la console et revoir les deux accès latéraux. |

**[Le grand hublot](grand-hublot/README.md) est jouable** depuis la Galerie et le lien `/?scene=grand-hublot`. La scène compte environ 1,5 million de points, le double de l’étude. Les volets s’ouvrent en 2,4 s et la traversée de la baleine dure 17 s.

**[Le moulin des nuages](moulin-des-nuages/README.md) est jouable** depuis la Galerie et le lien `/?scene=moulin-des-nuages`. La scène compte environ 1,5 million de points. Atteindre la porte lève le vent : arc-en-ciel et montgolfières accompagnent le retour. Le bac attend son passager puis fait l’aller-retour en 20 s.

**Suite proposée.** La forêt illustre les lampes et les copies liées. Stabiliser les plateformes du moulin avant de reprendre le déplacement vertical pour la cuillère.

## Conventions de construction

- Les coordonnées sont en mètres, sous la forme `[X, Y, Z]`. Y monte. Depuis le départ, on avance vers les Z décroissants. Les tables de parcours donnent la **surface d’appui**. Pour un bloc centré, déduire sa demi-épaisseur pour obtenir la hauteur du pivot. Les dimensions de plateau sont des largeurs × profondeurs complètes.
- Pour les [zones](../src/logic/logicEngine.ts), `radii` indique des **demi-axes**. La détection du pantin, des orbes et des relais se fait [45 cm au-dessus des pieds](../src/editor/logicEditor.ts). Pour un objet étiqueté, la zone lit son pivot au pas précédent.
- Les [fils](../src/logic/logicTypes.ts) vont d’un niveau inférieur vers un niveau supérieur. L’ordre est **zone → horloge → orbe ou relais → pose, moteur, lumière ou son**. On peut sauter un niveau. Une horloge reliée se réinitialise quand son entrée tombe à zéro. Une pose peut conserver la progression maximale avec **Garder les changements**.
- Construire chaque pièce qui bouge d’un bloc comme un seul modèle placé. Le moteur et la pose clé ciblent un exemplaire par son `cloneId`. Les groupes facilitent la sélection. Les gadgets, notamment les lampes, ont leurs propres coordonnées.
- Les noms comme `cycle-c` et `approche` sont des identifiants proposés pour les fichiers de scène. Le [panneau Logique](../src/ui/logicPanel.ts) affiche le type de gadget et son numéro dans la liste. Pour retrouver un gadget dans l’atelier, utiliser son emplacement, ses réglages et ses fils.
- Prévoir au plus **six lumières locales** en plus du soleil. Vérifier les [réglages des ombres](lumieres.md) en jeu. En édition sans simulation, une lampe activée reçoit sa pleine intensité. Les budgets indiqués dans les plans sont des objectifs de travail. L’avertissement de scène dense apparaît à 800 000 points.

## Ce qui a été vérifié sur les plans

Ces essais isolés utilisent les valeurs des dossiers et le moteur logique du dépôt à 60 Hz. Les longueurs de chemin et les projections sont des contrôles géométriques.

| Scène | Essai effectué | À vérifier ensuite |
| --- | --- | --- |
| Forêt | B et C se chevauchent au virage. La souche s’éclaire sur la branche est et C répond au retour. À l’arrêt, les carillons restent silencieux. La brume retrouve sa valeur de départ. | Les [essais de la scène complète](foret-des-veilleuses/README.md#validation) couvrent le pantin, les ponts, les six ordres de collecte et le remix. Refaire le parcours à la main au Pencil. |
| Moulin | B et C atteignent leurs deux extrémités. Le rotor parcourt quatre quarts de tour en 10 s. Le bac reste au nord avant le contact, arrive au sud à 10 s et revient à 20 s. | Transport avec le gréement, embarquement en mouvement, continuité visuelle des ailes. |
| Gâteau | Les six ordres de ramassage allument la flamme et sa lampe après la troisième prise. La menthe suit la cuillère. La pente maximale entre les centres de la rampe est de 19,36 %. | Retour sur le vrai tissu sculpté, hauteur des replis et accès au bol en mouvement. |
| Hublot | Aucun contact sur les axes des deux galeries. Après un bref contact devant le levier, la cloche s’abaisse et le volet s’ouvre en 1,6 s. La baleine passe au centre à 6 s et s’arrête à 12 s. | Vue depuis les côtés, occultation par les lisses, lumière entre les salles et profondeur du canyon. |

Le [contrôleur du pantin](../src/editor/puppetController.ts) a franchi **seize sauts individuels** sans course sur des blocs simplifiés. Dix essais concernent les plateformes et les corniches, quatre mènent des sucres à la soucoupe et deux couvrent les quais du bac. Les supports mobiles étaient figés à quai ou à leurs hauteurs extrêmes. Les essais de logique et de saut ne valident pas encore un parcours complet en mouvement.

## Intégration dans l’app

1. Créer un [ScenePreset](../src/types.ts) par scène dans `src/catalog/scenes/`. Reprendre la structure de [la forêt](../src/catalog/scenes/forest.ts) et de [la pyramide](../src/catalog/scenes/pyramid.ts) et séparer les modèles, les placements et le graphe. Donner aux pièces des noms français visibles dans **Objets → Plusieurs → Liste** et des identifiants stables. Conserver `sculptureDetail: 1` pour la scène. Ajuster la densité des modèles individuellement.
2. Déclarer le projet dans [SCENE_PRESETS](../src/editor/presets.ts), avant l’atelier vide. Garder la pyramide en tête et l’atelier en dernier. La [galerie](../src/ui/gallery.ts) et le sélecteur lisent cette liste. Le chemin `/?scene=<identifiant>` deviendra alors disponible.
3. Lancer `npm run gallery:previews -- foret-des-veilleuses` en remplaçant l’identifiant pour produire une couverture WebP de **640 × 400** depuis le [rendu de l’app](../scripts/render-gallery.mjs). Le script attend l’éclairage indirect et charge les scènes en édition. Omettre l’identifiant pour régénérer toutes les couvertures.
4. Vérifier la [liste des scènes](../tests/io.test.mjs), la [recherche de la Galerie](../tests/browser/gallery.spec.mjs) et le [parcours de la forêt](../tests/browser/forest.spec.mjs). La Galerie propose deux démos distinctes et un atelier vide. Conserver les tests de groupe propres à chaque démo.
5. La [construction iPad](../scripts/build-ipad.mjs) vérifie une couverture par démo. Le [script de préparation des JSON](../scripts/prepare-ipad.mjs) accepte un dossier de sortie et un identifiant facultatif. Utiliser `npm run scenes:ipad -- ./mes-scenes foret-des-veilleuses` pour obtenir la forêt seule.

## Vérifications communes avant publication

| Essai | Résultat attendu |
| --- | --- |
| Ouvrir depuis la galerie, la recherche sans accents et le lien direct | Même scène et cadrage d’origine, sans écran de chargement bloqué. Les autres projets restent accessibles. |
| Attendre dix secondes sans toucher aux commandes puis tourner la caméra | Pantin stable sur un support fixe. La caméra reste hors des murs et le prochain objectif est identifiable. |
| Passer de Jouer à Éditer puis rejouer | Les positions, couleurs, signaux, orbes et relais reprennent leur valeur initiale. Un simple retour au relais pendant la partie conserve la progression. |
| Créer un remix, faire le geste proposé, annuler et rétablir, exporter puis importer le JSON du projet (v5 pour la forêt) | Modèles liés, groupes, cibles, poses et fils sont conservés. L’original s’ouvre intact. |
| Tester sur iPad en paysage, sans Pencil puis avec Pencil, hors ligne et son coupé | Le trajet est compréhensible visuellement. Les commandes tactiles restent accessibles. La scène s’ouvre sans téléchargement. |
| Relever trois fois le passage le plus chargé | Consigner modèle d’iPad, version, nombre de points, cadence et temps de tri. Viser 30 images/s en jeu sur l’iPad de référence et relever les baisses persistantes. |

Lancer `npm run check`, puis `npm run test:browser -- gallery.spec.mjs forest.spec.mjs`, les tests de parcours propres à chaque démo et la [recette sur tablette](validation-ipad.md). Les illustrations de ce dossier restent dans la documentation.
