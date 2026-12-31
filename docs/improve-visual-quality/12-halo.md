[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-12 · Faire rayonner les sources lumineuses

**Story à réaliser · P1 · Étape C · Web et iPad**
Prérequis fonctionnels — [QV-11](11-etalonnage.md)

> Quand j’allume les braises à la tombée du jour, je veux une lueur douce qui déborde sur l’image autour de la flamme. Je veux garder le contour de la coupe en bronze et l’obscurité du couloir.

## Preuve à réaliser

Utiliser le brasero du seuil sur la [vue B](references.md), puis le disque et les flammes de C. Cadrer une flamme sur un mur sombre. Réaliser quatre prises fixes avec les mêmes valeurs d’exposition. Comparer le centre, la couronne immédiate, puis une zone du mur éloignée.

| Lueur du pigment | Lampe ponctuelle | Halo | Ce qu’on doit voir |
| --- | --- | --- | --- |
| Forte | Éteinte | Coupé | Flamme vive, mur sombre |
| Forte | Éteinte | Actif | Couronne douce autour des pixels lumineux, sans ombre projetée supplémentaire |
| Forte | Allumée | Coupé | Mur réellement éclairé et relief du bronze visible |
| Forte | Allumée | Actif | Les deux effets se complètent. Le halo peut aussi apparaître sur un reflet assez brillant. |

## Parcours et réglages

1. Dans **Réglages → Image → Halo lumineux**, activer l’effet. L’état initial d’un ancien fichier est coupé. Proposer **Seuil** 1,1 en luminance linéaire, **Intensité** 20 % et **Étendue** 2 % du petit côté.
2. Afficher **Voir les sources** en niveaux de gris pour comprendre ce qui dépasse le seuil. Lorsqu’aucun pixel n’est retenu, aider à régler le seuil ou la lueur. Le diagnostic exclut boutons, contours de sélection et curseur.
3. Ajuster le seuil entre 0,25 et 4. À valeur basse, les pierres claires et le ciel peuvent contribuer. À valeur haute, seules les plages très lumineuses devraient rester.
4. Régler l’intensité de 0 à 100 % et l’étendue de 0,5 à 8 % du petit côté de l’image. La taille apparente reste comparable après passage du paysage au portrait ou modification de la résolution de rendu.
5. **Comparer** suspend seulement le halo. Appliquer ou abandonner la fiche. Tester ensuite une lampe commandée et une flamme qui pulse en **Jouer**. Une variation progressive de lumière doit donner une couronne progressive.

## Algorithme proposé et arbitrages

- Partir de la scène linéaire composée par [QV-11](11-etalonnage.md), après brume et éventuel flou de mise au point. Extraire avant exposition et étalonnage. Une correction d’exposition change la présentation du résultat sans modifier la sélection des sources.
- Mesurer la luminance linéaire. Adoucir l’entrée autour du seuil, par exemple sur ±15 %. Conserver la couleur de la lumière excédentaire. Éviter une division par zéro et tout résidu issu de pixels transparents ou effacés.
- Réduire d’abord à demi-largeur et demi-hauteur avec une moyenne pondérée qui conserve les petites sources. Comparer deux et trois niveaux de flou. Utiliser des poids normalisés et des lectures bornées aux bords. Réintégrer le résultat une seule fois avant la courbe finale.
- Définir l’étendue par une distance observable sur une impulsion lumineuse de référence, par exemple le rayon qui contient 90 % de l’énergie ajoutée. Tenir compte du rapport d’aspect et du tampon réel. Éviter un halo elliptique sur un pixel rond.
- Limiter le papillonnement sur les étincelles isolées. Une source cachée derrière un obstacle opaque n’entre jamais dans la sélection. L’étalement qui provient d’une source visible peut déborder sur une silhouette adjacente.
- Réutiliser les cibles de la chaîne d’image. Ne relancer ni le tri ni les cartes d’ombres pour un réglage de halo. À intensité nulle, aucun passage de flou. En repli, retirer un niveau puis suspendre l’effet en conservant les valeurs. Invalider les tampons si la taille ou la scène change.

## Intégration

Intégrer cette passe dans [la boucle de la scène](../../src/editor/editorController.ts), après le dernier dessin de la création et avant les guides, et dans [la vignette](../../src/editor/viewport/editorViewport.ts) par la même fonction de composition. Garder la lueur dans [le matériau](../../src/splats/shaders/finish.ts) et la projection dans [SceneLighting](../../src/splats/sceneLighting.ts). Une création avec un millier d’étincelles utilise le même nombre de passes qu’une flamme seule à qualité égale.

## Critères d’acceptation

- [ ] **12-A · Séparation.** Les quatre prises donnent les différences annoncées. Le compteur de lampes, les ombres, les données matérielles et les positions restent inchangés pendant la comparaison du halo.
- [ ] **12-B · Seuil.** Sur fond noir, une plage à 0,5 avec seuil à 1,1 ne contribue pas. Une plage orange à luminance 2 crée une couronne chaude dont la luminance décroît avec la distance.
- [ ] **12-C · Étendue.** À réglage constant, le rayon mesuré en fraction du petit côté varie de moins de 10 % entre 1× et 2×. Déplacer la plage contre le bord gauche. Aucune réapparition à droite.
- [ ] **12-D · Occlusion.** Passer un écran opaque devant la seule source. Le halo disparaît dès la première image entièrement masquée, sans rémanence après déplacement ou changement de scène.
- [ ] **12-E · Interface.** Les fils, le curseur clair et les diagnostics n’émettent aucune lumière. La Galerie montre le halo de la création sans le masque de sélection, même si le diagnostic était ouvert.
- [ ] **12-F · Coût.** À zéro, vérifier l’absence de passes propres au halo. Tester une perte de contexte, le mode réduit et la réouverture. Mesurer la pyramide à 1× et 2×, au repos et en déplacement.

**Tests à étendre** — [rendu](../../tests/rendering.test.mjs), [éclairage](../../tests/browser/lights.spec.mjs), [Galerie](../../tests/browser/gallery.spec.mjs) et [tenue](../../tests/performance/animated.spec.mjs).
