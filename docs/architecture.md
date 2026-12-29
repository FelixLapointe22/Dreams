# Maintenir SplatShaper

[Le démarrage](../src/main.ts) assemble les panneaux autour de [DreamsEditorController](../src/editor/editorController.ts). Le contrôleur coordonne les changements de mode, les mises à jour du rendu et la boucle de jeu. Les algorithmes de sculpture, les gestes et les conversions de fichiers se testent sans monter l’interface.

## Où intervenir

| Modification | Point d’entrée | Test ciblé |
| --- | --- | --- |
| Ajouter un curseur ou un panneau | [Contrôles partagés](../src/ui/controls.ts), [panneaux](../src/ui/), [styles](../src/style.css) | `npm run test:browser` |
| Modifier un raccourci ou la capture du pointeur | [Entrées](../src/editor/editorInput.ts), [projection du curseur](../src/editor/viewport/editorCursor.ts) | `npm run test:browser` |
| Changer le tracé, la pression, les symétries ou l’historique | [Outils](../src/editor/tools/), [projet](../src/editor/sceneProject.ts) | `tests/editor.test.mjs` |
| Ajouter une scène ou un élément réutilisable | [Scènes](../src/catalog/scenes/), [ordre des scènes](../src/editor/presets.ts), [éléments](../src/catalog/elements.ts) | `tests/io.test.mjs` |
| Changer la sculpture ou le rendu | [Champ de distance](../src/sdf/field.ts), [échantillonnage](../src/sdf/brickSampler.ts), [rendu](../src/splats/splatRenderer.ts) | `tests/rendering.test.mjs`, `tests/projection.test.mjs` |
| Modifier les transferts GPU ou la résolution | [Texture](../src/splats/splatAtlas.ts), [plages](../src/splats/splatRanges.ts), [résolution](../src/editor/viewport/resolution.ts) | `tests/streaming.test.mjs`, `npm run test:performance` |
| Modifier la physique ou le dessin du personnage | [Contrôleur](../src/editor/puppetController.ts), [dessin](../src/splats/puppetSplats.ts) | `tests/puppet.test.mjs`, `tests/logic.test.mjs` |
| Ajouter un gadget | [Types et ports](../src/logic/logicTypes.ts), [simulation](../src/logic/logicEngine.ts), [panneau](../src/ui/logicPanel.ts), [validation](../src/io/sceneSchema.ts) | `tests/logic.test.mjs`, `tests/io.test.mjs` |
| Faire évoluer les fichiers | [Schéma](../src/io/sceneSchema.ts), [migration](../src/io/sceneFile.ts), [tâches](../src/io/fileTasks.ts) | `tests/io.test.mjs`, `tests/fileWorker.test.mjs` |

Exécutez un test ciblé avec `node --experimental-strip-types --test tests/editor.test.mjs`. Les imports locaux des modules utilisés directement par Node incluent l’extension `.ts`.

## Du geste à la scène

1. `editorInput.ts` réserve un pointeur et dirige le geste vers le personnage, la logique ou `StrokeTool`. La vue calcule le point et la normale une seule fois. Le tracé et son aperçu utilisent les transformations de [brushGeometry.ts](../src/editor/tools/brushGeometry.ts).
2. `StrokeTool` enregistre l’état précédent avant une modification. Pour modeler, il projette tout le geste sur [la surface au premier contact](../src/sdf/surface.ts). Les formes déposées ou creusées deviennent des cibles au geste suivant. Le ruban et les copies restent en prévisualisation jusqu’à la fin du geste. Une sélection vide ou un dépassement de budget ne crée aucune entrée d’historique.
3. `SceneProject` gère les données modifiables et les 40 dernières entrées d’annulation. Une nouvelle modification efface la branche de rétablissement. Les instances et l’historique partagent les tableaux de scans immuables. Après validation, un trait de peinture ou une primitive peut appartenir à plusieurs états. Les outils de teinte et d’effet remplacent les enregistrements touchés. Ne modifiez pas leurs couleurs en place.
4. `LogicEditor` sépare le graphe enregistré des signaux, des poses animées et des relais de la partie. Une scène JSON utilise la pose de repos. La capture 3D utilise les transformations visibles au moment de l’export.

Un nouveau panneau peut suivre [brushPanel.ts](../src/ui/brushPanel.ts). Sa fonction de montage installe les événements une fois et renvoie une fonction qui relit l’état pour actualiser les contrôles. Pour les écouteurs globaux, utilisez `editor.signal` afin que `dispose()` les retire à la fermeture du studio.

## Rendu interactif et chargement

[La feuille de style](../src/style.css) est chargée depuis l’en-tête HTML pour que la mise en page précède la création de la vue. Les boutons Annuler et Fichiers changent d’état sans transition pendant le geste. Ces deux précautions évitent de retarder la livraison des mouvements du pointeur dans Chrome.

Au démarrage, [la file de projection](../src/sdf/projectionQueue.ts) prépare les formes initiales dans le worker sans lancer de second calcul de surface. [La vue](../src/editor/viewport/editorViewport.ts) précompile les deux matériaux de l’aperçu. La première image initialise aussi les attributs avec deux lots vides. Un coup de pinceau actualise les commandes concernées et les compteurs occupent une surface fixe pour éviter un recalcul de la mise en page.

[Le calcul des normales](../src/sdf/normal.ts) et la préparation des rotations dans [le champ de distance](../src/sdf/field.ts) utilisent des coordonnées numériques simples. Le worker peut ainsi projeter les premiers points sans charger Three.js. [La coloration](../src/sdf/surfaceBrick.ts) et la création des splats ont lieu dans l’éditeur, à partir des derniers réglages.

Le geste met à jour immédiatement les formes qui servent à la détection des surfaces et aux collisions. [L’aperçu](../src/editor/viewport/sculptPreview.ts) suit les touches en attente. [La file de projection](../src/sdf/projectionQueue.ts) envoie les ajouts au [worker](../src/sdf/projectionWorker.ts) par lots. Pendant le calcul d’un lot, les touches suivantes restent dans le projet. Le lot suivant regroupe toutes leurs zones communes.

Chaque brique se divise en petites zones sur la grille d’origine. On écarte une opération éloignée seulement si elle ne peut modifier le résultat dans toute la zone sondée, y compris lors des deux projections et du calcul de la normale. Les indices des matériaux restent ceux de la liste complète. L’éditeur applique les couleurs et les effets courants au retour du calcul. Un remplacement de géométrie ou un changement de précision annule les réponses périmées. Le catalogue et les outils sans navigateur utilisent le même calcul en mode synchrone.

Attendez `editor.whenSurfaceReady()` avant de lire le budget final, de produire une vignette ou d’exporter la géométrie. Le JSON utilise directement les formes enregistrées et peut partir pendant un calcul.

[Le calcul de surface](../src/sdf/brickSampler.ts) conserve les points projetés, leurs normales et les contributions des formes dans l’ordre des opérations. Un changement de teinte, de texture ou d’effet réutilise ces données et met à jour les briques concernées. Une modification de géométrie ou de précision invalide les projections. Les tests de rendu comparent la mise à jour à une reconstruction complète, y compris les creux et les variations de densité.

[Le moteur de rendu](../src/splats/splatRenderer.ts) réserve la place de la sculpture, des traits, des objets et des aperçus avant chaque synchronisation. La capacité augmente par paliers. [Les plages](../src/splats/splatRanges.ts) séparent les couches et [les groupes de briques](../src/splats/brickPacking.ts) laissent des emplacements libres pour limiter les déplacements lors d’une retouche. Ces espaces et la réserve du personnage sont exclus de la jauge de [500 000 splats](../src/types.ts) et de l’export.

Le rendu réutilise les échantillons de peinture déjà préparés et les transformations inchangées des objets placés. Si vous ajoutez un réglage par instance, incluez-le dans `matchesPose` de [l’assemblage](../src/editor/assemblySystem.ts). Les [boîtes englobantes des traits](../src/splats/paintBounds.ts) évitent de tester les échantillons éloignés du pointeur. Leur cache suppose que les échantillons d’un geste sont ajoutés à la fin et que les tableaux terminés sont remplacés en cas de modification.

[La résolution](../src/editor/viewport/resolution.ts) tient compte du nombre de points et d’une [estimation de la surface couverte](../src/splats/coverage.ts) par les quadrilatères visibles. Des seuils distincts à la montée et à la descente évitent de réallouer le tampon pendant chaque image du zoom. Les contours des splats sont lissés dans le shader. Le pointeur conserve ses coordonnées CSS. Le nombre de points dessinés reste indépendant de la résolution.

[Vite](../vite.config.ts) sépare le cœur de Three.js et les composants de la vue 3D pour que le navigateur puisse les garder en cache. [Le mode Logique](../src/ui/logic.ts) charge le panneau et les fils lors de la première utilisation. Le jeu garde les orbes, les relais et le score disponibles dès le démarrage. Pour mesurer le chargement initial, additionnez le script d’entrée et les modules préchargés dans `dist/index.html`.

## Formats et compatibilité

[layout.ts](../src/splats/layout.ts) définit les 22 flottants de chaque splat et la version de l’encodage des scans. [La texture RGBA32F](../src/splats/splatAtlas.ts) partage le tableau du processeur. Deux splats occupent 11 texels. Les mises à jour partielles s’alignent sur les texels partagés et s’arrêtent aux limites de ligne.

[DepthSorter](../src/splats/depthSorter.ts) trie les indices selon la direction de la caméra en préservant l’ordre des sources à profondeur égale. Une rotation transfère 4 octets par point, soit 2 Mo à pleine capacité. Une translation seule ou un changement de couleur conserve le tri. Un changement des positions ou des plages visibles le recalcule. La capture d’export rassemble les plages dans l’ordre du projet.

Une modification de la disposition binaire nécessite un nouvel identifiant d’encodage et un lecteur pour les versions précédentes. Conservez un test qui charge un ancien document. Les formats externes PLY et SPLAT ont leurs propres conventions dans [splatReader.ts](../src/io/splatReader.ts) et [splatExporter.ts](../src/io/splatExporter.ts).

Le worker reçoit un message typé par opération. L’export 3D peut transférer son tampon de capture jetable. Pour sauvegarder une scène, les données des scans restent utilisables par l’éditeur et son historique. La lecture valide le document avant de remplacer le projet ouvert.

## Avant de livrer

Lancez `npm run check`, puis `npm run test:browser` avec [Chromium ou Chrome](../README.md#vérifier-une-modification). Les tests navigateur démarrent leur propre serveur de production. Chaque scénario utilise un contexte isolé pour garder les créations IndexedDB de l’utilisateur intactes.

Sur une machine à 60 Hz avec accélération graphique, lancez ensuite `PLAYWRIGHT_CHANNEL=chrome npm run test:performance`. Le [scénario de performance](../tests/performance/studio.spec.mjs) importe un projet éditable et observe les appels WebGL de la version compilée. Il mesure le délai entre la première pression et le dessin de l’aperçu ou de la surface modifiée. Pour les gestes continus, il vise 60 images par seconde avec un seuil de 59 et signale les intervalles supérieurs à 24 ms. Il vérifie aussi le nombre de points envoyés au GPU et la cadence des mouvements reçus pendant le glisser. Ces mesures couvrent la soumission des dessins au navigateur. Elles n’incluent pas le délai d’affichage de la dalle.
