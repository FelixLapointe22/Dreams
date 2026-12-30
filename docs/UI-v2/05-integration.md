[Retour au dossier](README.md) · [Plan de recette](06-recette.md) · [Correspondance](07-correspondance.md)

# 05 · Intégration et livraison progressive

## Partir de la bonne base

Le projet est un éditeur de mondes interactifs en TypeScript, Vite et Three.js. L’interface V2 peut se construire avec les contrôles HTML, les styles et le rendu déjà présents. **La première décision technique consiste à identifier la version qui recevra la refonte.** Les noms des composants donnés ci-dessous désignent des responsabilités proposées.

| Sujet | Base versionnée examinée, `2370900` | Version locale observée pour la maquette |
| --- | --- | --- |
| Point de départ | Île Clairière, cinq modes | Jardin des orbes, six modes et commandes en français |
| Composition | [index.html](../../index.html), [src/main.ts](../../src/main.ts), [src/style.css](../../src/style.css) | Montage réparti entre `src/ui/` et `src/styles/` |
| Gestes | [DreamsEditorController.bindEvents](../../src/editor/editorController.ts) | `editorInput.ts`, `tools/strokeTool.ts`, `viewport/editorViewport.ts` |
| Historique | État des volumes, traits et clones, limite de 40 retours | `sceneProject.ts`, sélections, graphe, scans partagés et limite de 40 retours |
| Capacité | [MAX_SPLATS](../../src/types.ts) de 120 000 | 500 000 pour la scène et réserve distincte du personnage |
| Fichiers | Export JSON v3 | Lecture des anciens projets compatibles, JSON v4, galerie locale, PLY et SPLAT |
| Logique | Décrite dans la [feuille de route](../roadmap-phases-4-5.md) | Gadgets, fils, pose clé, test, son et jeu |
| Vérifications disponibles | `npm run build` | `npm run check` et `npm run test:browser` dans cette autre version |

Ces deux colonnes ne correspondent pas à deux configurations à maintenir durablement. La version locale plus riche comporte des travaux non intégrés au point de départ de ce dossier. **Recommandation** — stabiliser cette base avant de brancher les six modes. En attendant, les fonctions communes peuvent être vérifiées avec Île Clairière et les cinq modes disponibles. Écarter les destinations indisponibles du rendu et de la navigation au clavier. Ne jamais simuler le sixième outil ou une sauvegarde réussie.

Les [spécifications d’origine](../specifications-1-2-3.md), le [plan général](../high-level-plan.md) et le [résumé du dépôt](../../README.md) donnent le contexte du moteur. Les commandes vérifiées sur les deux surfaces sont recensées dans la [matrice de correspondance](07-correspondance.md).

## Responsabilités

| Élément V2 | Responsabilité | Raccordement recommandé |
| --- | --- | --- |
| Atelier | Calcule les marges utiles, le repli des barres, la main et l’ordre de focus | Racine `#app` et conteneur de rendu existants |
| Barre des modes | Rend les modes disponibles, leur sélection et l’accès aux réglages | `EditorMode`, mode de brosse, mécanisme de changement de mode du contrôleur |
| Palette | Lit le mode et la sélection, émet des intentions pour la forme, l’opération, la taille et le pigment | Contrôles de brosse, palette et assemblage existants |
| Gestionnaire de fiches | Garantit une seule fiche ouverte, traite Retour, fermeture extérieure et restitution du focus | Fiches d’outil, guides, lumière, fichiers et dialogues |
| Répartition des gestes | Attribue chaque pointeur, arbitre outil et caméra, gère la fin ou l’interruption | Point d’entrée des événements, projection du curseur et contrôleur de caméra |
| Édition provisoire | Conserve l’état avant geste, expose un aperçu puis valide ou abandonne | Outils et historique du projet, file de projection si disponible |
| Jeu et test | Isole les états de session et additionne les commandes simultanées | [Personnage](../../src/editor/puppetController.ts), physique, logique et son disponibles |
| État du projet | Publie capacité, état de sauvegarde, tâches en attente et indisponibilités | `onStats`, historique, fichiers, disponibilité de la surface |

### États indépendants à conserver

- **Projet sérialisé.** Géométrie, peinture, objets, précision, ciel, départ et, selon version, graphe, scans et généalogie. Les formats et les identifiants existants restent inchangés.
- **Session de création.** Outil, paramètres de brosse, sélection, caméra et guides. Les conserver lors d’un aller-retour en jeu. Invalider les références à un objet absent lors d’un changement de scène.
- **Présentation locale.** Position du rail, profil tactile, taille des textes, contraste, mouvement réduit, raccourci de jeu, aides déjà vues. Une clé locale versionnée peut les conserver si le stockage est accessible. À défaut, revenir aux réglages de la session.
- **État transitoire.** Fiche, contact, saisie, prévisualisation, calcul et message. Ils ne sont ni des propriétés de la scène ni une source de modifications non enregistrées.
- **Simulation.** Signaux, mouvement temporaire, progression, relais et personnage. Abandonner ces valeurs à la sortie. Une pose clé validée est une modification du projet distincte de l’exécution.

La valeur du rayon, la sélection ou le mode actif doivent avoir une seule source d’autorité. Ne pas synchroniser deux copies éditables entre le DOM et le moteur. Un changement du clavier, du rail ou de la fiche actualise le même état et le même aperçu.

## Flux et exclusions

| État | Entrée | Autorisé | Sortie |
| --- | --- | --- | --- |
| Édition libre | Scène chargée ou retour | Outils, navigation, réglages, fichiers, jeu | Début de geste ou d’action |
| Geste actif | Contact reconnu | Geste propriétaire et réglage simultané du rayon au Pencil | Valider une fois ou abandonner |
| Placement en attente | Visée au doigt terminée | Repositionner, recadrer, régler, poser ou annuler | Validation explicite ou annulation |
| Enregistrement de pose | Pose clé sélectionnée | Modifier la copie de travail et son ciel | Valider ou annuler |
| Test | Logique → Tester | Sonde, pause, signal, son, captures et sortie | Arrêter ou démarrer une partie propre |
| Jeu | Jouer | Commandes du personnage, caméra du jeu, pause, retour | Éditer ou Échap |
| Fichiers | Projet → Fichiers | Saisie, sélection, opérations disponibles pour la session | Fermer, ouvrir un document validé ou revenir sur échec |

Traiter les fichiers comme une surface qui suspend l’état sous-jacent. En test, y permettre la consultation et l’export. Arrêter le test avant toute ouverture, tout import ou toute écriture qui change le document actif. Les mutations concurrentes restent verrouillées pendant la transaction. Une confirmation prend la priorité sur une fiche, puis sur le canevas.

## Le point technique le plus risqué

Dans la base examinée, un premier contact principal peut appeler `pushUndoState()` puis déposer immédiatement de la matière. Le gestionnaire de fin sert aussi pour `pointercancel`. Dans la version avancée, le premier pointeur est réservé, le début du geste peut déjà modifier la matière et la perte de capture passe par la fonction de fin. Faire apparaître une barre pour tablette sans résoudre cette question laisserait des marques à l’amorce d’un zoom.

### Transaction recommandée

1. Relever l’identité du document, la sélection, la surface visée et les paramètres nécessaires. Tant que le contact est ambigu, conserver l’empreinte et les points sans écrire dans la pile d’annulation.
2. Au début réel du geste, isoler les enregistrements susceptibles d’être modifiés. Les rubans et séries peuvent rester en aperçu. Pour la sculpture, conserver la surface initiale de projection. Pour la teinte et les déplacements, conserver les valeurs d’origine. Un clone modifié en place demande une copie avant mutation.
3. Pendant le geste, rendre immédiatement l’aperçu. Regrouper les mises à jour de rendu par image. Ne pas cloner les scans à chaque événement. Les contacts du rail ne sont jamais transmis aux contrôles de caméra.
4. **Valider** uniquement si le contenu diffère. Ajouter alors l’état initial à l’historique, respecter la limite de 40, puis vider les rétablissements. Un réglage continu sur un objet correspond à une seule entrée entre prise et relâchement.
5. **Abandonner** sur annulation, pincement prioritaire ou interruption. Restaurer données et sélection, supprimer l’aperçu, invalider les calculs devenus obsolètes. Conserver les deux piles et l’état enregistré. Appeler simplement Annuler après un dépôt aurait déjà perdu les rétablissements antérieurs.
6. Marquer la transaction terminée avant de relâcher les captures. Une notification tardive ne doit ni reproduire l’action ni l’annuler une deuxième fois.

**Extension nécessaire.** Les deux versions conservent les volumes dans les instantanés d’annulation. Il manque le ciel et la précision globale. Étendre explicitement la portée de l’historique pour ces modifications de projet. Vérifier le retour du ciel et de la précision après annulation, y compris si une projection était en attente. Le passage d’un outil à l’autre et les préférences restent hors historique.

## Contraintes de réalisation

- Conserver le canevas en pleine fenêtre. Projeter à partir des coordonnées du pointeur dans le rectangle réellement affiché. Éviter une double correction par le rapport de pixels de l’écran. Recalculer après rotation et redimensionnement.
- Désigner un seul arbitre des entrées avant les outils et `OrbitControls`. Empêcher une caméra et un pinceau de traiter le même contact. Restaurer les écouteurs et captures lors de la destruction de la vue.
- Préserver les contrôles natifs accessibles, les libellés français et les identifiants réutilisables. Un seul élément par identifiant. Conserver le focus et le point d’insertion pendant une mise à jour de valeur.
- Utiliser [le moteur SDF](../../src/sdf/sdfEngine.ts), [le rendu](../../src/splats/splatRenderer.ts) et [les instances](../../src/editor/assemblySystem.ts) comme sources des aperçus et du coût. Garder la sélection et les repères en dehors des exports.
- Pour la version avec calculs différés, attacher un numéro de révision à chaque tâche. Un résultat ancien ne remplace pas une édition plus récente. Attendre `whenSurfaceReady()` pour la capacité finale, la vignette et la capture géométrique. Le JSON peut utiliser le modèle validé sans attendre une nouvelle projection.
- Échantillonner la télémétrie de l’interface à basse fréquence, par exemple quatre mises à jour par seconde pour une fiche visible. Ne pas reconstruire le DOM du rail à chaque déplacement. Garder les icônes décodées et suspendre les aperçus masqués.
- En cas de charge élevée, réduire d’abord les effets de présentation puis, si nécessaire, la résolution de travail du rendu pendant le geste. Préserver le document et la précision de la capture. Évaluer la consommation et la stabilité sur l’iPad cible avant de fixer une politique automatique.

## Lots proposés

| Lot | Travail livrable | Dépendance | Critère de passage |
| --- | --- | --- | --- |
| 0 · Référence | Choisir la révision d’intégration, relever les commandes, capturer les parcours et les temps initiaux | Version reproductible | Base, scènes, appareils et écarts documentés |
| 1 · Atelier | Boutons A à D, barre F, palette E, accès aux réglages de Modeler, disposition adaptable et six ressources d’outil pour la cible finale | Lot 0 | Aspect proche de l’image, cibles accessibles, aucun contrôle sans action |
| 2 · Geste complet | Arbitrage des entrées, brosse, tampon, caméra, historique, jeu tactile minimal et retour | Lot 1 | Réussite du parcours Modeler sur iPad, sans dépôt parasite |
| 3 · Matière | Peindre, Teinter, Animer, pigments, guides, lumière, historique global et capacité | Lot 2 | Parité des paramètres et des effets, gestes de bureau préservés |
| 4 · Monde jouable | Objets, logique, fils, test, pose, audio, progression, pause, manette | Lot 2 et moteur de logique pour ses fonctions | Dalle animée et jardin jouables puis édition restaurée |
| 5 · Documents | Menu Projet, galerie, remix, import et exports | Lot 1 et services de fichiers disponibles | Réouverture indépendante, échec sans perte, fichiers compatibles |
| 6 · Validation | Accessibilité, profils d’iPad, vérification visuelle et performances | Lots applicables précédents | Aucun défaut bloquant et résultats consignés dans la recette |

Les lots 3 à 5 peuvent avancer séparément après stabilisation des contrats d’état. La vérification de chaque lot inclut les accès au clavier et au doigt. La campagne finale ne doit pas être le premier essai de ces modalités.

**Retour arrière.** Durant la transition, rendre l’interface initiale ou la V2 à l’aide d’une préférence de développement. Monter une seule interface et un seul gestionnaire de gestes à la fois. Vérifier qu’un projet enregistré en V2 se rouvre avec l’ancienne interface du même moteur, puis retirer l’ancienne présentation après validation. Aucun changement de schéma ne doit être nécessaire pour cette bascule.

## Décisions qui nécessitent une observation

| Arbitrage | Proposition initiale | Déclencheur de révision |
| --- | --- | --- |
| Main dominante | Rail gauche, inversion explicite dans Gestes | Le pouce quitte le bord ou couvre la visée lors des tests |
| Tampon | Confirmation au doigt, pose directe à la pointe | Trop de validations accidentelles ou ralentissement des séries |
| Accès aux détails | Deuxième toucher du mode actif, appui long facultatif | Une personne ne trouve pas Fusion après l’indication initiale |
| Ordinateur | Tab pour naviguer, raccourci de jeu facultatif | Conflit avec une aide technique ou perte de fluidité constatée |
| Charge de référence | Mesurer sur l’iPad le moins puissant retenu et un modèle récent | Cadence irrégulière ou perte du contexte sur une scène représentative |
| Format final | Garder le web comme chemin de vérification initial | Une fonction indispensable échoue sur matériel réel et sans alternative web acceptable |
