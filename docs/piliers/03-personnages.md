[Les huit piliers](README.md) · [Précédent · Bibliothèque](02-bibliotheque.md) · [Suivant · Animations](04-animations.md)

# 03 · Atelier de personnages

**Créer un personnage reconnaissable et le jouer tout de suite.** Pour le gardien du Soleil, allonger les avant-bras, peindre un bracelet turquoise sur un seul poignet et fixer une coiffe sculptée à la tête.

## Point de départ

Le [pantin en bois](../../src/editor/viewport/puppetModel.ts) possède quinze articulations nommées. Sa [marche](../../src/editor/viewport/puppetRig.ts) utilise des longueurs de membres fixes et le [contrôleur](../../src/editor/puppetController.ts) gère séparément les collisions. Les retouches du décor ne s’appliquent pas directement aux pièces du pantin.

## Première version

1. **Choisir une silhouette.** Dans **Personnages**, proposer le pantin, un robot et un géant. Ces trois bipèdes partagent les mêmes articulations. Une scène existante s’ouvre avec son pantin habituel.
2. **Modeler les proportions.** Toucher un bras, une jambe, le torse ou la tête sur un plateau isolé. Tirer les poignées pour allonger ou épaissir la pièce. Proposer la symétrie, l’annulation et le retour aux proportions initiales de la pièce.
3. **Peindre et équiper.** Colorer une pièce entière ou dessiner librement au Pencil ou au doigt. Pouvoir isoler une face, gommer une marque et fixer un objet personnel sur la tête, le dos ou la main. L’accessoire suit l’articulation.
4. **Essayer et conserver.** Prévisualiser le repos, la marche, la course et le saut. Enregistrer dans **Mes personnages** puis choisir ce personnage pour jouer. Une variante conserve l’original.

## Garder le corps jouable

Limiter d’abord les proportions aux plages où les articulations restent jointes et les pieds se posent correctement. Adapter la foulée, la hauteur de caméra et le volume de collision à la silhouette. Montrer ce volume pendant l’essai. La coiffe et les ornements restent décoratifs.

Fixer les marques à la pièce peinte. Une ligne autour du poignet suit sa rotation et son étirement, même quand le bras passe devant le torse. La scène conserve l’apparence choisie indépendamment des modifications ultérieures de la bibliothèque.

## Suite et dépendances

L’atelier peut démarrer sur le pantin actuel. Pour chaque [animation proposée](04-animations.md), identifier les pièces nécessaires au geste. Ajouter ensuite les costumes, la création de nouvelles pièces et une première famille à quatre pattes avec sa propre démarche.

## Critères de réussite

- [ ] Allonger les deux bras en symétrie, puis peindre le seul poignet gauche. Le bracelet reste en place pendant la course et le saut.
- [ ] Sur un même escalier, les trois silhouettes gardent les pieds au sol. Une porte trop basse pour le géant le bloque de façon prévisible.
- [ ] Changer de coiffe, annuler puis enregistrer une variante laisse le personnage original intact.
- [ ] Rouvrir la scène sur un autre appareil restitue les proportions, la peinture et les accessoires.
