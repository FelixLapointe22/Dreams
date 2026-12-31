[Les huit piliers](README.md) · [Précédent · Logique](01-logique.md) · [Suivant · Personnages](03-personnages.md)

# 02 · Objets et comportements réutilisables

**Emporter une porte qui fonctionne déjà.** Depuis une démo, le créateur doit pouvoir comprendre le mécanisme, le ranger dans sa bibliothèque et s’en servir ailleurs en quelques gestes.

## Point de départ

[Mes objets](../../src/io/objectLibrary.ts) conserve des modèles sculptés ou peints. Les exemplaires peuvent partager un modèle. Les groupes, les positions des gadgets, les fils et les poses appartiennent à la [scène](../../src/editor/sceneProject.ts). Une porte réutilisable doit aussi emporter ce qui la fait bouger.

## Première version

1. **Explorer.** Dans la pyramide, sélectionner la porte et choisir **Comment ça marche ?** Faire apparaître sa zone et son mouvement. Isoler la règle d’ouverture pour l’essayer.
2. **Enregistrer.** Choisir **Ajouter à Mes objets** avec l’option **Inclure les comportements**. Montrer les pièces, la zone et les règles incluses. L’éclairage général du couloir reste dans la pyramide.
3. **Placer.** Dans un atelier vide, afficher l’objet, le sens de passage et la zone de détection avant de confirmer. En pivotant la porte, faire suivre la zone et la position ouverte. Proposer ensuite les réglages utiles, dont la durée et la distance de détection.
4. **Réemployer.** Poser une seconde porte avec un mouvement plus lent. Chaque exemplaire garde son propre déclencheur et son état de jeu. Les deux peuvent partager le même modèle visuel.

## Contenu d’une copie

Une copie emporte ses pièces et ses relations internes. Une règle qui vise une lampe extérieure demande de choisir une nouvelle lampe, ou de retirer cette règle avant validation. Pour **Tous les orbes de la scène**, demander explicitement si la condition doit s’appliquer au nouveau projet. Éviter toute connexion automatique fondée sur le nom d’un objet.

Placer l’ensemble en une seule opération annulable. Une nouvelle version de la bibliothèque laisse les projets déjà enregistrés intacts. Si une ressource manque ou si la scène ne peut accueillir toutes les lampes, expliquer le problème avant la pose.

## Suite et dépendances

Commencer avec une porte de proximité, une lampe et une plateforme mobile. La [logique lisible](01-logique.md) fournit les réglages des trois exemples. Étendre ensuite aux coffres, personnages et véhicules. Le partage [communautaire](08-communaute.md) ajoutera les crédits et les autorisations de réemploi.

## Critères de réussite

- [ ] Avec deux zones distinctes, entrer dans la première ouvre uniquement sa porte. La supprimer laisse l’autre utilisable.
- [ ] Une porte tournée d’un quart de tour garde sa zone du bon côté et s’ouvre à son nouvel emplacement.
- [ ] Annuler le placement retire toutes les pièces et tous les fils associés. Annuler le choix d’une cible externe ne crée rien.
- [ ] Sur un autre appareil, ouvrir le JSON hors ligne et utiliser les deux portes sans disposer de la bibliothèque d’origine.
