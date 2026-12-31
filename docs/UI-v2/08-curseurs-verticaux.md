[Retour au dossier](README.md) · [Comparatif Figma](https://www.figma.com/design/4XSna3AQsaHrER6CTw5cqY/Untitled?node-id=14-4161) · [Composants Figma](https://www.figma.com/design/4XSna3AQsaHrER6CTw5cqY/Untitled?node-id=13-4151)

# 08 · Distinguer le rayon et la pression dans la palette

**Intégrée dans l’éditeur · 0.1.13 (15) · Atelier iPad · Modeler**

> Quand je sculpte au Pencil, je veux reconnaître et régler au pouce le rayon et la pression sans ouvrir une fiche, pour modifier le relief sans changer la largeur du trait par erreur.

## Comportement

Remplacer les deux glissières à boutons ronds par des pistes verticales sombres à poignées plates, inspirées de Procreate. Sous chaque piste, garder **une icône et la valeur courante toujours visibles**. Au toucher, afficher un aperçu du réglage du côté du canevas.

Conserver la position des autres commandes, les fiches de réglage précis et le comportement du pinceau. Le rayon reste partagé entre les outils. La pression reste réservée à **Modeler**, hors Détail local.

## Au repos

| [Palette actuelle](assets/curseurs/palette-actuelle.png) | [Palette cible](assets/curseurs/palette-cible.png) |
| :---: | :---: |
| <img src="assets/curseurs/palette-actuelle.png" width="155" alt="Deux pistes colorées, des boutons ronds et le libellé Pression"> | <img src="assets/curseurs/palette-cible.png" width="155" alt="Deux pistes sombres avec poignées blanches, cercle et 0,46 en haut, stylet et 100 % en bas"> |

| Réglage | Repère permanent | Valeurs à conserver |
| --- | --- | --- |
| **Rayon**, en haut | Cercle avec un trait du centre au bord, puis **0,46** en pêche `#FFBC7E` | De 0,01 à 2,20. Le premier quart de la course atteint 0,08 et le milieu correspond à 0,46. |
| **Pression**, en bas | Pointe de stylet au-dessus d’un trait, puis **100 %** en menthe `#9DE7DC` | De 10 à 100 %, par pas de 1 %. Le réglage fixe le maximum au Pencil. |

Les images des palettes sont exportées à 2×. Appliquer les cotes suivantes en pixels CSS à taille réelle.

- **Piste** de 36 × 92 dans un bloc de 54 × 122, à 9 des côtés et 5 du haut. Arrondir les coins sur 9 et conserver le repère intérieur qui s’affine vers le bas.
- **Poignée** blanche de 26 × 6, centrée horizontalement, sans tiret latéral.
- **Lecture** sous la piste, avec une icône de 14 × 14 au trait de 1,25 et des chiffres en SF Pro Medium de 11,5. Centrer l’ensemble sur l’axe de la piste.

## Pendant le réglage

![À gauche, la bulle Rayon affiche 0,46 et une sphère. À droite, la bulle Pression affiche 100 % et dix segments.](assets/curseurs/appui-rayon-pression.png)

Le [prototype Figma](https://www.figma.com/proto/4XSna3AQsaHrER6CTw5cqY/Untitled?page-id=0%3A1&node-id=14-4184&scaling=contain) montre l’appui. Dans l’application, **le glissement doit être continu**.

- Dès l’appui, teinter la poignée et le contour de la piste active en pêche ou en menthe. Monter augmente la valeur. La pointe de la bulle suit le centre de la poignée.
- Pour le rayon, afficher la valeur à deux décimales et une sphère dont la taille suit le rayon. Pour la pression, afficher le pourcentage exact et une jauge de dix segments.
- Tracer la pointe et la bulle d’un seul contour. Les bulles mesurent 142 × 106 pour le rayon et 142 × 60 pour la pression, hors pointe. Aligner les titres avec les mêmes marges. La bulle disparaît au relâchement ou à l’interruption du geste.

## Critères d’acceptation

Ouvrir **La pyramide du Soleil** (`/?scene=pyramide-du-soleil`) ou un atelier vide (`/?scene=scene-vierge`), activer le profil **Tablette** et sélectionner **Modeler**. La [vue de référence](assets/curseurs/atelier-ipad.png) conserve le Jardin des orbes de la maquette. Cette ancienne démo ne fait plus partie de la Galerie.

Les coches indiquent les vérifications réalisées sur Mac avec Chrome et WebKit. Les essais sur appareil figurent dans la [fiche de validation iPad](../validation-ipad.md#curseurs-013).

- [x] À 1 194 × 834, la palette dépliée occupe **54 × 556**, bouton de repli compris. Les deux réglages se distinguent sans couleur. Les valeurs extrêmes restent lisibles.
- [x] Glisser sur une piste ne change que le réglage visé. Aucun dépôt, déplacement de caméra ou ajout à l’historique. Toucher une valeur ouvre la bonne fiche. La saisie, la remise à zéro et la palette restent synchronisées.
- [x] À la sensibilité par défaut, avec un maximum de 80 % et une pression Pencil simulée de 50 %, le texte indique 40 % pendant le trait puis revient à 80 %. La poignée reste sur le maximum choisi.
- [x] Au zoom, aucun raccord n’est visible entre la pointe et la bulle. La sphère reste nette. Les icônes restent en place quand les chiffres changent.
- [x] À droite comme à gauche, la bulle s’ouvre vers l’intérieur sans être coupée. En portrait et en fenêtre courte, les accès de repli existants restent utilisables.
- [x] Les cibles tactiles restent distinctes et mesurent au moins 44 × 44. Les tests contrôlent la limite entre piste et valeur, les touches de réglage, le nom accessible et la valeur annoncée par chaque curseur.
- [ ] Confirmer sur l’iPad le réglage au pouce pendant un trait au Pencil et écouter les annonces de VoiceOver.

![Atelier avec la palette cible à gauche dans Jardin des orbes, en paysage](assets/curseurs/atelier-ipad.png)

## Repères dans le code

- [Structure](../../index.html) et [styles](../../src/styles/palette.css). Chaque bloc de 122 px réserve 78 px au curseur natif et 44 px au bouton de lecture. Les deux occupent toute la largeur de 54 px. La piste dessinée de 92 px laisse passer les événements vers ces deux cibles. Seul le fond de bulle est retourné à droite.
- [Réglages et gestes](../../src/ui/brushPanel.ts). Les butées de chaque piste déterminent la position de la poignée et de la bulle. Le pourcentage sous la piste suit la force pendant le trait. Le curseur et la fiche conservent le maximum.
- [Illustrations](../../src/assets/brush) et [sphère colorée](../../src/ui/thumbnails.ts). Le modèle en terre cuite et les repères sont vectoriels. Une autre couleur utilise les dégradés des miniatures, à la densité de l’écran.
- [Tests des curseurs](../../tests/browser/rails.spec.mjs), [dimensions de l’atelier](../../tests/browser/atelier.spec.mjs), [rayons fins](../../tests/browser/fineBrush.spec.mjs) et [pression du Pencil](../../tests/browser/tablet.spec.mjs).
