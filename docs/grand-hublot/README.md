# Le grand hublot

[Atlas interactif](../demos.html) · [Les quatre démos](../demos.md) · [Vue générale](images/ensemble.png) · [Plan coté](images/plan.svg) · [Profil](images/profil.svg) · [Trois points de vue](images/parcours.png) · [Objets](images/objets.png)

**Station d’observation · 34 × 30 m · 20 à 40 s en ligne directe · 1 à 2 min avec les deux ailes**

Identifiant proposé `grand-hublot` · Plan de réalisation

Un battant d’acier ferme la baie de la station. À gauche, des méduses éclairent les cuves du laboratoire. À droite, une cloche jaune attend au bout d’une chaîne. Depuis les deux salles, les conduites de cuivre ramènent à un levier rouge qui alimente toute la station.

![Vue plongeante en coupe. Du sas central partent deux galeries vers le laboratoire et l’atelier. La passerelle fait face au canyon où passe une baleine.](images/ensemble.png)

La coupe enlève les plafonds et révèle l’océan derrière la paroi. **En entrant, le joueur ignore encore ce qui se trouve de l’autre côté.** Il peut visiter les deux ailes avant de s’approcher du levier. Une fois le volet levé, le bleu de la baie se propage jusque dans les salles déjà parcourues.

## Les trois accès à la passerelle

![Plan des deux salles, des coursives et de la console, séparées du canyon par le mur. La ligne bleue montre les 24 m de trajet de la baleine.](images/plan.svg)

La station et le fond marin tiennent entre X = −17 et +17, Z = −15 et +15. Le mur à Z = 0 coupe la carte en deux. Tout le trajet jouable se trouve **au sud, à Z positif**. Les repères 4 et 5 désignent ce que l’on regarde depuis le poste 3. Aucun passage ne donne accès au canyon.

| Visite | Trajet à pied | Ce qu’on apprend avant de toucher la console |
| --- | --- | --- |
| Accès direct | 1 → 2 → 3, environ 4,4 m | Les deux lampes dessinent le diamètre de l’ouverture. À 2, on peut encore tourner la caméra, choisir une aile ou avancer vers le bouton rouge. |
| Aile du laboratoire | 1 → 7 → 6 → 2, environ 28 m | Le rose des méduses attire à gauche. La courbe des cuves guide vers un carnet et des échantillons. Une conduite basse conduit ensuite au pupitre. |
| Aile de maintenance | 1 → 9 → 8 → 2, environ 26 m | En suivant les outils jaunes on atteint la fosse. L’aiguille du palan est basse. Par l’ouverture de gauche, on voit le même rouge que sur le levier. |
| Visite complète | 1 → 7 → 6 → 2 → 3, puis 2 → 8 → 9 → 1 | Visiter le laboratoire avant l’allumage, rester devant la baie pendant les 12 s de passage, puis rejoindre l’atelier pour voir la cloche en position basse. |

### La station avant la rencontre

![La baie fermée depuis l’entrée, les méduses roses du laboratoire puis la cloche de plongée suspendue dans l’atelier.](images/parcours.png)

| Vue, de haut en bas | Caméra de contrôle → cible | Élément à garder lisible |
| --- | --- | --- |
| 2 · Volet clos | `[0, 1.55, 9.7]` → `[0, 2.85, 0]` | Un liseré de cuivre entoure la masse sombre du volet. Garder le levier à droite et distinguer les couloirs dans les coins du cadre. |
| 6 · Cuves du laboratoire | `[-10.55, 1.35, 8.45]` → `[-11.75, 1.7, 3.45]` | Les cuves sont à gauche du pantin, l’établi à droite. Une ouverture plus claire derrière lui permet de retrouver le centre. |
| 8 · Cloche de l’atelier | `[10.4, 1.45, 9.08]` → `[12, 2.05, 4.3]` | Cadre large sur le palan et le cercle au sol. Le dessous de la cloche reste visible. Les outils sur les côtés servent à comparer sa taille à celle du pantin. |

### Deux boucles qui fonctionnent avant et après l’ouverture

Les deux salles ont un sol à Y = 0 et mesurent 8 × 8,5 m. Centrer le laboratoire en `[-11, 0, 5.5]` et l’atelier en `[11, 0, 5.5]`. Construire les retours latéraux de la passerelle à Z = 6,6, largeur 1,85 m, de |X| = 4 à 7. Placer les coursives du sas à Z = 9,65, largeur 1,8 m, puis tourner vers les salles à X = ±8,6. Garder le même niveau malgré les marches suggérées sur la maquette. Les murs et les lisses ferment les vides entre les chemins.

| Lieu | Implantation et accessoires | État après l’alimentation |
| --- | --- | --- |
| 6 · Laboratoire | Grande cuve en `[-13.4, 0, 4.7]`, rayon 1,05 m. Placer les deux petites vers `[-12.3, 0, 2.68]` et `[-13.46, 0, 7.16]`. Construire les socles et les anneaux de tête. Suggérer le verre avec deux reflets verticaux fins pour garder les méduses lisibles. | Une sixième lampe locale rose près de la grande cuve éclaire l’établi. Garder les corolles visibles au repos grâce à leur teinte. Animer uniquement les filaments en **Courant**. |
| 7 · Retour du laboratoire | Trois croquis de méduses peints sur le mur de la coursive rappellent la disposition des cuves. Placer les échantillons au fond, hors de la bande de circulation. | La dernière conduite se termine sur un voyant qui passe du gris au cyan. Réutiliser une pose de teinte, sans lampe supplémentaire. |
| 8 · Atelier | Grille en `[12, 0, 4.3]`, rayon 1,69 m. La lisse sépare le visiteur du mécanisme. Placer le compas, les clés et l’étau sur les deux flancs. L’échelle du fond est peinte. | La cloche descend de 45 cm au-dessus de la grille et reste suspendue. Le joueur qui revient après la baleine peut comparer le bas de la cloche à la bande jaune du pilier. |
| 9 · Retour de l’atelier | Liseré de sécurité vers le sas. Décaler les caisses dans les angles extérieurs de la pièce. Répéter le motif de la grille en peinture au pied des portes. | Sur le palan, une aiguille tourne de 60° vers le haut. Laisser visible le chemin vers le couloir quand on tourne le dos à la baie. |

**Vérifier la séparation des flux.** Les retours latéraux occupent Z = 5,675 à 7,525. La zone du levier s’arrête à Z = 5,35. Il reste 32,5 cm entre les deux bandes. Sur la passerelle, prolonger la ligne rose et la ligne jaune à Z = 6,6. Se diriger vers le bronze pour lancer la scène. Le remix proposé plus bas modifie volontairement cette séparation.

### La coupe du mur et le mouvement de l’eau

![Coupe de profil indiquant la caméra, les rayons jusqu’au ventre et au dos, le volet en position haute, le diamètre de la baie et le fond.](images/profil.svg)

Le profil superpose les éléments de la station à différentes positions en X. À 6 s, la tête et la queue se trouvent de part et d’autre de cette coupe. Le disque bleu situe la hauteur du corps. Depuis la caméra de galerie, les deux lignes de visée traversent le mur vers Y = 2,18 et 3,91 m. Les garder libres de cordages, tuyaux et barreaux.

- **Entre le verre et l’animal**, quelques poissons fins vers Z = −2, en dehors de la poche du volet. Leur déplacement apparent doit être sensible si le joueur fait un pas de côté.
- **Sur le trajet**, réserver X = −15,2 à +15,2 autour de Z = −4. Garder le centre clair. La baleine parcourt 24 m en 12 s. Les 3,2 m de marge à chaque bout correspondent à la demi-longueur de son corps.
- **Derrière l’animal**, peindre les crêtes du canyon de part et d’autre, à partir de |X| = 7 et Z = −8. Un second banc plus petit, des laminaires et une paroi dégradée vers Z = −10 donnent la profondeur. À la fin, le cadre reste vivant sans autre passage de la baleine.

## La rencontre vue depuis la console

![Vue depuis le poste d’observation. Une baleine passe derrière le cercle de bronze éclairé par deux lampes.](images/vue.png)

*Instant visé au milieu de la traversée. Le volet est fermé au lancement de la partie.*

**Référence vidéo.** Les touches de lumière colorée sur le métal de [Pressure de greatscott2204, à 0 min 28](https://www.youtube.com/watch?v=Z3nkpznNGU8&t=28s) donnent une direction dans un intérieur sombre. Ici, le couloir débouche sur une rencontre paisible. La baleine et le mécanisme de révélation sont propres à cette proposition.

## 1. Composer la station sur trois profondeurs

Tracer l’axe de vue depuis le centre de la passerelle. Commencer avec un trou rond et une silhouette simple. Depuis la console, le joueur doit voir les deux bords de l’anneau et le trajet entier de l’animal.

| Plan | Position et dimensions proposées en mètres | Rôle |
| --- | --- | --- |
| Couloir d’arrivée | Sol Y = 0, de Z = 14 à 7,5. Largeur 4,4 m, hauteur 4,5 m. Départ `[0, 0.05, 9]`. | Encadrer la console au fond. Recul suffisant pour la caméra derrière le personnage. |
| Passerelle | De Z = 7,5 à 3, largeur 8 m. Poste d’observation autour de `[0, 0, 4.6]`. | Conserver le milieu dégagé. Placer une lisse basse continue sur le bord avant. Fermer les côtés en laissant les deux accès de 1,85 m centrés à Z = 6,6. |
| Console | Sur la droite, centre `[1.65, 0.55, 3.8]`. Plateau à 1,05 m. | Donner un repère rouge au joueur. Le levier réagit à la proximité sans nouveau bouton d’action. |
| Cloison et ouverture | Paroi à Z = 0. Centre de la baie `[0, 3.2, 0]`, diamètre intérieur 5,6 m. | Découper le mur avec un cylindre orienté vers la caméra. Poser l’anneau riveté sur la face intérieure. |
| Volet | Panneau de 6,2 × 6,2 m centré en `[0, 3.2, -0.45]`, course verticale de 6,4 m. | Recouvrir le trou avec 30 cm de marge par côté. Réserver une poche libre jusqu’à Y = 13 m derrière la paroi. |
| Eau et baleine | Trajectoire parallèle au mur à Z = −4. Fond peint vers Z = −10. | Dissocier les poissons, la baleine et le fond pour obtenir de la profondeur quand la caméra bouge. |

**Caméra à essayer.** Placer la vue de galerie à `[0, 1.5, 10.2]` vers `[0, 3.1, 0]`, avec `far = 55`. Laisser le couloir s’élargir progressivement. Vérifier la vue depuis le manche gauche sans ajustement de la caméra. Si le dos de la baleine sort du cercle, abaisser sa trajectoire avant d’agrandir le hublot.

**Limite de jeu.** L’espace entre la passerelle et le mur reste vide. La lisse signale le bord et bloque la marche. Prolonger le vide sous la baie au-delà du seuil de retour automatique du pantin. Si un double saut franchit la rambarde, vérifier que le joueur revient au départ sans pouvoir se poser sur le volet ou les décors marins. Pour le premier essai, construire l’animal et les poissons en traits peints sans surface solide accessible. Éviter une grande plaque transparente devant la vue.

## 2. Préparer les pièces

![Une baleine à bosse de profil et des poissons pour l’échelle. En dessous, le cadre, le volet, une lampe, une conduite et la console.](images/objets.png)

| Groupe dans Objets | Construction | Détail décisif |
| --- | --- | --- |
| Station → Couloir et passerelle | Deux panneaux nervurés répétés, dalles mates, tuyaux coudés et garde-corps. | Des bandes orange courtes convergent vers la console. Garder les angles près du pantin dégagés. |
| Baie → Mur, Anneau, Volet | Quatre secteurs de bronze identiques, deux couronnes, 16 rivets en rosace. Réunir plaque et renforts du volet dans une seule source mobile. | Pas de jour visible quand le volet est en bas. Aucun rail en travers de l’ouverture. |
| Poste → Pupitre et levier | Deux cadrans en retrait, deux boutons et un interrupteur rouge sur glissière verticale. Le bouton rouge et sa tige forment un exemplaire à part. | Placer son pivot au centre du bouton. Seul cet exemplaire porte l’étiquette `courant`. |
| Océan → Baleine | Un seul modèle animé d’environ 6,4 m de long et 2,4 m de haut, tête vers +X. Tracer le dos, la nageoire caudale, le ventre et les deux pectorales. | Garder le dos arqué et la gorge claire lisibles en silhouette. Les petites marques de peau viennent en dernier. |
| Océan → Fond, rayons, poissons | Une paroi peinte en dégradé, deux petits bancs à des profondeurs différentes et trois faisceaux effilés. Ajouter quelques points en **Courant**. | Garder une zone claire derrière l’animal et des bords sombres. L’effet d’eau vient de la couleur et de la superposition des plans. |

Privilégier un lent passage de profil. Incliner légèrement la queue et suggérer le déplacement de l’eau par les petites touches sur son bord. Une nage articulée complète peut faire l’objet d’une version ultérieure.

## 3. Déclencher une seule traversée

Le pantin peut toucher la zone puis repartir aussitôt. Pour que le volet termine sa course, le levier garde sa position basse. Une seconde zone détecte ce levier. Ce signal reste actif même si le joueur s’éloigne.

| Étape | Câblage et valeurs de départ | Effet |
| --- | --- | --- |
| Contact | `approche`, boîte centrée en `[0.55, 0.6, 4.65]`, demi-axes `[1.45, 1.2, 0.7]`, atténuation nulle → pose `abaisser`. | En franchissant la bande devant la console, le levier passe de `[1.45, 1.45, 3.9]` à `[1.45, 1.15, 3.9]`. Cocher **Garder les changements**. |
| Alimentation | `contact-bas`, sphère de rayon 0,08 m au point bas, atténuation nulle, détection par étiquette `courant`. | Le pivot du levier entre dans la sphère. Le signal monte au pas logique suivant et reste à 1 pour la partie. |
| Ouverture | `contact-bas` → horloge **Croissant** de 1,6 s → pose du volet vers `[0, 9.6, -0.45]` avec **Transition douce**. | Le bord inférieur monte jusqu’à 6,5 m, au-dessus du sommet du cercle à 6 m. Relier la même horloge à la lumière bleue de la salle. |
| Traversée | `contact-bas` → seconde horloge **Croissant** de 12 s → moteur de `baleine`. Déplacement `[24, 0.2, 0]`, rotation nulle, **Vitesse continue** désactivée. | Le centre va de `[-12, 3.55, -4]` à `[12, 3.75, -4]`. Les extrémités du trajet sont masquées par la cloison. |
| Son | `contact-bas` → effet **Eau** placé au centre du hublot, volume initial 35 %. | Un seul départ sonore. Le levier et la lumière indiquent aussi le changement sans audio. |

Les deux horloges sont en parallèle. Aucun fil ne repart de la pose vers une zone. Le second capteur lit la position réelle de l’interrupteur par son étiquette. Si le levier est déplacé en édition, replacer aussi ce capteur et vérifier sa pose finale.

### Propager le courant aux deux ailes

Réutiliser l’horloge du volet pour alimenter les poses du voyant, de l’aiguille et de la cloche ainsi que la lampe du laboratoire. Les changements suivent l’ouverture en 1,6 s. L’horloge de 12 s reste dédiée à la baleine.

- Placer le pivot de la cloche en `[12, 2.2, 4.3]`. La pose finale l’amène en `[12, 1.75, 4.3]`. Avec une hauteur de 2,3 m, le bas reste 60 cm au-dessus de la grille. Garder une partie de la chaîne masquée dans le logement du palan aux deux extrémités de la course.
- Mettre l’aiguille sur un pivot indépendant au centre du cadran et animer sa rotation Z de 0 à 60°. Peindre deux traits fixes de référence sur le panneau autour du cadran.
- La lampe de laboratoire et le voyant utilisent le même signal. À 12 s, ils restent allumés. Aucune visite des ailes ne relance la séquence.

### Ce que le joueur doit voir

| Temps depuis l’alimentation | Image recherchée |
| --- | --- |
| 0 à 1,6 s | Une bande de cyan s’élargit sous le volet. Les lampes ambrées restent visibles. |
| Vers 2 à 3 s | Le museau apparaît à gauche, une fois la baie dégagée. Mesurer cet instant depuis les deux bords de la passerelle. |
| À 6 s | Le centre de la baleine est en `[0, 3.65, -4]`. La tête et la queue tiennent ensemble dans le cercle depuis le repère central. |
| Vers 10 à 12 s | La queue disparaît à droite. Le volet reste ouvert sur les poissons et les particules. La baleine s’arrête derrière le mur. |

**Rejouer.** Revenir à **Éditer** puis choisir **Jouer** pour retrouver le levier haut, le volet fermé et l’animal à gauche. Le retour au point de départ pendant la partie préserve l’état du circuit.

## 4. Éclairage et vignette

Choisir le ciel `biolum`, une ambiance à 16 %, un soleil à 0 et une brume légère à 0,07. Partir de l’acier `#253147` et du bronze `#96502E`. Le ventre de l’animal est bleu pâle, son dos `#0E416A` sur un fond cyan `#21B8CD`.

- **Deux lampes ambrées** de part et d’autre de l’anneau, vers X = ±3,2 m, Y = 2,4 m et Z = 0,6 m. Intensité 2,4, portée 4 m. Les cages sont des copies liées, les lampes restent distinctes.
- **Un spot de guidage** à faible intensité au-dessus de la console, avec ombres. Orienter sa tache sur le levier.
- **Un spot cyan** vers `[0, 4.4, 0.5]` dirigé vers la passerelle, intensité 3,8, portée 9 m, ouverture 90°. Brancher son intensité sur l’horloge du volet.
- **Une lampe froide** au-dessus du trajet, portée 10 m, pour détacher le dos. La placer assez loin du mur ou réduire sa portée si du bleu traverse la cloison. Vérifier le volet fermé. Cette lampe porte le total de la salle et du canyon à cinq.
- **Une lampe rose** en `[-12.7, 1.8, 4.7]`, intensité 1,6, portée 3,8 m, sans ombre. Vérifier que la lumière atteint le bord de l’établi. La station complète utilise six sources locales.

**Vignette proposée.** La vue de référence correspond à 6 s. Le [script de galerie](../../scripts/render-gallery.mjs) charge normalement la position de repos. Pour obtenir le même instant, préparer une copie temporaire du projet réservée à la capture, avec le levier bas, le volet levé et la baleine au centre. Conserver le projet jouable fermé. Si le script reste inchangé, cadrer la console et le volet sur la couverture et réserver la découverte de la baleine au jeu.

## 5. Produire et vérifier

1. **Vérifier le cadrage.** Découper la baie dans une cloison simple, remplacer l’animal par une silhouette peinte et tester depuis le centre, la gauche et la droite. Allonger le trajet si la silhouette est visible avant le début ou après la fin.
2. **Tester le mécanisme.** Relier d’abord le levier et les deux zones. Contrôler `contact-bas` avec la sonde. Ajouter le volet, puis la traversée. Quitter la zone immédiatement après le contact.
3. **Finir l’animal et la station.** Régler le contraste du ventre, la lueur sur les rivets et la taille des bancs de poissons. Ajouter les rayons et les bulles en dernier.
4. **Tour des deux ailes.** Partir à gauche, rejoindre la salle de droite par la passerelle et revenir au sas. Faire ce tour avant et après l’activation, puis le répéter dans l’autre sens.
5. **Mesurer et livrer.** Rejouer trois fois la séquence complète, puis essayer le remix. Comparer la vignette à la capture en jeu et vérifier le chargement hors ligne.

**Budget de la station.** Viser **710 000 points**. Réserver 560 000 points à la scène centrale, dont 190 000 pour la station, 110 000 pour le mécanisme et la console, 140 000 pour la baleine et 120 000 pour l’eau et les lointains. Prévoir 65 000 points pour le laboratoire, 55 000 pour l’atelier et 30 000 pour les coursives. Mesurer à 6 s, puis dans le laboratoire éclairé en regardant la baie. Réduire d’abord les superpositions de rayons, puis les répétitions de rivets et les poissons.

**Exercice dans l’éditeur.** Dans un remix, ouvrir **Logique** et choisir la zone en forme de boîte qui détecte le personnage. Déplacer uniquement son centre de Z = 4,65 à Z = 6,5. Garder le capteur sphérique sur le levier. Rejouer depuis le couloir. Le volet s’ouvre plus tôt et la baleine conserve sa vitesse.

**Critères de fin**

- [ ] Attendre au départ ne déclenche rien. Un bref passage devant le pupitre suffit pour que l’ouverture se termine.
- [ ] La lumière bleue accompagne le volet. Les lampes du couloir restent lisibles avant et après la transition.
- [ ] Depuis le centre, la baleine apparaît par la gauche, tient dans le cercle à mi-course et disparaît entièrement à droite.
- [ ] Revenir devant la console ne relance ni la traversée ni le son. Une pause en milieu de course reprend au même endroit.
- [ ] Après export et import du JSON, seul le levier porte l’étiquette `courant` et la séquence fonctionne encore.
- [ ] La visite des deux ailes par le milieu des coursives laisse le volet fermé. Depuis le repère 2, un pas vers la bande de contact déclenche la séquence.
- [ ] Dans l’atelier, la cloche reste au-dessus de la grille en fin de course. Dans le laboratoire, la lumière rose ne traverse pas la paroi.
- [ ] Après 12 s, la baie reste ouverte et les deux ailes conservent leur nouvel état. En relançant la simulation, la cloche remonte et le laboratoire retrouve sa pénombre.

**Repères de réalisation.** [Ouverture de la porte de la pyramide](../../src/catalog/pyramid/gallery.ts) · [Détection des objets étiquetés](../../src/logic/logicEngine.ts) · [Mouvements des exemplaires](../../src/editor/instanceMotion.ts) · [Guide d’éclairage](../lumieres.md)

---

[Retour aux quatre démos](../demos.md) · [Conventions et intégration](../demos.md#conventions-de-construction)

<details>
<summary>Consignes des illustrations réalisées avec ImageGen</summary>

La [planche initiale](../demos.png) a servi de référence au cadrage rapproché. Ce cadrage a guidé la planche des objets, la vue générale et les trois vues du parcours. Les deux schémas SVG reprennent les mesures du plan.

**Cadrage rapproché**

À partir de la planche de quatre concepts fournie, reprends uniquement la vignette en bas à droite en une seule grande illustration horizontale 16:10, plein cadre, haute résolution. Conserve son cadrage, sa palette et sa lumière. Le grand hublot aux rivets de bronze occupe le centre de la station aux parois sombres, deux lampes orange et la console avec cadrans à droite. Le petit pantin ivoire contemple une baleine à bosse entière de profil se dirigeant vers la droite, nageoires et queue bien lisibles sous les rayons bleus, quelques minuscules poissons. Garde le style de sculptures arrondies en 3D aux petites touches de peinture mates, très lisible en miniature. Conserve un seul minuscule mannequin de dessin articulé ivoire, crâne ovoïde sans visage vu de dos. Aucun élément des trois autres scènes. Aucune bordure, grille, typographie, interface ou signature.

**Planche des objets**

Transforme la scène fournie en planche de référence pour sculpter les objets de la démo « Le grand hublot ». Une grande composition horizontale 16:10. Conserve les couleurs, les volumes artisanaux en argile 3D et les touches de peinture du modèle. Vue d’atelier soignée de chaque pièce détachée, lumière douce, très légères ombres de contact, organisation aérée et régulière, toutes les silhouettes entières et distinctes. En haut, montrer une belle et grande baleine à bosse sculptée entière vue de profil, tête à droite, queue à gauche, dos bleu nuit ourlé de cyan, gorge rainurée, longues nageoires et trois petites silhouettes de poissons pour l’échelle. En bas isoler sur une ligne un anneau de hublot en bronze riveté vu de face avec le fond visible au centre, son volet métallique rectangulaire coulissant démonté, une lampe grillagée allumée orange, un coude de tuyau et une console à deux cadrans et levier rouge. Fond uni bleu gris légèrement désaturé. Aucune scène d’arrière-plan, aucun personnage, aucun texte, chiffre, trait d’appel, flèche, bordure ou logo.

**Vue générale**

Utilise l’image fournie comme référence de style, matières et couleurs. Change complètement le point de vue. Réalise le PLAN GÉNÉRAL du niveau entier, comme une magnifique maquette de jeu d’aventure miniature photographiée de très haut en perspective axonométrique trois-quarts. Une seule grande vue aérienne horizontale 3:2, très haute définition. Le site ENTIER tient dans le cadre avec de la marge tout autour, incluant le départ en bas, la destination en haut, les chemins secondaires, les bords visibles et les abords. Aucun gros plan. La caméra recule énormément. Immense maquette en coupe architecturale d’une station d’observation sous-marine rétro-industrielle avec les pièces OUVERTES PAR LE HAUT comme dans une maison de poupée. Mer bleu nuit autour des murs extérieurs. Tout le complexe doit être visible dans une seule perspective. En bas au centre, sas d’arrivée et couloir avec lampes ambrées. Deux chemins latéraux entièrement visibles débouchent à gauche sur une salle de méduses roses bioluminescentes dans des colonnes vitrées et à droite sur un atelier de maintenance avec une petite cloche de plongée jaune ronde suspendue, palan et tuyaux cuivrés. Toutes les salles communiquent par des passerelles qui ramènent à une grande passerelle d’observation centrale avec garde-corps et pupitre. Au milieu de l’image se dresse la cloison verticale au grand hublot rond riveté de bronze bordé de deux lampes orange. Le haut de la cloison est coupé, aucune toiture. Montrer aussi DERRIÈRE la cloison, sur tout le tiers supérieur de l’image, le véritable canyon sous-marin de rochers et laminaires dans l’eau cyan, avec une unique baleine à bosse horizontale entière au-dessus et derrière la cloison, de gauche à droite. Le hublot laisse voir du bleu profond. Soigner la séparation entre les salles sèches et l’immensité de l’eau au-delà. La station est la vedette de cette vue lointaine. Peinture sur sculptures en argile, petites touches visibles et matériaux doux comme l’image de référence, silhouettes franches. Bien distinguer les lieux les uns des autres, lisibilité spatiale impeccable. Un seul minuscule mannequin de bois ivoire debout au départ, de la taille d’une fourmi. Sans interface, légende, texte, marqueurs, symboles, flèches, ni cadre.

**Trois points de vue**

Reprends les matières, les couleurs et la petite silhouette de l’image fournie pour créer une planche de trois AUTRES points de vue dans ce même monde. Feuille verticale de proportions 3:4 organisée en TROIS bandes horizontales panoramiques de même hauteur, superposées, séparées par deux très fins filets crème. Trois lieux complémentaires vus à hauteur du pantin en troisième personne, en petit personnage repère identique dans chaque bande. Uniquement le même petit mannequin de dessin articulé en bois ivoire sans visage. Même charme de maquette en argile peinte à la main en touches de gouache et mêmes formes simples. Haut : depuis le sas d’entrée sombre, couloir très court avec deux bifurcations latérales au premier plan, devant lui le grand anneau de bronze est entièrement OBTURÉ par un lourd volet en métal. Deux lampes ambrées signalent le pupitre avec son levier rouge. Milieu : dans le laboratoire de l’aile gauche, deux ou trois hautes cuves cylindriques d’eau bleu profond abritent des méduses roses lumineuses. Des conduites en cuivre courent sur les murs, établi d’échantillons. Bas : vue depuis l’atelier de maintenance de l’aile droite, une cloche de plongée jaune en forme d’œuf en acier à hublot est suspendue à une chaîne au-dessus d’une fosse grillagée, des établis et des outils sur les côtés et la passerelle bleue au fond. Aucune baleine dans ces trois plans. Soigner la profondeur, le chemin praticable et la lisibilité des silhouettes. Trois images en pleine largeur. Aucune inscription, aucun numéro, aucun symbole d'interface, aucune bordure extérieure.

</details>
