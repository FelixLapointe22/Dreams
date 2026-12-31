[Les huit piliers](README.md) · [Suivant · Bibliothèque](02-bibliotheque.md)

# 01 · Logique accessible

**Toucher un objet pour comprendre ce qui le fait réagir.** Sur la porte de la pyramide, la première information utile est « Quand le joueur entre dans la zone, la porte se lève en 1,42 seconde et reste ouverte. »

## Point de départ

Le [panneau Logique](../../src/ui/logicPanel.ts) propose huit types de gadgets, des fils et des jauges de test. Dans la [galerie de la pyramide](../../src/catalog/pyramid/gallery.ts), une zone détecte le joueur, une horloge règle la durée et une pose clé définit la position ouverte. Il faut aujourd’hui retrouver ces trois éléments pour comprendre le mouvement.

## Première version

1. **Lire.** Toucher la porte, puis **Comportements**. Afficher ses règles en phrases courtes. Toucher « le joueur », « la zone » ou « la porte » pour repérer la cible correspondante dans la scène.
2. **Modifier.** Choisir **Quand** pour le déclencheur, **Si** pour une condition facultative et **Alors** pour l’action. Dans un remix avec trois orbes, remplacer l’entrée dans la zone par **Tous les orbes de la scène sont ramassés**. Garder la hauteur, la durée et le maintien en position ouverte.
3. **Créer.** Sur l’objet sélectionné, partir d’un exemple modifiable pour ouvrir une porte, allumer une lampe au passage ou déplacer une plateforme entre deux positions indiquées au doigt.
4. **Tester.** Simuler le passage ou la collecte. À deux orbes sur trois, afficher « Il manque un orbe » et permettre de le localiser. Si la scène ne contient aucun orbe, proposer d’en placer un. En jeu, laisser au créateur le choix des indices visibles.

## Une règle, deux vues

La fiche simple et les fils avancés décrivent le même mécanisme. Le [moteur actuel](../../src/logic/logicTypes.ts) accepte un orbe relié à une pose, mais interdit de le relier à une horloge. Donner une durée à l’action **Ouvrir** permettrait de préserver le mouvement après le changement de déclencheur. Garder le comportement des anciens montages à l’ouverture.

Lorsqu’un montage partage une horloge entre plusieurs objets ou combine des signaux complexes, indiquer les objets concernés et proposer **Voir les fils**. Réserver l’édition simplifiée aux règles que l’on sait modifier sans perdre d’information.

## Suite et dépendances

Commencer sur la pyramide existante. Ajouter ensuite les groupes d’orbes nommés, les boutons du joueur, les conditions liées à l’inventaire et les [gestes des personnages](04-animations.md). La [bibliothèque](02-bibliotheque.md) pourra conserver ces règles avec leurs cibles.

## Critères de réussite

- [ ] Une personne débutante change le déclencheur sans aide en moins de cinq minutes et explique pourquoi la porte reste fermée à deux orbes sur trois.
- [ ] Quel que soit l’ordre de collecte, le troisième orbe ouvre la porte. Un retour au relais la laisse ouverte.
- [ ] Annuler restaure le montage initial. Le changement de lumière dans le couloir reste indépendant.
- [ ] Passer d’une vue à l’autre, tester puis rouvrir le JSON conserve les règles et les connexions complexes.
