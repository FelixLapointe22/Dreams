[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-08 · Peigner le grain d’une sculpture ou d’un trait

**Story à réaliser · P1 · Étape B · Web et iPad**
Prérequis fonctionnels — [QV-01](01-matiere-locale.md) et [QV-03](03-retouche-traits.md)

> Quand je trace la nervure d’une palme, je veux orienter les brins de chaque côté vers sa pointe. Je veux pouvoir recoiffer une partie sans changer la forme ou la couleur de la feuille.

## Résultat visuel

Observer une feuille de face puis en lumière rasante. Les brins convergent vers la pointe, y compris sur la partie qui se courbe. Sur une sphère voisine, trois passages dessinent des mèches qui épousent la surface. Tourner la caméra et l’objet. Les mèches doivent rester attachées à leur support.

La [projection des sculptures](../../src/sdf/surfaceBrick.ts) choisit actuellement une rotation issue d’une graine, avec une dispersion plus étroite pour les brins ou l’effet directionnel. Les [traits peints](../../src/splats/paintSplats.ts) partent de leur tangente de dessin. Il manque un moyen de décider après coup de l’orientation locale.

## Parcours et valeurs proposées

1. Sélectionner **Teinter → Zone → Texture → Peigne**. Afficher une flèche dans le disque de brosse et trois petits traits témoins. Choisir **Sculpture** ou **Trait peint** avec les règles de [QV-03](03-retouche-traits.md).
2. Balayer lentement la base de la feuille vers la pointe. Le premier mouvement significatif donne le sens. À l’arrêt, conserver la dernière direction tant que le contact reste actif. Une pression immobile seule ne crée aucune retouche.
3. Repasser à 45° sur le tiers extérieur, puis peigner en sens inverse. Proposer **Alignement** de 0 à 100 %, initialement 75 %, et **Dispersion** de 0 à 45°, initialement 8°. Réutiliser le rayon et la dureté de la zone.
4. Activer **Aperçu des directions** pour voir les orientations sur une matière ronde ou très peu contrastée. Limiter le nombre de flèches visibles et les retirer à la fermeture, dans les captures et en jeu.
5. Choisir **Effacer la direction** sur un tiers de feuille. Retrouver la tangente d’origine sous la retouche. Le pigment, la finition, le profil et les variations d’épaisseur restent en place.

## Règles de geste

- Réutiliser le verrouillage de cible, le premier plan et les interruptions de [QV-01](01-matiere-locale.md). Au début du contact, mémoriser le repère du support. Pour un ruban animé, utiliser la pose d’interaction de QV-03.
- Filtrer les petits déplacements. Proposition initiale de 3 px CSS de mouvement cumulé pour donner un cap. Rééchantillonner en espace de surface pour obtenir un geste comparable à 30 ou 120 événements par seconde.
- Si le doigt sort du support, ignorer l’intervalle. Au retour, attendre une nouvelle direction valide. Éviter le segment artificiel qui relie les deux bords du trou.
- Sur une matière isotrope, indiquer « Orientation visible avec des touches allongées ». Mémoriser la direction pour le prochain changement de profil. Ne pas forcer un changement de matière.
- En symétrie active sur une cible compatible, refléter la tangente et le point. Sur le plan de symétrie, ne déposer qu’une touche. Si le support réfléchi manque, laisser le côté absent intact.

## Géométrie et données

1. À partir des deux touches sur la surface, projeter le déplacement `d` dans le plan tangent de normale unitaire `n` avec `d − dot(d, n) · n`. Rejeter toute longueur quasi nulle avant normalisation.
2. Enregistrer une direction locale dans la couche de retouche. Transformer la tangente par la partie linéaire de la matrice, la normale par l’inverse transposée. Réorthogonaliser à l’évaluation sur la surface déformée et aux passages de bord entre briques.
3. Aligner l’axe allongé du profil. Pour **Brins** en peinture, la hauteur portée par V est allongée par défaut. Prendre en compte l’anisotropie de U et les axes définis par le profil. Éviter un décalage systématique d’un quart de tour entre sculpture et peinture.
4. Mélanger l’axe antérieur et l’axe choisi par la rotation la plus courte pour une forme symétrique. Conserver aussi le sens de la flèche pour une animation directionnelle. Au demi-tour, utiliser une règle stable qui ne produit jamais de vecteur nul.
5. Appliquer la dispersion issue d’une graine stable puis le relief existant. En changeant le grain, conserver centres, nombre, couleur, phase d’animation et ordre des échantillons. Dans l’export, utiliser les axes résolus. Vérifier les bornes du [trait](../../src/splats/paintBounds.ts) et de la copie tournée.

## Critères d’acceptation

- [ ] **08-A · Direction.** Sur un plan à 100 % d’alignement, sans dispersion ni relief, peigner à 0°, 45° et 90°. Au centre du geste, l’axe long des touches allongées s’écarte de la consigne de moins de 5°, à 180° près pour une forme symétrique.
- [ ] **08-B · Pôles.** Traverser le sommet de la sphère, une couture de briques et un virage à 180°. Aucun trou, saut de 90° ou vecteur non fini. Comparer à la même trajectoire échantillonnée moins souvent.
- [ ] **08-C · Traversée.** Sur deux feuilles croisées, seule la feuille ciblée change. Au retour de la brise, les directions et la phase suivent le bon ruban.
- [ ] **08-D · Annulation.** Un appui immobile, une force nulle ou une interruption laisse l’historique intact. Une passe puis une gomme produisent deux entrées distinctes.
- [ ] **08-E · Transformation.** Faire pivoter et étirer le modèle, changer son pivot et rouvrir la création. Les mèches restent le long de la nervure. La symétrie forme deux éventails opposés.
- [ ] **08-F · Isolation.** Changer du Velours aux Brins puis revenir. Retrouver la direction, le pigment et la population de points. Le mode de diagnostic reste absent de la vignette et du fichier.

**Tests à étendre** — [projection](../../tests/projection.test.mjs), [transformations](../../tests/transforms.test.mjs), [geste fin](../../tests/browser/fineBrush.spec.mjs) et [rendu](../../tests/rendering.test.mjs).
