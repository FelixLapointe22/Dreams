[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-07 · Faire suivre la lumière d’une source visible

**Story à réaliser · P1 · Étape C · Web et iPad**
Prérequis fonctionnels — aucun

> Quand je déplace un brasero dans un couloir, je veux que la tache orange sur le mur le suive. Je veux pouvoir éteindre la lampe avec un circuit en gardant les braises rouges.

## Situation de départ et preuve visuelle

Le [brasero de la pyramide](../../src/catalog/pyramid/fire.ts) contient une coupe et une flamme. Une troisième entité, la lampe ponctuelle, est créée dans le graphe logique à une position calculée à la construction. La déplacer avec la flamme exige de maintenir cette correspondance. Le [brasero du seuil](../../src/catalog/pyramid/gallery.ts) fournit déjà les trois éléments nécessaires.

Dans une copie de la scène, cadrer le mur, le sol et les braises. Marquer la position du maximum orangé sur le sol. Déplacer le groupe de 2 m parallèlement au mur. Le résultat attendu est une seule zone chaude au nouvel emplacement, sans manipuler un second outil.

## Parcours proposé

1. Dans **Lumières**, sélectionner la lampe du seuil. Afficher le type, un repère dans la scène et **Suivre un objet**. Tant qu’aucun lien n’existe, afficher « Position libre ». Conserver le comportement des anciens projets.
2. Toucher la flamme ou la choisir dans l’arborescence du groupe. Afficher le chemin « Brasero du seuil › Flamme et étincelles ». Si la sélection arrive sur le groupe, proposer ses enfants. Une lampe suit un seul exemplaire placé.
3. Montrer une ligne entre l’origine de l’exemplaire et la lampe. **Lier ici** garde la position actuelle. **Centrer** place la source au pivot. Les champs X, Y et Z deviennent des décalages locaux en mètres avant mise à l’échelle. Garder une lecture de la position monde.
4. Valider, tourner, déplacer puis étirer le groupe. Déplacer ensuite la lampe avec sa poignée. Le décalage change sans déplacer la coupe. **Délier** fige la position monde actuelle.
5. Autre entrée depuis l’objet sélectionné, **Éclairer autour** propose de lier une lampe existante ou d’en créer une à l’endroit touché. Pour une nouvelle lampe, proposer une couleur prélevée sur le pigment, une intensité de 2, une portée de 3 m et les ombres coupées. **Annuler** ne consomme aucun emplacement.

| Ce que l’artiste modifie | Comportement |
| --- | --- |
| Lueur de la matière | Reste une propriété du pigment. Aucun ajout automatique de lampe, y compris pour mille étincelles. |
| Puissance ou couleur de la lampe | Change l’éclairage reçu par les voisins. La couleur prélevée à la création devient indépendante. |
| Signal d’un interrupteur | Commande la puissance avec les règles du circuit existant. Une extinction conserve le lien et son décalage. |
| [Halo](12-halo.md) | Effet d’image facultatif. La liaison fonctionne avant sa livraison et quand le halo est coupé. |

## Cycle de vie et limites

- Conserver le plafond de [six lumières](../../src/logic/logicTypes.ts), éteintes comprises. À 6/6, laisser **Lier une lampe existante** disponible. Annoncer le nombre avant création. La liaison n’ajoute aucun gadget aux cinq déjà présents sur la pyramide.
- En première version, proposer la liaison sur **Lampe** ponctuelle. Le spot a une orientation et une cible à traiter séparément. Pour changer une lampe liée en spot, proposer explicitement de délier sur place ou d’annuler.
- Dupliquer l’objet ou son groupe duplique la géométrie seule. L’original conserve sa lampe. Indiquer « Copie créée sans lampe » avec l’action **Éclairer autour**. Dégrouper ou renommer conserve le lien par identifiant.
- Supprimer l’objet délie les lampes à leur dernière position d’édition et conserve leurs fils. L’indiquer dans la confirmation ou l’avis d’annulation. Supprimer la lampe conserve l’objet. Annuler rétablit les identifiants, les fils et la pose en une étape.
- Un modèle publié dans **Mes objets** ne contient aucune référence au graphe d’une création. Une référence vers un exemplaire absent ou ambigu dans un fichier enrichi est signalée avant ouverture.

## Intégration et coût

1. Étendre [LightGadget](../../src/logic/logicTypes.ts) d’une référence facultative à l’exemplaire et d’un décalage. Calculer ce dernier en appliquant à la position de la lampe l’inverse de la transformation complète de l’objet. Conserver la position de repos cohérente dans le fichier.
2. Brancher la sélection dans [Lumières](../../src/ui/lights.ts) et [LogicEditor](../../src/editor/logicEditor.ts). Faire résoudre la même position au marqueur, à la poignée et à la source lumineuse, y compris pendant une transformation non validée.
3. Résoudre la pose du pas de simulation après [les mouvements](../../src/editor/instanceMotion.ts) et [la logique](../../src/logic/logicEngine.ts), avant [le chargement des lumières](../../src/splats/sceneLighting.ts). Appliquer la transformation du groupe une seule fois. Le jeu n’écrit jamais le décalage animé dans le projet.
4. Si les ombres sont actives et la lampe en mouvement, écarter une projection périmée. Respecter la file de mise à jour des cartes. Mesurer les changements de pose sans reconstruction des autres objets.

## Critères d’acceptation

- [ ] **07-A · Seuil.** Lier `lueur-entree` à `flamme-entree`. À la liaison, écart de position inférieur à 1 mm. Déplacer `brasero-entree` de 2 m. La lumière suit de 2 m sur le même axe dès l’aperçu.
- [ ] **07-B · Transformations.** Après rotation à 90°, facteur 2 sur un seul axe et déplacement manuel de la source, comparer à la position attendue par matrice. Délier puis déplacer le support laisse la lampe en place.
- [ ] **07-C · Circuit.** Faire suivre une flamme animée et ouvrir son interrupteur. Le mur perd sa lumière, la flamme garde son pigment. Au retour en édition, retrouver la pose et la puissance enregistrées.
- [ ] **07-D · Capacité.** Partir de la [vue C](references.md), déjà à six sources. Refuser la création d’une septième. Lier une existante, dupliquer le groupe, puis annuler. Le compteur reste à six.
- [ ] **07-E · Suppression.** Vérifier suppression et restauration dans les deux sens, avec un fil connecté. Rouvrir et remixer la scène. Aucun identifiant orphelin.
- [ ] **07-F · Échec.** Un toucher dans le vide, une annulation au second doigt ou un fichier au lien invalide laisse la scène précédente et son historique utilisables.

**Tests à étendre** — [mouvements](../../tests/instanceMotion.test.mjs), [logique](../../tests/logic.test.mjs), [groupes](../../tests/groups.test.mjs) et [lumières en atelier](../../tests/browser/lights.spec.mjs).
