[Les huit piliers](README.md) · [Précédent · Personnages](03-personnages.md) · [Suivant · Expériences](05-experiences.md)

# 04 · Animations et personnages autonomes

**Faire réagir un personnage à un événement de la scène.** Le gardien observe l’allée. Quand le joueur ramasse le dernier orbe, il lève la main, salue une fois puis reprend sa pose de repos.

## Point de départ

Le [pantin](../../src/editor/puppetMotion.ts) adapte déjà sa posture aux déplacements, aux sauts et aux réceptions. L’outil **Animer** agit sur les surfaces du décor. Les [poses clés](../../src/logic/logicTypes.ts) ciblent les objets et le ciel. Il manque une bibliothèque de gestes pour le joueur et les autres personnages.

## Première version

1. **Distribuer les rôles.** Placer un personnage dans la scène et choisir **Joueur** ou **Personnage de la scène**. Commencer avec un seul joueur et un gardien qui reste à son poste. Les commandes continuent de diriger le joueur.
2. **Essayer un geste.** Dans la fiche du personnage, feuilleter les aperçus de **Saluer**, **Montrer du doigt**, **S’asseoir**, **Dormir**, **Danser** et **Célébrer**. Voir chaque geste sur la silhouette choisie avant de l’ajouter.
3. **Relier le geste.** Dans **Logique**, choisir **Quand tous les orbes de la scène sont ramassés**, puis **Alors le gardien salue**. La même collecte peut ouvrir la porte. Proposer **Une fois** ou **Tant que la condition est vraie**.
4. **Régler le retour.** Préciser la vitesse et le retour au repos. Un salut part lorsque la condition devient vraie. Pour le rejouer, il faut une nouvelle activation ou une nouvelle partie. Une danse en boucle s’arrête quand la condition cesse.

## Garder le contrôle du joueur

Un salut mobilise le haut du corps et laisse le joueur marcher. Un mouvement volontaire interrompt une pose assise ou une danse du joueur. Pour le gardien, terminer le geste en cours avant de reprendre le repos. Si deux gestes incompatibles sont demandés ensemble, signaler le conflit dans **Tester** et proposer de choisir le geste prioritaire.

## Suite et dépendances

Prototyper le salut sur le pantin existant. Valider les gestes avec les [silhouettes personnalisées](03-personnages.md) et les [règles](01-logique.md). Ajouter ensuite des parcours de patrouille dessinés, le suivi du joueur, la fuite et la réaction à un obstacle. L’enregistrement de gestes personnels et les cinématiques viendront après la lecture des gestes prédéfinis.

## Critères de réussite

- [ ] Le gardien salue une fois à la dernière collecte. Il reste au repos dix secondes plus tard et au retour du joueur depuis le relais.
- [ ] Sortir d’une zone arrête la danse en boucle. Y revenir la relance sans superposer deux animations.
- [ ] Le joueur peut marcher en saluant et reprendre la main pendant une pose assise, y compris au toucher.
- [ ] Mettre en pause fige le geste. Quitter le test restitue la pose de création. Rejouer rend le salut disponible.
