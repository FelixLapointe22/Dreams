[Les huit piliers](README.md) · [Précédent · Animations](04-animations.md) · [Suivant · Modèles jouables](06-modeles-jouables.md)

# 05 · Jeux et expériences complètes

**Permettre à une autre personne de comprendre, terminer et rejouer une création sans explication de son auteur.** Dans « Le gardien du Soleil », la mission est de réunir trois orbes puis d’entrer dans la salle du pharaon.

## Point de départ

Le [mode de jeu](../../src/ui/playControls.ts) permet déjà de marcher, sauter, faire une pause et revenir au dernier relais. Le [moteur de logique](../../src/logic/logicEngine.ts) suit les orbes collectés pendant la partie. L’auteur a besoin d’un endroit où définir le but, la fin et ce que verra le joueur.

## Première version

1. **Choisir l’expérience.** Dans le projet, proposer **Visite libre** ou **Mini-jeu**. Une visite s’ouvre sur un cadrage choisi et laisse explorer sans compteur imposé. Les scènes existantes conservent leur fonctionnement.
2. **Présenter le but.** Pour le mini-jeu, saisir un titre, une courte consigne et les commandes utiles. Afficher « Retrouve les trois orbes » avec le compteur. À la dernière collecte, remplacer la consigne par « Entre dans la salle du pharaon ».
3. **Définir la fin.** Placer une zone derrière la porte. Déclencher la victoire si le joueur y entre après les trois collectes. Une variante chronométrée peut se terminer par un échec. Sans limite choisie, laisser tout le temps nécessaire.
4. **Essayer comme un visiteur.** Lancer la scène sans les outils d’édition. À la fin, proposer **Rejouer** ou **Retour à la galerie**. Depuis l’atelier, conserver aussi **Éditer** pour reprendre le travail.

## Ce que la partie conserve

Une chute renvoie au dernier relais et garde les objets collectés. La pause suspend le chronomètre. **Rejouer** remet à zéro le temps, les collectes et le relais, puis rétablit la porte fermée et le gardien au repos. Aucun de ces événements ne modifie la scène enregistrée.

Avant de partager, faire essayer une partie complète et signaler les objectifs qui désignent une zone supprimée ou un objet absent. Proposer de retrouver la règle concernée.

## Suite et dépendances

Les [règles](01-logique.md) suffisent à la première mission. Le [salut du gardien](04-animations.md) peut arriver ensuite. Étendre aux histoires et dialogues, aux vies, à l’inventaire et aux variables. Relier ensuite plusieurs scènes, sauvegarder la progression du joueur séparément du projet et coordonner caméra, son et gestes.

## Critères de réussite

- [ ] Une personne qui découvre la scène comprend le but et termine la partie sans aide, même avec le son coupé.
- [ ] La troisième collecte ouvre le passage. Seule l’entrée dans la salle termine la mission.
- [ ] Après une chute à deux orbes sur trois, le compteur reste à deux. Après **Rejouer**, il revient à zéro.
- [ ] Une visite libre fonctionne sans victoire. La variante chronométrée permet de perdre puis de réessayer.
