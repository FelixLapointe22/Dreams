[Retour au dossier](README.md) · [Barre supérieure](10-barre-superieure.md) · [Gestes](02-gestes.md) · [Objets](09-objets-arborescence.md)

# 11 · Masquer et réafficher l’interface de l’atelier

**Intégrée dans l’éditeur · Validation sur iPad physique à faire · Atelier iPad et web · Les six outils de création**

> Quand je veux examiner ma création, je veux dégager toute la scène, tourner autour et zoomer sans risquer de la modifier. Je veux ensuite retrouver mes outils et ma sélection à l’endroit où j’ai arrêté la caméra.

**Décision retenue.** Masquer les commandes depuis **Réglages rapides → Masquer l’interface**. Seule une petite languette translucide en haut à droite reste visible. Un appui sur son chevron réaffiche l’atelier. Au clavier, **H** bascule entre les deux états.

## Parcours de référence

Ouvrir **La pyramide du Soleil** en profil **Tablette**. Choisir **Objets** et cadrer l’entrée de la pyramide. Les deux maquettes illustrent la position des commandes. Les légères différences de décor entre les images sont à ignorer lors de l’intégration.

### 1 · Masquer depuis les réglages rapides

![Les curseurs ouvrent Réglages rapides. Masquer l’interface, avec le raccourci H, est la deuxième ligne entre Recentrer la vue et Vol libre.](assets/interface/masquer-interface.png)

1. Toucher le bouton à deux curseurs près de **Jouer**. Le menu de la [story 10](10-barre-superieure.md) s’ouvre.
2. Toucher **Masquer l’interface**. Le menu se ferme et les commandes disparaissent ensemble. Le cadrage reste identique, y compris le centre de rotation.
3. Glisser pour observer le côté de la pyramide, puis pincer pour examiner une statue. Même si **Au doigt → Créer** était actif, ces gestes agissent uniquement sur la caméra.

La nouvelle ligne porte une icône de fenêtre barrée à gauche et **H** à droite. La ligne entière est tactile. Le fond ardoise et le texte abricot de la maquette indiquent l’appui. Au repos, la ligne a le même traitement que **Recentrer la vue**. La barre supérieure conserve ses trois zones et le bas de l’écran ses six outils.

### 2 · Revenir avec le chevron en haut à droite

![La scène occupe tout l’écran. Une petite languette translucide accolée au bord droit, tout en haut dans le ciel, contient un chevron abricot pointant vers la gauche.](assets/interface/afficher-interface.png)

Toucher le chevron. L’atelier réapparaît avec le dernier cadrage choisi. Attendre le prochain geste pour agir sur la scène. Le menu **Réglages rapides** reste fermé.

| Élément | Comportement attendu |
| --- | --- |
| Emplacement | Accoler la languette au bord droit, en haut de la zone sûre, même quand la palette est à droite. La maintenir à cet endroit après rotation ou redimensionnement. |
| Aspect | Demi-capsule bleu nuit translucide, arrondie à gauche, avec un seul chevron clair orienté vers l’intérieur. Aucun libellé permanent, aucune bulle au repos. |
| Taille | Viser une partie visible d’environ **28 × 44 px CSS**. Étendre la cible invisible vers l’intérieur pour garantir **au moins 44 × 44 px CSS** entièrement accessibles. |
| Visibilité | Conserver la languette tant que les outils sont masqués. Renforcer son contraste à l’appui, au survol ou au focus. Elle disparaît dès le retour à l’atelier. |
| Accessibilité | Utiliser un bouton nommé **Afficher l’interface**, activable au doigt, au Pencil, à la souris, au clavier et avec VoiceOver. |

## Ce qui disparaît et ce qui reste

| Pendant l’observation | Au retour |
| --- | --- |
| Masquer la barre supérieure, la palette, les six outils, les actions contextuelles, les panneaux, les conseils et les compteurs. | Retrouver l’outil, ses valeurs, le rôle du doigt, le côté de la palette et son état déplié ou replié. Garder les menus fermés. |
| Masquer la grille, le point d’aimantation, les guides de symétrie, l’empreinte du pinceau et les poignées de transformation. | Réafficher uniquement les aides qui étaient actives, recalées sur la nouvelle vue. Ne pas modifier les préférences de grille ou d’aimantation. |
| Retirer les contours, coches et surbrillances de sélection. Masquer aussi les boîtiers et les fils de **Logique**. | Retrouver les mêmes pièces sélectionnées, le groupe actif et le gadget choisi. À la réouverture de **Liste**, conserver les branches dépliées. |
| Garder la géométrie, les couleurs, les lumières et les effets de la scène. Respecter le réglage du décor du groupe ou du modèle en cours. | Conserver la caméra à sa dernière position. Si elle n’a pas bougé, la vue doit être identique à celle d’entrée. |

Le changement d’affichage est temporaire. Il ne lance ni **Jouer**, ni **Vol libre**, ni un test logique. Il laisse intacts le point de départ, les piles **Annuler / Rétablir** et l’indicateur de modifications non enregistrées. Ouvrir un autre projet ou relancer l’application affiche l’atelier normalement.

## Gestes et raccourcis

| Action | Résultat quand l’interface est masquée |
| --- | --- |
| Toucher brièvement la scène | Rester en observation. Un appui sur la pyramide ne sélectionne rien et ne fait pas revenir les outils. |
| Glisser un doigt | Reprendre le geste de **Naviguer** selon les préférences de l’appareil, en orbite ou en déplacement latéral. |
| Pincer ou glisser deux doigts | Zoomer autour du point visé ou recadrer. Le dernier doigt qui reste posé ne devient jamais un pinceau. |
| Utiliser le Pencil | Pouvoir toucher la languette. Sur la scène, la pointe ne dessine pas, ne sélectionne pas et ne déplace aucun objet. |
| Utiliser la souris, le pavé tactile ou la manette | Conserver les commandes habituelles de caméra. La molette zoome. Les actions d’édition restent suspendues. |
| Toucher la languette ou activer son bouton avec **Entrée** ou **Espace** | Réafficher l’atelier une seule fois. Le geste ne traverse pas le bouton pour atteindre une commande qui réapparaît dessous. |
| Appuyer sur **H** | Réafficher l’atelier. Depuis l’atelier, la même touche masque l’interface directement. Ignorer la répétition automatique et les combinaisons avec un modificateur. |

**Prévenir les gestes accidentels.** Un glissement commencé dans la scène peut traverser la languette sans l’activer. Un appui commencé sur la languette puis relâché en dehors annule l’action. Après une interruption ou un changement d’orientation, attendre un nouveau contact. Conserver une navigation fluide sans faire réapparaître les outils au mouvement du pointeur.

**Garder une sortie accessible.** Quand l’utilisateur masque les outils au clavier, placer le focus sur **Afficher l’interface**. Les commandes masquées sont absentes du parcours clavier et de VoiceOver. **Tab** ne lance pas le jeu. Au retour, rendre le focus au bouton des réglages rapides si la commande venait du menu, ou au canevas si elle venait du raccourci.

**Protéger les actions en cours.** Pendant un trait, une transformation, une pose en attente de validation ou une opération qui exige une réponse, ne pas masquer les commandes nécessaires pour terminer ou annuler. Ignorer **H** dans un champ de saisie, un dialogue, la galerie, le jeu, le vol libre et le placement du départ. Aucune bascule différée au relâchement.

## Critères d’acceptation

Depuis `/?scene=pyramide-du-soleil`, reproduire les deux maquettes au doigt, puis vérifier le retour au Pencil et au clavier. Répéter les essais de navigation avec **Créer** et **Naviguer** comme choix initial.

- [ ] **Accès.** Deux touchers suffisent pour masquer les outils. La nouvelle ligne suit **Recentrer la vue** et précède **Vol libre**. Aucune nouvelle commande permanente ne prend de place dans la barre.
- [ ] **Scène dégagée.** Activer la grille, le miroir et les compteurs avant de masquer. Vérifier que seul le chevron subsiste, même après un zoom et quelques secondes d’attente. Les repères reprennent leur état initial au retour.
- [ ] **Retour tactile.** Sur ciel clair puis devant un décor sombre, activer la languette par sa partie visible et par la partie invisible de la cible. Vérifier la zone de 44 × 44 px CSS, l’absence de texte permanent et l’absence de déclenchement de **Jouer**.
- [ ] **Caméra.** Masquer puis réafficher sans naviguer. Le cadrage initial est intact. Refaire le parcours avec une orbite, un zoom et un déplacement à deux doigts. L’atelier revient avec le nouveau cadrage.
- [ ] **Création protégée.** Dans **Modeler**, masquer l’interface, glisser le Pencil sur la scène puis toucher le décor au doigt. Les outils restent masqués. Aucun dépôt, aucune sélection et aucune nouvelle entrée d’historique. Le premier geste d’édition après réaffichage fonctionne normalement.
- [ ] **Sélection protégée.** Dans **Objets**, entrer dans **Masque funéraire** et sélectionner **Cobra royal** et **Barbe cérémonielle**. Masquer, recadrer, puis revenir. Les deux pièces sont toujours sélectionnées au bon niveau et les poignées suivent le nouveau cadrage.
- [ ] **Logique.** Masquer les boîtiers et les fils d’une scène éclairée. Vérifier que les lumières restent visibles et que les connexions sont intactes au retour.
- [ ] **Historique.** Effectuer une modification puis l’annuler. Faire deux bascules et utiliser **Rétablir**. Seule la modification d’origine revient. Une scène enregistrée reste indiquée comme telle après observation.
- [ ] **Clavier.** Maintenir **H** ne provoque qu’une bascule. Saisir « Horus » dans un champ conserve l’interface. Vérifier le focus et le nom **Afficher l’interface** avec VoiceOver.
- [ ] **Interruptions.** Pendant une pose à confirmer, **H** laisse **Poser** et **Annuler** disponibles. Une rotation pendant un pincement ne laisse ni geste bloqué ni trace. La languette reste accessible en paysage, en portrait et à 390 × 844.

## Repères pour l’intégration

- **État de l’atelier.** Centraliser la bascule pour la ligne du menu, le chevron et **H**. Dans [index.html](../../index.html), [toolbar.ts](../../src/ui/toolbar.ts) et [toolSheet.ts](../../src/ui/toolSheet.ts), garder le bouton de retour hors des éléments masqués. Laisser le canevas actif et rendre les commandes cachées inaccessibles au pointeur et au clavier.
- **Entrées.** Traiter la navigation avant le démarrage d’un geste d’édition dans [editorInput.ts](../../src/editor/editorInput.ts). Réutiliser [touchCamera.ts](../../src/editor/viewport/touchCamera.ts) sans réécrire le profil de l’appareil. Traiter **H** et neutraliser les raccourcis d’édition dans [editorShortcuts.ts](../../src/editor/editorShortcuts.ts).
- **Rendu.** Les barres HTML, les [guides 3D](../../src/editor/viewport/editorGuides.ts) et les [poignées](../../src/editor/viewport/transformHandles.ts) sont distincts. Dans [editorController.ts](../../src/editor/editorController.ts), vérifier aussi la surbrillance des objets à chaque rafraîchissement. Conserver séparément le réglage du décor du groupe quand on retire la surbrillance.
- **Recette.** Compléter les scénarios d’[atelier](../../tests/browser/atelier.spec.mjs), de [tablette](../../tests/browser/tablet.spec.mjs), de [navigation](../../tests/browser/navigation.spec.mjs) et de [groupes](../../tests/browser/groups.spec.mjs). Comparer les captures avant, pendant et après, puis vérifier la prise en main du chevron sur iPad.
