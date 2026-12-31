[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-11 · Équilibrer la couleur et la lumière de l’image

**Story à réaliser · P1 · Étape C · Web et iPad**
Prérequis fonctionnels — aucun

> Quand je termine un crépuscule, je veux encore lire le relief des marches sombres et la gravure du disque éclairé. Je veux ajuster toute l’image sans retoucher les centaines d’objets.

## Image à obtenir

Reprendre la [vue C](references.md). Conserver le contraste chaud et froid entre portail et ciel. Essayer +0,5 IL, une saturation à 90 % et une légère compression des hautes lumières. Comparer avec la vue d’origine. Vérifier que les marches restent distinctes, que le reflet sur le métal conserve sa teinte et que le premier plan ne vire pas au gris. La lampe reste à la même puissance.

L’atelier règle déjà l’ambiance, le soleil, la brume et le vent. [Le calcul de matière](../../src/splats/shaders/finish.ts) comprime les composantes au-dessus de 0,70 avant d’ajouter la lueur. Certains chemins font la conversion d’écran dans [le shader des touches](../../src/splats/shaders/splat.ts). Il faut conserver une image exploitable avant ces conversions pour contrôler l’ensemble de la scène.

## Interface et unités

Ajouter **Réglages → Image → Couleur et lumière**, visible en édition. Grouper les réglages dans une fiche avec **Comparer**, **Neutre**, **Appliquer** et **Annuler**. Montrer le nom de la création et un bouton de retour. Distinguer visuellement une comparaison temporaire d’une remise à zéro.

| Réglage | Plage proposée et neutre | Réponse attendue |
| --- | --- | --- |
| Exposition | −3 à +3 IL par 0,1, neutre 0 | Multiplier la lumière linéaire par `2^IL`. +1 double un gris avant la courbe de sortie. |
| Température | −100 à +100, neutre 0 | Déplacer les gris vers le bleu ou l’ambre. Afficher « Froid » et « Chaud » sans prétendre mesurer des kelvins. |
| Contraste | 50 à 150 %, neutre 100 % | Ouvrir ou resserrer les écarts de luminance autour d’un gris de 18 %. Conserver le noir. |
| Saturation | 0 à 160 %, neutre 100 % | À zéro obtenir du gris sur toute la création, ciel et sol compris. Protéger les couleurs très intenses en sortie. |
| Hautes lumières | 0 à 100 %, neutre 0 % de correction supplémentaire | Réduire progressivement l’éclat des valeurs hautes. Préserver les écarts entre deux plages proches et l’ordre de luminosité. |

1. Glisser sur un réglage. Montrer la valeur en temps réel. Toucher le libellé de remise à zéro pour cette ligne seule. **Neutre** rétablit les cinq valeurs de la fiche.
2. Maintenir **Comparer** pour retrouver les cinq valeurs présentes à l’ouverture, y compris si elles étaient déjà corrigées. Une pression clavier bascule le même état. Relâcher, sortir du bouton ou perdre le focus doit rendre le contrôle à l’aperçu.
3. **Appliquer** crée une modification de scène. **Annuler** restitue le rendu et toutes les valeurs de départ. Un changement de thème ultérieur conserve l’étalonnage. L’éclairage de travail suspend le résultat et l’indique.

## Construction du rendu

- Prévoir deux états vérifiables. L’ancien chemin reste intact si toutes les fonctions concernées sont neutres. Le chemin linéaire partagé sert aussi au [halo](12-halo.md), au [flou](14-mise-au-point.md) et à la [brume](15-brume.md). Mesurer l’écart entre le témoin et ce chemin réglé au neutre avant de livrer. Éviter un saut visible au premier cran.
- Unifier les sorties des grandes touches, des petites touches éclairées au sommet, des scans, du [sol](../../src/splats/groundRenderer.ts), du [ciel](../../src/splats/shaders/sky.ts) et du pantin. Dans ce chemin, réserver la compression d’affichage et la conversion sRGB à la fin. Revoir aussi le cas de la matière émissive.
- Composer en couleurs linéaires prémultipliées. Ne toucher ni à l’alpha ni aux pixels de couverture nulle lors d’une correction de couleur. Pour une courbe non linéaire appliquée à une couche transparente, restituer sa couleur droite avec une garde à zéro puis la prémultiplier après correction.
- Tester successivement exposition, balance des blancs, contraste, saturation et compression de sortie avec des plages de gris connues. Appliquer les réglages après les effets optiques des [contrats](contrats.md). Afficher les aides, repères et éléments d’interface dans leurs propres couleurs.
- Rassembler le dessin principal et [la capture de Galerie](../../src/editor/viewport/editorViewport.ts) autour de la même fonction. Sans cible compatible, proposer les corrections réalisables sur l’image affichable, annoncer celles suspendues, garder les réglages de création. Aucun retour de pixels vers le CPU à chaque glissement.

## Critères d’acceptation

- [ ] **11-A · Compatibilité.** Un projet v4 avec toutes les corrections au neutre reprend la capture témoin et le nombre de passes initial. Tester aussi une progression de 0 à +0,1 IL puis le retour à zéro sur des bords translucides.
- [ ] **11-B · Exposition.** Avant la courbe finale, un gris 0,18 passe à 0,36 à +1 IL et à 0,09 à −1 IL, à 1 % près sur la mire flottante.
- [ ] **11-C · Couleurs.** À saturation nulle, la différence maximale entre canaux sur les plages opaques est de deux niveaux sur 255. Les guides colorés gardent leurs couleurs. Aucun blanc teinté au neutre.
- [ ] **11-D · Lumières.** Sur des valeurs croissantes de 0 à 4, aucun renversement de luminance. À correction forte, deux plages brillantes choisies en [recette](recette.md) restent distinguables. Aucun halo noir sur les brins.
- [ ] **11-E · Jeu et Galerie.** Sur la même pose, cadrer une zone contenant une petite touche, un grand objet et le sol. Vérifier leur continuité entre édition, jeu, miniature et réouverture.
- [ ] **11-F · Intégrité.** Cinq ajustements puis **Appliquer** donnent une seule entrée. La comparaison et l’annulation préservent pigments, lampes, atmosphère et exports de points. Simuler une cible flottante refusée.

**Tests à étendre** — [finitions](../../tests/browser/finishes.spec.mjs), [rendu](../../tests/rendering.test.mjs), [Galerie](../../tests/browser/gallery.spec.mjs) et [performances](../../tests/performance/studio.spec.mjs).
