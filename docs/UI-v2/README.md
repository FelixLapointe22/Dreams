# SplatShaper · Proposition de refonte pour iPad

**Direction retenue — l’atelier compact de la quatrième image.** L’île reste entièrement visible. On choisit une activité en bas, on règle le pinceau du pouce sur le côté et on travaille directement dans la scène. Les réglages détaillés apparaissent à la demande. **Jouer** reste accessible d’un geste.

[Essayer les six modes](planche.html) · [Explorer la planche commentée](reperes.html) · [Voir le PNG original](assets/atelier-ipad.png) · [Consulter les 42 tests proposés](06-recette.md)

![Jardin des orbes en paysage. Le nom de la scène et l’historique se trouvent en haut à gauche, Réglages et Jouer à droite. Une palette étroite borde le canevas et les six outils sont centrés en bas.](assets/atelier-ipad.png)

## Essayer l’éditeur 3D

L’interface est intégrée dans l’atelier web. Depuis la racine du dépôt, lancez `npm run dev` et ouvrez l’adresse affichée par Vite. Le [guide des gestes](../../README.md#créer-sur-ipad) décrit les commandes. Le [rapport de vérification](../../design-qa.md) précise les formats testés et les essais qui demandent encore un iPad.

## Essayer la maquette

Ouvrez [planche.html](planche.html) dans un navigateur. La page fonctionne hors ligne avec `atelier.css`, `atelier.js`, `jardin.js` et le dossier `assets` à côté. Pour l’essayer sur une tablette depuis un ordinateur, servez le dossier `docs/UI-v2` sur votre réseau local et ouvrez la page dans Safari.

**Touchez une icône en bas** pour changer la palette de gauche. **Touchez de nouveau l’outil actif** pour ouvrir ou fermer sa fiche. Un appui de 420 ms ouvre directement la fiche de n’importe quel mode. Le premier toucher sur le jardin ferme une fiche ouverte. Le suivant agit sur la scène. Le rayon et le pigment sont partagés entre les outils.

| Mode | Une manipulation à essayer |
| --- | --- |
| Modeler | Choisissez Cube en haut de la palette, puis Tampon dans la fiche. Fermez la fiche et touchez l’île. Au doigt, confirmez avec **Poser**. |
| Peindre | Choisissez Brins et le pigment Mousse clairière. Glissez sur la pelouse. Comparez ensuite Surface et Air. |
| Teinter | Gardez uniquement Matière, choisissez Métal, puis balayez la pierre. Désactivez les trois propriétés pour vérifier le blocage du geste. |
| Animer | Choisissez Brise ou Vapeur, touchez le jardin, puis essayez Pause et Reprendre. |
| Objets | Glissez entre deux îlots pour poser une série de dalles. Essayez aussi **Deux points** dans la fiche. Avec **Sélectionner**, touchez une dalle ajoutée pour l’ajuster ou déplacez-la en glissant. |
| Logique | Touchez **Tester** puis la zone de gauche pour activer le boîtier Son. Touchez de nouveau **Logique** et choisissez **Horloge → Moteur** pour voir la dalle bouger. Arrêtez le test pour ajouter et relier vos propres boîtiers. |

Les flèches annulent et rétablissent les gestes. **Jardin des orbes** donne accès aux repères de conception et à **Effacer mes essais**. Le bouton des réglages permet de placer la palette à droite. Un rechargement rétablit l’état de départ.

**Portée de l’essai.** Les commandes agissent sur des calques 2D au-dessus de l’illustration. La sculpture, les retouches, les effets et trois circuits donnent un aperçu des gestes. La précision de la scène et certains réglages avancés restent indicatifs. Les signaux sonores sont visualisés en silence. **Jouer** masque les commandes pour examiner le résultat, puis **Éditer** les rétablit. La caméra 3D, la physique, la pression du Pencil et la sauvegarde des projets relèvent du futur éditeur.

## Ce que l’on veut réussir

Une personne modèle un rocher près de l’arche. Elle réduit le rayon du pinceau avec le pouce sans écarter le Pencil de la pierre, passe de l’ajout au creux, puis pivote la vue avec le doigt pour examiner l’arrière. Elle voit une irrégularité, annule le dernier trait et touche **Jouer**. Après avoir essayé le passage, **Éditer** la ramène au même angle, avec le même outil et les mêmes réglages.

Ce scénario donne trois priorités à la refonte.

1. **Préserver la vue.** Les six groupes de commandes de l’image occupent environ 6,8 % du cadre si l’on compte leurs rectangles englobants. On vise moins de 8 % au repos sur le format de référence. Le panneau permanent disparaît.
2. **Éviter les marques involontaires.** Un pincement, la fermeture d’un menu ou la main posée pendant un trait au Pencil ne doivent produire aucun dépôt. Une action intentionnelle sur le contenu s’annule en une fois.
3. **Rendre la création et le jeu possibles sans clavier.** Chaque commande importante a un accès visible ou nommé, y compris la hauteur d’un objet, les fils logiques, le test d’une zone, le saut et le retour à l’édition.

## Lire la proposition

| Pour décider ou préparer… | Document | Contenu |
| --- | --- | --- |
| La taille des commandes et la direction artistique | [01 · Composition de l’atelier](01-atelier.md) | Cotes mesurées, zones tactiles, contraste, icônes, portrait, fenêtres étroites |
| Le comportement de chaque geste | [02 · Doigt, Pencil et caméra](02-gestes.md) | Profils, arbitrage des contacts, interruptions, gauchers, souris et clavier |
| Les actions disponibles dans les six modes | [03 · Outils de création](03-outils.md) | Palette, fiches, paramètres, objets, câblage, poses et test |
| Le parcours complet d’une création | [04 · Scènes, réglages et jeu](04-parcours.md) | Accueil, fichiers, galerie, lumière, capacité, messages, partie tactile |
| L’ordre des travaux et les dépendances | [05 · Intégration et livraison](05-integration.md) | Deux états du code, responsabilités, historique, performances et déploiement progressif |
| La validation sur du matériel réel | [06 · Plan de recette](06-recette.md) | Scénarios reproductibles, mesures, critères d’acceptation et risques |
| La conservation des commandes existantes | [07 · Correspondance des commandes](07-correspondance.md) | Identifiants HTML, commandes dynamiques, accès de remplacement et cas à tester |
| La distinction entre rayon et pression | [08 · Story des curseurs verticaux](08-curseurs-verticaux.md) | Intégration 0.1.13, références Figma au repos et au toucher, tests et validation sur iPad |
| La sélection dans la scène et dans la liste | [09 · Story du mode Objets](09-objets-arborescence.md) | Sélection directe, arborescence à la demande, groupes, déplacement et recette sur le sarcophage |
| La barre supérieure de l’atelier | [10 · Story de la barre supérieure](10-barre-superieure.md) | Menu des fichiers, historique, gestes au doigt, réglages rapides et accès au jeu |
| Observer la scène sans les outils | [11 · Masquer et réafficher l’interface](11-masquer-interface.md) | Réglages rapides, navigation dans la scène, languette de retour en haut à droite et raccourci H |

La [planche commentée](reperes.html) conserve la vue d’origine avec ses six repères A à F et les cotes de référence. Le lien **Essayer les six modes** ouvre l’atelier interactif.

## Ce qui est décidé et ce qui reste proposé

| Statut | Périmètre |
| --- | --- |
| **Choix confirmé** | Cible finale iPad et quatrième maquette jointe, dans sa version compacte. Les dimensions de l’image priment sur les essais précédents. |
| **Interprétation de l’image** | Nom de scène et historique en haut à gauche, réglages et jeu à droite, palette étroite à gauche et six outils illustrés en bas. Le bleu nuit et l’abricot donnent les états principaux. |
| **Recommandation de conception** | Palette réversible, toucher de l’outil actif pour ses détails, appui prolongé facultatif, caméra au doigt avec Pencil, aperçu des tampons au doigt. La vue initiale n’impose ni grande roue ni deuxième barre permanente. |
| **Hypothèse technique** | Faire évoluer d’abord l’éditeur web existant dans Safari sur iPad. Les interactions restent transposables à une application native. Le choix entre le navigateur et une application distribuée sur iPad reste ouvert. |
| **À éprouver sur iPad** | Portée du pouce, précision du rail, rejet des contacts accidentels, seuils tactiles, lisibilité et fluidité. Aucune mesure de performance sur appareil n’est acquise. |

### Périmètre du projet

La base versionnée examinée, `2370900`, expose cinq modes et l’export JSON v3. La version locale utilisée pour les maquettes contient aussi **Jardin des orbes**, **Logique**, les scans, la galerie et le format v4. La cible fonctionnelle couvre cette version à six modes. Les numéros de phase signalent les dépendances quand elles sont utiles. Le [plan d’intégration](05-integration.md) précise comment faire évoluer les deux états du projet sans afficher de commandes inactives.

Cette proposition conserve le rendu 3D interactif, les projets existants, les outils de bureau et la manette. Elle ne prévoit ni compte obligatoire, ni synchronisation distante, ni changement de format motivé par l’interface. La maquette sert à placer les commandes. Le jardin, le curseur et la sélection seront produits par le moteur.

## Séquence recommandée

**Commencer par un parcours complet avec Modeler.** Reproduire l’atelier compact, placer et creuser une sphère, annuler, naviguer, jouer puis revenir à la même vue. Vérifier sur iPad que ce trajet fonctionne avec et sans Pencil avant de décliner les cinq autres modes. Si le pouce rate une commande, ajuster d’abord l’espace tactile de cette commande.

La décision de passer à la suite dépend des [essais de prise en main](06-recette.md), en particulier du test de pincement sans trace. Le dossier décrit le travail proposé. Il ne modifie pas l’application.
