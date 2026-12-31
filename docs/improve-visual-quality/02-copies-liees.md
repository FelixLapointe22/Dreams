[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-02 · Retoucher une copie sans altérer sa série

**Story à réaliser · P0 · Étape A · Web et iPad**
Prérequis fonctionnels — [QV-01](01-matiere-locale.md)

> Quand je peins une dalle du parvis, je veux que cette dalle garde sa propre usure. Je veux encore pouvoir modifier la forme des dix dalles ensemble.

## Point de départ et résultat

Les dix copies de **Dalle du parvis** utilisent le modèle `object-sun-path`. La première, `parvis-0`, s’étend bien au-delà de son pivot. Actuellement, [la teinte de copie](../../src/editor/tools/brushDabs.ts) dépend de la distance à ce pivot et ne pilote pas la rugosité. La [mesure E](references.md) fournit deux points précis pour tester le changement.

**Cible de la première livraison** — les exemplaires de modèles personnels et de modèles de la démo contenant une sculpture. Garder la teinte globale des objets du catalogue et des scans. Pour un modèle intégré convertible, proposer une variante personnelle avant une retouche locale si sa source ne peut pas porter d’ancre. Un disque de sol garde son traitement particulier.

## Parcours au doigt ou au Pencil

1. Ouvrir la pyramide. Dans **Objets → Plusieurs → Liste**, entrer dans **Allée des gardiens → Parvis** et cadrer une dalle. Le parcours doit aussi fonctionner en visant directement la pierre depuis **Teinter**.
2. Choisir **Zone**. Au survol ou à l’appui, afficher « Dalle du parvis · Cet exemplaire » et souligner discrètement la pièce. Ne pas surligner tout le groupe. Distinguer les exemplaires homonymes par leur rang dans le groupe.
3. Glisser une bande de 10 cm de rayon près du bord droit. Traverser le joint. La marque s’arrête au bord de la première dalle. Lever puis reprendre sur la suivante pour y travailler.
4. Déplacer et tourner la dalle, l’étirer sur X, la dupliquer, puis gommer uniquement la copie. L’original porte toujours la bande. Les autres dalles sont intactes.
5. Pour changer toute la série, ouvrir **Objets → Modifier**, choisir la modification des exemplaires liés, ajuster la pierre commune et terminer. Les retouches particulières restent au-dessus du nouveau fond.
6. Revenir en **Zone**, ouvrir **Retouches de cet exemplaire** puis **Tout retirer**. Prévisualiser la matière partagée avant confirmation. Une annulation remet la bande.

## Règles de propriété

| Action | Conséquence |
| --- | --- |
| Placer depuis le catalogue ou Mes objets | Aucune usure privée d’un autre exemplaire. Conserver les retouches du modèle. |
| Dupliquer une pose ou un groupe | Copier les marques avec une identité d’exemplaire distincte. Le premier nouveau geste sépare les données modifiées. |
| Modifier tous les exemplaires | Conserver les retouches privées sur les ancres encore valables, y compris sur les copies non sélectionnées. |
| Créer une variante de cet exemplaire | Conserver l’usure sur la copie. Ne pas l’imprimer une seconde fois dans le nouveau modèle. |
| Supprimer une forme portant des marques privées | Annoncer le nombre de retouches concernées avant validation. **Annuler** revient à l’atelier. **Retirer et terminer** retire seulement les ancrages invalidés. L’annulation de scène restaure les deux. |
| Déplacer un groupe, isoler ou masquer son décor | Les marques suivent les pièces. Une pièce hors du périmètre éditable ne reçoit rien. |

Une teinte globale reste réglable dans **Objets**. La gomme fait apparaître la matière partagée avec cette teinte. Une retouche locale à pleine intensité sur la couleur domine la teinte globale à cet endroit. En cas de Miroir ou Rosace, limiter les projections à la même copie et indiquer cette portée. Ne pas créer de retouches sur ses voisines.

## Travaux techniques

- Étendre [EditorCursor](../../src/editor/viewport/editorCursor.ts) et [AssemblySystem](../../src/editor/assemblySystem.ts) avec un résultat de contact portant l’identifiant, le point, la distance et la vraie normale. Le booléen `onClone` et une normale verticale ne suffisent pas. Choisir le premier impact valide en comparant sculpture et copies. Respecter les limites de portée et affiner la tolérance pour les petites touches.
- Transformer l’impact par l’inverse de la pose. Pour la normale locale vers le monde, utiliser l’inverse transposée. Pour le trajet inverse, utiliser la transposée de la partie linéaire de la pose. Normaliser après conversion. Tester une rotation suivie d’un étirement non uniforme.
- Conserver les différences sur `PlacedCloneInstance`. Calculer les points affectés à partir des splats locaux partagés et d’une correspondance stable avec leurs sources. [compileObject](../../src/editor/objectGeometry.ts) compile aujourd’hui un tableau plat. Prévoir un index dérivé facultatif sans toucher aux données des autres copies.
- Inclure la révision des retouches dans `matchesPose` et la reprise des plages du GPU. Appliquer l’ordre commun aussi dans les vignettes et l’export. En jeu, conserver le chemin de [poses animées](../../src/editor/instanceMotion.ts) lorsque seule la transformation évolue.

## Critères d’acceptation

- [ ] **02-A · Hors pivot.** Dans E, le centre et le point à 1,35 m reçoivent chacun une petite marque. `tintHex` et `tintAmount` ne changent pas. Les neuf autres dalles gardent leurs valeurs.
- [ ] **02-B · Cible.** Une dalle derrière une autre, un groupe atténué et une copie simplement voisine ne reçoivent rien. Le survol et la validation désignent le même identifiant.
- [ ] **02-C · Repère.** Sur une copie étirée de 2× en X et réduite à 0,5× en Z, une marque circulaire reste ronde au dépôt. Après rotation de 90° et doublement de X, elle suit ce nouvel étirement.
- [ ] **02-D · Série.** Déplacer le groupe, modifier la source puis annuler chaque action. Vérifier identités, fils de logique, poses et retouches indépendantes.
- [ ] **02-E · Suppression.** Retirer une ancre sur le modèle partagé et refuser la confirmation préserve la scène. Après acceptation puis annulation, aucun trait orphelin.
- [ ] **02-F · Coût.** La pose d’une touche ne crée aucun nouveau modèle. Une seule plage d’exemplaire est invalidée quand la cible est unique. Aucun transfert du modèle entier à chaque image d’une animation stable.
- [ ] **02-G · Fichier.** Rouvrir sans bibliothèque locale. Les marques sont visibles, modifiables et absentes des copies neuves. Le compteur de points reste constant pour un changement de fini.

**Tests à étendre** — [objets](../../tests/objects.test.mjs), [groupes](../../tests/groups.test.mjs), [mouvement](../../tests/instanceMotion.test.mjs), [transformations tactiles](../../tests/browser/transforms.spec.mjs), [sérialisation](../../tests/io.test.mjs).
