[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-10 · Garder des arêtes nettes sous des touches larges

**Story à réaliser · P1 · Étape B · Web et iPad**
Prérequis fonctionnels — aucun

> Quand je choisis de larges touches sur les pierres d’une pyramide, je veux garder les marches et le contour des portes bien dessinés sans augmenter la précision de toute la scène.

## Comparaison à obtenir

Construire un escalier de cinq blocs et un linteau percé d’une ouverture. Activer **Gouache** avec **Épaisseur** à 1,50×. Prendre une vue de trois quarts contre le ciel. Les aplats doivent conserver leur grain large. Au sommet des contremarches, les touches deviennent progressivement plus petites et suivent le bord. Le bord intérieur du linteau reste dégagé.

Le moteur dispose déjà d’une [subdivision pour les formes fines](../../src/sdf/brickSampler.ts), du réglage **Précision** de 0,40 à 1,55× et des ordres [Affiner, Alléger et Réinit.](../../src/sdf/localDetail.ts). La nouvelle commande cible les variations d’orientation de la surface finale, y compris une découpe dans une grosse forme.

## Contrat d’atelier

1. Dans **Modeler → Détail**, proposer **Préserver les arêtes**. Afficher « Sculpture libre » ou le nom du modèle ouvert pour indiquer la cible. Toutes les copies d’un modèle reçoivent le résultat publié. L’option reste inactive sur peinture, sol et scans.
2. Laisser la fonction éteinte sur les scènes existantes. Proposer **Force** de 0 à 100 %, à 60 % à l’activation, et **Angle minimal** de 15 à 90°, à 40°. Une valeur faible détecte davantage de courbes.
3. **Voir les zones** signale les arêtes retenues et distingue les endroits forcés à la main par des hachures. Afficher le nombre de points initial, l’estimation puis le total calculé. Suspendre l’indication en jeu et lors de la capture.
4. Pendant un déplacement du curseur, montrer une estimation sur les briques visibles. Au relâchement, calculer la proposition complète sur toutes les briques concernées. Remplacer la géométrie cohérente en une fois. Laisser **Annuler** disponible pendant l’attente.
5. Sur le coin d’une marche, appliquer **Alléger**, puis **Réinit.** Le premier geste prime sur la détection. Le second retrouve le choix automatique. Désactiver l’option rend la densité manuelle initiale partout ailleurs.

## Décisions de calcul

| Situation | Règle de décision |
| --- | --- |
| Plan homogène | Aucun raffinement ajouté. Les centres éloignés de la bande gardent leurs valeurs et leur taille. |
| Bord vif, bord d’un creux ou soustraction | Mesurer la variation des normales dans un voisinage lié au pas de la grille. Réduire la taille et compléter la couverture dans cette seule bande. |
| Sphère lisse | Mesurer la variation locale au même pas. Éviter de traiter toute une petite forme comme un angle vif. Vérifier aussi les pointes déjà subdivisées. |
| Feuillet mince | Refuser le voisin de la face opposée. Conserver l’épaisseur, les trous et le bord extérieur. |
| Ordre local actif | Appliquer le dernier ordre explicite. La remise à zéro retourne au calcul automatique. Éviter de cumuler les subdivisions sur une même cellule. |

1. Évaluer le champ de distance composé après les unions, lissages et soustractions. Utiliser les [normales](../../src/sdf/normal.ts) de la géométrie, avant les variations de profil. Une retouche de couleur ne relance pas cette opération.
2. Construire une bande continue proposée sur deux pas de grille autour du changement. Prévoir des voisins supplémentaires autour des tuiles dans [la projection](../../src/sdf/projection.ts). Réutiliser une même règle de propriété pour le calcul intégral et le calcul incrémental.
3. Commencer avec un seul niveau de raffinement supplémentaire par rapport à la grille de base. Conserver les protections des formes fines déjà plus précises. Corriger ensemble le pas et le rayon dans [SurfaceBrick](../../src/sdf/surfaceBrick.ts). Éviter un trou aux raccords avec les touches qui restent larges.
4. Enregistrer les réglages sur la source. Partager le résultat géométrique entre ses exemplaires. Réévaluer les marques de surface dans leurs repères locaux. La caméra, le facteur de résolution et les performances du GPU ne décident jamais des centres sauvegardés.
5. Annuler le travail obsolète de [la file de projection](../../src/sdf/projectionQueue.ts) après un changement de sculpture. En cas de mémoire insuffisante, retrouver la version précédente, expliquer la limite et proposer une force plus faible. Les avertissements de points restent informatifs.

## Critères d’acceptation

- [ ] **10-A · Silhouette.** Sur l’escalier témoin, comparer à une silhouette géométrique de référence. Viser une réduction d’au moins 25 % du débordement au 95e centile dans les bandes d’arêtes, avec moins de 20 % de points ajoutés au modèle. Étalonner ces cibles sur la [mire](recette.md).
- [ ] **10-B · Aplats.** Sur un mur plan sans bord dans la région examinée, le nombre de centres et leurs valeurs restent identiques. Une retouche de couleur ne déclenche aucun nouveau calcul de densité.
- [ ] **10-C · Continuité.** Traverser une limite de tuile, le bord d’une soustraction et une rampe. Aucun trou supplémentaire ou bande en double. Le calcul incrémental et le chargement complet coïncident.
- [ ] **10-D · Manuel.** Tester les trois ordres sur la même zone, à deux niveaux de précision globale. La règle de priorité est la même après annulation et réouverture.
- [ ] **10-E · Caméra.** Tourner autour du modèle et modifier la résolution. À pose fixe, les positions et la distribution restent identiques. Aucun saut de silhouette en passant de l’édition au jeu.
- [ ] **10-F · Charge.** Franchir le seuil de 800 000 points sur une scène de test, interrompre, puis recommencer. La création reste récupérable et la file n’applique aucune réponse d’un état annulé.

**Tests à étendre** — [détail](../../tests/detail.test.mjs), [détail dans l’atelier](../../tests/browser/detail.spec.mjs), [projection](../../tests/projection.test.mjs), [visibilité](../../scripts/check-visibility.mjs) et [charge](../../tests/performance/studio.spec.mjs).
