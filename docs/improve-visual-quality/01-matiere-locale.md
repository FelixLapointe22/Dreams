[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-01 · Peindre la matière sur une zone de sculpture

**Story à réaliser · P0 · Étape A · Web et iPad**
Prérequis fonctionnels — aucun

> En tant que sculptrice, je veux polir le passage au centre d’un bloc et garder la pierre brute tout autour. Quand je tourne le bloc, je veux retrouver la même trace sur la face où j’ai travaillé.

## Résultat à obtenir

Sur [l’éprouvette D](references.md), le passage mat devient légèrement satiné sous une lumière oblique. Le dessous garde sa rugosité initiale. En déplaçant la caméra, le reflet change de position et la zone polie reste fixée à la pierre.

Aujourd’hui [la retouche](../../src/sdf/sdfEngine.ts) choisit les primitives sous le pinceau et remplace leur matériau. La densité locale existe déjà. Il manque un moyen indépendant de modifier le fini d’une partie d’une primitive. Cette première livraison couvre la sculpture libre et le modèle ouvert dans son atelier.

## Parcours de référence

1. Dans **Atelier vide**, modeler une planche assez large pour contenir plusieurs coups de pinceau. Donner à la matière une rugosité de 84 %. Garder le disque comme support.
2. Toucher **Teinter**, puis le mode actif pour ouvrir la fiche. Choisir **Portée → Zone**. L’autre choix, **Objet entier**, garde le geste historique. Au premier lancement, conserver le comportement antérieur.
3. Désactiver **Teinte** et **Texture**. Dans **Matière**, activer uniquement **Rugosité** et saisir 23 %. Le métal et la lueur restent tels quels.
4. Choisir 0,10 m de rayon, 60 % de dureté et 100 % d’intensité. Survoler avec la souris ou approcher le Pencil si le matériel le permet. Deux cercles montrent le cœur et le bord extérieur de la touche. Au doigt, les afficher dès le contact.
5. Glisser sur la face supérieure. Le reflet apparaît pendant le passage. Lever la pointe, tourner autour, puis revenir sur la zone avec **Effacer la retouche** à 50 %. Seule la rugosité se rapproche de l’état précédent aux endroits touchés.
6. Annuler la gomme, puis le trait. Rétablir deux fois, exporter et rouvrir. Vérifier l’aspect en **Jouer** sans éclairage de travail.

## Commandes proposées

| Réglage | Règle |
| --- | --- |
| Rayon | Reprendre le rail de 0,01 à 2,20 m et la réponse actuelle de **Teinter** à la pression. Afficher le rayon effectif. |
| Dureté | De 0 à 100 %, initialement 60 %. À 100 %, bord franc. À 0 %, décroissance dès le centre. |
| Intensité | De 1 à 100 %, initialement 100 %. Un passage à 50 % rapproche la propriété de sa cible à mi-chemin au cœur. |
| Canaux | **Teinte**, **Matière**, **Texture** restent cumulables. Détailler la matière en rugosité, cire/métal et lueur. En Zone, ne proposer les profils locaux que lorsque leur application est prise en charge par [QV-09](09-touches.md). |
| Gomme | Ramener les seuls canaux cochés vers la matière de base. Ne jamais creuser, modifier la précision ou supprimer un trait de peinture. |

Un canal indisponible ne doit jamais entraîner une modification plus large que celle demandée. Si aucun canal n’est actif, afficher « Choisissez une propriété à modifier ». Sur une copie avant [QV-02](02-copies-liees.md), proposer **Modifier le modèle** avec l’explication de la portée. Sur le disque opaque ou un scan, expliquer pourquoi la zone est indisponible.

## Comportement au bord de la surface

- Verrouiller la sculpture au premier contact valable. Un passage dans le vide coupe le tracé. À la reprise, poser une nouvelle section sans relier les deux rives. Le geste reste annulable d’un coup.
- Mesurer la distance entre le centre projeté et l’empreinte 3D. Exclure les centres au-delà du rayon, les faces opposées et les surfaces séparées par une lame d’air. Tester deux parois proches qui ont la même normale. La vérification de normale seule ne suffit pas.
- Dans le cœur, employer l’intensité demandée. Entre le cœur et le rayon, utiliser une transition lisse jusqu’à zéro. Prendre le poids maximal rencontré par un centre durant une passe uniforme. Une pointe immobile ne fonce pas avec le nombre d’images. Un nouveau geste peut cumuler sa contribution.
- Respecter Miroir et Rosace sur la sculpture. Transformer aussi les normales. Au point commun des copies de symétrie, retenir une seule contribution. Le mode Zone suit la surface indépendamment du plan de peinture dans l’air.
- Quand la résolution ne fournit aucun centre admissible, signaler « Zone trop fine ici · Essayez Détail → Affiner ». L’artiste garde la décision de densifier.

## Travaux techniques

1. Séparer les chemins Zone et Objet entier dans [brushDabs](../../src/editor/tools/brushDabs.ts) et [StrokeTool](../../src/editor/tools/strokeTool.ts). Réutiliser l’interpolation des entrées et les interruptions de [TouchSequence](../../src/editor/tools/touchSequence.ts).
2. Conserver les marques selon le [contrat de retouche](contrats.md). Indexer les recouvrements par brique avec une marge au bord. Réévaluer après le mélange de matière dans [SurfaceBrick](../../src/sdf/surfaceBrick.ts), avant les variations de fini. Préserver les anciennes primitives.
3. Propager les retouches à travers [ObjectParts](../../src/editor/objectParts.ts) et [ObjectDraft](../../src/editor/objectDraft.ts). Lors d’un regroupement partiel, répartir les échantillons selon leur ancre. Recaler les positions une seule fois. Une marque masquée par un creusement ne se transfère pas sur la nouvelle paroi.
4. Publier les plages modifiées sans relancer la projection pour une rugosité. Si une projection antérieure finit pendant le geste, évaluer les marques sur les nouvelles briques avant publication.

## Critères d’acceptation

- [ ] **01-A · Portée.** Sur D, à 1×, entre 1 et 20 centres changent, 0 hors rayon. Un centre du cœur atteint 0,23 à 0,001 près. Le mode Objet entier reproduit le témoin initial.
- [ ] **01-B · Séparation.** Deux faces distantes de 2 cm, une plaque mince et un creux traversant gardent leurs faces cachées intactes. Aucun pigment sur le disque.
- [ ] **01-C · Continuité.** Traverser une frontière de brique. Aucune couture, aucun trou. Un trait à intensité constante rejoué avec davantage d’événements garde le même cœur.
- [ ] **01-D · Canaux.** Une retouche de rugosité laisse couleur, émission, métal, mouvement, positions, collisions et nombre de points identiques. La gomme partielle préserve les autres canaux.
- [ ] **01-E · Fidélité.** Passer à 1,55× puis revenir à 1×. La zone suit la surface et retrouve ses valeurs de départ. Enregistrer et rouvrir le modèle, le projet et un remix.
- [ ] **01-F · Geste.** Poser un deuxième doigt pendant le tracé tactile restaure l’état initial. Le Pencil et le rail restent utilisables ensemble. Une annulation retire toutes les symétries du trait.
- [ ] **01-G · Coût.** Instrumenter une passe courte. Aucune reprojection de la scène, aucune réécriture de plage éloignée après stabilisation.

**Tests à étendre** — [détail local](../../tests/detail.test.mjs), [projection](../../tests/projection.test.mjs), [finitions](../../tests/browser/finishes.spec.mjs), [transferts partiels](../../tests/streaming.test.mjs). Garder une capture avant, après et de la face opposée.
