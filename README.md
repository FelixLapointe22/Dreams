# SplatShaper

Modelez un paysage, peignez les surfaces et explorez votre création en 3D dans le navigateur ou dans l’app iPad. Le studio s’inspire des outils de création de **Dreams** sur PlayStation 4.

## Créer sur iPad

[Installer l’app iPad par câble avec Xcode](./docs/installation-ipad.md). L’app s’ouvre sur la **Galerie** en profil **Tablette** et fonctionne hors ligne. Touchez une vignette de **Mes créations** ou de **Démos**, ou choisissez **Nouveau projet** pour ouvrir un atelier vide.

Dans Safari, le profil initial reste **Classique**. Touchez le crayon **Tablette** en haut de l’écran tactile ou ouvrez **Réglages → Profil de cet appareil → Tablette**. Chaque environnement conserve ses propres réglages. Vous pouvez changer de profil entre deux gestes sans rouvrir la scène.

Choisissez l’un des six modes dans la barre du bas. La palette à gauche donne accès à ses commandes principales. Un deuxième appui sur le mode actif ou un appui long sur son icône ouvre tous ses réglages. Touchez la croix ou le décor pour fermer la fiche. Le toucher de fermeture laisse la scène intacte.

- **Au Pencil**, posez la pointe pour créer. **Vue** réserve les doigts à la caméra. Glissez un doigt pour tourner, pincez à deux pour zoomer et déplacez les deux doigts ensemble pour recadrer. Tant que la pointe touche l’écran, la caméra reste fixe. Levez les doigts avant de reprendre la navigation.
- **Sans stylet**, choisissez **Créer** pour appliquer l’outil avec le doigt. Le deuxième doigt abandonne le geste en cours et passe à la caméra. Relâchez les deux doigts pour recommencer à dessiner. Les commandes Annuler et Rétablir restent disponibles en haut.
- Dans **Modeler**, le curseur orange règle le **rayon**. Le curseur turquoise **Pression** règle le relief ajouté avec **+** ou la profondeur du creux avec **−**, de **10 à 100 %**. À la souris ou au doigt, la valeur choisie s’applique directement. Au Pencil, elle fixe le maximum. Sur une surface, appuyez progressivement pour faire monter le relief en gardant la même largeur. Dans le vide, le rayon varie sur les trois axes pour préserver les proportions du volume. Le pourcentage suit la force pendant le trait. Touchez-le pour ouvrir la fiche et revenir à **100 %**.
- Touchez la **pastille de couleur → Matière** et faites tourner la sphère pour juger les reflets. Essayez une cire à **38 %** de rugosité, une argile mate à **98 %** et un métal poli à **6 %**. Pour changer seulement le fini d’une surface, dans **Teinter** activez **Matière** et désactivez la couleur et la texture.
- Dans **Réglages → Caméra et gestes → Réponse du Pencil**, choisissez **Pression** pour régler la sensibilité ou **Fixe** pour conserver la valeur de la palette, y compris avec le Pencil USB‑C. Dans **Peindre**, **Teinter** et **Animer**, la pression varie le rayon. Touchez le nombre dans la palette pour saisir le rayon entre **0,01 et 2,20**. Le premier quart du curseur couvre **0,01 à 0,08**. Le milieu correspond à **0,46**. La main libre peut régler le rayon ou la pression pendant le trait.
- **Tampon et Objets** gardent un aperçu au lever du doigt. Ajustez-le, puis choisissez **Poser**, **Creuser** ou **Annuler**. Pour une série, choisissez **Deux points** et touchez ses deux extrémités.
- La flèche au pied de la palette la replie. La cible de recentrage et le dossier près de **Vue** restent accessibles. **Réglages → Côté de la palette** déplace celle-ci à droite ou à gauche.
- Le **dossier** ouvre la Galerie. Touchez le **nom du projet** pour accéder aussi à l’enregistrement, à l’import, à l’export et à la liste des scènes de départ. Les flèches à sa droite annulent et rétablissent les changements.

## Essayer le Jardin des orbes

Dans la Galerie, touchez **Démos → Jardin des orbes**. Touchez ensuite **Jouer** ou appuyez sur **Tab** depuis la scène. Avancez tout droit avec le manche tactile ou **↑** pour collecter les deux orbes. Le relais vert devient votre point de retour avec **R**. Le deuxième orbe fait descendre la colonne sous l’arche et change la lumière. À droite, une dalle monte et pivote au rythme de son horloge.

Revenez à l’édition avec **Éditer** ou **Tab**, puis choisissez **Logique** et **Tester**. En profil **Tablette**, posez la pointe pour placer la sonde qui simule le personnage. Levez le Pencil et tournez la caméra au doigt en **Vue**. La sonde reste sur sa cible. En **Créer**, le doigt place aussi la sonde. À la souris, survolez le décor. Touchez à nouveau **Logique** pour consulter les signaux. **Arrêter** met fin au test.

## Placer le personnage et explorer la scène

Ouvrez **Départ** ou **Vol libre** en haut de l’atelier. Sur petit écran, ces deux commandes se trouvent dans **Réglages**.

- **Départ (P)** affiche le personnage à sa position initiale. En mode **Surface**, touchez une sculpture ou un objet solide pour y poser ses pieds. En mode **Libre**, glissez dans le plan de la vue, même dans les airs. Passez à **Vue** pour tourner la caméra, puis à **Libre** pour ajuster la profondeur. Vous pouvez aussi saisir **X**, **Y** (hauteur) et **Z**. **Centrer** retrouve le personnage.
- **Valider** enregistre ce départ dans la scène. **Annuler** ou **Échap** abandonne le placement. Un placement validé se défait en une fois. Au prochain **Jouer**, le personnage part de cet endroit et la gravité s’applique. **R** le ramène au départ ou au dernier relais de la partie.
- **Vol libre (F)** laisse la caméra traverser le décor. Glissez pour regarder autour de vous. Au doigt, utilisez le manche pour avancer ou aller de côté et les deux flèches pour monter ou descendre. Au clavier, utilisez **ZQSD**, **WASD** ou les flèches, **E** ou **Espace** pour monter, **C** pour descendre et **Maj** pour accélérer. La molette avance ou recule.
- **Terminer**, **F** ou **Échap** reprend l’édition avec le cadrage choisi. Le vol libre laisse l’historique et le point de départ intacts.

## Explorer les autres scènes

Touchez le nom du projet, puis **Scènes de départ**. Chaque décor se modifie avec les outils du studio. Pour conserver une variante, choisissez **Créer un remix**.

| Scène | À essayer |
| --- | --- |
| **La cascade** | Remontez le courant jusqu’aux lanternes du saule. En jeu, sautez sur les trois dalles jusqu’au cristal. |
| **Archipel céleste** | Faites le tour du moulin, passez sous l’arche et suivez la traînée dorée vers le sommet. |
| **Temple lunaire** | Tournez autour des lunes pour observer l’inclinaison des anneaux et le croissant sculpté. Regardez le cadran de haut. |
| **Sanctuaire des vents** | Sélectionnez le ruban turquoise et son liseré pour créer un modèle. |
| **L’Horloge des marées · 1 M** | Essayez les ombres, les copies liées et les signaux lumineux. |
| **Le port des nuages · 1 M** | Passez en jeu, tournez autour du phare et sautez sous les deux aéronefs animés. |
| **Atelier vide** | Commencez sur un disque gris pâle de 32 m de diamètre. Dans **Objets**, touchez le sol puis **Retirer le sol**. **Annuler** le remet en place. |

## Utiliser les fichiers et la galerie

La Galerie s’ouvre au lancement de l’app et du studio web. En édition, touchez le dossier en haut ou choisissez **Nom du projet → Ouvrir la galerie**. Au clavier, utilisez **Ctrl + O** ou **⌘ + O**.

- **Mes créations** montre les projets locaux du plus récent au plus ancien. Touchez **Plus récentes** pour trier par nom. La recherche porte sur les noms et les auteurs, même sans accents. Les sept démos restent disponibles sur la même page.
- Touchez une vignette pour ouvrir le projet. La flèche de retour et la carte **Ouvert** reprennent la session courante avec son historique. Le menu **…** donne accès à la copie enregistrée, à son export JSON et à la suppression avec confirmation.
- **Enregistrer** (**Ctrl + S** ou **⌘ + S**) ouvre le volet de sauvegarde. Nommez la scène et choisissez **Enregistrer**. La vignette et le cadrage actuel accompagnent la sauvegarde locale. **Recentrer la vue** rétablit la caméra par défaut. **Créer un remix** conserve l’original et donne un nouvel identifiant à la copie.
- Un point près du nom signale une modification en attente. **Enregistrer** écrit dans la galerie locale de l’app ou du navigateur. L’enregistrement reste manuel. Après un échec, conservez l’onglet et exportez le projet.
- **Projet JSON** exporte un projet modifiable avec les scans, les clones, les animations et les gadgets. Gardez une copie JSON pour changer d’appareil ou avant de supprimer l’app ou les données du navigateur.
- **PLY** et **SPLAT** exportent la géométrie statique pour une visionneuse 3DGS. Vous pouvez intégrer la lumière du soleil et du ciel.
- Sur iPad, touchez **Choisir ou déposer un fichier**. Si un document est grisé, utilisez **Afficher tous les fichiers**. Le studio vérifie ensuite le format et le contenu.
- Déposez un fichier **.ply**, **.obj**, **.stl** ou **.splat** dans la vue pour l’ajouter au catalogue **Objets**. Le premier clone est sélectionné. Touchez **Jouer** pour tester les collisions. Déposer un **.json** ouvre la scène qu’il contient.

## Outils du studio

| Touche | Outil | Geste |
| --- | --- | --- |
| 1 | Modeler | **T** alterne entre tracé continu et tampon. **X** alterne entre ajouter et creuser. |
| 2 | Peindre | Dessinez un trait sur la surface ou dans l’air avec **S**. La pression du stylet ajuste sa taille. |
| 3 | Teinter | Choisissez les propriétés à modifier, puis passez sur une forme, un trait ou un objet. |
| 4 | Animer | Appliquez une brise, un frisson, un courant, de la vapeur ou une pulsation. **Espace** suspend le mouvement. |
| 5 | Objets | Créez un modèle, réunissez des formes ou placez des exemplaires du catalogue et de **Mes objets**. |
| 6 | Logique | Placez les gadgets, reliez-les et testez le résultat. |

Dans **Réglages**, **Grille, guides et animation** regroupe le miroir (**M**), la rosace (**K**), le suivi de surface (**S**), la grille (**G**) et l’aimantation (**A**). Ouvrez **Ciel et lumière** pour régler le soleil, la brume et le vent. La molette zoome et **Maj + molette** ajuste le pinceau. Utilisez **Ctrl/⌘ + Z** pour annuler.

Dans **Réglages → Aide et raccourcis**, décochez **Tab pour jouer depuis la scène** pour réserver cette touche à la navigation. **Échap** ferme la fiche active ou interrompt l’action en cours.

En jeu avec le profil **Tablette**, dirigez le personnage au manche gauche, glissez à droite pour regarder et réglez la distance avec − et +. Activez **Courir** pour accélérer. Touchez **Sauter** une seconde fois en l’air pour le double saut. Le bouton de relais ramène au dernier point activé. **Pause** permet d’inverser les commandes. Touchez **Éditer** pour retrouver la scène et son cadrage. Au clavier, déplacez-vous avec les flèches, ZQSD ou WASD. **Espace** permet de sauter deux fois et **Maj** de courir. À la manette, utilisez le stick gauche pour avancer et le stick droit pour regarder. **A** ou **Croix** fait sauter, **R1** ou **R2** fait courir, **Options** ou **Menu** met en pause et reprend la partie. **B** ou **Rond** ramène à l’édition.

En édition, la manette sert uniquement à la caméra. Le stick droit tourne autour du pivot, le stick gauche déplace la vue, **R2** rapproche et **L2** éloigne. En vol libre, le stick gauche avance ou va de côté, le stick droit oriente le regard, **R2** monte et **L2** descend. Aucun bouton de la manette ne crée ni ne modifie la scène.

Sur iPad, jumelez la manette dans **Réglages → Bluetooth**. Ouvrez un projet, touchez la scène et appuyez sur un bouton. Relâchez les sticks et les gâchettes avant de changer de mode. Les profils **Classique** et **Tablette** utilisent les mêmes commandes. [Essais et compatibilité sur iPad](docs/validation-ipad.md#essayer-une-manette).

### Régler la forme et tordre un ruban

Pour voir les nouvelles formes ensemble, ouvrez le menu du projet puis **Scènes de départ → Sanctuaire des vents**. Dans **Objets → Grouper**, touchez le milieu du ruban turquoise à droite. Sur une tablette sans Pencil, activez **Créer** avant de viser. Choisissez **Grouper**, donnez un nom au modèle et touchez **Terminer**. Les filets dorés et les particules suivent le ruban. Vous pouvez le déplacer, le modifier ou poser une copie liée depuis **Mes objets**.

Dans **Modeler**, le bouton **Continu / Tampon** de la palette ou **T** change l’application. Touchez la miniature au-dessus pour choisir une sphère, un cube, un cylindre, une capsule, un anneau, un cône ou une pyramide. **Régler la forme** ouvre les proportions X, Y et Z (0,20 à 3,50 ×) et les angles en degrés. Les champs acceptent la virgule. La flèche de retour réinitialise les proportions, les angles et la torsion.

- **Tampon** donne une empreinte par copie de symétrie. Au doigt, visez puis ajustez-la avant de toucher **Poser**. Pour la souris ou le Pencil, cochez **Ajuster avant de poser** dans la fiche de forme. La poignée orange tourne dans les trois axes. Touchez la verte pour choisir **X**, **Y**, **Z** ou **Tout**, puis glissez-la. **Tout** change le rayon global en conservant les proportions. La pression ajuste uniquement la hauteur locale Y de la pointe. Les axes X et Z conservent leurs proportions. Les pointes très fines ont une épaisseur minimale pour rester visibles et modifiables.
- **Dune** aplatit une sphère. **Planche** étire un cube. Ces réglages restent actifs quand vous changez de forme. Essayez par exemple **Dune**, puis le cône. **Surface** oriente d’abord la forme selon la normale, puis applique les angles choisis. **X** permet d’utiliser la même forme en creux.
- **Ruban** prépare un cube aplati en continu. Avec **Orienter le long du tracé**, Z suit le geste. À **90°/m**, quatre mètres font un tour complet. Mettez la torsion à zéro pour piloter la rotation à la main. Glissez verticalement sur **Tordre** avec l’autre main pendant le trait, ou utilisez la molette, **R** et **Maj + R**. Chaque pression de touche ajoute ou retire 15°. Le pincement sur la scène reste réservé à la caméra.

La scène conserve chaque empreinte avec sa taille et son orientation finales. Un trait complet se sélectionne et s’annule en une fois.

### Créer et réutiliser un objet

1. Ouvrez **Objets → Nouvel objet**. Touchez le nom en haut à gauche pour le changer. Sur le plateau, vous pouvez **Modeler**, **Peindre**, **Teinter** et **Animer**. Pour commencer uniquement avec de la peinture, choisissez **Air**.
2. Touchez **Terminer**. Le modèle rejoint **Mes objets** et un premier exemplaire apparaît au centre de la vue. Faites-le glisser pour le déplacer.
3. Touchez **Dupliquer** pour créer une copie liée. **Modifier** propose de changer **cet objet seulement**, ce qui crée une variante indépendante, ou **les exemplaires liés** de cette scène. Chaque exemplaire garde ses réglages et ses connexions aux gadgets. **Réglages → Capacité** estime le coût des copies pendant la modification.

Pour réunir des formes déjà dessinées, ouvrez **Objets → Grouper**. Si un exemplaire est sélectionné, touchez **Placer** ou ouvrez **Ajuster → Grouper des formes**. Touchez les formes dans la vue, ou ouvrez **Formes** pour cocher les volumes, les creux et les traits de peinture. Les nouveaux tracés continus se sélectionnent en un seul geste, même si la peinture s’interrompt entre deux surfaces. Incluez les creux et la peinture qui doivent suivre le volume. **Grouper** ouvre le plateau. **Terminer** remplace la sélection à son emplacement d’origine. Les objets déjà placés, les scans et les gadgets restent dans la scène.

Pour voir les objets voisins pendant la modification, ouvrez **Réglages → Décor de l’atelier**. Choisissez **Visible**, **Atténué** (par défaut) ou **Masqué**. Cet aperçu allégé sert de repère. Vos gestes agissent uniquement sur le modèle. Le réglage apparaît quand il existe un décor autour du modèle.

L’atelier a son propre historique. La croix revient à la scène sans appliquer les changements. Une fois revenu dans la scène, **Annuler** défait toute l’opération en une fois. La bibliothèque reste indépendante de cet historique.

### Modifier un modèle dans Mes objets

Ouvrez **Objets → Mes objets** et touchez **Modifier** sous la vignette. L’atelier ouvre le modèle même s’il n’est pas dans la scène. Si des copies liées sont présentes, la première sert de repère pour le décor. Touchez **Terminer** pour revenir à la bibliothèque. Si la scène contient des exemplaires liés, choisissez de les mettre à jour avec le modèle ou d’**enregistrer une variante**. La variante laisse les exemplaires en place et conserve le modèle d’origine. Les autres projets enregistrés gardent leur version.

Pour ajouter un exemplaire, touchez **Placer** sous la vignette, puis touchez la scène et confirmez **Poser**. L’exemplaire est alors sélectionné. Pour en poser plusieurs à la suite, activez **Placer** dans la palette de gauche. **Série** règle le nombre et la courbure des copies.

La bibliothèque est locale à ce navigateur et à cette adresse. Retirer une vignette conserve les exemplaires présents dans les scènes. Un projet JSON contient les modèles qu’il utilise. Après ouverture sur un autre appareil, choisissez **Mes objets → Dans cette scène uniquement → Garder** pour les ajouter à sa bibliothèque.

### Aligner les pièces et cadrer la vue

Dans **Objets**, ouvrez la fiche avec le dernier bouton de la palette ou touchez à nouveau **Objets**. **Afficher la grille** (**G**) montre les lignes au sol. **Aimanter** (**A**) active le placement par pas de **0,10 m**, **0,25 m**, **0,50 m** ou **1 m**, même si les lignes sont masquées. Les deux options sont désactivées au démarrage. Un point orange indique la position retenue avant la validation.

| Déplacement | Effet de l’aimantation |
| --- | --- |
| **Sol** | Aligne X et Z, conserve la hauteur. |
| **Surface** (**S**) | Suit le support sous la pièce ou le groupe. Le pas est mesuré sur la pente. Au bord d’un trou, un point de grille sans appui est ignoré. |
| **Hauteur** | Aligne Y et garde X et Z fixes. |
| **Vue** (**Maj + glisser**) | Déplace dans le plan de l’écran et cale la hauteur quand l’angle de vue le permet. |

Pour raccorder deux ponts, sélectionnez le second, choisissez **Surface**, **Aimanter** et **0,50 m**. Glissez une planche jusqu’au raccord. Le pivot commun s’aligne, la courbure et les écarts entre planches restent intacts. Désactivez **Aimanter** pour affiner la pose. Les champs numériques permettent toujours une position libre.

En **Placer**, la grille agit sur les extrémités d’une série. Les pièces intermédiaires suivent la courbe. **Modeler → Tampon** utilise le même pas. Les traits continus de modelage et de peinture restent libres.

Touchez **Cadrer** (**C**) pour faire tourner la caméra autour du centre de la sélection. Après inspection, **Vue précédente** (**Maj + C**) retrouve la position et le pivot d’origine. Ces commandes sont aussi dans **Réglages**. Elles gardent l’historique **Annuler** disponible pour les modifications de la scène. **F** reste réservé au vol libre.

### Déplacer plusieurs objets

Dans **Objets → Plusieurs**, touchez les pièces à déplacer. Une coche marque chaque pièce choisie. Touchez une pièce à nouveau pour la retirer. Le compteur au-dessus des six modes ouvre la **Liste**, pratique pour atteindre les pièces masquées. **Tout** et **Aucun** agissent sur le niveau ouvert, y compris les scans, les groupes et les copies liées. Les formes de **Modeler** et les gadgets gardent leurs propres outils.

- Glissez une pièce cochée pour déplacer la sélection en conservant les écarts. Dans **Liste**, choisissez **Sol**, **Surface**, **Hauteur** ou **Vue**. Un deuxième doigt ou **Échap** interrompt le déplacement. **Annuler** et **Rétablir** agissent sur tout le geste.
- Après une pose en **Série**, les exemplaires créés sont sélectionnés ensemble. Si **Placer** reste actif pour enchaîner les poses, touchez **Sélectionner la série** pour reprendre la dernière.
- À la souris, utilisez **Maj + clic** pour ajouter ou retirer une pièce, **Ctrl/⌘ + A** pour tout sélectionner et **Maj + glisser** pour déplacer dans le plan de vue.
- **Sélect.** ou la croix de la barre revient à la sélection simple. S’il reste une seule pièce ou un seul groupe, il reste sélectionné. La sélection elle-même est temporaire.

### Transformer et dupliquer ensemble

Avec plusieurs objets cochés ou un groupe sélectionné, tirez la **flèche orange** pour tourner librement autour du centre commun. La **double flèche verte** agrandit ou réduit les pièces et leurs écarts dans la même proportion. Le centre correspond à la moyenne des points d’ancrage des pièces. Chaque pièce garde ses proportions locales.

- Touchez une poignée pour ouvrir **Transformer ensemble**. Les angles X, Y et Z et le facteur de taille partent de la pose actuelle. La position X, Y et Z indique le centre dans la scène. Pour éviter de déformer l’ensemble, la taille s’arrête dès qu’un exemplaire atteint sa limite.
- Vérifiez l’aperçu. **Réinitialiser** revient à la pose initiale, **Appliquer** valide tous les réglages en une fois et fermer la fiche abandonne l’aperçu.
- **Dupliquer** sélectionne les copies à côté des originaux. Elles gardent les mêmes modèles, teintes, proportions et sous-groupes. Les gadgets restent reliés aux originaux. Si la scène manque de place, la copie entière est refusée.
- Touchez le compteur puis **Supprimer la sélection** pour retirer les pièces après confirmation. **Annuler** rétablit les objets, leurs groupes et les connexions.

### Groupes de la scène

Dans **Objets → Plusieurs**, choisissez au moins deux éléments et touchez **Grouper**. Touchez le nom du groupe au-dessus des six modes pour le renommer. **Sélect.** permet ensuite de récupérer tout le groupe en touchant une de ses pièces. Le groupe figure dans les sauvegardes locales et les projets JSON.

- **Entrer** permet de choisir une pièce, de la déplacer, de modifier son modèle ou d’étirer un de ses axes. Le ciel et les éléments extérieurs au groupe s’assombrissent et perdent leur couleur. Le groupe actif garde ses teintes. Dans l’atelier d’un modèle, le décor sert de repère estompé. **Jouer** restitue les couleurs du projet. Les nouvelles pièces rejoignent le groupe ouvert. **Sortir** remonte d’un niveau en sélectionnant le groupe. Les groupes peuvent contenir des sous-groupes.
- Sélectionnez un groupe et des pièces voisines dans **Plusieurs**, puis **Ajouter au groupe**. Pour en sortir une pièce, entrez dans le groupe, choisissez la pièce, puis **Ajuster → Retirer du groupe**. Si une seule pièce reste, elle revient automatiquement au niveau supérieur.
- **Dissocier** libère les membres sur place, en gardant leurs éventuels sous-groupes. Pour réunir des volumes et de la peinture dans un nouveau modèle de **Mes objets**, utilisez **Grouper des formes**.
- Au clavier dans **Objets**, utilisez **Ctrl/⌘ + G** pour grouper, **Ctrl/⌘ + Maj + G** pour dissocier et **Ctrl/⌘ + D** pour dupliquer. **Échap** ferme d’abord la fiche ou quitte la sélection multiple, puis permet de sortir d’un groupe.

### Transformer un exemplaire

Dans **Objets**, touchez un exemplaire dans la scène. Si vous êtes en train de placer une série, repassez par **Sélect.**. Vous pouvez aussi choisir un objet masqué par un autre dans **Ajuster → Objets de la scène**.

- Faites glisser l’objet pour le déplacer. Tirez la **flèche orange** dans la direction de votre choix pour tourner l’objet comme une boule sous le doigt. Changez de direction pendant le geste pour combiner les rotations.
- Tirez la **double flèche verte** pour agrandir ou réduire l’exemplaire en conservant ses proportions. Touchez-la sans la déplacer pour ouvrir **Transformer**. Sous **Taille**, chaque curseur et sa valeur agissent sur une seule ligne. **Tout** règle la taille globale. **X**, **Y** et **Z** sont des multiplicateurs le long des axes locaux de l’objet. Avec **Tout** à 0,50 × et **Y** à 2,00 ×, un arbre retrouve sa hauteur d’origine tout en gardant la moitié de sa largeur et de sa profondeur.
- Pour étirer directement dans la scène, touchez la lettre **X**, **Y** ou **Z** à gauche d’un curseur de taille et fermez la fiche. La lettre sur la poignée indique l’axe choisi. Tirez en diagonale pour ajuster cette dimension. Touchez **Tout** pour reprendre le redimensionnement proportionnel. Changer d’exemplaire libère aussi la poignée.
- Dans **Transformer**, réglez les tailles de **0,20 à 3,50 ×**, les angles **X, Y et Z** au dixième de degré et la position. Pour les angles et la taille, le point et la virgule sont acceptés. **Taille 1 × et rotation 0°** remet les trois proportions à 1 en conservant la position. **Ajuster** permet aussi de modifier la teinte et l’étiquette.
- Chaque geste validé se défait en une fois. Posez un deuxième doigt pour abandonner le geste et reprendre la caméra. Au clavier, **Échap** annule le geste et **Maj** règle l’angle par pas de 15° ou la taille par pas de 0,10 ×. Les autres exemplaires gardent leurs transformations.

### Précision de la sculpture

Pour les détails, zoomez sur la surface, puis essayez **0,02** ou **0,01** dans **Modeler**. Le moteur réduit la fusion et ajoute des points localement pour conserver les traits fins et les creux. Un trait très fin peut occuper moins d’un pixel dans une vue éloignée. **Peindre** suit lui aussi ces petits rayons.

Pour ajuster **une seule zone**, touchez **Modeler → Détail**. **Affiner** rapproche les points et **Alléger** en retire en conservant la forme. **Réinit.** rétablit la densité de base sous le pinceau. Un trait s’annule en une fois. L’outil agit sur la sculpture. Ouvrez **Modifier** pour travailler sur les volumes d’un modèle personnel. Les scans, les traits peints et le disque de sol gardent leur densité.

Les scènes de départ s’ouvrent à **1,00 ×**. Maintenez **Modeler** enfoncé, puis ouvrez **Précision de la scène** au bas de la fiche. Montez jusqu’à **1,55 ×** pour affiner les contours ou descendez à **0,40 ×** pour retrouver l’espacement de l’ancien 1 ×. L’éditeur recalcule toute la sculpture au relâchement. **Annuler** rétablit la précision précédente.

Les projets enregistrés conservent leur multiplicateur. La grille plus fine peut donc augmenter le nombre de points à la réouverture. Le rayon de la brosse, les traits de peinture et les scans restent inchangés.

### Points et performances

**Réglages → Points** indique le nombre de points de sculpture, de peinture et d’objets, la cadence et le temps de tri. **Afficher dans la scène** garde le compteur visible en jeu. L’indicateur affiche **Scène dense** à partir de 800 000 points, puis **Au-delà de 1 M** si vous dépassez le million. Ces avertissements laissent continuer la création et l’ouverture des projets existants. La mémoire disponible et les dimensions de texture du GPU restent des contraintes physiques. Les points du personnage et les repères d’édition sont exclus du compteur.

**Galerie → L’Horloge des marées · 1 M** ouvre une scène de 1 000 000 de points. Ses 171 objets placés utilisent neuf modèles liés. Les deux projecteurs calculent leurs ombres. En jeu, deux horloges animent les aiguilles, seize lampions et deux lumières en alternance. Réunissez les trois orbes pour allumer la cinquième lumière. L’adresse web directe est `/?scene=horloge-des-marees`.

**Galerie → Le port des nuages · 1 M** importe à la demande le phare et le quai en PLY (518 000 points), les nuages en STL (84 000), le dirigeable en OBJ (286 000) et le biplan en SPLAT (112 000). Le projet enregistré garde les quatre modèles et leurs mouvements. L’adresse web directe est `/?scene=port-des-nuages`.

Le **Disque de sol** de l’atelier vide utilise 2 048 points, même si vous l’agrandissez. Il se déplace, se colore et se retire comme un objet. Pour en poser un autre, ouvrez le catalogue dans **Objets**. Les projets déjà enregistrés gardent leur sol d’origine.

En mode **Jouer**, le moteur évite de dessiner les blocs hors champ, ceux que le disque de sol masque entièrement et les touches qui tournent le dos à la caméra. Le compteur indique toujours le total du projet. Les points masqués restent disponibles pour les ombres, les collisions, les retouches et l’export.

Pour éclairer une création, ouvrez **Réglages → Ciel et lumière → Lumières**. Le [guide des lumières](./docs/lumieres.md) décrit les sources, les ombres, les motifs et les signaux.

Chaque point d’un trait libre ajoute un splat par copie de symétrie. Changer la couleur ou le mouvement conserve le nombre de splats. La précision de la sculpture et la densité d’une texture peuvent le modifier. Pour garder les gestes fluides, le studio adapte la résolution de la vue 3D au nombre de splats et à leur superposition à l’écran. Les gros plans très denses peuvent donc paraître plus doux. Ce réglage conserve tous les points de la scène et ne modifie ni le projet ni les exports 3D.

### Phase 4 — Logique, animation et son spatial

- **Logique (`6`)** permet de placer sept types de gadgets, de les relier en 3D et de tester leur fonctionnement à 60 Hz. Les capteurs détectent le personnage ou les objets portant une étiquette.
- Pour déplacer un gadget, ouvrez à nouveau **Logique → Plan de déplacement**. **Horizontal** conserve la hauteur. **Vue** permet de monter ou descendre dans le plan de la caméra. Le choix s’applique aussi au clone pendant l’enregistrement d’une pose. En haut, **Créer** permet d’utiliser le doigt. Avec la souris, **Maj** force le plan de la caméra.
- **Moteur et Pose clé** animent les clones et les réglages du ciel. Le personnage suit la translation et la rotation de son support jusqu’au saut.
- **Relais et orbes** mémorisent le point de retour et le score pendant la partie. Le signal *Tous les orbes* peut ouvrir une porte.
- **Son** synthétise les effets en Web Audio et les spatialise par rapport à la caméra. Le son peut être coupé pendant le test et le jeu.
- **JSON v4** et **Annuler / Rétablir** conservent le graphe et les poses enregistrées. L’export exclut les changements temporaires du jeu.

Le [guide de la phase 4](./docs/roadmap-phases-4-5.md#utiliser-le-mode-logic) détaille le câblage, les réglages et l’enregistrement d’une pose.

### Phase 5 — Scans 3DGS, fichiers et galerie locale

Touchez le **nom du projet → Importer → Choisir ou déposer un fichier** ou déposez un PLY non compressé, un OBJ, un STL ou un SPLAT dans la vue. Avant de valider, faites tourner l’aperçu avec un doigt et pincez pour examiner un détail. **Recentrer** rétablit le cadrage. Le zoom de l’aperçu ne change pas la taille de l’objet.

- Pour les **maillages PLY, OBJ et STL**, l’éditeur répartit les points sur les faces selon leur aire. Il interpole les couleurs des sommets et suit le relief. Même un polygone à quatre sommets peut fournir une surface détaillée.
- Les **OBJ** peuvent contenir les couleurs des sommets et les normales. Les fichiers MTL et les textures externes ne sont pas chargés. Les **STL** reçoivent une couleur neutre que vous pouvez teinter dans l’éditeur.
- **Nuage PLY**. L’espacement local détermine la taille des points. Sans normales dans le fichier, l’éditeur estime l’orientation des surfaces suffisamment régulières.
- **PLY gaussien ou SPLAT**. La taille relative et l’orientation des gaussiennes sont conservées. Vous pouvez réduire le nombre de points, dans la limite des données du fichier.

Choisissez **Léger** (jusqu’à 50 000 points), **Équilibré** (jusqu’à 150 000), ou la résolution fine. Le maillage démarre en **Équilibré**. **Fin** propose 1 000 000 de points. Le champ **Points à importer** permet de dépasser ce repère. Pour un nuage ou des gaussiennes, **Original** conserve la résolution du fichier. L’estimation en Mo concerne les données brutes du scan uniquement.

**Importer** ajoute le scan dans **Objets** et sélectionne sa première copie. Une annulation retire l’import. Le JSON conserve les points convertis. Pour changer la résolution d’un ancien scan, réimportez son fichier source.

Dans **Galerie → Importer**, décochez **Adapter le scan à la scène** pour conserver les coordonnées d’origine au lieu d’ajuster le modèle à 2,4 m. Les collisions reposent sur une grille de 32³ cellules. Les détails fins et les surfaces transparentes peuvent être traversés.

La Galerie utilise IndexedDB. L’app possède son propre espace de stockage et chaque adresse web possède le sien. Le [guide de la phase 5](./docs/roadmap-phases-4-5.md#utiliser-les-fichiers) décrit les formats, les limites du rendu et les métadonnées de remix.

## Démarrage Rapide

Le projet a été testé avec Node.js 24.

```bash
npm ci
npm run dev
```

## Vérifier une modification

`npm run check` lance les tests Node, vérifie TypeScript en mode strict et construit la version de production. Pour une vérification ciblée, utilisez `npm test` ou `npm run typecheck`.

Les tests Playwright ouvrent la version compilée dans un profil temporaire et utilisent les commandes visibles du studio. Installez Chromium une fois, puis lancez la suite.

```bash
npx playwright install chromium
npm run test:browser
```

Si Chrome est déjà installé, `PLAYWRIGHT_CHANNEL=chrome npm run test:browser` permet de l’utiliser sous macOS ou Linux. Le serveur de test utilise le port 4174 et laisse le serveur de développement disponible.

Pour ouvrir directement une démo web, ajoutez son identifiant à l’adresse, par exemple `/?scene=jardin-des-orbes`. Une adresse sans identifiant ou avec un identifiant inconnu ouvre la Galerie. Après une modification des démos, `npm run gallery:previews` régénère les six vignettes avec Chromium et le moteur 3D du studio. Pour utiliser Chrome installé sur le Mac, lancez `PLAYWRIGHT_CHANNEL=chrome npm run gallery:previews`.

Pour l’app iPad, `npm run build:ipad` prépare les ressources locales de `ios/SplatShaper.xcodeproj`. La commande `npm run package:ipad` génère aussi un projet Xcode autonome dans `ios/build/`. Consultez le [guide d’installation](./docs/installation-ipad.md).

Pour le parcours tablette, installez WebKit avec `npx playwright install webkit` puis lancez `npm run test:tablet`. Les gestes multipointeurs pilotés par le protocole de Chrome restent dans `test:browser`. Le [protocole iPad](./docs/validation-ipad.md) décrit les scènes, la version HTTPS et les vérifications à faire avec un vrai Pencil.

Pour vérifier le coût des animations sur le Port et l’Horloge, lancez `IPAD_PORT=1 PLAYWRIGHT_CHANNEL=chrome npm run test:performance -- --project=2x --grep @port`. Le contrôle suit le nombre de points, les changements de pose et les transferts de texture. Les [mesures iPad](./docs/validation-ipad.md) sont distinctes des chiffres d’un navigateur sur Mac.

Pour détecter un point retiré à tort, lancez `npm run test:visibility` avec WebKit ou `PLAYWRIGHT_CHANNEL=chrome npm run test:visibility` avec Chrome. Le test compare les pixels avec et sans filtrage sur 36 vues de l’Horloge, du Port et d’une copie du Jardin avec un disque de sol. Dans le Port, il suit aussi un aller-retour complet du ballon et de l’avion en mode Jeu. À caméra fixe, l’ordre des points du décor et les pixels du bas du plateau doivent rester identiques.

Pour mesurer la fluidité sur une machine avec accélération graphique, lancez séparément `PLAYWRIGHT_CHANNEL=chrome npm run test:performance`. Le test utilise une fenêtre de 1 440 × 900 en densités 1× et 2×. Il mesure le premier coup de pinceau après ouverture, les ajouts à 495 000 splats et les gestes à 500 000 splats, dont le déplacement libre et aimanté de toute la sélection. Les résultats dépendent du GPU, du navigateur et des autres applications en cours.

Les essais prolongés s’exécutent séparément. `PLAYWRIGHT_CHANNEL=chrome npm run test:charges` répète trois fois quatre charges aux deux densités. `PLAYWRIGHT_CHANNEL=chrome npm run test:tenue` compare les gestes avant et après quinze minutes de jeu avec des imports et exports.

Le [guide de maintenance](./docs/architecture.md) indique où modifier un outil, ajouter une scène et faire évoluer le format des scans.

## Documentation & Feuille de Route
- [Formes et gestes du tutoriel](./docs/ecarts-tutoriel-nyima-arts.md)
- [Plan iPad et Apple Pencil](./docs/plan-ipad-apple-pencil.md) et [validation](./docs/validation-ipad.md)
- [Architecture et maintenance](./docs/architecture.md)
- [Catalogue des fonctionnalités originales de Dreams (PS4)](./docs/dreams-ps4-catalog.md)
- [Plan d'architecture global (Phases 1 à 5)](./docs/high-level-plan.md)
- [Spécifications techniques détaillées (Rendu hybride, Phases 1–3, Contrôles)](./docs/specifications-1-2-3.md)
- [Plan d'implémentation détaillé — Phases 4 (Gadgets, Fils & Audio) & 5 (Import/Export .ply/.splat)](./docs/roadmap-phases-4-5.md)
