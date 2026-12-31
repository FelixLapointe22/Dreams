[Les huit piliers](README.md) · [Précédent · Expériences](05-experiences.md) · [Suivant · Vitrine](07-vitrine.md)

# 06 · Modèles jouables et véhicules

**Choisir comment parcourir son monde.** Le même décor peut devenir une promenade à pied, un parcours de bille ou un survol en drone. Chaque modèle fournit d’emblée ses commandes, sa caméra et sa façon de se déplacer.

## Point de départ

Le [point de départ](../../src/editor/navigation.ts) place le pantin dans la scène. Le [contrôleur](../../src/editor/puppetController.ts) gère sa marche, ses sauts et sa caméra. Le [vol libre](../../src/editor/viewport/freeCamera.ts) sert à se déplacer dans l’éditeur. Pour créer un autre type de jeu, il faut pouvoir changer ce que le joueur dirige tout en gardant son décor.

## Première version

1. **Choisir son départ.** Dans **Nouveau projet**, proposer un atelier vide, une promenade avec le pantin ou une piste de bille prête à jouer. Dans **Départ**, séparer le modèle jouable, son apparence et son emplacement. Conserver les choix des scènes existantes.
2. **Proposer une bille.** Sur une courte piste avec pente, virage, rebords et arrivée, faire rouler la bille, freiner et repartir. Son enveloppe tourne tandis que la caméra garde l’horizon stable. Le manche dirige la bille, un bouton la freine.
3. **Essayer sur le terrain.** Montrer la place occupée au départ, le sens de la caméra et les commandes du modèle. Permettre d’ajuster l’accélération et le freinage. Si le départ coupe un mur, proposer de le déplacer.
4. **Comparer.** Rejouer le parcours avec le pantin ou la bille. Les mêmes zones détectent le joueur, les orbes restent accessibles et le relais replace chaque modèle à la bonne hauteur. Après une chute, la bille repart sans vitesse résiduelle.

## Ordre proposé pour les autres modèles

Essayer ensuite le drone pour explorer le déplacement vertical. Pour le premier véhicule terrestre, proposer un kart prêt à conduire sur un circuit avec un virage, une pente et une ligne d’arrivée. L’auteur personnalise la carrosserie et règle la vitesse et l’adhérence. Une embarcation demande de définir où se trouve la surface navigable. Prévoir aussi une vue à la première personne et une caméra seule pour les visites.

Donner ensuite des noms à plusieurs départs dans une scène, par exemple **Quai** et **Sommet**. L’auteur choisit l’entrée par défaut. Un relais reste un point de retour temporaire de la partie.

## Suite et dépendances

Le prototype de bille peut avancer indépendamment de [l’atelier de personnages](03-personnages.md). Partager la détection du joueur avec la [logique](01-logique.md) et la reprise avec le [mode de jeu](05-experiences.md). Réserver les véhicules assemblés pièce par pièce et la montée à bord en cours de partie à une étape ultérieure.

## Critères de réussite

- [ ] Une ancienne scène démarre comme avant. Changer de modèle puis annuler conserve le décor et le départ.
- [ ] Franchir le même parcours au toucher, au clavier et à la manette, sans rotation de la caméra avec la bille.
- [ ] Avec chaque modèle, déclencher une zone, ramasser un orbe et repartir d’un relais sans perdre la collecte.
- [ ] Après une pause ou une déconnexion de manette, aucun mouvement involontaire ne reprend.
