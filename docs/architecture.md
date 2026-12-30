# Maintenir SplatShaper

[Le démarrage](../src/main.ts) assemble les panneaux autour de [DreamsEditorController](../src/editor/editorController.ts). Le contrôleur coordonne les changements de mode, les mises à jour du rendu et la boucle de jeu. Les algorithmes de sculpture, les gestes et les conversions de fichiers se testent sans monter l’interface.

## Où intervenir

| Modification | Point d’entrée | Test ciblé |
| --- | --- | --- |
| Ajouter un curseur ou un panneau | [Contrôles partagés](../src/ui/controls.ts), [panneaux](../src/ui/), [styles](../src/style.css) | `npm run test:browser` |
| Modifier un raccourci ou la capture du pointeur | [Entrées](../src/editor/editorInput.ts), [projection du curseur](../src/editor/viewport/editorCursor.ts) | `npm run test:browser` |
| Changer le tracé, la pression, les symétries ou l’historique | [Outils](../src/editor/tools/), [projet](../src/editor/sceneProject.ts) | `tests/editor.test.mjs` |
| Modifier l’atelier d’objets ou les copies liées | [Atelier](../src/editor/objectEditor.ts), [sélection](../src/editor/objectParts.ts), [panneau](../src/ui/objectPanel.ts), [Mes objets](../src/ui/objectLibraryPanel.ts), [stockage](../src/io/objectLibrary.ts) | `tests/objects.test.mjs`, `tests/browser/objects.spec.mjs` |
| Transformer un exemplaire | [Poignées](../src/editor/viewport/transformHandles.ts), [geste et saisie](../src/editor/tools/cloneTransform.ts), [réglages](../src/ui/assemblyPanel.ts) | `tests/transforms.test.mjs`, `tests/browser/transforms.spec.mjs` |
| Ajouter une scène ou un élément réutilisable | [Scènes](../src/catalog/scenes/), [ordre des scènes](../src/editor/presets.ts), [éléments](../src/catalog/elements.ts) | `tests/demos.test.mjs`, `tests/io.test.mjs` |
| Changer la sculpture ou le rendu | [Champ de distance](../src/sdf/field.ts), [échantillonnage](../src/sdf/brickSampler.ts), [rendu](../src/splats/splatRenderer.ts) | `tests/rendering.test.mjs`, `tests/projection.test.mjs` |
| Modifier les transferts GPU ou la résolution | [Texture](../src/splats/splatAtlas.ts), [plages](../src/splats/splatRanges.ts), [résolution](../src/editor/viewport/resolution.ts) | `tests/streaming.test.mjs`, `npm run test:performance` |
| Modifier la physique ou le dessin du personnage | [Contrôleur](../src/editor/puppetController.ts), [dessin](../src/splats/puppetSplats.ts) | `tests/puppet.test.mjs`, `tests/logic.test.mjs` |
| Aimanter une pose ou une sélection | [Grille et contact](../src/editor/tools/placementGrid.ts), [translation](../src/editor/tools/selectionMove.ts), [curseur](../src/editor/viewport/editorCursor.ts) | `tests/placement.test.mjs`, `tests/browser/placement.spec.mjs` |
| Cadrer une sélection et isoler un modèle | [Cadrage](../src/editor/viewport/selectionFrame.ts), [orbite](../src/editor/viewport/editorViewport.ts), [atelier](../src/editor/viewport/objectStage.ts) | `tests/placement.test.mjs`, `tests/browser/placement.spec.mjs` |
| Placer le personnage ou piloter la caméra | [Navigation](../src/editor/navigation.ts), [vol libre](../src/editor/viewport/freeCamera.ts), [commandes](../src/ui/navigation.ts) | `tests/navigation.test.mjs`, `tests/browser/navigation.spec.mjs` |
| Ajouter un gadget | [Types et ports](../src/logic/logicTypes.ts), [simulation](../src/logic/logicEngine.ts), [panneau](../src/ui/logicPanel.ts), [validation](../src/io/sceneSchema.ts) | `tests/logic.test.mjs`, `tests/io.test.mjs` |
| Faire évoluer les fichiers | [Schéma](../src/io/sceneSchema.ts), [migration](../src/io/sceneFile.ts), [tâches](../src/io/fileTasks.ts) | `tests/io.test.mjs`, `tests/fileWorker.test.mjs` |

Exécutez un test ciblé avec `node --experimental-strip-types --test tests/editor.test.mjs`. Les imports locaux des modules utilisés directement par Node incluent l’extension `.ts`.

## Du geste à la scène

1. [Les entrées](../src/editor/editorInput.ts) suivent les contacts démarrés sur le canevas. Le stylet, le premier doigt ou la souris pilote le personnage, la logique ou `StrokeTool`. Un second doigt transfère la séquence à [la caméra tactile](../src/editor/viewport/touchCamera.ts). Pour les traits continus de modelage et de peinture, l’éditeur traite les positions regroupées par le navigateur et celle du relâchement. Il subdivise les grands déplacements à l’écran et projette chaque point séparément pour respecter les sauts de profondeur. Le tracé et son aperçu utilisent les transformations de [brushGeometry.ts](../src/editor/tools/brushGeometry.ts).
2. `StrokeTool` enregistre l’état précédent avant une modification. Pour modeler, il projette tout le geste sur [la surface au premier contact](../src/sdf/surface.ts). Les formes déposées ou creusées deviennent des cibles au geste suivant. Le ruban est validé au lever. Une pose au doigt garde son aperçu en coordonnées du monde jusqu’à confirmation. Le réajustement peut être interrompu sans perdre la position précédente. Une sélection vide ou un dépassement de budget ne crée aucune entrée d’historique.
3. `SceneProject` gère les données modifiables et les 40 dernières entrées d’annulation. Pendant un geste, le premier appel à `checkpoint` prend un instantané. Seule la validation dans `endGesture` ajoute cet instantané à l’historique et efface la branche de rétablissement. Une interruption restaure le contenu et les sélections. Les instances et l’historique partagent les tableaux de scans immuables. Après validation, un trait de peinture ou une primitive peut appartenir à plusieurs états. Les outils de teinte et d’effet remplacent les enregistrements touchés. Ne modifiez pas leurs couleurs en place.
4. `SceneProject` conserve le point de départ dans le JSON et l’historique. `EditorNavigation` affiche le placement provisoire dans la réserve du personnage jusqu’à la validation. Le vol libre suspend l’orbite, puis replace sa cible dans l’axe de la caméra sans déplacer celle-ci. Les guides, le pas, les huit dernières vues de cadrage et l’atténuation du décor restent propres à la session.
5. `LogicEditor` sépare le graphe enregistré des signaux et des poses animées. Les relais déplacent uniquement le point de retour du personnage en jeu. Une scène JSON utilise la pose de repos. La capture 3D utilise les transformations visibles au moment de l’export.

## Modèles personnels et copies liées

Les volumes d’un geste continu partagent un `strokeId`. Les anciennes primitives sans cet identifiant restent sélectionnables individuellement. [PartSelection](../src/editor/objectParts.ts) utilise les contributions de la surface et les échantillons de peinture pour la sélection directe. La liste donne également accès aux creux et aux parties masquées. Le regroupement conserve l’ordre des opérations de sculpture et translate les positions vers un pivot commun.

`SceneProject.beginObject` conserve la surface, l’historique, les instances et la sélection de la scène. L’atelier utilise son propre champ de distance et ses propres piles d’annulation. [ObjectEditor](../src/editor/objectEditor.ts) attend la dernière projection, recadre la caméra puis rétablit la vue de la scène à la sortie. Le plateau et les repères du [décor atténué](../src/editor/viewport/objectStage.ts) appartiennent aux aides de l’éditeur. Ils sont exclus des collisions, de la capacité et des exports.

[prepareObject](../src/editor/objectDraft.ts) vérifie le contenu et le coût de la scène résultante avant de remplacer les formes. Une ancienne soustraction retirée peut rendre le terrain plus coûteux. Une édition personnelle possède un identifiant immuable `object-…`. La modification de la série change la référence de tous ses exemplaires dans la scène active. Une variante change celle du seul exemplaire choisi. L’identité des instances, leur pose, leur teinte et les liens de logique restent stables. [AssemblySystem](../src/editor/assemblySystem.ts) partage le champ de distance et les splats locaux entre exemplaires. La peinture seule reste sélectionnable et ne crée aucune collision.

Le JSON v4 accepte un tableau facultatif `objects` contenant une fois chaque modèle utilisé. Les fichiers antérieurs restent lisibles. La base IndexedDB `splatshaper-objects` conserve séparément les modèles et leurs vignettes. Une suppression locale ou un échec d’écriture laisse la scène autonome. La bibliothèque ne suit pas l’annulation de la scène. Seules les références du projet courant changent lors d’un retour en arrière.

## Interface tactile

[ToolSheet](../src/ui/toolSheet.ts) gère une seule fiche. Les groupes marqués `data-pages` conservent leurs contrôles et leurs écouteurs entre les vues rapides et détaillées. Un appui sur le décor est intercepté avant le canevas quand la fiche est ouverte. Les [préférences d’interaction](../src/editor/interactionSettings.ts) restent en mémoire dans la session. Elles sont indépendantes du JSON et de l’historique.

Les poignées sont deux boutons HTML superposés au canevas. À la sélection ou au déplacement de la caméra, l’assemblage projette au plus 1 024 centres du modèle pour estimer sa silhouette. Le geste fige le pivot en pixels CSS. Le rendu lit une pose provisoire jusqu’au relâchement. Un geste validé crée une entrée dans l’historique de la scène. Une interruption conserve les piles Annuler et Rétablir. Un appui bref ouvre la fiche **Transformer**, qui partage les champs de la fiche **Objets**.

La rotation libre accumule les déplacements du doigt dans un quaternion, dans le repère de la caméra au début du geste. La fiche expose les angles en degrés. Les [transformations des exemplaires](../src/editor/instanceRotation.ts) utilisent en interne les angles en radians dans l’ordre d’Euler YXZ, avec le signe historique de Y (de +X vers +Z). Les anciens projets qui omettent X et Z gardent une inclinaison nulle. Le rendu des centres et des tangentes, l’export, la sélection, les collisions et le repère de l’atelier utilisent la même orientation.

La [taille locale](../src/editor/instanceScale.ts) combine le facteur global `scale` et trois multiplicateurs optionnels `scaleX`, `scaleY` et `scaleZ` qui valent 1 par défaut. La transformation applique ces dimensions avant la rotation et la translation. Les copies liées partagent la géométrie et gardent chacune ces quatre valeurs, y compris après une édition du modèle. Le choix d’axe de la poignée reste lié à la sélection et ne fait pas partie du fichier.

Le moteur transforme les rayons dans le repère local et compare les intersections en unités du monde. Pour les collisions d’un objet étiré, il estime la distance au voisinage de la surface à partir du gradient du champ et de l’inverse transposée de la transformation. Pour l’export PLY et SPLAT, les tangentes obliques sont ramenées aux axes principaux de leur ellipse.

Le [brouillon de bibliothèque](../src/editor/objectDraft.ts) conserve la version de départ. Seuls les exemplaires de cette version dans le projet actif peuvent suivre une mise à jour. L’atelier vérifie le résultat avant d’écrire dans la bibliothèque, puis applique le changement de scène après confirmation de l’écriture. Une erreur laisse le brouillon ouvert. Une variante ou un modèle sans exemplaire ne modifie ni la scène ni son historique.

La [palette](../src/ui/brushPanel.ts) convertit la position du curseur vertical en rayon. Les [empreintes](../src/editor/viewport/footprint.ts) utilisent la même formule de pression que les dépôts. La [barre contextuelle](../src/ui/actionBanner.ts) centralise les confirmations de pose, de câblage et de test. Les [commandes de jeu](../src/ui/playControls.ts) gèrent séparément la capture du manche, le saut et la pause.

Un nouveau panneau peut suivre [brushPanel.ts](../src/ui/brushPanel.ts). Sa fonction de montage installe les événements une fois et renvoie une fonction qui relit l’état pour actualiser les contrôles. Pour les écouteurs globaux, utilisez `editor.signal` afin que `dispose()` les retire à la fermeture du studio.

## Rendu interactif et chargement

[La feuille de style](../src/style.css) est chargée depuis l’en-tête HTML pour que la mise en page précède la création de la vue. La [barre d’outils](../src/ui/toolbar.ts) bloque les actions concurrentes pendant un trait, à l’exception du rayon. Elle actualise l’historique au lever pour limiter les recalculs de mise en page pendant le tracé.

Au démarrage, [la file de projection](../src/sdf/projectionQueue.ts) prépare les formes initiales dans le worker sans lancer de second calcul de surface. [La vue](../src/editor/viewport/editorViewport.ts) précompile les deux matériaux de l’aperçu. La première image initialise aussi les attributs avec deux lots vides. Un coup de pinceau actualise les commandes concernées et les compteurs occupent une surface fixe pour éviter un recalcul de la mise en page.

[Le calcul des normales](../src/sdf/normal.ts) et la préparation des rotations dans [le champ de distance](../src/sdf/field.ts) utilisent des coordonnées numériques simples. Le worker peut ainsi projeter les premiers points sans charger Three.js. [La coloration](../src/sdf/surfaceBrick.ts) et la création des splats ont lieu dans l’éditeur, à partir des derniers réglages.

Le geste met à jour immédiatement les formes qui servent à la détection des surfaces et aux collisions. [L’aperçu](../src/editor/viewport/sculptPreview.ts) suit les touches en attente. [La file de projection](../src/sdf/projectionQueue.ts) envoie les ajouts au [worker](../src/sdf/projectionWorker.ts) par lots. Pendant le calcul d’un lot, les touches suivantes restent dans le projet. Le lot suivant regroupe toutes leurs zones communes.

Chaque brique se divise en petites zones sur la grille d’origine. On écarte une opération éloignée seulement si elle ne peut modifier le résultat dans toute la zone sondée, y compris lors des deux projections et du calcul de la normale. Les indices des matériaux restent ceux de la liste complète. L’éditeur applique les couleurs et les effets courants au retour du calcul. Un remplacement de géométrie ou un changement de précision annule les réponses périmées. Le catalogue et les outils sans navigateur utilisent le même calcul en mode synchrone.

À 1 ×, [le moteur de sculpture](../src/sdf/sdfEngine.ts) divise une brique de 1,6 unité en 32 cellules par axe. Le pas cible est de 0,05 unité divisé par le multiplicateur du projet. Les deux corrections successives divisent la valeur du champ par la norme de son gradient. Ce calcul évite de laisser des points flottants sur les côtés des formes aplaties. Chaque déplacement reste dans la bande de capture qui sert à sélectionner les formes voisines. Les objets réutilisables du catalogue ont leur propre grille de 16 cellules par axe.

Les [scènes de départ](../src/catalog/scenes/) combinent des volumes sculptés et des traits de peinture reproductibles. Les [prairies](../src/catalog/meadow.ts) utilisent les intersections avec le terrain seul pour placer les fleurs et les lianes. Le JSON contient les échantillons de peinture obtenus.

Pour un objet mobile, les [ornements](../src/catalog/ornaments.ts) sont dessinés dans le repère local du modèle. Le cache les ajoute après les points du volume. Seules les instances qui portent `decorated: true` les affichent et les comptent dans le budget. Ils suivent les transformations et la teinte du clone. Le champ de collision reste celui du volume, y compris sur les dalles et la porte animées.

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

Pour un [import de scan](../src/ui/scanDialog.ts), le navigateur inspecte l’en-tête et [borne la résolution](../src/io/scanResolution.ts) avant d’envoyer le fichier au worker. Une modification annule le calcul en cours. La prévisualisation utilise le même shader que la scène et partage le tampon transféré. Seul son stockage est arrondi à la ligne de texture. La vue logique de 22 flottants par point détermine le coût, la capture et le JSON.

Le [lecteur PLY](../src/io/plyReader.ts) parcourt les indices de faces à la demande. Le [convertisseur de maillages](../src/io/meshSampler.ts) calcule d’abord les aires et les normales, puis distribue exactement le nombre demandé d’échantillons de surface. Pour les [nuages sans faces](../src/io/scanSurface.ts), une grille de voisinage sert à estimer la densité et, en l’absence de normales, une orientation locale. Les gaussiennes natives gardent leurs axes. Les anciennes données JSON restent lisibles. La présence de `sourceFaces` distingue les maillages dont le nombre de points peut dépasser `sourceCount`, le nombre de sommets.

## Avant de livrer

Lancez `npm run check`, puis `npm run test:browser` avec [Chromium ou Chrome](../README.md#vérifier-une-modification). Les tests navigateur démarrent leur propre serveur de production. Chaque scénario utilise un contexte isolé pour garder les créations IndexedDB de l’utilisateur intactes. La [recette de l’atelier](../tests/browser/atelier.spec.mjs) couvre les six modes, les formats iPad, la concurrence des contacts, le retour au jeu et la récupération des fichiers. Les contacts simultanés y sont simulés dans Chromium.

Sur une machine à 60 Hz avec accélération graphique, lancez ensuite `PLAYWRIGHT_CHANNEL=chrome npm run test:performance`. Le [scénario de performance](../tests/performance/studio.spec.mjs) importe un projet éditable et observe les appels WebGL de la version compilée. Il mesure le délai entre la première pression et le dessin de l’aperçu ou de la surface modifiée. Pour les gestes continus, il vise 60 images par seconde avec un seuil de 59 et signale les intervalles supérieurs à 24 ms. Il vérifie aussi le nombre de points envoyés au GPU et la cadence des mouvements reçus pendant le glisser. Ces mesures couvrent la soumission des dessins au navigateur. Elles n’incluent pas le délai d’affichage de la dalle.
