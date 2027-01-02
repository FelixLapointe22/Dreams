# Le sommet framboise

[Atlas interactif](../demos.html) · [Les quatre démos](../demos.md) · [Vue générale](images/ensemble.png) · [Plan coté](images/plan.svg) · [Profil](images/profil.svg) · [Trois points de vue](images/parcours.png) · [Objets](images/objets.png)

**Escalade miniature · Table de 22 × 24 m · 30 à 60 s pour la bougie · 1 à 2 min avec le tour de table**

Identifiant `sommet-framboise` · [Jouable dans la Galerie](../../src/catalog/scenes/sommetFramboise.ts)

> La scène livrée suit cette étude avec environ 1,55 million de points au lieu de 590 000. Certaines cotes diffèrent des tables ci-dessous : les étages sont à 1,80, 2,55 et 3,25 m, et la cuillère monte de 1,55 m en 5,6 s. La bougie déclenche en plus un coucher de soleil, des lanternes, des guirlandes, des lucioles et des feux d’artifice.

À l’échelle du pantin, le service à thé devient un terrain de jeu. On peut observer la cuillère depuis un escalier de sucres, s’en servir comme ascenseur pour escalader le gâteau, puis rentrer en suivant les plis d’une grande serviette.

![La table de pique-nique au complet. La tasse et les sucres sont à gauche, la part au centre, la confiture et la serviette à droite.](images/ensemble.png)

La vue générale rassemble les repères utiles à la fabrication. **En jeu, la mèche est éteinte et trois orbes attendent sur la part.** Quand on ramasse le dernier, les trois orbes ont disparu et la flamme éclaire la crème. Le joueur peut commencer par le sommet s’il a remarqué la serviette.

## Le tour de table

![Plan coté de la nappe avec la cuillère en diagonale, trois paliers au centre, six sucres près de la tasse et le ruban de tissu à droite.](images/plan.svg)

La table s’étend entre X = −11 et +11 et Z = −12 et +12. Les grands carreaux de la nappe aident à évaluer les déplacements. Centrer l’assiette de rayon 5 m en `[1, 0, -0.65]`, portée à 12 cm au-dessus de la nappe. Adoucir son rebord sur tout l’avant. Garder un passage entre la porcelaine et le bol de la cuillère au point bas.

| Secteur | Parcours et enjeu | Repère de sortie |
| --- | --- | --- |
| 1 → 2 · Sur la nappe | Attendre sur du tissu fixe que le bol redescende. Traverser le reflet clair pour en atteindre le centre. | La confiture coupe le flanc de la tranche horizontalement. Quand le bol monte, ce trait rouge passe sous les yeux du pantin. |
| 3 → 4 → 5 · Dans la part | Traverser les couches de gauche à droite puis revenir vers la bougie. Reprendre un orbe oublié en redescendant. | Différencier les appuis par leur matière. Laisser un creux dans la crème derrière chaque orbe pour le détacher en silhouette. |
| 1 → 6 → 7 · Du côté du thé | Passer derrière l’extrémité du manche et sauter sur trois marches de sucre. Observer la cuillère de profil. | Une feuille de menthe se soulève au rythme de la cuillère. En se retournant, on comprend la durée de la montée avant de tenter le saut. |
| 5 → 8 → 9 → 1 · Sous la bougie | Contourner la mèche par la gauche et suivre l’ourlet sur environ 25 m jusqu’au départ. | À la première courbe, le pot de confiture remplace la bougie dans le champ. À la dernière, deux baies encadrent le retour vers la cuillère. |

### Trois points de vue qui changent l’échelle

![Trois scènes sur la même table. Le sucre mène à la tasse, un orbe flotte sur la crème, le pantin redescend par la serviette près du pot.](images/parcours.png)

| Vue, de haut en bas | Caméra de contrôle → cible | Lecture du décor |
| --- | --- | --- |
| 6 · Les marches blanches | `[-9.95, 1.05, 7.1]` → `[-6.45, 1.6, -0.5]` | Quelques cristaux nets au premier plan et une anse de tasse démesurée. La pointe de la part reste visible à droite. |
| 4 · Entre deux couches | `[3.95, 3, 2.8]` → `[1.35, 3, 0.9]` | Prendre la corniche de biais pour montrer le bord, les gouttes rouges et le prochain appui. Éviter une framboise entre la caméra et le pantin. |
| 8 · Au-dessus du pot | `[2.8, 4.9, -6.2]` → `[7.3, 1.85, 0.5]` | Tourner autour du haut du pli pour découvrir le chemin en contrebas. La couture continue jusqu’au bord du bol. Contrôler que l’assiette ne masque pas le bas de la pente. |

### Une halte à la tasse

Contourner le manche par `[-2.5, 0, 9.45]` puis `[-8.38, 0, 9.45]`. L’extrémité du manche se trouve vers `[-6.8, 0.1, 7.35]` en position basse. Réserver sa course verticale et interdire tout décor solide à moins de 60 cm de son contour. L’itinéraire reste accessible à chaque instant du cycle.

- Réunir les sucres deux par deux, avec les centres à X = −8,8 et −7,9. Chaque morceau mesure 0,85 × 1,15 m au sol. Donner aux trois paires les hauteurs de 0,35, 0,70 et 1,05 m aux Z respectifs de 5,8, 4,5 et 3,2. Un appui plat légèrement en retrait comble la fente entre les deux cubes d’une même marche.
- Poser la petite avancée de la soucoupe en `[-7.9, 1.05, 2.02]`, largeur 1,8 m. La tasse se trouve en `[-6.45, 0, -0.5]`. Son anse donne sur le bord gauche. Depuis l’avancée, regarder vers `[0, 1.1, 5.7]` pour juger le mouvement du bol, puis revenir par les marches.
- Former une feuille séparée au bord de la tasse, visible sur le fond clair du thé. Brancher l’horloge de la cuillère à un second moteur, déplacement `[0, 0.22, 0]` et rotation autour de Y de 25°, vitesse continue désactivée. Une petite tige peinte souple masque le bas de la feuille. Ne rien ajouter au compteur de collecte.

### Façonner la rampe de serviette

Faire une surface d’appui continue de 2,28 m de large. Réserver le relief des plis aux bords et au dessous, avec une couture rouge sur le côté qui regarde la table. La pente maximale entre centres est inférieure à 20 % avant arrondi. La descente se fait en marchant. La remontée offre un second accès à C.

| Partie de la rampe | Centres successifs [X, Y, Z] | Construction |
| --- | --- | --- |
| 5 · Derrière la mèche | `[0.25, 3.25, -2.8]` → `[1.65, 3.25, -4.18]` | Commencer à plat au bord arrière du glaçage. Creuser la chantilly sur la gauche de la mèche pour laisser passer le pantin. |
| 8 · Courbe du pot | `[4.65, 2.85, -4.5]` → `[6.95, 2.35, -2.7]` | Cacher les supports dans le premier pli. Placer le pot de rayon 1,65 m à X = 4,1 et Z = −8,6. Les deux biscuits sont à sa droite. |
| 9 · Ourlet extérieur | `[7.9, 1.75, 0.25]` → `[7, 1.1, 3.5]` | Dégager la vue sur les trois étages. Relever le bord extérieur en douceur pour guider le virage. |
| 1 · Retour à la nappe | `[5.55, 0.47, 6.45]` → `[3.6, 0, 8]` → `[0, 0, 8]` | Aplatir le dernier pli au contact de la nappe. Disposer les fruits en retrait. Laisser les 3,6 derniers mètres sur le vichy. |

![Profil de la cuillère à ses deux hauteurs et des trois corniches, avec le vide de 70 cm, les orbes et la mèche.](images/profil.svg)

Pour le montage, comparer les hauteurs en vue de côté puis vérifier le décalage en X sur la carte. A et B se recouvrent de 10 cm en projection. Conserver le nez de B libre et arrondir uniquement les bords extérieurs. La flamme se trouve 1,30 m au-dessus de C à sa base.

## La vue depuis le bol de la cuillère

![Un petit pantin dans une cuillère argentée au pied d’une part de gâteau aux framboises. Une tasse vert menthe donne l’échelle.](images/vue.png)

*L’illustration montre l’arrivée réussie. Au départ, la mèche est éteinte.*

**Référence vidéo.** Dans [Vacherin aux framboises de julio_grr, à 8 min 38](https://www.youtube.com/watch?v=bXx_89Oqgww&t=518s), la découpe fait ressortir génoise, crème et cœur rouge. Reprendre le contraste de ces strates. En élargissant chaque couche au bon endroit, on transforme la tranche en escalier.

## 1. Donner l’impression d’être minuscule

Conserver la taille et les sauts habituels du pantin. Construire les objets de table à grande échelle. Placer la tasse à gauche, la part à droite et le manche de la cuillère en diagonale dans le premier plan. L’assiette et les étages doivent se lire depuis le sol.

- **Départ** à `[0, 0.05, 8]` sur la nappe, face au creux de la cuillère. Le support initial est fixe pour qu’une longue attente ne change rien au premier geste.
- **Vue de galerie** à essayer depuis `[0, 2.2, 12]` vers `[1, 2.05, 1]`, avec `far = 55`. Garder la bougie entière et une portion du bord de la tasse. En jeu, le premier orbe doit dépasser du bord de l’assiette.
- **Décor** sur un plateau d’environ 22 × 24 m. Peindre les carreaux vichy dans la surface. Réserver la zone de gauche au manche en mouvement et placer la tasse en retrait, en `[-6.45, 0, -0.5]`. Les sucres se trouvent à gauche et la serviette redescend à droite.

## 2. Construire un escalier dans la tranche

Les mesures suivantes décrivent les zones planes utilisables, en mètres. Façonner les renflements de crème sur les bords extérieurs après les essais de saut. Les hauteurs Y correspondent au dessus des appuis.

| Appui | Centre [X, Y, Z] | Surface X × Z | Indice et action |
| --- | --- | --- | --- |
| Cuillère au point bas | `[0, 0.1, 5.7]` | 2,4 × 2,2 | Entrer dans le bol par son bord bas. Le manche se lève avec lui. |
| Cuillère au point haut | `[0, 1.65, 5.7]` | Identique | Sauter vers la première corniche quand l’orbe arrive presque à hauteur des yeux. |
| A · Crème du bas | `[0.2, 1.8, 2.8]` | 3 × 2,2 | Premier orbe au centre. Une traînée de confiture monte vers la droite. |
| B · Bord de génoise | `[1.35, 2.55, 0.9]` | 2,6 × 1,8 | Deuxième orbe. Revenir légèrement vers la gauche pour le dernier saut. |
| C · Glaçage | `[0.55, 3.25, -1.4]` | 3,4 × 2,8 | Troisième orbe devant la bougie. Laisser assez de place pour en faire le tour. |

Le vide entre la cuillère et A mesure 0,70 m. Depuis le haut de la cuillère, les gains de hauteur successifs sont de 0,15 m, 0,75 m et 0,70 m. Conserver une bande libre de 1,4 m de large entre les orbes. Creuser les reliefs du gâteau qui dépassent au-dessus de la tête. La tranche peut être plus large côté droit pour loger les framboises.

En cas de chute, le joueur retombe sur l’assiette ou la nappe et conserve les orbes déjà pris. Laisser une ouverture à l’avant de l’assiette, sans lèvre qui bloque le retour. Autoriser les raccourcis au double saut. Le nombre de prises détermine la fin.

## 3. Sculpter et choisir les matières

![Vue éclatée du gâteau, baie, chantilly, bougie, cuillère métallique, tasse et sucre.](images/objets.png)

| Groupe dans Objets | Fabrication proposée | Fini à comparer |
| --- | --- | --- |
| Table → Nappe, Assiette, Tasse | Nappe sur un volume plat. Assiette peu profonde. Tasse creusée dans un cylindre, anse en anneau, vapeur peinte dans l’air. | Céramique menthe `#70BFAE`, rugosité 25 %. Éviter que les reflets effacent les pois. |
| Ascenseur → Cuillère et repère au sol | Faire du creux, du bord et du manche une seule source mobile. Aplatir le centre, garder un rebord d’entrée de 5 cm au maximum. Peindre une ombre fixe très légère au point bas. | Métal gris bleuté `#AABBCD`, rugosité 12 %. Le centre clair attire le regard. |
| Part → Génoises, Confiture, Crème, Glaçage | Découper la part avec des soustractions. Deux copies liées de génoise et des volumes de crème décalés portent les appuis A, B et C. Dessiner le coulis sur les flancs. | Génoise ocre `#EAA457`, rugosité 92 %. Crème `#FFF1D8`, rugosité 55 %. Coulis rubis `#AC1745`, rugosité 22 %. |
| Garniture → Baies et rosaces | Construire une framboise avec trois couronnes de petites sphères autour d’un cœur, puis dupliquer trois ou quatre fois. Enrouler un ruban ivoire pour la chantilly. | Baies rouges et feuilles vertes. Garder les marques dorées pour les orbes. |
| Sommet → Cire, Mèche, Flamme | Cylindre ivoire avec une bande rouge en spirale. Séparer la mèche du petit modèle de flamme fait de peinture en **Pulsation** et **Vapeur**. | Cire à 38 % de rugosité. Donner à la flamme un cœur jaune pâle et une enveloppe orange. |

Essayer le ciel `dawn`, une ambiance à 72 %, un soleil à 32° d’élévation et une brume de 0,08. Orienter le soleil en travers de la tranche pour révéler les reliefs. Garder le premier plan lisible avant l’allumage. Les valeurs de matière sont des points de départ à comparer sous cet éclairage.

## 4. Brancher l’ascenseur et la bougie

**Cuillère.** Relier une horloge **Ping-pong** de 5,6 s au moteur de l’exemplaire `cuillere`. Donner un déplacement de `[0, 1.55, 0]`, une rotation nulle et désactiver **Vitesse continue**. L’aller dure 2,8 s. Aucun capteur sur la cuillère n’est nécessaire. Le cycle continue si le joueur rate le départ. Garder tout le volume balayé par le manche libre.

**Collecte.** Placer trois gadgets **Orbe** sans condition d’entrée, rayon initial de 0,60 m. Leurs centres se trouvent à 0,45 m au-dessus des appuis A, B et C, respectivement en `[0.2, 2.25, 2.8]`, `[1.35, 3, 0.9]` et `[0.55, 3.7, -1.4]`. Aucun orbe décoratif supplémentaire, car chacun compterait dans le total.

**Allumage.** La sortie **Tous les orbes** de A lit la collecte de toute la scène, quel que soit le dernier orbe touché. Brancher cette même sortie aux cibles suivantes.

| Cible | Au repos | À trois orbes |
| --- | --- | --- |
| Pose clé de `flamme` | Peinture de flamme cachée à l’intérieur d’une partie opaque du gâteau, `[1.45, 2.7, -2.1]` | Placer sa base au bout de la mèche, `[1.45, 4.55, -2.1]`. La pose passe directement à sa valeur finale. |
| Lampe ponctuelle `halo` | Source activée, signal nul en jeu | Position fixe `[1.45, 4.75, -2.1]`, teinte `#FFAA45`, intensité 2,8, portée 2,8 m. Vérifier sa contribution sur la crème. |

Le jeu fournit déjà l’effet sonore de collecte. Laisser la flamme animée et le halo porter la récompense visuelle. Le graphe accepte un fil d’orbe vers une pose ou une lampe. Pour animer le feu dans la durée, utiliser l’effet de peinture du modèle. Une horloge placée en aval de l’orbe serait refusée par le graphe.

## 5. Produire et vérifier

1. **Appuis seuls.** Tester le trajet avec la cuillère figée en haut et trois blocs. Réussir A → B → C avec des sauts simples avant de sculpter la crème.
2. **Transport.** Activer la cuillère. Monter depuis la nappe, rester immobile pendant deux cycles et sauter au sommet de la course. Refaire le test depuis l’assiette.
3. **Collecte et fin.** Essayer les six ordres de collecte avec la sonde de **Logique → Tester**. Repartir d’une simulation neuve entre les essais. Vérifier ensuite au moins une ascension entière en mode Jouer.
4. **Autre sens.** Monter par la serviette, prendre C puis B et finir par A. Revenir à la soucoupe pour vérifier la synchronisation de la feuille et de la cuillère.
5. **Matières et cadrage.** Ajouter la garniture par petites séries. Vérifier le centre de la cuillère, les orbes et la mèche au format vignette. En édition, le halo peut déjà éclairer la crème. Vérifier l’allumage dans la simulation.

**Budget de la table.** Viser **590 000 points**. Prévoir 450 000 pour la composition centrale, dont 150 000 pour les couches, 110 000 pour les baies et la crème, 130 000 pour les objets de table et 60 000 pour les détails et effets. Ajouter 55 000 pour la serviette, 45 000 pour le pot et les biscuits, 40 000 pour les sucres, la soucoupe et la menthe. Mesurer au sommet face à la tasse puis à la première courbe de la serviette. Si nécessaire, simplifier les grains de framboise cachés et peindre les pores de la génoise.

**Exercice dans l’éditeur.** Dans un remix, ouvrir le modèle de la cuillère. Avec **Teinter**, activer uniquement **Matière**, puis passer du métal poli à l’argile mate à 98 % de rugosité. Comparer le même cadrage, revenir au métal et rejouer. La collision et le trajet restent identiques.

**Critères de fin**

- [ ] Le bol est accessible depuis la nappe sans double saut et ne traverse ni l’assiette ni la tasse.
- [ ] Le joueur peut récupérer un orbe oublié en redescendant. Toucher à nouveau un emplacement vide ne change pas le score.
- [ ] À deux orbes la mèche reste sombre. Au troisième, la flamme et le halo apparaissent ensemble, même si A ou B est le dernier.
- [ ] Après un retour au départ la collecte est conservée. Après **Éditer → Jouer**, les trois orbes reviennent et la bougie est éteinte.
- [ ] Les corniches restent franchissables après l’ajout des fruits et du glaçage.
- [ ] En montant par la serviette, on peut atteindre la bougie sans l’allumer, puis terminer la collecte en descendant. La couture reste visible de chaque côté du virage.
- [ ] La marche de sucre la plus basse reste accessible pendant tout le cycle. Un arrêt sur la soucoupe permet de voir le bol et la feuille monter ensemble.
- [ ] Le joueur rejoint la cuillère depuis le dernier pli sans se coincer sous le manche ni se faire repousser par le bord de l’assiette.

**Repères de réalisation.** [Exemple de flamme peinte](../../src/catalog/pyramid/fire.ts) · [Affichage des orbes](../../src/logic/worldMarkers.ts) · [Moteur logique](../../src/logic/logicEngine.ts) · [Essais des circuits](../../tests/logic.test.mjs)

---

[Retour aux quatre démos](../demos.md) · [Conventions et intégration](../demos.md#conventions-de-construction)

<details>
<summary>Consignes des illustrations réalisées avec ImageGen</summary>

La [planche initiale](../demos.png) a servi de référence au cadrage rapproché. Ce cadrage a guidé la planche des objets, la vue générale et les trois vues du parcours. Les deux schémas SVG reprennent les mesures du plan.

**Cadrage rapproché**

À partir de la planche de quatre concepts fournie, reprends uniquement la vignette en bas à gauche en une seule grande illustration horizontale 16:10, plein cadre, haute résolution. Conserve son cadrage, sa palette et sa lumière. Le petit pantin sur la cuillère argentée du premier plan, la table à carreaux, la tasse menthe fumante à gauche, les sucres, la gigantesque part de gâteau étagée aux framboises et à la crème dressée à droite. Élargir légèrement ses deux rebords de crème, comme des corniches à escalader. Une seule bougie rayée allumée en haut. Garde le style de sculptures arrondies en 3D aux petites touches de peinture mates, très lisible en miniature. Conserve un seul minuscule mannequin de dessin articulé ivoire, crâne ovoïde sans visage vu de dos. Aucun élément des trois autres scènes. Aucune bordure, grille, typographie, interface ou signature.

**Planche des objets**

Transforme la scène fournie en planche de référence pour sculpter les objets de la démo « Le sommet framboise ». Une grande composition horizontale 16:10. Conserve les couleurs, les volumes artisanaux en argile 3D et les touches de peinture du modèle. Vue d’atelier soignée de chaque pièce détachée, lumière douce, très légères ombres de contact, organisation aérée et régulière, toutes les silhouettes entières et distinctes. À gauche une part de gâteau triangulaire en vue éclatée verticale, les éléments alignés, du bas vers le haut, génoise dorée, crème épaisse, confiture rouge, génoise, puis glaçage. À droite, isoler une très belle framboise sculptée avec sa feuille, une spirale de chantilly, une petite bougie rayée rouge et blanc, une cuillère argentée horizontale vue de trois quarts avec son bol large et peu profond, une tasse menthe et un morceau de sucre. Fond uni rose pâle. Aucune scène d’arrière-plan, aucun personnage, aucun texte, chiffre, trait d’appel, flèche, bordure ou logo.

**Vue générale**

Utilise l’image fournie comme référence de style, matières et couleurs. Change complètement le point de vue. Réalise le PLAN GÉNÉRAL du niveau entier, comme une magnifique maquette de jeu d’aventure miniature photographiée de très haut en perspective axonométrique trois-quarts. Une seule grande vue aérienne horizontale 3:2, très haute définition. Le site ENTIER tient dans le cadre avec de la marge tout autour, incluant le départ en bas, la destination en haut, les chemins secondaires, les bords visibles et les abords. Aucun gros plan. La caméra recule énormément. Une table rectangulaire de pique-nique vue entièrement depuis le dessus en plongée à 65°, quatre coins bien visibles et nappe vichy rose suspendue, fond de jardin doux. C’est tout un parcours miniature. Une grande assiette ronde au CENTRE porte une seule part triangulaire de fraisier aux framboises, aux étages élargis en escalier de génoise, confiture et chantilly, trois petits points d’or posés à des hauteurs différentes et une seule bougie rayée au sommet. Au premier plan en bas, cuillère argentée servant de monte-charge, son manche s’allonge à gauche et son bol touche presque l’avant de l’assiette. À gauche un petit escalier de sucres blancs conduit à une énorme tasse de thé vert menthe à pois et sa soucoupe. Au fond à droite un pot de confiture ouvert entouré de quelques baies et deux biscuits empilés. Une large serviette crème plissée en longue rampe longe le côté droit de l’assiette et redescend en diagonale de l’arrière du gâteau vers l’avant droit de la table. Entre ces objets laisser de vrais chemins de nappe dégagés, visibles de tous côtés. Éclairage de jardin printanier. Peinture sur sculptures en argile, petites touches visibles et matériaux doux comme l’image de référence, silhouettes franches. Bien distinguer les lieux les uns des autres, lisibilité spatiale impeccable. Un seul minuscule mannequin de bois ivoire debout au départ, de la taille d’une fourmi. Sans interface, légende, texte, marqueurs, symboles, flèches, ni cadre.

**Trois points de vue**

Reprends les matières, les couleurs et la petite silhouette de l’image fournie pour créer une planche de trois AUTRES points de vue dans ce même monde. Feuille verticale de proportions 3:4 organisée en TROIS bandes horizontales panoramiques de même hauteur, superposées, séparées par deux très fins filets crème. Trois lieux complémentaires vus à hauteur du pantin en troisième personne, en petit personnage repère identique dans chaque bande. Uniquement le même petit mannequin de dessin articulé en bois ivoire sans visage. Même charme de maquette en argile peinte à la main en touches de gouache et mêmes formes simples. Haut : au ras de la nappe à carreaux roses, le minuscule pantin de bois monte trois sucres blancs en escalier jusqu’à une soucoupe géante et sa tasse de thé vert menthe à pois fumante, le gâteau apparaît au loin à droite. Milieu : à mi-hauteur de la tranche, gros plan jouable sur une corniche de génoise, coulis framboise, gros fruits rouges. Devant lui un seul petit orbe doré flotte à quelques centimètres de la crème, juste au bord de la prochaine marche. Bas : belle vue inverse en plongée depuis l’arrière du sommet, un fragment de bougie rayée au bord gauche. Le petit pantin s’engage dans la descente d’une serviette de tissu crème pliée qui fait une rampe vers la table à droite de l’assiette. Un très grand pot de confiture de framboise ouvert et deux biscuits au bord droit, et la cuillère en bas au loin. Soigner la profondeur, le chemin praticable et la lisibilité des silhouettes. Trois images en pleine largeur. Aucune inscription, aucun numéro, aucun symbole d'interface, aucune bordure extérieure.

</details>
