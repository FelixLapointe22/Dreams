[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-05 · Ancrer les objets dans le décor

**Story à réaliser · P0 · Étape A · Web et iPad**
Prérequis fonctionnels — aucun

> Quand je pose une statue dans le sable, je veux voir son poids au niveau du socle. Si je la soulève, je veux voir l’espace réapparaître sous elle, même quand le soleil est caché.

## Ce que l’on observe

Reprendre les deux piédestaux de la [vue A](references.md). Enlever la lumière directe sur une copie de travail. Le bas des socles mérite un léger assombrissement là où le ciel est masqué par la géométrie. Le sable découvert doit garder sa couleur.

Le studio possède déjà des ombres projetées, un [contact sous les pieds](../../src/splats/shaders/lights.ts) et un [filtre de visibilité du disque](../../src/splats/occlusion.ts). Ce dernier sert à éviter de dessiner des blocs cachés. Cette story introduit une estimation locale de la lumière ambiante reçue.

## Parcours et réglages

1. Dans **Atelier vide**, placer un cube de 1 m sur le disque et une petite sphère contre un côté. Garder une zone libre à plus d’un mètre. Couper le soleil et les lampes. Choisir une ambiance assez claire pour distinguer les trois surfaces.
2. Ouvrir **Réglages → Ciel et lumière → Ombres de contact**. Activer la commande. Proposer 35 % de force et 0,25 m de portée. Les anciens projets démarrent avec l’effet désactivé.
3. Régler la **Force** de 0 à 100 % et la **Portée** de 0,03 à 1 m. Une petite portée souligne le pied. Une grande portée enrichit aussi l’angle entre le cube et le sol. Éviter l’apparition d’un contour uniforme autour du cube.
4. Maintenir **Comparer** puis relâcher pour restaurer la valeur. Prévoir au clavier une bascule nommée équivalente. **Réinitialiser** désactive la contribution en une seule action.
5. Monter le cube de 5 cm, puis de 50 cm. Déplacer son socle sur une pente et le supprimer. Répéter avec un gardien, de jour puis au crépuscule. Examiner aussi le pantin à l’arrêt et en saut.

## Contrat de profondeur réutilisable

**Proposition technique à mesurer.** Construire une profondeur de travail à résolution réduite avec un signal de validité et une normale par zone. Rendre cette ressource disponible aux [plans nets](14-mise-au-point.md) et à [la brume](15-brume.md) même lorsque l’assombrissement est à zéro. Mutualiser les allocations et libérer la ressource au dernier consommateur.

| Contenu | Traitement attendu |
| --- | --- |
| Sculpture, copies et scans denses | Retenir la première couche suffisamment couverte. Respecter la forme du profil, sa pose et les trous entre les touches. |
| Sol et pantin | Inclure leur véritable surface opaque. Éviter de cumuler deux fois la marque sous les pieds. |
| Peinture légère, vapeur, étincelles | Garder une confiance faible ou nulle pour empêcher la génération de plaques sombres. La peinture dense doit pouvoir occulter selon sa couverture. |
| Ciel, fils, curseur, repère de départ, poignées | Exclure des obstacles. Le ciel est une absence de surface. |

Le dessin transparent garde son test de profondeur et son ordre actuels. La nouvelle passe ne doit pas le rendre opaque. Pour chaque pixel utilisable, comparer les positions reconstruites des voisins au plan local, pondérer par la portée métrique et la confiance. Atténuer seulement le terme ambiant diffus. Épargner émission, soleil direct et spéculaire. Au changement de profondeur, filtrer en respectant la séparation entre plans.

## Mise en œuvre et risques

- Préparer les poses de [SplatRanges](../../src/splats/splatRanges.ts) avant la passe. Utiliser les matrices d’aperçu et de jeu. Inclure le [sol opaque](../../src/splats/groundRenderer.ts). Vérifier la parité entre l’éclairage au sommet des petites touches et le chemin par fragment dans [le shader](../../src/splats/shaders/splat.ts). Les surfaces susceptibles de recevoir un contact sur une partie seulement de la touche doivent pouvoir lire la valeur au fragment.
- Commencer à demi-largeur et demi-hauteur, avec un noyau fixe de huit voisins comme hypothèse. Comparer quatre et huit sondages. Éviter un bruit aléatoire par image. Si une surface manque au bord de l’écran, diminuer la contribution avec la confiance.
- Recalculer après déplacement de l’objet, changement de vue, résolution, déformation ou nouvelle géométrie. Une variation de couleur seule conserve les profondeurs. En régime fixe, éviter les allocations et les lectures GPU vers le processeur.
- Le repli sans profondeur conserve les ombres existantes et les contacts du pantin. Aucun résultat de cette passe ne modifie les cartes de collision, le choix d’objet ou le JSON de géométrie.

## Critères d’acceptation

- [ ] **05-A · Contact mesurable.** Sur la mire fixe, mesurer une bande de sable à 2–5 cm du cube. À 35 %, viser une baisse de luminance médiane de 5 à 25 % par rapport à l’effet coupé. À plus de 1 m, viser moins de 2 % d’écart. Calibrer avec [le protocole](recette.md).
- [ ] **05-B · Soulèvement.** Avec une portée de 0,25 m, le contact diminue à 5 cm et disparaît à 50 cm. Aucun fantôme sur l’ancien emplacement une fois la pose affichée.
- [ ] **05-C · Couches.** Sur fond clair, vérifier le bord des oreilles du chacal, un ruban transparent et une flamme. Aucun liseré noir dans le ciel ni occlusion pleine à travers les vides.
- [ ] **05-D · Personnage.** Les pieds restent lisibles en course et à la réception. Aucune seconde paire de taches au saut ou au retour au départ.
- [ ] **05-E · Neutralité.** Sans consommateur de profondeur et avec l’effet coupé, zéro passe ou cible supplémentaire. L’image témoin retrouve le chemin précédent.
- [ ] **05-F · Persistance et coût.** Rouvrir la scène et sa vignette, comparer édition et jeu. Mesurer rotation, déplacement et repos sur pyramide et charge animée. Rejouer après redimensionnement et perte de contexte.

**Tests à étendre** — [sol](../../tests/floor.test.mjs), [rendu](../../tests/rendering.test.mjs), [lumières](../../tests/browser/lights.spec.mjs) et [visibilité](../../scripts/check-visibility.mjs). Conserver séparément les mesures de filtrage des blocs et celles de luminance.
