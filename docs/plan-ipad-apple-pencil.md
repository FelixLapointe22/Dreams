# SplatShaper sur iPad avec l’Apple Pencil

**Phase 6 · Version d’essai du studio web · 30 décembre 2026**

L’objectif est de créer, tester, jouer et enregistrer une scène sur iPad sans clavier, puis de la rouvrir sur ordinateur. Le studio propose désormais **Réglages → Profil de cet appareil → Tablette**. Le choix est explicite et réversible. La version web conserve **Classique** par défaut pendant les essais. [L’app iPad d’essai](./installation-ipad.md) active **Tablette** dès le premier lancement.

## État de la version d’essai

| Étape | Disponible dans l’éditeur et les tests | À vérifier sur appareil |
|---|---|---|
| 6A | Référence ordinateur à 1× et 2×, neuf scènes reproductibles, aperçu HTTPS et diagnostic local | Événements réellement transmis par Safari et référence de chaque iPad |
| 6B | Rattachement des contacts, annulation des gestes interrompus, historique et rétablissement | Rejet de la paume, rotations et interruptions système |
| 6C | Orbite à un doigt, panoramique et zoom à deux, priorité à la pointe | Confort du seuil de mouvement, transition doigt et Pencil |
| 6D | Relief à largeur fixe sur surface, volumes proportionnels dans le vide, curseur Pression, sensibilité, échantillons intermédiaires, fin du trait et ruptures de profondeur | Pression, survol et délai pointe-écran |
| 6E | Six modes au toucher, palette repliable, aides, poignées, sonde fixe et commandes de placement | Clavier virtuel, lisibilité et prise en main en écran partagé |
| 6F | État de sauvegarde, galerie atomique, choix élargi de documents et transfert JSON v4 | App Fichiers, relance de Safari et transfert avec l’iPad |
| 6G | Manche, regard, course, distance, double saut, relais, pause et reprise | Audio après interruption, manette et gestes simultanés réels |
| 6H | Tests distincts Chromium et WebKit, charges répétées, essai prolongé et protocole de mesure | Cadence soutenue, mémoire, chauffe et veille de l’iPad cible |

Consulter le [mode d’emploi](../README.md#créer-sur-ipad) et le [protocole avec les mesures et limites](./validation-ipad.md). Aucun iPad physique n’a été utilisé pour ces mesures. La prédiction des positions, les gestes natifs du Pencil Pro et l’installation sur l’écran d’accueil restent facultatifs.

Le plan initial ci-dessous décrit les critères retenus à partir de `0657895`. Les mesures d’intégration prennent pour référence la branche principale à `661ea97`.

## Décision de départ

Conserver une seule application web, un seul moteur 3D et le format de projet JSON v4. Commencer dans Safari sur iPad. Les outils, le calcul des surfaces, l’historique, les fichiers et la simulation restent communs. La couche d’entrée décide qui contrôle la vue et l’interface adapte la taille et la disposition des commandes.

**Le Pencil modifie la scène. Les doigts déplacent la caméra.** Une fois la pointe posée, la caméra reste immobile jusqu’à la fin du trait. La souris, le clavier, le pavé tactile et la manette gardent leur comportement, même lorsqu’un iPad est équipé d’accessoires.

## Ordre de livraison

| Phase | Résultat vérifiable | Dépend de |
|---|---|---|
| 6A | Les contrôles et performances sur ordinateur ont une référence reproductible. | Version actuelle |
| 6B | Chaque contact est attribué à une seule action. Une interruption préserve la scène et l’historique. | 6A |
| 6C | Le Pencil sculpte, les doigts tournent et recadrent la vue. | 6B |
| 6D | Le trait reste précis avec ou sans pression et avec ou sans survol. | 6C |
| 6E | Les six modes de création sont utilisables sans raccourci clavier. | 6C, puis 6D pour les réglages du Pencil |
| 6F | Les créations passent de l’iPad à l’ordinateur et reviennent sans perte. | 6B, puis 6E pour la validation tactile |
| 6G | Le Jardin des orbes est jouable entièrement au toucher. | 6C et 6E |
| 6H | Les limites mesurées, les tests de compatibilité et le déploiement sont documentés. | 6D à 6G |

**Premier prototype après 6C.** Tourner autour d’une sphère, la creuser, zoomer et reprendre le modelage sans marque involontaire.

**Première version de création après 6F.** Créer au Pencil, tester la logique, sauvegarder, puis reprendre sur ordinateur. Le jeu tactile et la validation finale suivent en 6G et 6H. Les mesures sur matériel commencent en 6A.

## Contrôles à conserver

Cette grille sert à vérifier chaque livraison. La colonne ordinateur décrit le comportement de référence du projet. La colonne iPad décrit les gestes proposés en mode tablette.

| Action | Ordinateur | iPad sans clavier |
|---|---|---|
| Appliquer l’outil, sélectionner, relier | Clic gauche ou glisser | Poser ou glisser le Pencil |
| Tourner autour du sujet | Clic droit glissé ou Alt + clic gauche glissé | Glisser un doigt |
| Déplacer le cadrage | Bouton central glissé ou Maj + clic droit glissé | Glisser deux doigts ensemble |
| Zoomer | Molette ou défilement du pavé tactile | Écarter ou rapprocher deux doigts |
| Recentrer | Bouton de recentrage | Même bouton accessible palette fermée |
| Régler la taille | Touches `[` et `]`, Maj + molette hors Logique, curseur | Curseur de taille toujours accessible avec les pinceaux |
| Ajouter ou creuser | X et boutons existants | Bascule visible en mode Modeler |
| Tampon ou tracé continu | T ou palette | Bouton Continu ou Tampon au-dessus de + et − |
| Tordre une bande | Molette, R ou Maj + R pendant le geste | Régler la forme → Ruban, puis torsion par mètre ou glissement sur Tordre |
| Changer d’outil | 1 à 6 et onglets | Modeler, Peindre, Teinter, Animer, Objets, Logique |
| Miroir, rosace, surface, grille | M, K, S, G et commandes de guides | Commandes de guides avec état visible |
| Suspendre les effets ou le test | Espace ou Pause | Pause et Lecture |
| Déplacer un objet ou un gadget | Glisser à hauteur constante, Maj + glisser dans le plan de la caméra | Choisir Horizontal ou Vue avant de glisser |
| Supprimer la sélection | Suppr ou Retour arrière dans Objets et Logique | Supprimer dans l’inspecteur |
| Abandonner une opération de logique | Échap | Annuler le placement, Annuler le fil, Abandonner la pose ou Arrêter |
| Annuler et rétablir | Ctrl/⌘ + Z, Ctrl/⌘ + Maj + Z ou Ctrl/⌘ + Y, boutons | Deux boutons distincts toujours accessibles en édition |
| Ouvrir un projet ou importer | Ctrl/⌘ + O, Galerie, sélecteur et glisser-déposer | Dossier → Galerie, vignette du projet ou Importer |
| Enregistrer une création | Ctrl/⌘ + S | Dossier → Enregistrer |
| Entrer en jeu et en sortir | Tab, boutons, Échap ou bouton 1 de la manette pour sortir | Jouer et Éditer |
| Déplacer le personnage | Flèches, WASD ou ZQSD, manette | Joystick virtuel gauche |
| Regarder et changer la distance | Glisser, molette, stick droit pour regarder | Glisser à droite, commandes de distance |
| Sauter et courir | Espace et Maj, boutons 0 et 5 ou 7 de la manette | Saut et Course |
| Revenir au relais | R | Relais |

Conserver le survol à la souris, les stylets d’ordinateur, les modificateurs de [Three.js r188](https://github.com/mrdoob/three.js/blob/r188/examples/jsm/controls/OrbitControls.js) et le comportement des raccourcis dans les champs et les boîtes de dialogue. Alt + clic gauche reste affecté à la caméra, même si une ancienne spécification envisageait aussi Alt pour creuser.

## 6A — Établir la référence sur ordinateur et iPad

1. Rejouer les vérifications existantes du projet (`check`, `test:browser` et `test:performance`). Relever les résultats du banc de performance sur la même machine à 1× et 2×. Distinguer les défauts déjà présents des changements introduits ensuite.
2. Compléter la couverture de la grille. Pour une commande de caméra, vérifier que le cadrage change et que le projet exporté reste identique. Pour une édition, vérifier le résultat, l’annulation et le rétablissement. Tester aussi une fenêtre étroite sur ordinateur.
3. Préparer une version de test en HTTPS et des scènes reproductibles. Utiliser l’atelier vide, le Jardin des orbes, une sphère isolée et des scènes denses. Noter l’iPad, le Pencil, la version de Safari, l’orientation et les accessoires.
4. Relever localement le type et l’identifiant des contacts, leur ordre, la pression, le survol, les annulations et les temps de rendu. Reproduire le pincement actuel. Désactiver ce diagnostic lors des mesures finales.

**Validation attendue.** Chaque commande a un résultat de référence. On sait comparer la scène et la caméra avant et après un geste. Le premier essai sur iPad confirme les événements réellement reçus et permet de mesurer le rendu avant optimisation.

**Fichiers concernés** — `playwright.config.mjs`, `playwright.performance.config.mjs`, `tests/browser/studio.spec.mjs`, `tests/performance/studio.spec.mjs`, `tests/editor.test.mjs`.

## 6B — Attribuer les contacts et protéger l’historique

À la rédaction du plan, le premier contact pouvait lancer un outil avant l’arrivée du deuxième doigt. Le début d’un trait pouvait vider la pile de rétablissement. La fin normale, l’annulation système et la perte de capture appelaient la même opération de validation.

### 6B.1 — Séparer les entrées

- Prévoir une préférence locale **Classique / Tablette** accessible avant le premier trait. Garder Classique par défaut sur ordinateur. Pendant les essais, activer Tablette explicitement. En 6H, proposer Tablette dès l’ouverture sur les appareils principalement tactiles validés. Sur un appareil hybride ambigu, rendre le choix visible avant toute édition au doigt.
- Utiliser le type de pointeur de chaque événement pour distinguer souris, stylet et contacts tactiles. La présence d’un stylet, fréquente aussi sur une tablette graphique de bureau, ne doit pas activer à elle seule le profil Tablette. La largeur de fenêtre commande uniquement la mise en page. Brancher un clavier ou un pavé tactile ne réinitialise ni le profil ni le geste.
- Distinguer dès le départ la vue 3D, les panneaux, les fenêtres de dialogue et les commandes de jeu. Une interaction commencée dans un panneau y reste, même si elle finit au-dessus de la scène.
- Suivre chaque contact par son identifiant jusqu’à sa fin. Capturer le pointeur qui dessine pour que la sortie du canevas ne valide pas le trait à mi-chemin. Éviter qu’un clic généré après un toucher répète la même action.
- En édition, un seul outil peut modifier la scène à la fois. Un second périphérique ne prend pas en charge le trait en cours. En jeu, distinguer déplacement, regard et boutons. Conserver le chemin actuel de la souris et des raccourcis.

### 6B.2 — Distinguer validation et interruption

| Événement | Résultat attendu pour le geste tablette |
|---|---|
| Contact accepté | Conserver l’état initial utile, sans retirer les actions rétablissables. Montrer immédiatement l’aperçu. |
| Fin normale avec modification (`pointerup`) | Intégrer le résultat une fois, créer une seule entrée d’historique et vider la branche de rétablissement. |
| Navigation, sélection seule, geste sans effet ou budget refusé | Conserver le contenu et les deux piles d’historique. Une sélection peut changer. |
| Interruption système (`pointercancel`) ou perte inattendue de capture (`lostpointercapture`) | Abandonner le geste en cours, restaurer son état initial et libérer les contacts. |
| Perte de capture consécutive à une fin déjà traitée | Ignorer la notification supplémentaire. |

Réutiliser les instantanés de `SceneProject` et le partage des scans immuables. Publier l’entrée d’historique à la validation. Un appel automatique à Annuler après une erreur aurait déjà supprimé les actions rétablissables.

- **Peinture et copies** — Jeter les aperçus interrompus avant leur insertion.
- **Sculpture, teinte, effets et déplacements** — Restaurer les données déjà modifiées, écarter les réponses de calcul devenues périmées et rafraîchir l’affichage. Préserver les modifications antérieures encore en calcul.
- **Logique** — Distinguer le déplacement en cours, le choix d’une destination et la validation d’une pose. Une interruption du déplacement restaure sa position de départ sans effacer le reste de la pose.
- **Changements de contexte** — Empêcher un changement d’outil, une ouverture de scène ou un passage en jeu de couper une édition en deux. Après mise en arrière-plan, rotation interrompant le geste ou perte de focus, repartir sans bouton ni contact bloqué.

**Validation attendue.** Interrompre chaque famille d’outils, y compris pendant une projection retardée. Comparer la scène avant et après, puis rétablir une action antérieure. Répéter avec 40 entrées d’historique pour vérifier qu’une interruption ne supprime pas la plus ancienne.

**Fichiers concernés** — `editorInput.ts`, `editorController.ts`, `sceneProject.ts`, `strokeTool.ts`, `logicEditor.ts`, `sdfEngine.ts`, `projectionQueue.ts` et leurs tests.

## 6C — Naviguer au doigt sans déplacer le pinceau

Le studio utilise déjà [OrbitControls](https://threejs.org/docs/pages/OrbitControls). Garder une seule caméra et sa cible. En mode tablette, attribuer les gestes tactiles à l’entrée du canevas puis appliquer les déplacements par les opérations publiques de la caméra. Éviter qu’un même contact soit aussi traité par les écouteurs tactiles internes de Three.js.

| Séquence sur la scène | Décision |
|---|---|
| Un doigt immobile puis un léger tremblement | Attendre un déplacement volontaire avant de tourner. Aucun outil ne démarre. |
| Un doigt puis deux | Repartir du centre et de l’écartement actuels des doigts. Combiner déplacement et zoom sans saut. |
| Deux doigts puis un | Reprendre la position du doigt restant comme nouvelle origine. |
| La pointe se pose après un geste de caméra | Stopper l’inertie au cadrage courant avant de projeter la pointe dans la scène. |
| La pointe se pose alors que des doigts restent sur l’écran | Donner la priorité au Pencil. Neutraliser ces contacts jusqu’à leur retrait. |
| Une paume ou un doigt arrive pendant le trait | Garder le même trait et le même cadrage. Exiger un nouveau contact pour reprendre la navigation. |
| Un troisième doigt ou une interruption survient | Suspendre la navigation ambiguë et attendre une séquence propre. |

Intercepter les gestes de zoom et de défilement uniquement sur la surface 3D. Préserver le défilement des panneaux et la saisie de texte. Respecter les limites de distance existantes et le recentrage. En mode Test, déplacer la caméra au doigt doit laisser la sonde en place. Éviter les commandes qui demandent de maintenir un doigt pendant un trait, car [le système peut ignorer ces contacts pour rejeter la paume](https://www.w3.org/TR/pointerevents3/).

**Validation attendue.** Peindre un trait, l’annuler, effectuer vingt zooms et rotations, puis le rétablir. Retrouver exactement le même projet. Répéter avec la paume posée avant, pendant et après le trait. Vérifier sur ordinateur l’orbite, le panoramique, la molette et les changements de périphérique.

**Fichiers concernés** — `editorInput.ts`, `editorViewport.ts`, `editorCursor.ts`, `editorController.ts`, `base.css`.

## 6D — Rendre le trait prévisible

### Pression et aperçu

1. Dans **Modeler**, le curseur **Pression** règle le relief ou le creux de 10 à 100 % à largeur constante sur une surface. Dans le vide ou sur le plan de construction, faire varier le rayon en préservant les proportions. Le Pencil module l’effet jusqu’à ce maximum. Au doigt et à la souris, le curseur fixe l’effet. Dans **Peindre**, **Teinter** et **Animer**, conserver la variation de taille. La sensibilité et la réponse **Fixe** ou **Pression** restent des réglages locaux.
2. Permettre de choisir **Fixe** dès le départ pour le [Pencil USB‑C, dépourvu de capteur de pression](https://www.apple.com/ca/fr/apple-pencil/). Une [pression isolée de 0,5](https://www.w3.org/TR/pointerevents3/#dom-pointerevent-pressure) ne suffit pas à reconnaître ce modèle. Conserver le même réglage pendant tout le geste.
3. Partager le calcul de la pose entre l’aperçu, les poignées et l’empreinte. Afficher le maximum au survol et la pression effective au contact. Un appui immobile conserve son maximum sans empiler de formes. Pour un tampon en attente, garder une seule empreinte par copie et permettre de régler la pression avant de poser.

### Précision et latence

1. Utiliser les positions intermédiaires disponibles dans [Safari 18.2 et les versions suivantes](https://webkit.org/blog/16301/webkit-features-in-safari-18-2/), après détection de la fonction. Traiter les mesures dans l’ordre, sans compter deux fois le mouvement final. Garder le chemin simple si la liste est absente ou vide.
2. Conserver les coordonnées en pixels CSS quand la résolution varie. Évaluer séparément le filtre actuel de deux pixels et l’espacement en 3D. Pour un mouvement rapide, échantillonner le parcours à l’écran puis le projeter sur la surface. Couper le trait si la profondeur change brutalement au bord d’un objet.
3. Conserver la surface de référence du premier contact pour le modelage et le plan initial pour la peinture dans l’air. Maintenir le budget de splats et les symétries. Regrouper le travail d’affichage par image sans accumuler de retard ni perdre la dernière position mesurée.
4. N’expérimenter les positions prédites que si le délai mesuré le justifie. Les afficher sur un aperçu remplaçable. Exclure ces points du projet, du mélangeur, de la projection de sculpture, de l’historique et des exports.

**Validation attendue.** Comparer un point immobile, un cercle lent, une diagonale rapide, un trait à pression croissante et un trait passant au bord d’une sphère. Vérifier la pression fixe, les copies miroir et rosace, les deux modes de peinture et le dernier point. Un trait continu reste annulable en une étape. Rejouer les mêmes cas à la souris pour confirmer que son espacement et son rayon n’ont pas changé.

**Fichiers concernés** — `editorSettings.ts`, `editorInput.ts`, `brushDabs.ts`, `strokeTool.ts`, `editorCursor.ts`, `editorGuides.ts`, `sculptPreview.ts`, `brushPanel.ts`.

## 6E — Rendre les six outils accessibles sans clavier

### 6E.1 — Organiser l’espace

- Garder une barre compacte avec outils, annulation, rétablissement, recentrage et fichiers. Laisser la taille du pinceau et la bascule Ajouter / Creuser à portée de main lorsque ces commandes s’appliquent. Rendre la palette repliable en paysage comme en portrait.
- Adapter les surfaces de contact en mode tablette. Les boutons à icône actuels occupent environ 28 × 29 pixels CSS et les poignées des curseurs 13 × 13. Viser des zones de 44 × 44 pixels CSS pour les actions fréquentes, puis vérifier le confort sur appareil en s’inspirant du [repère de 44 points d’Apple](https://developer.apple.com/videos/play/wwdc2024/10085/?time=845).
- Conserver la densité actuelle sur ordinateur. Vérifier les fenêtres étroites, les bords de l’écran, le clavier virtuel, les libellés français, le focus visible et les noms accessibles. Afficher les états actifs sans dépendre de la couleur ou du survol.
- Réutiliser les commandes existantes. Corriger l’écart entre le curseur de rayon limité à 1,8 et les raccourcis qui montent à 2,2. Un rayon choisi au clavier doit rester lisible et réglable au toucher, sans diminuer la plage disponible sur ordinateur.

### 6E.2 — Parcourir tous les modes

| Mode | Travail à prévoir | Essai sans clavier |
|---|---|---|
| Modeler | Exposer l’opération, la forme, le tampon, le tracé continu et la précision. | Poser une sphère, creuser en miroir et annuler uniquement le creux. |
| Peindre | Garder visibles le suivi de surface, la taille, la couleur et la texture. | Peindre la sphère puis tracer un ruban dans l’air. |
| Teinter | Rendre les trois canaux et le mélangeur manipulables au doigt. | Changer la couleur seule et vérifier que la matière reste identique. |
| Animer | Rendre accessibles l’effet, son intensité et la pause. | Animer le ruban puis suspendre et reprendre l’effet. |
| Objets | Séparer sélection, déplacement et placement. Proposer Horizontal / Vue, rotation, échelle, copies et suppression. | Déplacer un clone en hauteur puis placer une série et annuler la série en une action. |
| Logique | Agrandir les zones de sélection des ports. Garder le choix par liste, les champs X/Y/Z et les actions d’annulation explicites. | Relier une zone à une pose, modifier la pose, la valider, tester puis retirer le fil. |

En mode **Tester**, permettre de poser et déplacer la sonde avec le Pencil. Garder sa dernière position dans le monde lorsque la pointe se lève. Les doigts peuvent ensuite tourner la vue sans activer un capteur. À l’arrêt, supprimer la sonde temporaire et restaurer la pose de repos. Sur ordinateur, conserver le test par survol.

**Validation attendue.** Enchaîner les six essais en paysage puis en portrait. Réduire la fenêtre pendant l’édition. Aucune commande indispensable ne dépend d’un raccourci, d’une infobulle ou du survol. Vérifier que les actions tactiles et leurs équivalents sur ordinateur produisent les mêmes changements dans le projet.

**Fichiers concernés** — `index.html`, `src/styles/`, `toolbar.ts`, `controls.ts`, `brushPanel.ts`, `palette.ts`, `guides.ts`, `assemblyPanel.ts`, `logicPanel.ts`, `logicEditor.ts`, `wireRenderer.ts`.

## 6F — Sécuriser la sauvegarde et le passage d’un appareil à l’autre

1. Vérifier le sélecteur de l’app Fichiers pour JSON, PLY et SPLAT avec de vrais documents. Si le système grise une extension valide, prévoir une sélection plus large suivie de la validation existante. Conserver le glisser-déposer et le placement sous le pointeur sur ordinateur.
2. Distinguer **Enregistrer** dans la galerie locale et **Exporter le projet JSON** pour changer d’appareil. Tester le téléchargement puis la réouverture du fichier obtenu. PLY et SPLAT restent des exports géométriques. Attendre la fin des projections avant une capture 3D ou une vignette.
3. Garder les préférences de gestes, la sensibilité, la taille des panneaux et la qualité d’affichage hors du projet. Vérifier la lecture des anciens JSON v3 et v4, l’identité des scans, les liens entre clones et gadgets et la filiation des remix.
4. Préserver la dernière sauvegarde valide si l’espace manque, si un fichier est incorrect ou si l’utilisateur annule. Signaler clairement les modifications non enregistrées. Évaluer un brouillon local séparé après une modification validée, en mesurant d’abord le coût sur les scènes lourdes. Ne jamais remplacer silencieusement la création enregistrée.
5. Si l’ouverture depuis l’écran d’accueil est proposée, vérifier la galerie dans les deux contextes. [Apple décrit un stockage distinct pour l’app web autonome](https://developer.apple.com/videos/play/wwdc2023/10120/?time=190). Prévoir le transfert par JSON et rappeler les [limites du stockage local](https://webkit.org/blog/14403/updates-to-storage-policy/).

**Validation attendue.** Créer sur iPad une scène avec scan, peinture, clones et logique. L’exporter, la modifier sur ordinateur, la rouvrir sur iPad et comparer les données. Fermer puis relancer Safari après une sauvegarde. Tester aussi un fichier tronqué, un quota dépassé et un export pendant une projection lente.

**Fichiers concernés** — `filePanel.ts`, `creationLibrary.ts`, `fileTasks.ts`, `fileWorker.ts`, `sceneFile.ts`, `sceneSchema.ts`, `editorController.ts`, `tests/io.test.mjs`, `tests/fileWorker.test.mjs`.

## 6G — Jouer avec les pouces

1. Afficher les commandes tactiles uniquement en jeu sur le profil tablette. À gauche, un joystick de déplacement. À droite, une zone pour orienter la caméra, un réglage de distance et un bouton de saut. Rendre Course, Relais, Son et Éditer accessibles.
2. Suivre chaque contact indépendamment. Permettre de marcher, regarder et sauter ensemble. Un appui déclenche un saut, un deuxième appui permet le double saut. Maintenir le bouton ne répète pas l’action.
3. Alimenter le contrôleur de personnage existant. Conserver sa physique, ses collisions et sa simulation à 60 Hz. Éviter de doubler la vitesse ou les sauts lorsqu’une manette et l’écran sont utilisés ensemble. Garder les commandes clavier et manette actuelles.
4. À la sortie, à l’interruption ou à la perte de focus, relâcher les commandes maintenues. Vérifier le son après reprise et respecter l’état muet. Restaurer le cadrage d’édition et retirer toute commande de jeu de la zone de dessin.

**Validation attendue.** Dans le Jardin des orbes, collecter les deux orbes, activer le relais, revenir au relais sans perdre le score, sauter depuis la plateforme et revenir à l’édition. Le JSON exporté avant et après la partie doit être identique. Refaire le parcours au clavier et à la manette, en utilisant la chute pour vérifier le retour au relais avec la manette.

**Fichiers concernés** — `puppetController.ts`, `editorInput.ts`, `editorController.ts`, `logicEditor.ts`, `logic.ts`, `webAudioEngine.ts`, `overlays.css`, `tests/puppet.test.mjs`, `tests/logic.test.mjs`.

## 6H — Mesurer la fluidité et ouvrir l’accès progressivement

### Matériel de validation proposé

Ces exemples couvrent plusieurs capacités. Le premier essai doit privilégier l’iPad réellement destiné au studio. La [liste d’Apple](https://support.apple.com/fr-ca/108937) permet de choisir des combinaisons équivalentes.

| Configuration | Ce qu’elle permet de vérifier |
|---|---|
| iPad Air M2 avec Pencil Pro puis Pencil USB‑C | Comparer pression variable et pression fixe sur le même écran. Vérifier le survol. |
| iPad A16 avec Pencil de 1re génération ou USB‑C | Travailler sans survol et mesurer la charge sur un modèle différent. |
| iPad compatible avec Pencil de 2e génération | Vérifier le comportement avec un stylet plus ancien, en particulier sans survol. |
| iPad avec clavier et pavé tactile | Passer du Pencil au clavier, au pavé tactile et au toucher sans rechargement. |
| Ordinateur avec Chromium et Mac avec Safari | Rejouer la grille, y compris en fenêtre étroite. Compléter avec stylet de bureau et manette. |

### Protocole de mesure

1. **Comparer à charge égale.** Répéter trois fois le premier trait à froid, dix secondes de peinture, une rotation et un gros plan. Utiliser le Jardin des orbes, puis 100 000, 250 000 et 495 000 splats. À 500 000, tester la teinte, les effets, le creusement, la caméra, le jeu et le refus d’un ajout hors budget.
2. **Distinguer les délais.** Mesurer le temps entre contact et première commande de dessin, la cadence des mouvements, le temps de calcul de la surface et les intervalles entre images. Consigner les trois démarrages à froid et calculer la médiane et le 95e centile des intervalles entre images. Filmer la pointe et l’écran si un décalage reste perceptible. Le compteur d’images seul ne mesure pas ce décalage.
3. **Vérifier la tenue dans le temps.** Reprendre les mesures après quinze minutes, plusieurs imports et exports, une mise en veille et un retour depuis une autre app. Surveiller les rechargements, pertes du contexte graphique, blocages et écarts de qualité.
4. **Optimiser selon la cause.** Si les gros plans ralentissent, ajuster la résolution adaptative. Si la rotation ralentit, mesurer le tri des splats. Si le trait accumule du retard, examiner le nombre de projections et le coût des aperçus. Si l’export provoque un pic mémoire, examiner les copies temporaires. Une baisse de résolution ne doit modifier ni le projet, ni le point visé, ni les exports.

**Objectifs proposés pour l’iPad.** Viser 60 images/s dans le Jardin des orbes, avec un premier aperçu soumis au navigateur en deux images environ à 60 Hz. Pour les grandes scènes, documenter la plage mesurée par modèle. La capacité actuelle de 500 000 splats par scène reste inchangée, sans garantie de cadence sur chaque tablette. Ne supprimer aucun élément du projet pour atteindre la cible.

**Référence ordinateur.** Conserver les seuils existants du banc à 60 Hz, dont 59 images/s au minimum sur les gestes continus et moins de 34 ms pour le premier dessin à froid. Comparer à 6A sur le même matériel et avec la même version du navigateur.

**Fichiers concernés** — `resolution.ts`, `splatRenderer.ts`, `depthSorter.ts`, `splatAtlas.ts`, `projectionQueue.ts`, `tests/performance/studio.spec.mjs`, `README.md` et `docs/architecture.md`.

### Vérifications avant diffusion

- **À chaque phase**, conserver les tests existants et ajouter ceux du nouveau comportement. Vérifier le routage des contacts et les transitions d’historique avec les tests unitaires. Rejouer les parcours navigateur sous Chromium et ajouter une exécution WebKit séparée pour les scénarios compatibles.
- **Sur iPad physique**, valider pression, survol, paume, geste à deux doigts, clavier virtuel, audio et Fichiers. Utiliser si nécessaire [l’inspecteur Safari depuis un Mac](https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios). L’émulation seule ne valide pas la sensation du trait.
- **Avant activation générale**, documenter les combinaisons testées, les limites constatées et les gestes dans l’aide. Une régression des commandes ordinateur, une modification involontaire, une perte de données ou un outil bloqué doit être corrigé avant diffusion.
- **En cas de régression**, revenir au profil Classique entre deux gestes, conserver le projet et la galerie puis désactiver l’activation automatique du profil Tablette. Pouvoir couper séparément le lissage avancé et les prédictions pour isoler un problème de précision.

## Extensions facultatives après validation

| Extension | Condition de lancement | Premier essai |
|---|---|---|
| Inclinaison expressive | Le tracé de base est stable. | Orienter un ruban de peinture selon la direction du Pencil projetée sur la surface. Revenir à la tangente du trait si le stylet est vertical. Vérifier les symétries et la réouverture JSON. |
| App web sur l’écran d’accueil | Le transfert de créations entre les deux espaces de stockage est fiable. | Vérifier lancement, reprise et mise à jour. Tester séparément le fonctionnement hors ligne si retenu. |
| Fonctions avancées du Pencil Pro | Un geste prioritaire manque dans Safari ou les mesures justifient une intégration iPadOS. | Évaluer le [double toucher, le pincement et le retour haptique](https://developer.apple.com/videos/play/wwdc2024/10214/). Vérifier le roulement sur les versions ciblées. Garder une commande à l’écran pour chaque action. |
