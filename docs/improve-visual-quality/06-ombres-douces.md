[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-06 · Adoucir les ombres sans décoller les objets

**Story à réaliser · P1 · Étape C · Web et iPad**
Prérequis fonctionnels — aucun

> Je veux une ombre précise au pied du palmier et des contours plus doux pour ses feuilles éloignées du sable. Je veux garder les détails du motif de fenêtre projeté sur un mur.

## Démonstration et limites actuelles

Créer deux plaques horizontales de même taille à 0,05 et 1,50 m au-dessus du disque. Orienter le soleil pour séparer leurs ombres. Ajouter un spot avec motif **Fenêtre**. Dans la pyramide, vérifier aussi la base de l’obélisque et les palmes.

[ShadowAtlas](../../src/splats/shadowAtlas.ts) réserve des tuiles de 512 × 512. Un spot utilise une tuile et une source ponctuelle en utilise deux. [La comparaison actuelle](../../src/splats/shaders/lights.ts) filtre une profondeur au point éclairé. **Douceur du bord** agit sur le cône du spot. Prévoir une commande distincte pour l’ombre portée.

## Parcours de réglage

1. Dans **Ciel et lumière**, activer **Ombres du soleil**. Ouvrir **Douceur des ombres** et essayer 0 %, 35 % et 85 %. La direction, l’intensité et la forme visible du soleil restent fixes.
2. Dans **Lumières**, choisir le spot, activer **Ombres** et régler sa douceur à 60 %. Laisser la douceur du cône à 10 %. Inverser ensuite les deux valeurs pour vérifier leur indépendance.
3. Convertir le spot en lampe. Retrouver la douceur d’ombre sur toute la sphère. Tourner un obstacle autour de la lampe et traverser la couture des deux hémisphères.
4. Désactiver les ombres de la source. Masquer ou désactiver le curseur en expliquant « Activez les ombres de cette lumière ». Conserver sa dernière valeur pour la prochaine activation.
5. Désactiver **Projeter une ombre** sur une copie. Elle reste éclairée et reçoit l’ombre des autres. Annuler puis rouvrir le projet.

## Comportement et choix de rendu

- Valeur par source de 0 à 100 %, initialement zéro pour la compatibilité. Zéro reprend exactement le filtre actuel. La largeur souhaitée augmente avec la séparation entre obstacle et récepteur, dans une limite adaptée à la résolution de la tuile.
- Partir d’un noyau de comparaisons de profondeur déterministe et borné. Estimer la séparation par un sondage autour du bloqueur si le format le permet. Une texture de comparaison matérielle ne fournit pas directement une distance brute. Mesurer un tampon complémentaire ou une approximation documentée avant de retenir la solution.
- Mesurer la transition en espace monde ou en texels corrigés par projection. Éviter qu’une variation de champ de caméra agrandisse l’ombre. Réduire les lectures en lumière pleine, dans l’ombre totale et sur les sources désactivées.
- Borner chaque lecture à l’intérieur de la tuile, demi-texel compris. Traiter les bords de projection et la séparation des hémisphères. Tester un récepteur presque parallèle aux rayons. Régler le biais par orientation sans décoller le socle du sol.
- Une source dont la carte est périmée respecte la politique de [SceneLighting](../../src/splats/sceneLighting.ts). Ne pas recalculer une carte pour un changement de couleur, une orbite ou une largeur de filtre seulement. Conserver le délai actuel de 200 ms après une sculpture et le traitement normal d’une source par image.
- Si le repli GPU ramène au filtre simple, conserver la valeur enregistrée. Montrer le réglage voulu et l’état réduit. L’atelier et la vignette ne doivent pas diverger silencieusement.

## Travaux et intégration

Ajouter une propriété facultative au [ciel](../../src/types.ts) et à [LightGadget](../../src/logic/logicTypes.ts), distincte de `softness`. Relier les panneaux [Lumières](../../src/ui/lights.ts) et [Réglages](../../index.html). Valider les deux plages et conserver le comportement des circuits dont seule la puissance varie. Vérifier le budget de lectures sur les grandes touches et le sol.

## Critères d’acceptation

- [ ] **06-A · Pénombre.** Sur les deux plaques, relever la largeur de la transition de 10 à 90 % de lumière. À 60 %, la plaque haute a une transition plus large que la basse. En revenant à zéro, retrouver le témoin.
- [ ] **06-B · Cône.** Sans obstacle, la largeur du bord du spot et les montants de fenêtre restent identiques lorsque seule la douceur d’ombre varie.
- [ ] **06-C · Atlas.** Tester six lampes ponctuelles puis un mélange de lampes et de spots, soleil compris. Aucune contribution d’une tuile voisine, aucune ligne fixe à la couture. Une septième source reste refusée.
- [ ] **06-D · Stabilité.** Sur une scène fixe avec effets suspendus, aucune vibration de l’ombre pendant 48 prises. L’orbite ne déclenche pas de nouvelle carte de soleil.
- [ ] **06-E · Historique.** Un glissement continu du curseur produit une entrée. La désactivation, l’activation, le passage en jeu et la réouverture conservent chaque valeur.
- [ ] **06-F · Coût.** Compter les cartes et les lectures avant et après sur appareil. Une scène dont les valeurs sont à zéro ne paie pas le noyau élargi.

**Tests à étendre** — [cache d’ombres](../../tests/lights.test.mjs), [panneau et projection](../../tests/browser/lights.spec.mjs), [séquences de performance](../../tests/performance/studio.spec.mjs).
