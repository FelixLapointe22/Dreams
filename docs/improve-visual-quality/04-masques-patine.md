[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-04 · Déposer une patine sur les creux ou les arêtes

**Story à réaliser · P1 · Étape B · Web et iPad**
Prérequis fonctionnels — [QV-01](01-matiere-locale.md) et [QV-02](02-copies-liees.md)

> Je veux brosser un linteau entier avec un pigment clair et voir la couleur accrocher les coins saillants. Je veux ensuite déposer une poussière sombre uniquement dans les joints.

## Résultat de référence

Créer une tablette de pierre, creuser une rainure et poser une moulure en relief. En un passage large, le sommet de la moulure s’éclaircit et le plateau intermédiaire garde sa teinte. En inversant la zone visée, le fond de la rainure se salit. L’effet reste fixé à la pierre quand le soleil tourne.

Cette story agit sur la **matière de surface**. L’[occlusion de contact](05-occlusion-contacts.md) réagit aux voisins et à la vue. Déplacer un vase posé sur la tablette ne doit donc pas déplacer la poussière peinte.

## Parcours

1. Dans **Teinter → Zone**, ouvrir **Masque**. L’état initial **Partout** retrouve la portée de QV-01.
2. Choisir **Arêtes**, **Creux** ou **Faces supérieures**. Toucher **Voir le masque**. Une surimpression hachurée révèle la zone admissible sous l’empreinte. Les valeurs restent lisibles sur un pigment clair ou sombre. L’aperçu n’entre ni dans l’historique ni dans la vignette.
3. Ajuster la largeur et la sensibilité. Sur la tablette, choisir **Arêtes**, largeur 4 cm, sensibilité 50 %, teinte ocre claire et intensité 35 %. Déposer une touche large sur la moulure.
4. Choisir **Creux**, largeur 6 cm, brun, rugosité 95 % et intensité 25 %. Repasser sur la même zone. Le pigment se loge dans les sillons.
5. Sur la première dalle du parvis, essayer **Faces supérieures**. Incliner ensuite la dalle. La poussière tourne avec elle.
6. Avec **Gomme** et **Partout**, retirer localement les deux passes. Annuler, puis désactiver le masque pour conserver le pinceau ordinaire.

## Paramètres et limites

| Commande | Effet attendu |
| --- | --- |
| Largeur | 1 à 30 cm en unités de scène. Mesure la taille des accidents recherchés, indépendamment du rayon du pinceau. |
| Sensibilité | 0 à 100 %. En augmentant la valeur, inclure progressivement les reliefs plus doux. Un plan parfaitement plat reste exclu des modes Arêtes et Creux. |
| Pente maximale | Pour Faces supérieures seulement, de 0° à 90°, départ à 35° par rapport au haut du monde lors du dépôt. Afficher une transition douce sur les cinq derniers degrés. |
| Inverser | Inverser le masque à l’intérieur des surfaces admissibles. Les faces cachées, le vide et les copies voisines restent protégés. |

Pour une résolution insuffisante, afficher « Ce relief est plus fin que le détail disponible » et proposer **Affiner** dans l’atelier. Aucun ajustement automatique du nombre de points. Les scans et les rubans libres sont hors du premier lot.

## Travaux techniques

- Construire un témoin analytique réunissant un plan, une crête et une gorge. Échantillonner le [champ de distance](../../src/sdf/field.ts) de part et d’autre du point dans son plan tangent, à une distance liée à la largeur. Utiliser la variation signée par rapport au plan pour séparer concavité et convexité. Vérifier le signe sur le témoin, notamment pour une soustraction.
- Utiliser la normale de la surface avant application du relief des touches. Sur les copies, convertir la distance et la normale selon les trois échelles. Exclure le décor voisin. Appliquer le coefficient obtenu à la force locale avant la fusion des canaux.
- Conserver la recette du masque, l’orientation du haut à la pose dans le repère local et les ancres. Les variations de détail rééchantillonnent la recette. Une modification géométrique sur la même ancre réévalue le relief. Une ancre supprimée suit la règle de QV-02.
- Mettre en cache par révision géométrique, largeur et zone de travail. Une orbite, un changement de soleil ou de pigment ne doit pas relancer les sondages de relief. Prévoir une prévisualisation réduite qui converge au résultat final.

## Critères d’acceptation

- [ ] **04-A · Signe.** Sur le témoin, le masque Arêtes répond davantage sur la crête que dans la gorge. Creux donne l’ordre inverse. Au centre du plan, le poids des deux est nul à 0,001 près.
- [ ] **04-B · Portée.** Passer un grand pinceau sur deux dalles jointives en visant la première. La seconde ne reçoit aucune marque. Le dessous reste intact même avec Inverser.
- [ ] **04-C · Gravité.** Déposer sur les faces hautes, retourner l’objet, refaire un geste. Les deux couches se trouvent sur deux faces opposées.
- [ ] **04-D · Contrôle.** Afficher le masque dix fois ne change ni le projet ni la branche Rétablir. Quitter l’outil ou lancer le jeu retire toute surimpression.
- [ ] **04-E · Recalcul.** Passer de 1× à 1,55× puis revenir. Les creux restent identifiables sans déplacement visible de la patine. La réouverture retrouve le résultat.
- [ ] **04-F · Coût.** Sur une copie répétée dix fois, les sondages concernent la zone touchée. Un changement de couleur avec le même masque réutilise les calculs.

**Tests à étendre** — [champ et projection](../../tests/projection.test.mjs), [sculpture fine](../../tests/sculptForm.test.mjs), [finitions](../../tests/browser/finishes.spec.mjs). Conserver une vue avec le masque et sa correspondante après dépôt.
