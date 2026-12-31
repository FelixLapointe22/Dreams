# Les huit prochains piliers de SplatShaper

**Plans de haut niveau · Web et iPad · Proposition du 31 décembre 2026**

Une personne qui découvre SplatShaper devrait pouvoir créer un petit jeu en **quinze minutes** à partir d’une démo. Une autre devrait pouvoir le terminer sans ouvrir l’éditeur. La galerie accueillera aussi des visites libres et des œuvres à contempler.

## Les plans

| Pilier | Première réalisation à essayer |
| --- | --- |
| [01 · Logique accessible](01-logique.md) | Toucher la porte de la pyramide, comprendre son ouverture et changer le déclencheur. |
| [02 · Objets et comportements réutilisables](02-bibliotheque.md) | Emporter une porte avec son mécanisme dans un autre projet et en poser deux copies indépendantes. |
| [03 · Atelier de personnages](03-personnages.md) | Transformer un pantin en gardien, étirer ses bras et peindre ses poignets. |
| [04 · Animations et personnages autonomes](04-animations.md) | Faire saluer le gardien une seule fois à la dernière collecte. |
| [05 · Jeux et expériences complètes](05-experiences.md) | Présenter une mission, la terminer, puis la rejouer sans repasser par l’atelier. |
| [06 · Modèles jouables et véhicules](06-modeles-jouables.md) | Parcourir le même décor à pied ou avec une bille qui roule. |
| [07 · Vitrine et découverte](07-vitrine.md) | Découvrir une scène, y jouer et voir comment elle fonctionne, même hors ligne. |
| [08 · Publication et communauté](08-communaute.md) | Publier une version, la faire essayer, voter, remixer et traiter un signalement. |

Les numéros identifient les plans. **La vitrine peut ouvrir avant les véhicules** et fonctionner avec une sélection locale pendant que le service communautaire se prépare.

## Ordre de livraison proposé

| Étape | Travail prioritaire | Condition pour passer à la suite |
| --- | --- | --- |
| A · La porte | Simplifier les règles (01), puis les enregistrer avec les objets (02). | Une personne explique, modifie et réutilise le mécanisme seule. |
| B · Le gardien | Créer les silhouettes (03) et les gestes (04). Essayer la mission (05) avec le pantin actuel. | Un autre joueur comprend la mission, la termine et peut recommencer. |
| C · La découverte | Ouvrir la vitrine locale (07). Essayer la bille sur une piste courte (06). | On peut jouer et reprendre son projet au toucher, hors ligne. |
| D · Le partage | Partager par lien (08), puis ouvrir le catalogue et afficher les votes dans la vitrine (07). | Un projet peut être publié, signalé, examiné et retiré du catalogue. |

Le travail sur les silhouettes peut commencer en parallèle de la logique. Un prototype de véhicule peut progresser séparément. Avant d’ouvrir le catalogue public, l’équipe doit pouvoir traiter les signalements et retirer un projet de la vitrine comme des liens directs.

## Projet commun · Le gardien du Soleil

Partir d’un **remix de La pyramide du Soleil**. Préparer pour l’essai une copie avec trois orbes dans l’allée, un relais et une zone d’arrivée derrière la porte. Conserver la démo d’origine comme témoin.

1. **Comprendre en cinq minutes.** En partant de la porte fermée, remplacer l’ouverture de proximité par la collecte des trois orbes. À deux sur trois, expliquer ce qui manque. La porte garde sa course et sa durée.
2. **Créer en quinze minutes au total.** Placer un gardien depuis **Mes personnages**, personnaliser une pièce et déclencher son salut à la dernière collecte. Afficher l’objectif, définir l’arrivée, tester et enregistrer.
3. **Faire jouer quelqu’un d’autre.** Sans explication orale, faire découvrir l’objectif, traverser la porte puis choisir **Rejouer**. Vérifier que la porte est refermée, que les trois orbes sont revenus et que le gardien attend.
4. **Réutiliser et partager.** Dans un autre atelier, reprendre la porte et la relier aux orbes de cette nouvelle scène. Plus tard, publier le remix, retrouver ses crédits dans la vitrine et essayer le retrait de la publication.

Les durées sont des **cibles d’essai**. Chronométrer séparément la création et la partie, noter les hésitations et les demandes d’aide. Refaire le parcours sur un iPad au doigt, puis avec le Pencil. Répéter la modification sur une lampe pour vérifier que la méthode s’apprend au-delà de la porte.

## Trois engagements communs

- **Protéger les créations.** Ajouter dès l’étape A un brouillon local automatique, récupérable après interruption. Une partie ou un essai ne doit jamais écraser la sauvegarde choisie.
- **Conserver les projets autonomes.** Garder l’export JSON et la lecture des anciens fichiers. Signaler toute incompatibilité avant de remplacer la scène ouverte.
- **Valider sur tablette.** Préserver la création hors ligne et sans compte, au doigt et au Pencil. Sur un iPad réel, tester l’annulation, les performances et la reprise avec une scène chargée.

## Repères de départ

Cette lecture du dépôt correspond à la révision `b2db2b0`. Les sections **Point de départ** décrivent l’existant. Les parcours, noms de commandes et critères des plans sont proposés. Les cases sont à vérifier lors du développement.

[Studio actuel](../../README.md) · [Architecture](../architecture.md) · [Plans et état des démos](../demos.md) · [Vérifications sur iPad](../validation-ipad.md)
