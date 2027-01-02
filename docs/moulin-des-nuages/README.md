# Le moulin des nuages

[Atlas interactif](../demos.html) · [Les quatre démos](../demos.md) · [Vue générale](images/ensemble.png) · [Plan coté](images/plan.svg) · [Profil](images/profil.svg) · [Trois points de vue](images/parcours.png) · [Objets](images/objets.png)

**Parcours de plateformes · 20 × 32 m · 30 à 60 s jusqu’au moulin · 1 à 2 min avec le retour**

Identifiant `moulin-des-nuages` · [Jouable dans la Galerie](../../src/catalog/scenes/moulinNuages.ts)

> La scène livrée suit cette étude avec environ 1,5 million de points au lieu de 650 000. Les îles sont plus grandes et plus espacées : certaines cotes diffèrent des tables ci-dessous. La navette fait l’aller-retour en 7 s. L’arrivée à la porte ajoute un lever de soleil, un arc-en-ciel et sept montgolfières.

On quitte le hangar à farine en sautant d’île en île. À l’arrivée, un sentier traverse le blé jusqu’à une longue-vue. C’est là qu’on aperçoit le chemin du retour, un bac à voile qui ramène les sacs au hangar.

![L’archipel vu du ciel. À gauche, le départ, les plateformes, le relais et le moulin. À droite, deux îlots de fret et leur bac turquoise.](images/ensemble.png)

**Deux silhouettes orientent la visite.** Les ailes vermillon donnent le cap depuis le départ. Depuis le seuil, la voile turquoise dépasse des sacs et indique le quai. En traversant le ciel sur le bac, on voit de profil les cinq sauts que l’on vient de réussir.

## L’archipel et sa ligne de fret

![Plan de l’archipel. Les appuis sont alignés à gauche et la desserte des deux quais à droite. Les extrémités des courses sont cotées.](images/plan.svg)

L’aire de jeu s’étend de X = −6 à +14 et de Z = −18 à +14. L’aller suit les repères **1 à 6**. La terrasse **7** offre une pause. La boucle **8 → 9 → 1** longe la traversée à 8,5 m de la navette. Le bac attend côté moulin au début de la partie. Le plan coté ajoute les deux petites passerelles latérales nécessaires pour rejoindre les îlots de fret.

| Séquence | Ce que fait le joueur | Ce qui guide son regard |
| --- | --- | --- |
| 1 → 2 · Sortie du hangar | Se placer entre deux touffes d’herbe et sauter sur une surface fixe. | Une trace de farine s’interrompt au bord. Les rivets blancs de la dalle reprennent son dessin. |
| 2 → 3 → 4 · Ascenseur | Voir la dalle monter, atterrir au centre puis rejoindre le fanion. | Le plateau de B atteint exactement le niveau du gazon de R. Marquer ce niveau sur un poteau latéral. |
| 4 → 5 → 6 · Traversée | Attendre que la navette se rapproche, embarquer sur C et relâcher le manche. Sauter à terre près des pierres blanches. | Deux bandes ivoire sur les planches indiquent le bord de départ. Le porche s’allume une fois au seuil. |
| 6 → 7 → 6 · Dans le blé | Tourner vers la gauche, gagner la terrasse puis regarder vers le hangar. | À travers une trouée, le fanion passe juste sous la ligne des nuages. La longue-vue est un accessoire fixe. |
| 6 → 8 → 9 → 1 · Livraison | Longer les sacs, traverser la passerelle et monter au centre du bac. Descendre au sud et rejoindre la charrette. | La même marque d’épi figure sur les sacs des deux quais. La voile reste sur le côté pour dégager l’arrivée. |

### Du premier saut au retour en bateau

![Trois points de vue depuis le hangar à farine, le sentier du blé au pied de la tour puis le pont du bac en direction du départ.](images/parcours.png)

| Vue, de haut en bas | Caméra de contrôle → cible | Point à vérifier |
| --- | --- | --- |
| 1 · La charrette | `[-1.1, 1.7, 11.6]` → `[0.45, 1.45, -1]` | Une roue et deux sacs au premier plan donnent l’échelle. La première dalle se détache sur le blanc. En jeu, le fanion identifie R entre B et C. |
| 7 · La terrasse | `[0.4, 2.3, -10.6]` → `[-3.05, 1.9, -14.8]` | L’aile balaie le haut du cadre. Le sentier passe à gauche de la tour. En arrivant à la longue-vue, pivoter d’un demi-tour pour revoir les autres îles. |
| 9 · Le bac à mi-course | `[9.7, 2.55, -4.45]` → `[5.4, 1, 8.3]` | Garder le hangar et le quai de livraison dans le même cadre. Tourner la caméra vers l’ouest pour découvrir la chaîne de plateformes sans quitter le pont. |

### Plateau du moulin et quais

Poser la tour vers `[1.4, 0.8, -14.55]`. Laisser passer un chemin de 1,5 m depuis la porte jusqu’à `[-2.35, 0.8, -12.3]` puis à la terrasse. Planter les blés en deux masses, vers X = −1,7 et X = 3,6. Garder les premiers rangs sous 45 cm. Laisser l’arrière de la tour visible depuis les flancs et fermer le fond avec une clôture. Aligner la manche à air et la voile sur la même direction de vent.

| Élément | Centre du dessus [X, Y, Z] | Largeur × profondeur et raccords |
| --- | --- | --- |
| 7 · Terrasse | `[-3.05, 0.8, -14.8]` | 2,3 × 2,45 m. Rambarde basse côtés nord et ouest. Décaler le pied de la longue-vue hors du passage. |
| 8 · Îlot du meunier | `[9, 0.8, -12.65]` | 5 × 4 m. Passerelle de 1,5 × 1,8 m centrée en `[5.75, 0.8, -12.65]`. Laisser le bord sud du ponton libre à Z = −9,65. |
| 9 · Pont du bac | `[9, 0.8, -7.7]` → `[9, 0, 5.2]` | 3,6 × 3,4 m. Réserver une bande centrale de 2 m. Installer le mât et deux tonnelets du côté +X. |
| 9 · Îlot de livraison | `[9, 0, 10.15]` | 5 × 4 m. Bord nord du ponton à Z = 7,15. Construire la passerelle vers le départ en `[4.75, 0, 10.15]`, dimensions 3,5 × 1,8 m. |

Chaque ponton dépasse de 1 m dans le vide et mesure 3,4 m de large. L’intervalle entre le pont du bateau et chaque quai est de 25 cm à l’arrêt. Prévoir un petit saut d’embarquement et de débarquement. Si le pantin bute contre un bord, prolonger la planche fixe de 20 cm et tester la jonction pendant le mouvement.

![Profil des deux îles et des quatre appuis intermédiaires avec les deux positions de B et C, le relais et la hauteur du moyeu.](images/profil.svg)

### Lancer le bac une fois à bord

1. Réunir coque, voile, pont et cargaison en un seul exemplaire. À quai, régler son pivot au centre du dessus. Tracer un disque turquoise de 1,4 m au milieu. Installer la zone fixe `embarquement` en `[9, 1.25, -7.7]`, demi-axes `[0.7, 0.55, 0.7]`, atténuation nulle. Le seuil du moulin et les pontons sont hors de cette zone.
2. Relier cette zone à une pose avec **Garder les changements** sur le petit signal du quai nord. Descendre son pivot de `[10.4, 1.85, -10.2]` à `[10.4, 1.55, -10.2]`. Lui seul porte l’étiquette `bac-pret`. La sphère de rayon 8 cm au point bas détecte cette étiquette, sans atténuation. Le départ reste acquis lorsque le bateau quitte la zone.
3. Alimenter depuis cette sphère une horloge **Ping-pong** de 20 s, puis le moteur du bac, déplacement `[0, -0.8, 12.9]`, rotation nulle, vitesse continue désactivée. À 5 s le pont passe par `[9, 0.4, -1.25]`. À 10 s il arrive au sud, puis revient au nord à 20 s. Les extrémités ralentissent sans temps d’arrêt imposé.
4. Une fois la ligne ouverte, la laisser tourner. Le bac revient même si le joueur tombe ou rate le débarquement. Le relais R reste le seul point de reprise après activation. En rejouant depuis l’éditeur, le bac attend de nouveau au nord.

## La traversée vue depuis la piste d’élan

![Le pantin fait face à trois plateformes de bois. Une île portant un moulin aux ailes rouges domine la mer de nuages.](images/vue.png)

**Références vidéo.** Retenir la silhouette isolée sur le ciel de [Castle in the Sky d’IansaneArtist, à 0 min 03](https://www.youtube.com/watch?v=06plXxRp4ew&t=3s) et la lecture des distances depuis le personnage dans [Bridge World de Skeuomorpheus, à 12 min 56](https://www.youtube.com/watch?v=06plXxRp4ew&t=776s). Le moulin doit rester visible pendant les sauts.

## 1. Régler la traversée avant de décorer

Retirer le disque de sol. Construire d’abord les appuis avec des volumes à dessus plat. Les positions indiquent le **centre du dessus**, en mètres. Les dimensions sont données en X × Z. Sur les vues rapprochées, la perspective peut masquer le relais. Construire les six surfaces indiquées dans le tableau.

| Appui | Position [X, Y, Z] | Dimensions | Action attendue |
| --- | --- | --- | --- |
| Île de départ | `[0, 0, 10]` | 6 × 5 | Partir de `[0, 0.05, 9]`. Deux touffes d’herbe blanche encadrent le bord à Z = 7,5. |
| A · Dalle fixe | `[0, 0.15, 5.5]` | 2,6 × 2,2 | Sauter droit devant. La première réception doit pardonner une visée approximative. |
| B · Ascenseur | `[0.3, 0.15, 2.55]` | 2,6 × 2,2 | Sauter sur le même plateau pendant qu’il monte de 0,60 m. |
| R · Îlot de relais | `[0.5, 0.75, -0.55]` | 3,4 × 2,4 | Rejoindre le petit fanion sur le gazon. Observer un aller-retour de la navette. |
| C · Navette | `[0.5, 0.75, -3.7]` à `[0.5, 0.75, -7.5]` | 2,8 × 2,3 | Monter côté relais et relâcher le manche. Sauter au second quai. |
| Île du moulin | `[0.5, 0.8, -13.4]` | 9 × 8 | Atterrir au-delà de Z = −9,4. Suivre les pierres blanches jusqu’à la porte. |

Les vides successifs font **0,90, 0,75, 0,80, 0,80 et 0,75 m** lorsque la navette se trouve au bon quai. Ce sont des distances entre bords. Pour la première version, viser un saut simple par intervalle, sans course. Le double saut aide à corriger une erreur. Mesurer chaque réception avec un doigt sur le manche et l’autre sur **Sauter**.

**Caméra.** Essayer `[0, 2.9, 13]` vers `[0.55, 1.65, -3]`, avec `far = 100`. Décaler la tour vers la droite sur l’île finale. Faire dépasser la pointe du toit au-dessus des nuages. Laisser les quatre coins de chaque plateau lisibles devant le fond clair.

## 2. Assembler les pièces

![La tour et son toit, les quatre ailes réunies sur le moyeu, une dalle de bois, un îlot, une manche à air et un nuage.](images/objets.png)

- **Îles → Départ, Relais, Moulin.** Former chaque dessus avec un volume horizontal. Raccorder deux ou trois rochers effilés sous le bord et peindre le gazon. Laisser 1 m libre de chaque côté des axes de saut. Garder les clôtures sur les flancs.
- **Traversée → A, B, C.** Réutiliser un modèle de trois planches sur un socle continu. Chaque exemplaire inclut ses quatre rivets et le dessous rocheux. Les rainures peintes évitent de coincer le pied. Poser un trait ivoire sur le bord d’arrivée et deux traits sur le bord de départ.
- **Moulin → Tour, Toit, Rotor, Manche à air.** Tour blanchie à la chaux, toit ocre, menuiserie sombre. Placer le moyeu devant la façade, par exemple en `[1.4, 5.4, -13]`. Prévoir un rayon de 2,2 m et un dégagement au-dessus de la porte. Le rotor est un seul exemplaire centré sur son axe.
- **Horizon → Nuages et îlots lointains.** Peindre de grandes masses blanc cassé sous le parcours, à bonne distance des appuis. Les nuages sous les sauts sont constitués de traits sans sculpture solide. Les îlots décoratifs restent hors de portée pour que les chutes ramènent au relais.

**Palette.** Réserver le vermillon `#EF522D` aux ailes et à la manche à air. Associer le bois miel `#BC7538` au vert tendre `#9ACB42` et au ciel `daylight`. Essayer un soleil à 38° d’élévation, une intensité de 1,1, une ambiance à 78 % et une brume de 0,15. Garder le bord supérieur des plateaux plus clair que leur dessous.

## 3. Relier les mouvements et le relais

| Source | Cible | Réglage initial |
| --- | --- | --- |
| `cycle-b` · Horloge **Ping-pong**, 4 s | `montee-b` · Moteur de B | Déplacement `[0, 0.6, 0]`, rotation 0°, vitesse continue désactivée. B atteint le haut en 2 s et retrouve sa position en 4 s. |
| `cycle-c` · Horloge **Ping-pong**, 6 s | `trajet-c` · Moteur de C | Déplacement `[0, 0, -3.8]`, rotation 0°, vitesse continue désactivée. C met 3 s entre les quais et ralentit à chaque extrémité. |
| `relais` · Relais sans fil entrant | Point de retour sur R | Centre `[0.5, 1.2, -0.55]`, rayon 0,9 m. Le retour se fait sur la partie fixe, même quand la navette est loin. |
| `cycle-ailes` · Horloge **Boucle**, 2,5 s | `quart-tour` · Pose clé du rotor | Passer de 0 à 90° autour de Z. Désactiver **Transition douce** et **Garder les changements**. |
| `arrivee` · Zone près du seuil | Carillon et lampe du porche | Centrer la boîte en `[1.4, 1.25, -12.3]`, demi-axes `[1.3, 1, 0.8]`. Éclairer la porte en jaune chaud quand le pantin atteint le seuil. |

**Pourquoi un quart de tour.** Le [moteur](../../src/logic/logicEngine.ts) anime la rotation autour de Y. Le moulin, lui, regarde vers +Z. Construire quatre ailes identiques par rotations successives de 90° dans le plan XY. Une pose de 90° sur Z, soit `Math.PI / 2` en code, retrouve alors la même silhouette. La boucle donne l’impression d’un tour complet en 10 s. Dupliquer aussi les coutures et les ombres peintes à l’identique. Vérifier le raccord au ralenti. Si une aile doit porter un signe distinctif, prévoir une vraie rotation continue autour de Z avant de l’ajouter.

Dans la galerie, la navette sera au premier quai et l’ascenseur en bas. Vérifier que les trois appuis restent distincts sous cet angle. Éviter que la navette soit cachée par le relais quand elle est à quai.

## 4. Ordre de réalisation

1. **Traversée fixe.** Placer les six surfaces. Pour tester séparément les deux sauts de la navette, la positionner à chaque quai. Corriger les collisions et les hauteurs avant d’ajouter les moteurs.
2. **Transport et reprise.** Activer B puis C. À l’arrêt sur C, les pieds doivent garder leur position par rapport aux rivets. Activer R et provoquer une chute de chaque côté.
3. **Moulin et profondeur.** Installer la tour, le rotor et le signal de fin. Ajouter ensuite les îlots lointains, la peinture des nuages et le vent dans les herbes.
4. **Boucle de livraison.** Poser les deux passerelles et les pontons. Tester le pont du bac seul, puis avec le gréement. Comparer la lisibilité des quais depuis la terrasse et le pont.
5. **Passage sur iPad.** Filmer trois traversées de test, dont une sans courir. Si la navette échappe souvent au joueur, augmenter sa période de 6 à 8 s avant de rapprocher les quais.

**Budget de l’archipel.** Viser **650 000 points**. Réserver 480 000 points à la traversée, dont 190 000 pour les îles, 130 000 pour le moulin, 70 000 pour les plateformes et 90 000 pour le ciel peint et les détails. Ajouter 80 000 pour les deux îlots de fret et leurs accès, 55 000 pour le bac, 35 000 pour la terrasse, le blé et la charrette. Mesurer depuis R, puis au milieu du trajet du bac avec les deux îles dans le champ. Simplifier les îlots de fond puis alléger les nuages qui se superposent.

**Exercice dans l’éditeur.** Dans un remix, ouvrir **Logique** et suivre le fil du moteur de la navette jusqu’à son horloge **Ping-pong** de 6 s. Passer sa durée à 10 s. Rejoindre le relais en mode Jouer et chronométrer la navette. Le trajet vers le moulin prend maintenant 5 s. L’ascenseur et les ailes gardent leur cadence initiale.

## 5. Critères de fin

- [ ] Les cinq sauts se réussissent chacun avec une seule impulsion, à vitesse normale, lorsque la plateforme est à portée.
- [ ] Au centre de B et C, le pantin tient deux cycles complets sans toucher au manche. Une pause puis une reprise ne le décalent pas.
- [ ] Une chute avant R ramène au départ. Une chute après R ramène sur l’îlot stable. Aucun nuage ne retient le pantin.
- [ ] Le rotor ne traverse ni la tour ni le trajet. Sur quatre boucles, aucun changement de couleur ou à-coup ne révèle la reprise du quart de tour.
- [ ] Le porche signale l’arrivée même en silence. Quitter puis relancer la partie réinitialise le relais et les horloges.
- [ ] Depuis le hangar, le bac est au nord. Une visite du quai de livraison, du moulin ou de la terrasse ne suffit pas à le faire partir.
- [ ] Le bac atteint le sud dix secondes après son activation et revient au nord dix secondes plus tard, même si le joueur est tombé.
- [ ] La caméra peut tourner vers R depuis le pont. À chaque extrémité, le joueur peut descendre avec un seul saut, sans heurter la voile.

**Repères de réalisation.** [Contrôleur du pantin](../../src/editor/puppetController.ts) · [Déplacement du support](../../src/editor/assemblySystem.ts) · [Essais de saut et de dalle décorée](../../tests/demos.test.mjs) · [Orientation des modèles](../../src/editor/instanceRotation.ts)

---

[Retour aux quatre démos](../demos.md) · [Conventions et intégration](../demos.md#conventions-de-construction)

<details>
<summary>Consignes des illustrations réalisées avec ImageGen</summary>

La [planche initiale](../demos.png) a servi de référence au cadrage rapproché. Ce cadrage a guidé la planche des objets, la vue générale et les trois vues du parcours. Les deux schémas SVG reprennent les mesures du plan.

**Cadrage rapproché**

À partir de la planche de quatre concepts fournie, reprends uniquement la vignette en haut à droite en une seule grande illustration horizontale 16:10, plein cadre, haute résolution. Conserve son cadrage, sa palette et sa lumière. Le moulin blanc aux quatre ailes de toile rouge orangé et sa manche à air rayée sur un îlot vert suspendu au-dessus des nuages, le petit pantin ivoire sur le bord herbeux du départ au premier plan à gauche, trois larges plateformes de bois bien distinctes à franchir en diagonale avec un petit palier fixe herbeux entre la deuxième et la dernière. Le vide bleu reste visible sous chaque plateforme. Garde le style de sculptures arrondies en 3D aux petites touches de peinture mates, très lisible en miniature. Conserve un seul minuscule mannequin de dessin articulé ivoire, crâne ovoïde sans visage vu de dos. Aucun élément des trois autres scènes. Aucune bordure, grille, typographie, interface ou signature.

**Planche des objets**

Transforme la scène fournie en planche de référence pour sculpter les objets de la démo « Le moulin des nuages ». Une grande composition horizontale 16:10. Conserve les couleurs, les volumes artisanaux en argile 3D et les touches de peinture du modèle. Vue d’atelier soignée de chaque pièce détachée, lumière douce, très légères ombres de contact, organisation aérée et régulière, toutes les silhouettes entières et distinctes. À gauche la tour conique d’un moulin miniature en plâtre blanc, toit en tuiles corail et porte en bois. La croix des QUATRE ailes en toile rouge orangée et son moyeu en bois sont démontés et visibles de face à côté, en un seul ensemble indépendant. À droite, montrer une plateforme de trois planches et quatre rivets, un petit îlot herbeux sur un rocher flottant, une manche à air rayée rouge et blanc fixée à son poteau et un nuage peint. Fond uni bleu ciel pâle. Aucune scène d’arrière-plan, aucun personnage, aucun texte, chiffre, trait d’appel, flèche, bordure ou logo.

**Vue générale**

Utilise l’image fournie comme référence de style, matières et couleurs. Change complètement le point de vue. Réalise le PLAN GÉNÉRAL du niveau entier, comme une magnifique maquette de jeu d’aventure miniature photographiée de très haut en perspective axonométrique trois-quarts. Une seule grande vue aérienne horizontale 3:2, très haute définition. Le site ENTIER tient dans le cadre avec de la marge tout autour, incluant le départ en bas, la destination en haut, les chemins secondaires, les bords visibles et les abords. Aucun gros plan. La caméra recule énormément. Un archipel de rochers flottants sur fond de mer de nuages blanche et ciel bleu. Dans la moitié GAUCHE, l’intégralité de la traversée part d’une large île herbeuse tout en bas avec des sacs de farine, des ballots, une charrette et une piste d’élan. Une chaîne clairement séparée de marches dans le vide mène vers le haut de l’image : deux grandes plateformes de planches en bois carrées flottantes, un petit îlot rocheux de relais au milieu avec un fanion, puis une dernière plateforme carrée en bois. Au fond en haut la grande île du moulin avec sa tour blanche aux quatre ailes orange corail, son toit brique, un champ de blé doré, ses sentiers, une terrasse d’observation et une manche à air. Dans la moitié DROITE un second trajet parallèle avec deux jetées de bois fixées au flanc droit des grandes îles, desservies par un bac volant de fret en bois à petite voile turquoise au milieu du vide entre les deux quais. Ne pas ajouter d’autre pont. Quelques îlots déserts lointains très pâles. Chaque île est visible en entier avec la pointe rocheuse en dessous, des intervalles de ciel très lisibles. Peinture sur sculptures en argile, petites touches visibles et matériaux doux comme l’image de référence, silhouettes franches. Bien distinguer les lieux les uns des autres, lisibilité spatiale impeccable. Un seul minuscule mannequin de bois ivoire debout au départ, de la taille d’une fourmi. Sans interface, légende, texte, marqueurs, symboles, flèches, ni cadre.

**Trois points de vue**

Reprends les matières, les couleurs et la petite silhouette de l’image fournie pour créer une planche de trois AUTRES points de vue dans ce même monde. Feuille verticale de proportions 3:4 organisée en TROIS bandes horizontales panoramiques de même hauteur, superposées, séparées par deux très fins filets crème. Trois lieux complémentaires vus à hauteur du pantin en troisième personne, en petit personnage repère identique dans chaque bande. Uniquement le même petit mannequin de dessin articulé en bois ivoire sans visage. Même charme de maquette en argile peinte à la main en touches de gouache et mêmes formes simples. Haut : sur le quai de départ, sacs de farine, corde et charrette à gauche, vue sur la première plateforme de bois en suspension et l’îlot relais avec petit drapeau triangulaire jaune au-dessus des nuages. Milieu : sur l’île d’arrivée, on suit un petit chemin courbe dans les blés dorés juste derrière la tour du moulin blanchie à la chaux, une des ailes orange passe en haut du cadre, la manche à air et terrasse d’observation avec une longue-vue en laiton se détachent sur le ciel. Bas : le pantin embarqué sur le large pont d’une barge volante en bois et sa petite voile turquoise sur le côté, sans garde-corps à l’avant. À gauche, vue latérale sur l’étendue parcourue, on reconnaît les dalles suspendues et l’îlot relais. En face, l’île de départ avec ses ballots et son quai. Soigner la profondeur, le chemin praticable et la lisibilité des silhouettes. Trois images en pleine largeur. Aucune inscription, aucun numéro, aucun symbole d'interface, aucune bordure extérieure.

</details>
