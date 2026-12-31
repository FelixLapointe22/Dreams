[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-17 · Mémoriser et comparer des ambiances

**Story à réaliser · P1 · Étape D · Web et iPad**
Prérequis fonctionnels — [QV-11](11-etalonnage.md)

> Quand j’hésite entre un désert lumineux et une fin de journée, je veux comparer les deux sur ma scène puis garder cette ambiance pour une autre création. Je veux pouvoir revenir au réglage précédent sans recopier chaque curseur.

## Scénario de décision

Ouvrir la pyramide et mémoriser **Midi sur le parvis**. Essayer **Soleil derrière les gradins** puis **Fin de journée cuivrée** à caméra fixe. Observer les marches, les palmes et le disque. Appliquer une version, l’annuler en un geste, la rétablir et l’utiliser dans l’atelier vide.

Les thèmes actuels de [l’atmosphère](../../src/types.ts) et [ses valeurs initiales](../../src/editor/editorSettings.ts) fournissent les premiers réglages. Une ambiance mémorise un ensemble cohérent de valeurs résolues. Elle se distingue d’un [plan de caméra](13-camera.md) qui conserve le point de vue.

## Contenu d’une ambiance

| Groupe | Inclus | Règle de rappel |
| --- | --- | --- |
| Ciel | Thème, lumière ambiante, azimut, hauteur, intensité et ombres du soleil, brume de distance | Enregistrer la valeur effective même si la propriété était implicite. Conserver la précision du fichier. |
| Image | Les cinq réglages de [QV-11](11-etalonnage.md) et le halo si disponible | Un groupe présent contient toutes ses valeurs neutres ou actives. Un groupe absent laisse la scène telle quelle. |
| Mouvement | Vent sur demande, option décochée au départ | Montrer le choix à la capture et au rappel. La comparaison fige provisoirement le temps des deux versions. |
| Compléments facultatifs | Douceur d’ombre du soleil, contacts et rebond si disponibles | Nommer ceux présents et avertir si l’appareil les suspend. Chaque groupe reste désélectionnable. |
| Données propres au lieu | Lampes, volumes de brume, personnages, fils, modèles et plans | Restent dans la création. Aucun changement de géométrie, de cadrage ou de nombre de lumières. |

### Trois cartes de départ proposées

- **Midi sur le parvis** reprend le ciel exact de [A](references.md), y compris 0,211 de brume, avec l’image neutre.
- **Soleil derrière les gradins** reprend le ciel de B et une image neutre. Sur la pyramide d’origine, il doit être possible de retrouver B sans saisir de valeurs.
- **Fin de journée cuivrée** utilise le ciel de B, +0,3 IL, température +12, contraste 105 %, saturation 90 % et correction des hautes lumières 20 %. Cette proposition doit être évaluée sur la pyramide, l’oasis et la mire de couleur. Pour reproduire C exactement, employer B et la lampe de la [fiche de référence](references.md). La carte ne dépose aucune lumière aux coordonnées de la pyramide.

## Parcours proposé

1. **Ciel et lumière → Ambiances** affiche les cartes intégrées puis **Mes ambiances**. Montrer sur chaque carte un nom et les familles incluses. Produire les aperçus sur la scène ouverte, un à la fois et sans modifier le fichier.
2. **Mémoriser l’état actuel** propose un nom de 1 à 60 caractères, le choix des groupes et une vignette. Le faire depuis l’éclairage de travail enregistre l’éclairage de la création, avec un message explicite. Aucun changement d’historique de scène.
3. Choisir une carte pour l’aperçu B. L’état A reste celui du début de la comparaison, même après trois choix successifs. **Original / Aperçu** bascule à même pose et même temps d’animation. Prévoir une commande clavier équivalente.
4. Décocher **Image**. Conserver les cinq valeurs d’origine pendant l’essai du nouveau ciel. Afficher les familles qui vont changer. **Appliquer** les engage ensemble. **Annuler** rétablit tout, y compris le statut d’éclairage de travail et la pause antérieure.
5. Renommer, remplacer explicitement ou supprimer une ambiance personnelle. Proposer **Enregistrer une copie** pour une carte intégrée ou un nom déjà utilisé. Un projet ayant déjà reçu l’ambiance reste inchangé si la carte disparaît.

## Données, circuits et échecs

- Créer un stockage local versionné sur le modèle de [Mes objets](../../src/io/objectLibrary.ts). Conserver des valeurs autonomes dans le [projet](../../src/editor/sceneProject.ts). Éviter toute dépendance à un identifiant privé, y compris dans un remix ou un fichier ouvert sur une seconde tablette.
- Une bibliothèque indisponible doit permettre de comparer et d’appliquer les cartes intégrées. En cas d’échec d’écriture, conserver la scène et l’ancienne carte. Afficher « Ambiance appliquée à la création, copie locale indisponible » uniquement si l’application a réussi.
- À la lecture, distinguer une capacité artistique inconnue d’une capacité comprise mais suspendue localement. Une carte incompatible reste indisponible avec une explication. Une image allégée garde toutes les données comprises. Ne jamais écraser silencieusement une ancienne carte.
- Pendant l’enregistrement d’une image clé ou en jeu, désactiver le rappel permanent. Signaler les valeurs du ciel pilotées par [un circuit](../../src/logic/logicEngine.ts). Le rappel change la base de la scène et conserve les images clés. Le retour en édition restaure cette base.
- Invalider uniquement les calculs nécessaires. Un changement de saturation ne relance pas les ombres. Un changement d’azimut attend les cartes valides pour la comparaison. Écarter les vignettes calculées pour un état précédent.

## Critères d’acceptation

- [ ] **17-A · Reproduction.** Sur la pyramide initiale, retrouver les valeurs exactes A puis B, y compris les décimales non affichées. Le nombre de lampes reste cinq. Depuis C il reste six.
- [ ] **17-B · Comparaison.** Essayer les trois cartes puis revenir à Original. Même caméra, même temps, mêmes réglages et zéro entrée d’historique avant validation.
- [ ] **17-C · Portée.** Appliquer seulement le ciel. Image, vent, lumières, volumes et plans restent identiques. Une annulation retrouve la scène complète puis un rétablissement restitue le résultat.
- [ ] **17-D · Portabilité.** Appliquer une carte privée puis la supprimer. Importer le fichier dans un stockage vierge et créer un remix. Les valeurs actives sont identiques sans accès réseau.
- [ ] **17-E · Circuits.** Démarrer un changement de ciel animé, sortir du jeu et comparer. Les images clés restent intactes et la base appliquée réapparaît.
- [ ] **17-F · Stockage.** Simuler quota atteint, nom déjà utilisé, carte incompatible et réponse de miniature tardive. Aucun écrasement de carte ou de scène et aucun aperçu resté actif.

**Tests à étendre** — [éditeur](../../tests/editor.test.mjs), [circuits](../../tests/logic.test.mjs), [fichier](../../tests/io.test.mjs), [Galerie](../../tests/browser/gallery.spec.mjs) et [atelier](../../tests/browser/atelier.spec.mjs).
