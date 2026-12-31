[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-13 · Enregistrer les plans de la création

**Story à réaliser · P1 · Étape D · Web et iPad**
Prérequis fonctionnels — aucun

> Quand je trouve une belle composition, je veux la nommer et y revenir après avoir sculpté un détail. Je veux pouvoir choisir exactement la vue que verra la prochaine personne qui ouvrira ma création.

## Résultat attendu

Enregistrer **Allée** depuis la [vue A](references.md), **Médaillon** en cadrant plus serré et **Bassin** depuis le bord de l’eau. Retoucher une palme de très près. Rappeler Allée en un geste et retrouver les deux gardiens à la même place. Choisir Médaillon pour l’ouverture, enregistrer depuis le bassin, puis rouvrir.

Aujourd’hui [GalleryView](../../src/types.ts) contient la position, la cible et le plan lointain. [EditorViewport](../../src/editor/viewport/editorViewport.ts) utilise une perspective de 46°, ajuste le zoom selon le format et garde jusqu’à huit cadrages temporaires. La Galerie peut rouvrir le dernier point de vue. Les nouveaux plans appartiennent à l’auteur et doivent aussi voyager dans le JSON.

## Parcours

1. En édition de scène, ouvrir **Réglages → Caméra et gestes → Plans → Mémoriser cette vue**. Terminer le mouvement de caméra en cours. Montrer une vignette sans guides et un nom proposé « Plan 1 ». Accepter de 1 à 60 caractères après retrait des espaces aux extrémités. Prévenir en cas de doublon.
2. Afficher l’**Angle de champ vertical** de 20 à 90° par pas de 1°, valeur initiale 46°. À position et cible fixes, un angle faible resserre le cadre. Permettre le retour à 46° et afficher le recadrage de la carte de Galerie au format 8∶5.
3. **Enregistrer** crée le plan. Une carte montre nom, champ, aperçu et éventuelle mention **À l’ouverture**. Prévoir douze plans par création dans cette première proposition. À la limite, proposer de mettre à jour une carte existante.
4. Toucher la carte pour rappeler la caméra. Une orbite ultérieure est libre. **Mettre à jour avec la vue actuelle** montre côte à côte le cadre enregistré et le cadre actuel, puis confirme le remplacement. Prévoir **Renommer**, **Dupliquer** et **Supprimer**.
5. **Utiliser à l’ouverture** déplace l’indicateur sur une seule carte. Confirmer la suppression du plan choisi en annonçant la reprise du comportement précédent. **Annuler** restaure le choix et les données.
6. Désactiver la création ou l’écrasement d’un plan pendant une sculpture, une pose provisoire, l’édition isolée d’un modèle ou une partie. Expliquer comment revenir à l’édition de scène. Garder la navigation habituelle disponible.

## Priorités et propriétés

| Action | Vue utilisée et effet sur la création |
| --- | --- |
| Rappeler un plan | Appliquer instantanément ses paramètres. Empiler la vue précédente pour **Retour** sans entrée d’annulation ni modification du fichier. Un second rappel identique ne remplit pas la pile. |
| Ouvrir avec un plan d’ouverture | Employer ce plan dans la Galerie, le JSON et le remix. La vignette de projet est rendue depuis ce plan. L’orbite utilisée pour sauvegarder est restaurée après la capture. |
| Ouvrir sans plan choisi | Conserver la priorité actuelle de la vue de Galerie, puis de la vue initiale du projet, puis du cadrage de l’atelier. Le JSON garde sa vue initiale. |
| **Recentrer la caméra** | Rappeler le plan d’ouverture s’il existe. Sinon, reprendre la vue initiale du projet à 46°. Préserver la commande de cadrage de sélection. |
| Passer en jeu | Sauvegarder la caméra d’édition complète. Employer la caméra du pantin et son champ habituel. Restaurer le cadre d’édition à la sortie, sans toucher au départ du pantin. |
| Changer de format | Conserver la pose et l’angle nominal. Recalculer la projection et l’ajustement portrait avec la règle actuelle. Le retour au même format doit restituer le cadrage. |

## Implémentation, limites et données

- Stocker des plans avec identifiant stable, nom, position, cible, plan lointain et champ vertical dans [SceneProject](../../src/editor/sceneProject.ts). L’identifiant d’ouverture est facultatif. Réserver un bloc optionnel pour [la mise au point](14-mise-au-point.md). L’exposition et l’ambiance restent communes à la scène.
- Centraliser la restitution dans [la vue](../../src/editor/viewport/editorViewport.ts). Interrompre l’inertie et le vol, recalculer matrices, distance orbitale, limites, projection, visibilité et curseur. Ajouter le champ à la pile **Retour**. Vérifier aussi [le cadrage de sélection](../../src/editor/viewport/selectionFrame.ts) avec l’angle courant.
- Valider coordonnées finies, cible distincte, distance autorisée, plan lointain au-delà de la cible et champ valide. Conserver le repli actuel d’un ancien signet incorrect. Un nouveau plan mal formé doit être identifié lors de la validation des extensions.
- Au moment de [sauvegarder](../../src/ui/filePanel.ts), capturer et écrire la même révision. Générer les miniatures des plans à la demande et les invalider après changement de contenu. Garder les images de cache hors du JSON et de l’historique. Un échec d’encodage restaure aussi la caméra.

## Critères d’acceptation

- [ ] **13-A · Fidélité.** Sur Allée, même format et effets figés, rappeler le plan après dix orbites et deux cadrages de sélection. Les positions projetées des deux gardiens et du centre du disque restent à moins de 1 px du témoin.
- [ ] **13-B · Champ.** Rappeler un plan à 24°, un autre à 70°, puis revenir deux fois. Vérifier le point touché sous le curseur et le passage portrait, paysage, portrait.
- [ ] **13-C · Ouverture.** Avec Médaillon choisi, enregistrer depuis Bassin. La vue d’édition reste Bassin. La carte, le remix et la réouverture pointent vers Médaillon.
- [ ] **13-D · Histoire.** Rappeler n’ajoute aucune entrée. Dupliquer, renommer, remplacer, supprimer puis annuler chaque action rétablit les bons plans et le bon choix d’ouverture.
- [ ] **13-E · Jeu.** À 20° comme à 90°, la caméra de jeu retrouve son champ normal et le pantin son départ. La sortie retrouve exactement le cadre d’édition.
- [ ] **13-F · Robustesse.** Tester nom vide, doublon, treizième plan, échec de vignette et vue ancienne invalide. Aucun remplacement silencieux et aucune caméra immobilisée.

**Tests à étendre** — [navigation](../../tests/navigation.test.mjs), [caméra en atelier](../../tests/browser/navigation.spec.mjs), [Galerie](../../tests/browser/gallery.spec.mjs), [manette](../../tests/padCamera.test.mjs) et [fichier](../../tests/io.test.mjs).
