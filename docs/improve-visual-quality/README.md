# SplatShaper · Qualité visuelle

**18 stories pour l’atelier web et iPad.** Le premier objectif tient sur une dalle du parvis. L’artiste polit le passage des marcheurs, laisse les bords rugueux et pose un gardien dessus. La pierre s’assombrit au pied du socle. En reculant, on distingue toujours le chemin vers la pyramide.

[Essayer les fonctions et consulter les mesures](implementation.md) · [Commencer par la matière locale](01-matiere-locale.md) · [Comparer les trois éclairages](references.md) · [Contrats communs](contrats.md) · [Recette et mesures](recette.md)

![La pyramide au crépuscule. Une lampe ambrée révèle le médaillon et les marches entre les deux gardiens.](assets/03-soleil-aile.jpg)

Cette image documente le moteur avant ces changements. On a changé le ciel et l’éclairage en gardant la caméra et les modèles de la démo. La [fiche de référence](references.md) conserve les conditions de comparaison initiales.

## Choisir une story

Les priorités indiquent l’ordre de valeur proposé. **P0** rend possible une retouche précise ou corrige le manque de contact avec le sol. **P1** élargit les choix artistiques courants. **P2** ajoute des effets plus coûteux qui demandent une comparaison sur appareil. La colonne « Après » indique les dépendances fonctionnelles minimales. Les numéros servent à retrouver les fiches.

| Story | Résultat que l’artiste peut vérifier | Priorité | Après |
| --- | --- | --- | --- |
| [QV-01 · Matière locale](01-matiere-locale.md) | Polir un disque de 20 cm sans toucher au revers de la pierre | P0 | Aucune |
| [QV-02 · Copies liées](02-copies-liees.md) | User une dalle parmi dix et déplacer sa patine avec elle | P0 | 01 |
| [QV-03 · Retouche des traits](03-retouche-traits.md) | Modifier le bout d’une feuille sans repeindre toute la branche | P1 | 01 |
| [QV-04 · Masques de patine](04-masques-patine.md) | Déposer de la poussière dans les creux ou éclaircir les arêtes | P1 | 01, 02 |
| [QV-05 · Occlusion et contacts](05-occlusion-contacts.md) | Ancrer les socles dans le sable même à l’ombre | P0 | Aucune |
| [QV-06 · Ombres douces](06-ombres-douces.md) | Régler la pénombre des palmes en conservant l’attache du tronc | P1 | Aucune |
| [QV-07 · Lueur et lampe liée](07-lampe-liee.md) | Déplacer le feu et son éclairage ensemble | P1 | Aucune |
| [QV-08 · Peigne](08-peigne.md) | Coiffer une palme dans le sens de sa nervure | P1 | 01, 03 |
| [QV-09 · Touches et empâtement](09-touches.md) | Mêler deux profils et varier le grain de manière reproductible | P1 | 01, 03 |
| [QV-10 · Arêtes préservées](10-aretes.md) | Élargir les coups de pinceau sans arrondir la silhouette des gradins | P1 | Aucune |
| [QV-11 · Étalonnage](11-etalonnage.md) | Équilibrer les ombres et les hautes lumières de la scène | P1 | Aucune |
| [QV-12 · Halo lumineux](12-halo.md) | Faire rayonner les braises sans blanchir les pierres | P1 | 11 |
| [QV-13 · Plans de caméra](13-camera.md) | Enregistrer et rappeler un cadrage avec sa focale | P1 | Aucune |
| [QV-14 · Mise au point](14-mise-au-point.md) | Isoler le gardien ou le portail en touchant le sujet | P2 | 05, 11, 13 |
| [QV-15 · Brume et rayons](15-brume.md) | Poser de la brume sur le bassin et révéler un faisceau dans la galerie | P2 | 05, 11 |
| [QV-16 · Lumière indirecte](16-rebond.md) | Faire rebondir une partie de la couleur du sable sous une corniche | P2 | 05 |
| [QV-17 · Ambiances](17-ambiances.md) | Comparer, enregistrer et réutiliser un ensemble de réglages | P1 | 11 |
| [QV-18 · Bibliothèque artistique](18-bibliotheque.md) | Construire une oasis cohérente avec des éléments modifiables hors ligne | P1 | Aucune pour le premier kit |

## Ordre de livraison proposé

| Étape | Stories | Démonstration de sortie |
| --- | --- | --- |
| A · Sol et matière | 01, 02, 05 | Sur la première des dix dalles, déposer un reflet, déplacer le socle et retrouver la marque après réouverture. Le socle ne laisse aucune trace lumineuse à son ancienne place. |
| B · Geste et texture | 03, 04, 08, 09, 10 | Peigner les brins, glacer seulement leurs extrémités, user les angles d’un linteau. Comparer à trois distances. |
| C · Direction de la lumière | 06, 07, 11, 12 | Déplacer un brasero, adoucir son ombre, ajuster le halo et traverser la galerie sans perdre la porte dans le noir. |
| D · Composition et réemploi | 13, 17, 18 | Composer deux vues de l’oasis, rappeler deux ambiances, utiliser le kit sur un iPad déconnecté. |
| E · Profondeur et diffusion | 14, 15, 16 | Déplacer le point net, regarder à travers la brume et observer le retour de couleur sous une corniche. Mesurer séparément les trois coûts. |

**Première tranche de travail.** Reproduire le test du calcaire de [QV-01](01-matiere-locale.md) et enregistrer la vue du socle de [QV-05](05-occlusion-contacts.md) avant de modifier le moteur. Les deux sujets se développent indépendamment. La première livraison n’a besoin ni d’une refonte de la barre d’outils ni des effets de caméra.

## Comment lire les fiches

- Chaque citation en ouverture exprime le besoin de l’artiste. Les parcours, valeurs, messages et critères qui suivent sont des spécifications proposées. Les cases restent ouvertes jusqu’à vérification.
- Les [contrats](contrats.md) évitent de redéfinir l’annulation, la compatibilité des fichiers et le rendu pour chaque story. Si deux lots démarrent ensemble, partager les mêmes types, le même lecteur et le même chemin de capture.
- Les liens de code pointent vers la base `97aa8f0`. Les nouvelles propriétés et les nouvelles commandes sont proposées dans les fiches. Les liens vers les tests indiquent les suites existantes à étendre.
- Le profil **Tablette** conserve les gestes de [l’atelier](../UI-v2/02-gestes.md). Les stories [Réglages rapides](../UI-v2/10-barre-superieure.md) et [Masquer l’interface](../UI-v2/11-masquer-interface.md) restent compatibles. La réalisation de ces deux fiches n’est pas un préalable.
- Le périmètre couvre la création et le rendu de scènes originales dans SplatShaper. L’éditeur garde ses six modes, son fonctionnement hors ligne et son format de projet autonome.

## Repères artistiques

Le [guide Sculpture de Dreams](https://docs.indreams.me/fr/create/resources/edit-mode-guide/sculpt/tools) explique la peinture dans un volume et le resserrement des touches sur les angles. Le [guide Style](https://docs.indreams.me/fr/create/resources/edit-mode-guide/style/tools) montre l’orientation, le mélange et l’empâtement. Les [outils de caméra et d’éclairage](https://docs.indreams.me/fr/create/resources/edit-mode-guide/assembly/gadgets/cameras-and-lighting) donnent des exemples de brouillard local et d’étalonnage. Les parcours de ce dossier sont conçus pour les gestes, les formats et les limites de SplatShaper.
