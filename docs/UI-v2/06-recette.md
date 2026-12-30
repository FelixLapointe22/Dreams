[Retour au dossier](README.md) · [Intégration](05-integration.md) · [Commandes](07-correspondance.md)

# 06 · Plan de recette sur iPad

**Statut — à exécuter sur la future interface.** Les seuils ci-dessous sont des objectifs de conception. Le dossier ne vaut ni rapport de conformité ni résultat de mesure du moteur sur iPad.

## Conditions de comparaison

Préparer une copie de test du Jardin des orbes, un atelier vide, un projet avec plusieurs instances et un fichier volumineux proche de la capacité. Conserver des exemplaires JSON v3 et v4 compatibles, un PLY valide, un SPLAT valide et une copie tronquée. Employer des créations de test distinctes des projets personnels.

Pour chaque session noter la révision, l’appareil, la version du système et du navigateur, la taille utile en pixels CSS, l’orientation, le périphérique, l’état des aides et le nombre de splats. Contrôler d’abord les lots disponibles sur la base examinée. Un test dépendant d’une phase absente reste **à faire** sur la version complète.

| Configuration | Priorité d’observation |
| --- | --- |
| iPad de référence, Safari en paysage, Pencil et doigts | Taille, accès du pouce, précision, simultanéité et appui de la paume |
| Même appareil, sans Pencil, paysage et portrait | Découverte du mode Vue, pincement, pose, jeu et fichiers |
| iPad le moins puissant pris en charge, puis un modèle récent | Pression facultative, stabilité après une session longue, interruptions et mémoire |
| Fenêtre partagée et redimensionnable | Repli, clavier logiciel, perte de focus, rotation, reprise |
| VoiceOver, contrôle vocal, clavier seul, texte 200 %, mouvement réduit | Libellés, alternatives, ordre de lecture et absence d’impasse |
| Ordinateur avec souris, pavé tactile et clavier, puis manette | Parité des réglages et absence de régression des raccourcis |

Une fenêtre de navigateur redimensionnée vérifie la géométrie. La pression, la paume, les gestes système et la portée du pouce nécessitent une tablette physique.

## Critères visuels et accès

| ID | Action | Résultat attendu |
| --- | --- | --- |
| V01 | Ouvrir le jardin dans une fenêtre de 1 194 × 834, profil Pencil, réglages au repos. | Six groupes aux emplacements A à F. Écart maximal proposé de 6 pixels CSS sur l’ancrage et de 5 % sur la taille de chaque groupe de la cible web. Ensemble sous 8 %. |
| V02 | Passer en 1 024 × 768, 834 × 1 194, 768 × 1 024, 600 × 800, 480 × 744 et 320 × 568. | Aucune collision. Tous les modes accessibles, sans défilement horizontal de page. L’interface se replie selon l’espace. |
| V03 | Mesurer toutes les cibles, puis toucher les limites adjacentes d’Ajouter et Creuser. | Chaque cible de commande fait au moins 44 × 44 pixels CSS. Aucune superposition, une seule commande par contact. |
| V04 | Inverser la palette, tourner l’iPad, agrandir le texte et saisir un long nom accentué. | La main choisie reste respectée. Champs et sortie visibles. Le nom complet reste consultable. |
| V05 | Comparer Jour, Nuit, Crépuscule et une scène blanche avec mouvement réduit. | Texte et indicateurs lisibles, sélection distinguable sans couleur, animations d’interface réduites. |
| V06 | Parcourir l’atelier avec VoiceOver puis au clavier. Ouvrir et fermer une fiche et les fichiers. | Rôle, nom, valeur, sélection et indisponibilité annoncés. Aucun focus derrière une modale. Retour à l’appelant. |
| V07 | Activer les six modes, toucher le mode actif, puis essayer l’appui long et le bouton Fermer. | Ordre stable, une seule fiche ouverte, aucun outil déclenché au relâchement d’un appui long. |
| V08 | Changer de couleur, puis de forme en visant des bords de la fiche. Fermer en touchant la pelouse. | Sélections conservées, aucun trait sous la fiche ou lors du toucher de fermeture. |

Comparer la capture et [l’image fournie](assets/atelier-ipad.png) au même ratio et avec le même outil. Contrôler les rectangles de [la fiche de composition](01-atelier.md), le plein écran du canevas, les silhouettes d’icônes, la couleur active, les marges et la hiérarchie. Comparer le décor par ses repères et son cadrage. Une différence de feuillage animé ne signale pas un défaut d’interface.

## Gestes et historique

| ID | Action | Résultat attendu |
| --- | --- | --- |
| G01 | Faire 20 pincements sur la pelouse, avec des délais de 0, 50, 120 et 250 ms entre les deux premiers contacts. | Zéro dépôt. Comparer le contenu avant et après et la disponibilité des deux flèches. |
| G02 | Créer deux traits, annuler le second, commencer un trait au doigt puis introduire le deuxième doigt. Rétablir. | La caméra bouge, le trait provisoire disparaît, le second trait original revient. |
| G03 | Tracer au Pencil, poser la paume avant et pendant le trait, ajuster la taille du pouce sur le rail. | Caméra stable, variation de rayon sur les prochains points, une seule annulation pour le trait. |
| G04 | Refaire un trait sans pression exploitable et sans survol, puis forcer le rayon constant. | Rayon maîtrisable, jamais nul par défaut. Un survol seul ne laisse aucune trace. |
| G05 | Tracer au doigt puis interrompre par perte de capture, changement d’application ou rotation. Répéter avec un lever normal suivi de la perte de capture. À la souris, tracer rapidement en mode continu, perdre la capture et relâcher sur la barre des modes. | Un geste tactile interrompu est abandonné. Une fin normale est comptée exactement une fois. Le trait à la souris reste visible et s’annule en une fois, sans changer de mode. |
| G06 | Alterner Créer / Vue, orbiter, utiliser la navigation à un doigt et les boutons de caméra. | Pas de marque pendant la navigation. Recentrer restaure le cadrage sans action d’historique. |
| G07 | Déplacer la poignée hors du rail, près de Creuser. Entrer 0,46 puis 0.46. Ajuster au clavier jusqu’aux bornes. | Aucun changement d’opération. Valeur cohérente avec l’empreinte et bornes communes de 0,01 à 2,20. |
| G08 | Poser un tampon au doigt, lever, recadrer, changer sa taille puis annuler. Recommencer et valider. | Aperçu ancré. Première tentative sans effet durable, seconde validée une fois. |
| G09 | Faire 41 changements de contenu puis remonter l’historique de 40. Modifier ensuite la caméra puis la scène. | Limite respectée. Seul le nouveau changement de contenu efface les rétablissements. |

## Création et simulation

| ID | Action | Résultat attendu |
| --- | --- | --- |
| O01 | Passer par les cinq formes, une fusion faible puis forte, alterner le creux et l’ajout. | L’empreinte suit la forme. Une touche immobile ne se multiplie pas. Annuler un creux restitue la matière. |
| O02 | Tester Miroir, Rosace à 3 puis 12, Surface, Grille, éclairage de travail et précision. | Les aides restent hors export. L’aperçu prédit la répétition. Une seule annulation par geste ou changement de précision. |
| O03 | Peindre en surface puis dans l’air, régler étirement et opacité. Remplir le mélangeur et le réinitialiser. | Rubans distincts et stables après rotation, sept gouttes au maximum, retour au pigment courant. |
| O04 | Isoler tour à tour Teinte, Matière et Texture puis désactiver les trois. Essayer sur un clone. | Seuls les canaux choisis et compatibles changent. Aucun historique vide. Cibles incompatibles expliquées. |
| O05 | Essayer les cinq effets, Immobile, le cycle des couleurs et la pause. | Pause réversible. Réinitialiser l’effet complet remet aussi le cycle à zéro. |
| O06 | Poser une dalle, une série de quatre courbée puis sélectionner, déplacer en hauteur, tourner, teinter et supprimer un objet. | Nombre exact, une annulation par série ou réglage finalisé. Choix possible par liste. Supprimer puis annuler rétablit les références. |
| O07 | Créer une Zone, une Horloge, un Relais, un Orbe, un Moteur, une Pose clé et un Son. | Sept fiches utilisables au doigt. Paramètres lisibles, écoute explicite, test possible sans son. |
| O08 | Relier deux boîtiers par la vue puis par la liste. Tenter doublon, retour et même niveau. Couper et rétablir le fil. | Les deux chemins proposent les mêmes cibles. Refus motivés et aucune liaison fantôme. |
| O09 | Enregistrer une pose d’objet et de ciel, annuler puis valider une nouvelle pose. Tester le signal. | La pose de repos reste disponible. Seules les différences validées persistent. |
| O10 | Déplacer la sonde tactile sur une zone, surveiller les signaux, suspendre et arrêter le test. | Aucun survol requis. Le graphe et les poses de repos restent inchangés après l’arrêt. |
| O11 | Associer Horloge et Moteur à une dalle. Passer du test au jeu et monter dessus. | Nouvelle partie propre, plateforme mobile et retour aux positions d’édition. |
| O12 | Ajuster le ciel et changer d’ambiance. Annuler et rétablir après un calcul de précision. | Ciel et précision concordent avec le projet restauré, sans appliquer d’ancien résultat. |

## Fichiers et capacité

| ID | Action | Résultat attendu |
| --- | --- | --- |
| F01 | Enregistrer une scène, la rouvrir, la remixer puis supprimer la copie après confirmation. | Vignette sans interface, nouvelle identité du remix, origine préservée et scène en mémoire conservée. |
| F02 | Charger un JSON compatible de chaque version, un JSON invalide puis une entrée en conflit avec une copie locale. | Validation avant remplacement, issue de conservation explicite, aucun écrasement silencieux. |
| F03 | Importer PLY et SPLAT depuis le sélecteur puis un fichier tronqué. Annuler le dernier succès. | Sélection de la première instance, catalogue cohérent, erreur locale sans mutation. |
| F04 | Tester un scan trop grand avec réduction activée puis refusée et une série proche de la limite. | Quantité finale explicite, choix conservé et pas de dépassement de la capacité fournie par le moteur. |
| F05 | Exporter JSON, PLY et SPLAT pendant un test, avec lumière puis sans. | Projet au repos, captures dans la pose du test, sans personnage ni guides. Lecture de contrôle dans un outil compatible. |
| F06 | Ouvrir une autre scène avec modifications non enregistrées. Essayer Annuler, erreur de stockage et sauvegarde réussie. | La scène courante reste modifiable après chaque échec. Le succès autorise le changement. |
| F07 | Exporter ou enregistrer juste après une longue sculpture puis annuler pendant un calcul distinct. | Vignette et géométrie complètes. Aucun retour de matière obsolète. |
| F08 | Refuser le stockage local, vider une galerie de test et ouvrir une autre origine de test. | L’aide indique la portée locale. L’export de secours du document en mémoire reste accessible. |
| F09 | Importer un PLY carré à quatre sommets, tourner la vue d’un demi-tour et choisir 3 781 points. Exporter puis rouvrir le JSON. | Le carré est couvert des deux côtés. Le nombre de points, les couleurs et la pose sont conservés. |
| F10 | Passer rapidement de Léger à Maximum puis saisir une résolution. Annuler pendant le calcul. Recommencer sur un nuage sans faces. | Seul le dernier choix peut être validé. Aucun ajout après annulation. Le nuage reste limité au nombre de points du fichier. |

## Jeu et bureau

| ID | Action | Résultat attendu |
| --- | --- | --- |
| J01 | Marcher, tourner la caméra et sauter simultanément. Courir et faire un double saut. | Contacts indépendants. Lever un doigt ne bloque pas les autres. |
| J02 | Dans le jardin, collecter deux orbes, passer le relais, revenir et quitter avec Éditer. | Progression de la partie, passage ouvert, retour au relais, puis restitution de la scène, de la vue et du mode d’origine. |
| J03 | Quitter l’application en marchant, la reprendre, couper le son et quitter le jeu en tenant encore un doigt. | Reprise volontaire, aucune marche persistante, aucun trait de retour. |
| J04 | Utiliser une manette, la débrancher puis continuer au doigt. Refaire avec clavier et souris. | Toutes les actions essentielles restent disponibles. La caméra d’édition est restaurée. |
| J05 | Naviguer au clavier, saisir des chiffres dans le nom du projet, essayer les raccourcis et l’option Tab. | La saisie ne choisit aucun outil. Les champs et dialogues gardent la priorité sur les raccourcis. |

## Essai de prise en main

Prévoir un premier groupe de cinq personnes aux expériences variées, comprenant une personne gauchère et une personne qui crée sans Pencil. Ces essais servent à orienter la prochaine itération.

1. « Construisez un petit rocher, creusez-le, puis montrez-moi l’autre côté. »
2. « Rendez-le plus brillant sans en changer la couleur. »
3. « Placez quatre dalles entre deux îles et essayez le trajet. »
4. « Ajustez votre projet et gardez une copie de la première version. »

Observer sans montrer les gestes. Compter le délai avant la première modification voulue, les changements de caméra qui laissent une trace, les erreurs de cible, les déplacements de la main et les endroits où l’aide est demandée. Noter séparément avec et sans Pencil. À partir de deux échecs sur la même étape, revoir cette étape avant une deuxième série. Objectif initial de quatre personnes sur cinq autonomes par tâche et aucun changement de contenu involontaire pendant les essais de navigation contrôlés.

## Mesurer et décider

- **Fluidité.** Comparer l’interface actuelle et la V2 sur la même révision du moteur, la même scène et le même appareil. Après 10 s de chauffe, mesurer trois séquences de 30 s pour l’orbite, le tracé et le jeu. Relever la médiane et le 95e centile du temps entre images. Viser 60 images/s sur le jardin et un 95e centile inférieur à 33 ms. Examiner toute régression supérieure à 10 % à charge égale.
- **Réactivité.** Mesurer du premier événement de pointe à l’image contenant l’aperçu. Objectif logiciel au 95e centile de 50 ms ou moins. Distinguer cette mesure de la latence physique de l’écran. Isoler le délai volontaire de reconnaissance du doigt.
- **Endurance.** Alterner modelage, annulation, jeu et retour pendant 15 min, dont dix allers-retours. Surveiller les pertes de rendu, les chargements tardifs, les écouteurs dupliqués et la croissance persistante de mémoire après stabilisation.
- **Livraison.** Bloquer en cas de perte de contenu, dépôt parasite reproductible, commande essentielle inaccessible, changement de mode irréversible ou jeu impossible au doigt. Documenter les écarts visuels mineurs avec capture et justification. Une fonction sans matériel de vérification garde le statut « non vérifiée ».

### Fiche d’exécution à dupliquer

| Révision et appareil | Cas | Résultat observé | Statut | Preuve ou suivi |
| --- | --- | --- | --- | --- |
| À renseigner avec la taille utile et l’entrée | Identifiant du tableau | Décrire l’écart ou la mesure | À faire / réussi / échoué / non applicable | Capture, trace ou référence du correctif |
