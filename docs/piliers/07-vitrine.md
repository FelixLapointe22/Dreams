[Les huit piliers](README.md) · [Précédent · Modèles jouables](06-modeles-jouables.md) · [Suivant · Communauté](08-communaute.md)

# 07 · Vitrine et découverte

**Donner envie d’essayer une création dès l’ouverture de la galerie.** Un visiteur découvre la pyramide et y joue. Un créateur peut ensuite examiner la porte et reprendre son mécanisme dans une autre scène.

## Point de départ

La [galerie](../../src/ui/gallery.ts) présente les créations locales et les démos, avec recherche par titre ou auteur. La [liste actuelle](../../src/editor/presets.ts) propose La pyramide du Soleil, [La forêt des veilleuses](../foret-des-veilleuses/README.md) et l’atelier vide. Les [trois autres démos](../demos.md) disposent de plans illustrés. Vérifier leur jouabilité avant de les présenter comme disponibles.

## Première version

1. **Entrer par la galerie.** Ajouter **À la une** près de **Mes créations**. Garder **Nouveau projet**, la recherche et la reprise du travail accessibles. Essayer cette première sélection avec la pyramide et la forêt.
2. **Présenter le projet.** Montrer une image issue de la scène, le titre, l’auteur, le type d’expérience et une courte accroche. Afficher la durée d’une partie si elle a été mesurée. Charger la scène complète au lancement.
3. **Découvrir sans éditer.** Proposer **Jouer** ou **Visiter** en premier. Au retour, restaurer la sélection et la recherche. Si un projet personnel était ouvert, préserver ses changements et son historique avant de lancer la découverte.
4. **Passer à la création.** Sur une démo, proposer **Comment ça marche ?** pour explorer un mécanisme et **Créer un remix** pour ouvrir une copie modifiable. Sur une publication, respecter les choix de l’auteur.

## Comment choisir les projets

L’équipe sélectionne des projets qui montrent des possibilités différentes. La porte de la pyramide se lève à l’approche du joueur. Dans la forêt, les champignons s’allument sur son passage. Le moulin pourrait illustrer les plateformes mobiles, le sommet les changements d’échelle et le hublot une baie qui s’ouvre au passage d’une baleine.

À l’arrivée des votes, distinguer **Choix de l’équipe**, **Favoris de la semaine** et **Nouveautés**. Une création récente peut ainsi être découverte avant de recevoir son premier vote. Ajouter ensuite des catégories, des collections et des défis où chacun remixe le même point de départ.

## Suite et dépendances

La sélection embarquée peut démarrer hors ligne avec les démos existantes. Le [lancement direct](05-experiences.md) et la [réutilisation](02-bibliotheque.md) enrichissent la fiche. Les votes et les retraits dépendent de la [communauté](08-communaute.md). Hors connexion, garder les démos embarquées et les projets locaux accessibles.

## Critères de réussite

- [ ] Sur iPad hors ligne, ouvrir la pyramide depuis la vitrine et retrouver son travail sans perdre une modification.
- [ ] Une vignette absente laisse le titre et le lancement accessibles. Aucun projet en préparation n’est proposé à jouer.
- [ ] Un projet récent sans vote apparaît dans les nouveautés. Une sélection éditoriale reste indépendante du classement.
- [ ] Une publication retirée disparaît des sélections, des résultats et du classement dès leur actualisation.
