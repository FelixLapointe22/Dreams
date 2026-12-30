[Retour au dossier](README.md) · [Outils](03-outils.md) · [Parcours](04-parcours.md) · [Recette](06-recette.md)

# 07 · Correspondance des commandes

Cette table sert à vérifier la migration. Les codes de la dernière colonne renvoient au [plan de recette](06-recette.md). A à F sont les repères de [l’atelier](01-atelier.md).

**Méthode.** Relever dans les deux fichiers HTML les éléments `button`, `input`, `select`, `textarea`, `details`, `summary` et `canvas` ayant un identifiant. Les **64 identifiants** de la base sont présents parmi les **83 identifiants** de la version locale étendue. Les 19 identifiants supplémentaires figurent dans un tableau distinct. Les thèmes sans identifiant, les contrôles créés en cours d’exécution et les commandes gestuelles sont traités séparément. Ce comptage mesure la couverture des points d’entrée identifiés.

## Socle commun

| Identifiants actuels | Emplacement V2 | Comportement ou décision | Test |
| --- | --- | --- | --- |
| `preset-select` | A → Scènes de départ | Afficher le nom actif et protéger les changements | F06 |
| `toggle-sidebar-btn` | F → outil actif | Remplacer le panneau permanent par l’ouverture de la fiche | V07 |
| `mode-sculpt-btn` | F → Modeler | Conserver `sculpt` | O01 |
| `mode-paint-btn` | F → Peindre | Conserver `paint` | O03 |
| `mode-coat-btn` | F → Teinter | Conserver `coat` | O04 |
| `mode-effects-btn` | F → Animer | Conserver `effects` | O05 |
| `mode-assembly-btn` | F → Objets | Conserver `assembly` | O06 |
| `undo-btn`, `redo-btn` | B | Une paire de boutons, disponibilité réelle | G02, G09 |
| `possess-play-btn`, `unpossess-btn` | D | Un emplacement pour Jouer et Éditer, selon l’état | J02 |
| `reset-view-btn` | C → Caméra | Recentrer | G06 |
| `export-json-btn` | A → Fichiers → Exporter | Accès direct depuis A si seul format disponible | F05 |
| `guide-mirror-btn`, `guide-grid-btn` | C → Guides | Miroir et Grille | O02 |
| `guide-kaleido-btn`, `kaleido-count-input` | C → Guides → Rosace | Activer et choisir le nombre de branches | O02 |
| `guide-snap-btn` | C → Guides et E → Peindre | Même état de suivi de surface | O03 |
| `guide-pause-btn` | C → Animation et E → Animer | Pause des effets ou de la simulation selon le contexte | O05, O10 |
| `toggle-atmo-btn`, `guide-lighting-btn` | C → Lumière | Ciel du monde et éclairage de travail distincts | O02, O12 |
| `slider-sun-azimuth`, `slider-sun-elevation` | C → Lumière | Direction et hauteur du soleil | O12 |
| `slider-sun-intensity`, `slider-fog-density`, `slider-wind-strength` | C → Lumière | Intensité, brume et vent | O12 |
| `op-add-btn`, `op-sub-btn` | E → Modeler | Ajouter et Creuser avec cibles séparées | V03, O01 |
| `app-smear-btn`, `app-stamp-btn` | F → Modeler | En continu et Tampon | G08 |
| `prim-sphere-btn`, `prim-box-btn`, `prim-cylinder-btn`, `prim-capsule-btn`, `prim-torus-btn` | E → Forme | Cinq miniatures et cinq noms | O01 |
| `slider-blend`, `slider-detail` | F → Modeler | Fusion locale et précision globale dans deux sections | O01, O12 |
| `slider-radius` | E → Taille | Piste et valeur numérique liées au même rayon | G03, G07 |
| `slider-anisotropy`, `slider-opacity` | F → Peindre | Étirement et opacité | O03 |
| `coat-ch-tint`, `coat-ch-finish`, `coat-ch-style` | E ou F → Teinter | Cases indépendantes des trois canaux | O04 |
| `slider-effect-amt`, `slider-hue-cycle` | F → Animer | Intensité et variation de teinte dans le temps | O05 |
| `asm-tool-stamp`, `asm-tool-select` | E → Objets | Placer et Sélectionner | O06 |
| `slider-multiclone-count`, `slider-clone-arc` | F → Objets → Série | Copies et courbure | O06, F04 |
| `slider-clone-scale`, `slider-clone-rot`, `slider-clone-tint` | F → Objets → Transformation | Taille, rotation et teinte de la cible indiquée | O06 |
| `delete-clone-btn` | F → Objets → Sélection | Supprimer l’instance et traiter ses références | O06 |
| `input-color-hex` | E → Couleur | Teinte personnalisée | V08 |
| `mixer-wheel`, `mixer-spin-btn` | Couleur → Mélangeur | Aperçu et lecture / arrêt | O03 |
| `mixer-add-btn`, `mixer-reset-btn`, `slider-jitter` | Couleur → Mélangeur | Ajouter une goutte, réinitialiser et doser la variation | O03 |
| `slider-wax-metal`, `slider-roughness`, `slider-glow` | F → Matière | Cire, métal, rugosité et lueur | O04 |
| `slider-looseness`, `slider-ruffle` | F → Texture | Épaisseur et relief | O04 |

## Contrôles supplémentaires dans la version étendue

| Identifiants | Destination et décision | Test |
| --- | --- | --- |
| `files-btn`, `close-files` | A → Fichiers, fermer et restituer le focus | V06 |
| `project-name`, `project-author` | A → Scène actuelle, formulaire d’identité | V04, F01 |
| `save-scene`, `remix-scene` | A → Enregistrer ou Créer un remix | F01, F02 |
| `choose-file`, `scene-file` | A → Importer, sélection locale et dépôt facultatif | F03 |
| `scan-fit`, `scan-reduce` | Importer → Options du scan | F04 |
| `export-ply-btn`, `export-splat-btn`, `bake-light` | Exporter → Capture 3D et choix d’éclairage | F05 |
| `mode-logic-btn` | F → Logique, charger les outils à la demande | O07 |
| `clone-tag` | F → Objets → Étiquette | O07 |
| `play-mute-btn` | Son du jeu et du test, état partagé | J03 |
| `section-coat-material`, `section-style-flecks` | Dépliants Matière et Texture dans les fiches concernées | O04 |
| `thermometer-hud` | C → Capacité et alerte de seuil | F04, F07 |

Les trois derniers identifiants de sections existent aussi comme conteneurs non interactifs dans le socle. La version étendue en fait des éléments dépliables. Leurs fonctions de fond sont communes aux deux versions.

## Contrôles sans identifiant fixe et états dynamiques

| Repère dans l’interface existante | Traduction V2 | Test |
| --- | --- | --- |
| Thèmes `data-theme` | `dusk`, `dawn`, `daylight` et `biolum` deviennent Crépuscule, Aube, Jour et Nuit | O12 |
| Bouton du menu Guides, résumés HTML dépliables | Accès par C et sections étiquetées avec état ouvert / fermé | V06 |
| `swatch-btn-{i}`, `profile-{clé}-btn`, `effect-{clé}-btn` | Neuf pigments, cinq textures et six états de mouvement. Conserver les identifiants du moteur. | O03, O04, O05 |
| `bp-{id}-btn`, catalogue de scans et état sélectionné | Gérer le remplacement de la collection lors d’un import, chargement ou retour d’historique | O06, F03 |
| `data-gadget`, `logic-selection` et formulaire de propriétés | Sept catégories de gadgets, choix par liste et position XYZ | O07 |
| Connexions, source, cible, combinaison, signal et poids | Une fiche Fils commune aux connexions par geste ou par liste | O08 |
| `logic-record-btn`, validation et annulation | Bandeau de pose clé et cible ou ciel seul | O09 |
| `logic-test-btn`, sonde, jauges et son | Tester, suspendre, reprendre et arrêter, fonctionnement sans survol | O10 |
| Lignes de galerie, ouverture et suppression | Mes créations, confirmation nommée et traitement des erreurs | F01, F08 |
| Messages, état du traitement et dépôt de fichier | Message annoncé et action de récupération au bon endroit | F02, F06, F07 |
| Statistiques de rendu, du jeu et de capacité | Réglages → Capacité en édition, compteur de score et relais en jeu | F04, J02 |
| Raccourcis affichés et bandeau de possession | Aide contextuelle selon l’entrée. Commandes tactiles de jeu et sortie | J01 à J05 |
| Gestes du canevas et coordonnées de la vue | [Arbitrage et interruptions](02-gestes.md), sans bouton permanent supplémentaire au Pencil | G01 à G08 |

## Nouveaux comportements à budgéter

La migration de contrôles ne couvre pas à elle seule les besoins suivants. Les compter explicitement dans les lots techniques.

| Besoin V2 | Lot | Preuve |
| --- | --- | --- |
| Cibles agrandies, repli et palette à droite | 1 | V02 à V04 |
| Accès aux détails par toucher répété et appui long facultatif | 1 | V07 |
| Profils Doigt et Pencil, réglage simultané et retour arrière transactionnel | 2 | G01 à G05 |
| Visée décalée et validation du tampon au doigt | 2 | G08 |
| Historique étendu au ciel et à la précision | 3 | O12 |
| Placement par deux points, transformation numérique et confirmation d’une série réduite | 4 | O06, F04 |
| Test au doigt et commandes de partie simultanées | 4 | O10, J01 |
| Avertissement de réduction avant import et sauvegarde avant remplacement | 5 | F04, F06 |
