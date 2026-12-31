# Tester SplatShaper sur iPad

**Version d’essai 0.1.14** · [Utiliser l’éditeur](../README.md#créer-sur-ipad) · [Critères des étapes 6A à 6H](./plan-ipad-apple-pencil.md)

Le profil **Tablette** se choisit dans **Réglages rapides → Tous les réglages → Profil de cet appareil**. Dans Safari, **Classique** reste sélectionné par défaut. [L’app installée avec Xcode](./installation-ipad.md) démarre en profil **Tablette**. Pour comparer les deux environnements, utilisez le même projet JSON et conservez les mesures séparément. Les mesures de fluidité, de pression et de rejet de la paume demandent un iPad et un Pencil physiques.

<a id="foret-014"></a>
### Version 0.1.14 · La forêt des veilleuses

La [promenade](foret-des-veilleuses/README.md) est accessible depuis **Galerie → Démos** dans l’app hors ligne. La scène utilise 569 121 points, six lampes, quatre volumes de brume et des reflets sur l’eau. Le fichier JSON v5 garde les modèles liés, les plans, les touches de peinture et le circuit d’envol.

#### Cadence en jeu

Le pantin se tient sous le premier chapeau, sur la rive entre les deux ponts puis sur le disque face au lotus. La caméra balaie un angle de ±16° en 150 images à chaque arrêt. Le jeu reste actif avec les trois orbes et la lampe du papillon au dernier arrêt. Le son est coupé. Les mesures commencent après 60 images de préparation et 28 images de stabilisation par lieu, portées à 84 pour l’envol. Les trois passages se font dans le même ordre.

Chaque case donne la médiane des trois cadences en images/s, puis la médiane des trois P95 de durée d’image en millisecondes. Les durées sont les intervalles entre deux fins de rendu signalées par le studio. Les lectures de pixels et les captures sont hors mesure.

| Environnement | Porche | Rive | Étang |
| --- | ---: | ---: | ---: |
| iPad Pro 11 pouces M5, iPadOS 27.4, app instrumentée | 27,92 · 37 | 33,27 · 32 | 36,76 · 28 |
| Mac M1 Max, WebKit 26.5 | 57,96 · 20 | 59,98 · 18 | 61,86 · 32 |
| Mac M1 Max, Chrome 159 | 56,13 · 19,5 | 59,89 · 17,7 | 59,95 · 17,6 |

- **iPad physique.** Mesure avec l’interface complète dans une copie de test du build 16 en configuration Release. La vue WebKit utilisait un stockage temporaire. Les dimensions relevées étaient de 1 408 × 970 points à 2×, avec un tampon de 1 855 × 1 278 pixels et des effets en 1 746 × 1 203. Le tri prend 2, 2 et 1 ms en médiane. Aucune erreur ni perte WebGL sur les neuf passages. Cette première série précède le recul du talus ouest et la correction des obstacles peints.
- **Mac.** Exécuter séparément `npm run test:forest` et `PLAYWRIGHT_CHANNEL=chrome npm run test:forest`. La page de mesure instancie le contrôleur du jeu à 1 180 × 820 points à 2×. Le tampon fait 1 847 × 1 283 pixels et les effets 1 739 × 1 208. Ces valeurs couvrent les ajustements de la caméra. Les dimensions et les charges des deux environnements diffèrent.

#### Visibilité et remixes

- Après les mesures, le test balaie 32 orientations à chacun des 13 arrêts avec un tampon de 580 × 400 et un champ vertical de 46°. Il sonde la profondeur devant la tête, le torse et les jambes. Dans chaque navigateur, les 416 vues donnent 1 213 sondes exploitables. Aucun obstacle ne passe à plus de 22 cm en avant de l’axe du pantin sur ces sondes. Les pieds peuvent sortir du cadre quand la paroi de la souche impose un gros plan.
- `npm run test:visibility` compare 36 vues de la forêt avec et sans filtrage, dont ses douze plans. Dans chaque navigateur, le test GPU confirme qu’aucune des 11 729 090 touches écartées ne produit de fragment. Un second contrôle vérifie que le tri conserve l’ordre des autres touches. Sur plus de 73 millions de pixels, 21 diffèrent dans Chrome et 20 dans WebKit, d’au plus 2 niveaux sur 255 par canal. Les trois scènes témoins restent identiques au pixel près.
- `npm run test:quality` vérifie qu’un mur cache encore l’orbe après étalonnage et que le relief peint projette la même ombre quand il reçoit les reflets. Le test tactile de la forêt contrôle aussi la recherche sans accents, les douze plans en portrait, la collecte et le retour en édition, puis la retouche d’un modèle lié sur les trois chapeaux. Le circuit et les groupes sont conservés après annulation, rétablissement et réimport.
- Les 255 tests de `npm run check`, les 162 tests de navigateur sur Chrome et les 135 tests sur WebKit ont réussi avec les sources du build 17.
- Sur le simulateur iPad Pro 11 pouces sous iPadOS 27.3, la Galerie affiche les deux vignettes hors ligne après une installation vierge du build 16 et après mise à jour vers le build 17.

**À essayer à la main sur l’iPad**

- [ ] Marcher jusqu’à l’étang en coupant le son, repartir par les deux troncs, traverser la souche et revenir avec les trois orbes. Faire un tour de caméra sur la rive et devant le grand lotus.
- [ ] Dans un remix, peindre au Pencil sur les trois chapeaux liés, annuler et rétablir avec l’autre main sur la palette. Exporter dans Fichiers puis réimporter. Vérifier le score et les lumières au retour du jeu.
- [ ] Refaire les trajets en portrait, après mise en veille et avec une manette. Contrôler la reprise de l’audio, la température et la tenue sur quinze minutes.

### Qualité visuelle · vérification sur appareil

Le [bilan des 18 fiches](improve-visual-quality/implementation.md) donne les mesures sur Mac et la commande pour générer un projet autonome de démonstration.

- [ ] Ouvrir le paquet hors ligne puis importer **La porte du couchant**. Passer de **Vue de la rive** à **Lotus** en portrait et en paysage. Vérifier la vignette et le retour de jeu.
- [ ] Retoucher la dalle au Pencil en réglant le rayon au pouce. Interrompre un second tracé au doigt, gommer sur un seul canal puis annuler. Vérifier les autres copies après réouverture.
- [ ] Tester les brumes, la mise au point et la comparaison des ambiances. Contrôler les messages de réduction de résolution et de calcul du rebond. Comparer la fluidité avec le témoin au repos et en orbite.
- [ ] Reprendre après mise en arrière-plan. Vérifier l’export et la récupération du fichier sur un stockage vierge. Répéter dans Safari et dans l’app selon la [recette](improve-visual-quality/recette.md).

<a id="curseurs-013"></a>
### Version 0.1.13 (build 15) · Rayon et pression

La [story 08](./UI-v2/08-curseurs-verticaux.md) concerne la palette de **Modeler**. Les essais sur Mac couvrent le profil Tablette à 1 194 × 834, le portrait, le repli en fenêtre courte, la palette de chaque côté et les gestes interrompus. La version embarquée a aussi été chargée hors ligne dans une vue WebKit isolée.

À confirmer sur l’iPad après installation

- [ ] Dans un atelier vide, régler le maximum à **80 %**. Appuyer progressivement avec le Pencil sur le disque. Le chiffre sous la pointe de stylet suit la pression, puis revient à **80 %**. La poignée reste sur le plafond.
- [ ] Garder le Pencil sur le disque et ajuster le rayon avec le pouce. Relâcher le pouce, puis le Pencil. Un seul **Annuler** doit retirer le trait entier. En inversant la palette, vérifier que les bulles restent lisibles côté scène.
- [ ] Avec VoiceOver, parcourir les deux curseurs et leurs boutons. Vérifier le nom et la valeur, ajuster chaque curseur, puis ouvrir la fiche correspondante et revenir à la palette.

### Version 0.1.12 (build 14) · La pyramide du Soleil

La Galerie propose une seule démo. L’atelier vide reste accessible par **Nouveau projet**. La pyramide réunit 51 modèles de scène, un disque de sol, 426 objets placés, 98 groupes et cinq lumières locales. Le compteur indique **665 280 points** sans alerte de densité.

Sur Mac, Chrome et WebKit ont vérifié l’aller-retour avec le manche à l’écran, la hiérarchie du masque et la réouverture après enregistrement. Sur 36 vues de la pyramide par moteur, les images avec et sans filtrage des points étaient identiques.

Les copies JSON des sept anciennes démos ont été rouvertes et réexportées à l’identique. Dans une vue WebKit avec un stockage de test, une copie du Port sauvegardée en 0.1.11 s’est rouverte sous la 0.1.12 avec ses quatre scans et son million de points.

L’installation et le lancement ont été vérifiés sur l’iPad Pro 11 pouces M5. Les contrôles tactiles et les mesures de cadence sur l’appareil restent à faire.

- [ ] Depuis la Galerie, ouvrir la démo en paysage puis en portrait. Vérifier le cadrage et l’ouverture d’un nouveau projet.
- [ ] Dans **Objets → Liste**, ouvrir **Pyramide → Salle du pharaon → Sarcophage → Masque funéraire**. Masquer le décor et cadrer le masque. Remonter à la racine sans modifier l’historique.
- [ ] Dans **Jouer**, entrer à pied, faire pivoter la caméra dans la galerie et ressortir. Recommencer en courant. Vérifier que la porte laisse le passage, que la salle s’assombrit et que le soleil retrouve son intensité à la sortie.
- [ ] Modifier une copie du projet, la sauvegarder et l’ouvrir après redémarrage. Comparer le nombre de points, les liens, les groupes et les lumières au JSON exporté.

Les mesures des versions précédentes ci-dessous utilisent les démos de l’époque, retirées de la Galerie en 0.1.12.

### Version 0.1.11 (build 13) · Manette simulée sur Mac

Dans WebKit et Chrome, les tests ouvrent **Jardin des orbes** depuis la Galerie et observent la matrice de vue transmise à WebGL. Ils vérifient l’orbite, le vol libre, les deux profils, la pause, la reprise et le retour au cadrage initial. Un stick incliné à la fermeture de la Galerie ou pendant un trait ne doit pas déplacer la vue. Le JSON exporté avant et après la navigation doit être identique.

Dans une vue WebKit isolée chargée avec les ressources locales de l’app, le Port a conservé 1 000 000 de points après enregistrement et réouverture. Le jeu a lu la manette une fois par image sur 24 images consécutives. Les lectures ont cessé à la perte du focus. La partie est restée en pause au retour. Les [essais avec une manette physique](#essayer-une-manette) restent à faire.

### Version 0.1.10 (build 12) sur iPad Pro 11 pouces M5

Dans **Galerie → Le port des nuages · 1 M → Jouer**, laissez le pantin au point de départ. Après trois secondes, observez pendant douze secondes le liseré doré du plateau et le cercle qui entoure l’étoile. Le ballon et l’avion doivent faire un aller-retour pendant que les points du décor restent stables. Tournez ensuite la caméra, sautez et revenez à l’éditeur. Le projet doit toujours compter 1 000 000 de points.

#### Stabilité à caméra fixe

Sur l’iPad sous iPadOS 27.4, deux copies instrumentées, l’une avec le moteur de la 0.1.9 et l’autre avec le correctif, comparent 48 images à la première vue, à raison d’une image tous les 15 pas de simulation à 60 Hz. La position de la caméra et la définition de 1 399 × 964 pixels restent identiques. La lumière, le pantin et les deux aéronefs restent actifs. Les quatre fichiers du Port sont inchangés.

| Zone observée | Pixels suivis | Pixels variables en 0.1.9 | Pixels variables en 0.1.10 |
|---|---:|---:|---:|
| Bordure avant | 110 774 | 34 772 | 0 |
| Bordure gauche | 47 925 | 7 914 | 0 |
| Avant de l’anneau autour de l’étoile | 88 077 | 16 961 | 0 |
| Quart inférieur de l’image | 337 159 | 58 275 | 0 |
| Zone de la nacelle en mouvement | 98 919 | 72 713 | 72 713 |

Chaque pixel dont un canal RVB varie d’au moins un niveau sur 255 compte une seule fois par zone. Les zones se chevauchent. Dans le quart inférieur, 8 776 pixels variaient de plus de 12 niveaux, jusqu’à 181. L’ordre relatif des 543 804 indices fixes suivis sur l’iPad changeait dans 46 des 48 comparaisons. Il reste identique dans les 48 comparaisons en 0.1.10.

**Contre-vérification sur les 720 images.** Après l’ajout du cache des zones intactes en édition, une copie instrumentée du moteur final lit chaque image du cycle sur le M5. Le ballon et l’avion changent tous les deux de pose 720 fois. Les 565 952 points fixes visibles conservent le même ordre sur les 720 comparaisons. Les deux bordures, l’anneau de l’étoile, le quart inférieur de l’image et une zone fixe du phare de 40 368 pixels restent identiques. Ce contrôle avance la simulation à pas fixe. Les lectures de pixels ralentissent son exécution.

Sur Mac, `npm run test:visibility` et `PLAYWRIGHT_CHANNEL=chrome npm run test:visibility` vérifient aussi les deux matrices animées, l’ordre du décor et les 337 159 pixels du quart inférieur. WebKit et Chrome donnent chacun zéro différence sur ces 48 comparaisons, ainsi que sur les 108 vues avec et sans filtrage du dessin principal. Le même test appliqué au moteur 0.1.9 détecte un changement d’ordre dès la première image comparée.

#### Coût pendant le jeu

La mesure de cadence est séparée de la lecture des pixels. Chaque version enchaîne l’Horloge, le Port, le Jardin et le Port sur l’iPad, avec les mêmes phases que le protocole Galerie de la 0.1.9. Les deux passages du Port couvrent la vue fixe, un tour de caméra, les sauts et la vue large après préparation.

| Mesure sur le Port | 0.1.9 | Premier essai du correctif | 0.1.10 finale |
|---|---:|---:|---:|
| Temps CPU moyen du tri en vue fixe | 2,55 ms | 0,95 ms | 1,21 ms |
| Cadence de chaque parcours | 49,5 · 53,7 ips | 52,7 · 52,3 ips | 60,0 · 52,7 ips |
| Cadence pondérée par la durée des deux parcours | 51,6 ips | 52,5 ips | 56,4 ips |
| Plus grand intervalle après préparation | 32 ms | 25 ms | 26 ms |

L’état thermique indiqué par iPadOS diffère entre la mesure de référence et les deux sessions avec le correctif. Ces passages courts indiquent le coût observé dans ces conditions. La cadence en jeu prolongé peut varier. Le retour à l’éditeur rétablit toutes les instances et le repère de départ après chaque parcours. Aucune erreur WebGL n’a été relevée. La version à installer ne contient ni l’instrumentation ni les lectures de pixels.

### Version 0.1.9 (build 11) sur iPad Pro 11 pouces M5

Le parcours traverse les sept démos de la Galerie et revient plusieurs fois sur les deux scènes d’un million de points. Les quatre fichiers du Port sont identiques octet par octet dans les deux apps. La Galerie, les modèles, les trajectoires et les réglages de qualité sont inchangés.

| Scène | Points | 0.1.8 · ips | 0.1.9 · ips | p95 maximal en 0.1.9 |
|---|---:|---:|---:|---:|
| L’Horloge des marées | 1 000 000 | 43,7 · 39,4 · 40,1 | 60,0 · 59,9 · 60,0 | 22 ms |
| Sanctuaire des vents | 102 433 | 60,0 | 60,0 | 22 ms |
| Archipel céleste | 51 050 | 60,0 | 60,0 | 21 ms |
| La cascade | 62 691 | 57,5 | 60,0 | 17 ms |
| Temple lunaire | 52 871 | 58,3 | 60,0 | 21 ms |
| Jardin des orbes | 68 289 | 59,5 | 60,0 | 18 ms |
| Le port des nuages | 1 000 000 | 50,4 · 48,7 | 53,0 · 53,0 | 24 ms |
| Perles | 492 318 | 50,0 | 59,8 | 18 ms |
| Jardin à 500 000 | 500 000 | 60,0 | 60,0 | 18 ms |
| Jardin aux six lumières | 500 000 | 49,5 | 59,2 | 21 ms |

Les moyennes suivent l’ordre des passages. Le p95 maximal est le plus élevé des 95ᵉ centiles mesurés par phase. En 0.1.9, le plus long des 8 691 intervalles sur les treize parcours comparables atteint **29 ms** après préparation. Pendant la préparation, un intervalle atteint **76 ms** dans Perles. Les moyennes excluent le lancement et la préparation de chaque scène.

Sur les trois passages de l’Horloge, la moyenne pondérée passe de **41,1 à 60,0 ips**. Ses 18 objets animés utilisent chacun une matrice. Sur la première vue fixe, les envois de texels flottants passent de 1,667 Mo par image à zéro à la précision de la mesure. Le nombre moyen de points soumis au dessin principal passe de 1 000 000 à 734 920. Le million reste dans le projet.

Le Port atteint **53,0 ips** sur deux passages, contre 49,5 ips lors du même parcours en 0.1.8. L’essai isolé du build 10 détaillé plus bas avait atteint 60 ips. Les conditions de ces essais diffèrent. Ces passages courts ne permettent pas de garantir une cadence en jeu prolongé.

**Contrôle à définition fixe.** Deux sessions supplémentaires imposent 1 995 × 1 374 pixels à chaque image, avec le même parcours et le même ordre pour chaque version. Le Jardin aux six lumières passe de 55,1 et 46,4 ips à 57,1 et 58,0 ips, soit **50,8 à 57,6 ips** en moyenne pondérée. Entre ces deux passages, le Jardin sans lumières supplémentaires passe de 57,2 à 60,0 ips. Le réglage à taille fixe appartient au banc de test. L’app distribuée conserve la définition adaptative.

#### Ce que masque le disque

La scène *Perles et disque* reprend la sculpture de 492 318 points et le sol de l’Atelier vide. Deux passages conservent le même sol opaque et le même test de profondeur. Le premier désactive uniquement le filtrage des blocs derrière le disque. À 1 979 × 1 363 pixels, les deux passages atteignent **60,0 ips**. Sur la vue de départ, la moyenne baisse de 267 847 à 174 879 points soumis par image.

Sur 24 positions de caméra au-dessus et en dessous du sol (1 979 × 1 363 pixels), le rendu complet soumet 11 815 632 instances cumulées. Après le rejet hors champ et de dos, il en reste 7 298 190. Le disque en retire encore **3 085 180**, soit 42,3 % de celles qui restaient et jusqu’à 168 872 en une vue. Le rendu final en soumet 4 213 010. La comparaison des quatre canaux RGBA ne relève **aucun pixel différent** sur ces vues. Le test mesure la baisse du nombre de points envoyés au GPU. Il ne mesure ni la consommation électrique ni la durée d’exécution du GPU.

Un essai avec une forme opaque à l’intérieur d’une sculpture a modifié les couleurs visibles dans l’Horloge. Cette variante a été écartée. Les touches du pinceau ont des bords et une opacité qui laissent entrevoir les couches suivantes. Seul le disque opaque sert de masque géométrique. Le pantin écrit toujours sa profondeur.

Sur Mac, `npm run test:visibility` compare 36 vues de l’Horloge, du Port puis d’une copie du Jardin traversée par un disque. Les 108 comparaisons sous WebKit et les 108 sous Chrome donnent chacune zéro pixel différent. Ces comparaisons isolent le filtrage à éclairage égal. En jeu, le moteur interpole aussi certains reflets sur les petites touches rondes. Cette approximation distincte a produit un écart moyen inférieur à 0,18 sur 255 par canal sur chacune des quatre séries de huit vues WebKit. Le plus grand écart ponctuel atteint 27 sur 255. Les gros plans et les reflets métalliques francs gardent le calcul par pixel.

#### Protocole

Sous iPadOS 27.4, une copie instrumentée de chaque moteur mesure les intervalles entre fins de rendu dans WebKit, en paysage à 1 408 × 970 points logiques. La cadence est estimée en divisant le total d’images par la durée des phases, déduite des cadences arrondies au dixième. Les durées ne mesurent pas le délai de présentation de la dalle.

- **Galerie.** Après 1,9 s de préparation, le pantin reste immobile 2,2 s, la caméra fait un tour en 4,2 s, les sauts durent 3 s puis la vue large 2,3 s. L’Horloge ouvre la session. Suivent les cinq petites démos dans l’ordre du tableau puis le Port, l’Horloge, le Port et l’Horloge. Les deux grandes scènes utilisent 1 399 × 964 pixels et les cinq autres 2 816 × 1 940.
- **Autres projets.** Après 1,7 s de préparation, les mêmes phases durent 2,3 s, 3,58 s, 2,4 s et 1,84 s. Perles est une sculpture dense. Le Jardin de 500 000 points utilise des copies liées. Sa variante ajoute trois sources ponctuelles, trois projecteurs et les ombres du soleil. La référence 0.1.8 provient d’une session séparée entre deux passages de l’Horloge. La 0.1.9 enchaîne ces projets après les démos. La définition reste à 1 995 × 1 374 pixels pour Perles. Pour les deux Jardins de 500 000 points, la définition automatique passe de 1 995 × 1 374 à 1 979 × 1 363 pixels. Le contrôle à taille fixe ci-dessus isole cet effet.

Les essais interrompus par une mise en arrière-plan ou par le délai du banc ont été exclus. La série complète de 15 passages s’est terminée sans erreur WebGL. Après chaque passage, le retour à l’éditeur rétablit le dessin complet. Le banc utilise un stockage temporaire et ne fait pas partie de l’app distribuée.

### Version 0.1.8 (build 10) sur iPad Pro 11 pouces M5

Dans **Galerie → Le port des nuages · 1 M → Jouer**, les quatre fichiers du Port et le scénario de jeu sont identiques à ceux de la 0.1.7. Les deux aéronefs se déplacent pendant chaque mesure, y compris lorsque le pantin reste immobile. Les deux versions utilisent la même définition de rendu de 1 399 × 964 pixels dans la vue WebKit en paysage sous iPadOS 27.4.

| Séquence | 0.1.7 · ips | 0.1.8 · ips | 0.1.7 · p95 | 0.1.8 · p95 |
|---|---:|---:|---:|---:|
| Pantin immobile, vue de départ | 18,8 | 60,0 | 57 ms | 20 ms |
| Tour complet de caméra | 20,1 | 60,0 | 53 ms | 20 à 21 ms |
| Sauts et rotation de la caméra | 20,5 | 60,0 | 53 ms | 20 ms |
| Vue d’ensemble | 27,7 | 60,0 | 40 ms | 19 à 20 ms |

**Protocole.** Une copie instrumentée de chaque version ouvre la démo sur l’iPad physique et attend 2,2 s en jeu. Chaque passage enchaîne 4,5 s à l’arrêt, 6,5 s de rotation, 4,9 s de sauts espacés de 1,15 s puis 4,3 s en vue large. Les ips sont calculées sur les intervalles entre les fins de rendu. Le p95 est la durée sous laquelle tombent 95 % des intervalles. Ces mesures ne couvrent ni le chargement ni le délai d’affichage de la dalle.

Le tableau compare un passage en 0.1.7 (build 8) aux trois passages consécutifs de la 0.1.8 (build 10). La distance de caméra reste à 4,6 m puis à 9 m en vue large. Les légers écarts de position après les sauts viennent des contacts avec le dirigeable. Chaque séquence a atteint 60,0 ips en moyenne au dixième près, sur chacun des trois passages. La mesure s’est terminée sans erreur WebGL. Une minute d’essai ne suffit pas à garantir une cadence minimale en partie prolongée ou lorsque l’appareil chauffe.

**Moyenne sur le parcours.** En divisant le nombre total d’images par la somme des durées des séquences retenues, on obtient environ **21,5 ips en 0.1.7** et **60,0 ips en 0.1.8**. Les durées sont reconstituées à partir des cadences arrondies au dixième. Parmi les 437 intervalles de référence, 323 dépassent 39 ms. Le plus long des 3 640 intervalles retenus en 0.1.8 est de 22 ms. Pendant les 2,2 secondes de démarrage exclues des deux séries, on relève un intervalle de 61 ms dans la version finale.

Le build 9 intermédiaire donnait environ 53,3 ips sur deux parcours comparables. Un changement de zoom a fait écarter le premier parcours et le banc a dépassé son délai de fermeture après la dernière mesure. Le build 10 sépare la préparation des plages et le [tri de profondeur](../src/splats/depthSorter.ts) pour éviter une pause au premier mouvement. Les variations de charge entre essais empêchent d’attribuer à cette seule modification l’écart de cadence entre les deux builds.

**Transferts.** À l’arrêt, les poses du dirigeable et du biplan provoquaient en moyenne 35,054 Mo d’envois de texture par image. Les deux matrices de mouvement suffisent désormais à animer leurs 398 000 points. Les transferts de cette texture tombent à 0 Mo par image à la précision de la mesure. Le tri, l’envoi des indices visibles et les effets temporaires du pantin ont toujours un coût. En vue large, la passe principale du build 10 soumet en moyenne 997 645 points au rendu. Les points entièrement hors champ restent disponibles dans la scène.

Le Port a quitté la Galerie en 0.1.12. La scène et son test restent consultables dans la révision `b32de3c`, sous `src/catalog/scenes/cloudPort.ts` et `tests/performance/port.spec.mjs`. Pour contrôler le rendu sur Mac dans cette révision, lancez `IPAD_PORT=1 PLAYWRIGHT_CHANNEL=chrome npm run test:performance -- --project=2x --grep @port`. Le test du Port utilise les commandes de l’interface pour tourner, sauter deux fois et prendre du recul. Il contrôle les deux poses, la quantité de données transférées par image, les erreurs WebGL et le retour au million de points dans l’éditeur. Les [tests des transformations](../tests/instanceMotion.test.mjs) comparent les positions, les axes, les ombres et le tri avec le chemin de référence.

**Distribution.** L’archive Xcode autonome a été décompressée puis compilée en Release pour iPad sans signature. Les fichiers de l’éditeur embarqué sont identiques à ceux de l’app signée. Les quatre modèles livrés dans les versions 0.1.7 et 0.1.8 sont identiques octet par octet.

**Atelier vide et isolation.** Ouvrez **Nouveau projet** et vérifiez les 2 048 points du disque gris de 32 m de diamètre. Agrandissez-le dans **Objets**, puis dessinez dessus et sautez en mode jeu. Revenez dans **Objets**, touchez le disque puis **Retirer le sol**. Vérifiez **Annuler**, **Rétablir** et la réouverture sans sol. La sculpture reste présente. Pendant l’édition d’un groupe ou d’un modèle, le décor doit perdre de sa saturation. En quittant l’édition, vérifiez que le ciel et les objets retrouvent leurs couleurs.

### Galerie de l’app 0.1.2 (build 3)

Le projet extrait de l’archive autonome a été compilé en Debug pour le simulateur et en Release sans signature pour iPad. La copie du simulateur a retrouvé les deux créations enregistrées et les cinq démos. La signature de la version locale destinée à l’iPad a été vérifiée séparément. Les ressources du studio sont identiques entre l’archive et l’app signée.

Sur iPad Air 11 pouces M4 simulé sous iPadOS 27.3, Xcode a ouvert la Galerie avec la sauvegarde du Jardin créée sous la 0.1.0. Les cinq démos figurent sur la même page. Le parcours tactile a ouvert le menu de la création, la scène enregistrée, la carte **Ouvert**, le Temple lunaire et un nouvel atelier. La grille a été contrôlée en paysage et en portrait.

Un second essai a enregistré le Temple lunaire avec le clavier à l’écran. Après une modification, la création d’un nouveau projet a été annulée, la vignette **Ouvert** a repris la scène et **Annuler** a retiré le geste. La sauvegarde s’est rouverte après fermeture complète de l’app. Un troisième essai a exporté ce projet depuis sa vignette dans **Sur mon iPad** puis l’a réimporté avec le sélecteur de Fichiers du simulateur.

Les [tests de la Galerie](../tests/browser/gallery.spec.mjs) vérifient l’absence de dessin WebGL en arrière-plan, la lecture différée des documents, les cinq images embarquées, la recherche et le tri, la conservation de l’historique en revenant au projet et l’import sans stockage local. Le [parcours tablette](../tests/browser/tablet.spec.mjs) compare la matrice de vue avant et après réouverture puis vérifie le recentrage. Dans WebKit de Playwright, un essai sur le Jardin a produit une vignette de 640 × 400 de 65 803 octets en JPEG. Le repli PNG implicite donnait 272 222 octets pour ce même essai. Sur une liste de 160 vignettes de test dans ce navigateur, trois cycles d’ouverture, de recherche et de fermeture ont libéré toutes les URL temporaires des images à chaque retour dans l’éditeur.

Dans Chrome et WebKit sur Mac, les raccourcis **Ctrl/⌘ + O** et **Ctrl/⌘ + S** ont ouvert la Galerie et le volet d’enregistrement. **Échap** a refermé successivement le volet puis la Galerie. Après une recherche, **Entrée** sur la carte active a repris la scène avec son historique.

Dans chacun des deux navigateurs, les neuf fichiers produits par `npm run scenes:ipad` ont été importés, enregistrés puis rouverts depuis leurs vignettes après rechargement. Après réouverture, les documents JSON étaient identiques une fois décodés. La taille de chaque SPLAT était inchangée, y compris pour **Perles** (492 318 points de sculpture) et **Jardin 500000** (500 000 points au total).

Sur **iPad Pro 11 pouces M5, iPadOS 27.4**, la mise à jour par câble de la 0.1.1 (2) à la 0.1.2 (3) a conservé les mêmes identifiants d’application et de signature. Xcode a confirmé la version installée, le lancement et la présence du processus après ouverture.

À vérifier au toucher sur l’iPad physique — relancer l’app après avoir enregistré un projet, contrôler la vignette et le cadrage, puis vérifier le retour au projet actif avec **Annuler** encore disponible. Utiliser **… → Exporter le projet JSON** pour conserver la copie locale dans Fichiers avant toute opération de suppression.

### Résultats de l’app 0.1.1 (build 2)

- **iPad Pro 11 pouces M5, iPadOS 27.4** — mise à jour par câble de la 0.1.0, version 0.1.1 et lancement confirmés par Xcode sur l’appareil.
- **iPad Air 11 pouces M4 simulé** — la galerie de la 0.1.0 a rouvert une création après mise à jour. Quatre passages au doigt à 10 % de pression ont été annulés un à un et le premier a été rétabli. Un autre parcours a changé la pression de 100 à 56 %, sans changement de rayon, testé les six modes puis rétabli 100 % en portrait.

**Pression dans Modeler.** Le curseur turquoise fixe le maximum. Avec un Pencil sensible à la pression, faire un trait léger puis appuyer davantage sans changer le rayon. Répéter avec **Creuser** sur une surface inclinée. Sur le plan vide, vérifier que la boule reste ronde à faible pression et change de taille sur les trois axes. Tester un appui immobile, un tampon en attente et un changement de pression avec l’autre main. Vérifier **Annuler**, **Rétablir** et la réouverture du JSON. Un appui immobile doit garder son relief maximal et créer une seule empreinte par copie. La hauteur des pointes très fines respecte le minimum géométrique de l’éditeur.

**Finis.** Sur les mêmes sphères, comparer cire, argile mate, vernis, métal satiné et métal poli. Tourner la caméra puis la sphère de la fiche **Matière**. Les reflets doivent se déplacer et s’élargir avec la rugosité. Vérifier que l’aperçu du tampon, l’empreinte et le rendu après fusion sont cohérents et que Teinter peut changer le fini seul.

**Passages superposés dans WebKit.** iPad Air 11 pouces M4 simulé sous iPadOS 27.3, Mac Studio M1 Max, fenêtre paysage 1 180 × 820 à 2×. Deux lancements instrumentés sur le Jardin à 1×, avec la même trajectoire synthétique et la pression à 100 % pour obtenir les mêmes volumes. Par série, quatre allers simples alternés de 152 points d’écran au centre du jardin, avec 30 images demandées par trait et trois mouvements par image. La mesure porte sur l’intervalle entre deux soumissions WebGL de la sculpture. Un intervalle au-delà de 23,5 ms est compté comme tardif.

| Passages | Points dans les deux versions | Écart maximal 0.1.0 | Écart maximal 0.1.1 | Intervalles tardifs avant → après |
|---|---:|---:|---:|---:|
| 1 à 4 | 75 748 | 35 ms | 20 ms | 38 → 0 |
| 5 à 8 | 83 381 | 41 ms | 18 ms | 29 → 0 |
| 9 à 12 | 89 778 | 94 ms | 19 ms | 20 → 0 |

Chaque série de la version 0.1.1 a un 95ᵉ percentile de 18 ms. Sur les quatre derniers passages, les transferts de texture prennent au plus 1 ms, contre 76 ms avec l’ancienne version. Les zones se calculent en parallèle puis sont publiées ensemble. Le transfert groupe les lignes voisines et préserve les données des autres lignes.

**Appui léger.** Un second essai, à pression variable entre 0,08 et 0,28, compare deux étapes du développement de la 0.1.1. En gardant la densité liée à la largeur du pinceau, le délai après le douzième lever passe de 1 051 à 233 ms, y compris trois images de contrôle. Le pas d’échantillonnage reste borné par l’épaisseur de la pointe. Les formes existantes gardent leur densité. Ces mesures sur simulateur permettent de comparer les versions. La latence physique du Pencil et la cadence sur l’iPad Pro M5 restent à mesurer sur l’appareil.

### Résultats de l’app 0.1.0 (build 1)

- **iPad Air 11 pouces M4 simulé, iPadOS 27.3** — le parcours XCUITest a tracé rapidement au doigt, annulé et rétabli le trait, sélectionné les six modes et changé d’orientation. Il a enregistré une création, lancé le jeu, repris l’édition et rouvert la galerie après arrêt puis relance de l’app. Le sélecteur natif a aussi exporté et réimporté un projet JSON ainsi que les deux formats PLY et SPLAT dans **Sur mon iPad**. Les deux scans ont été prévisualisés et importés en résolution **Léger**, puis annulés.
- **WebKit sur Mac** — la scène modifiable et les exports PLY et SPLAT du Sanctuaire sont identiques octet par octet avant et après réouverture de la création enregistrée.
- **iPad Pro 11 pouces M5, iPadOS 27.4** — installation par câble et lancement de la version signée vérifiés. Les essais manuels au Pencil et les mesures de charge restent à réaliser.

## Préparer une session sans toucher à la galerie

Pour comparer la même scène dans Safari et dans l’app, générer **La forêt des veilleuses.json** et **La pyramide du Soleil.json** puis les transférer sur l’iPad. La commande refuse d’écraser un fichier existant.

```sh
npm run scenes:ipad -- "$HOME/Documents/Essais-SplatShaper"
```

Ajouter `foret-des-veilleuses` ou `pyramide-du-soleil` après le chemin pour limiter l’export à une seule scène. Ouvrir le document par **Importer** dans chaque environnement. Utiliser **Nouveau projet** pour tester séparément le retrait du disque de sol, **Annuler**, **Rétablir** et la réouverture après sauvegarde.

### Ouvrir le studio dans Safari

Utiliser un réseau de confiance, une adresse IP précise du Mac et un certificat valide pour cette adresse, déjà reconnu par l’iPad. Conserver la clé privée sur le Mac. Placer le certificat et la clé hors du projet. Le lanceur refuse les chemins dans `public` et `dist`. Remplacer les trois valeurs d’exemple.

```sh
IPAD_HOST=192.168.1.25 \
IPAD_TLS_CERT="$HOME/Certificats/studio.pem" \
IPAD_TLS_KEY="$HOME/Certificats/studio-key.pem" \
npm run preview:ipad
```

Ouvrir l’adresse HTTPS affichée dans Safari. Le port par défaut est 4175. La commande construit la version de production puis sert uniquement cette version. Sans adresse explicite, l’écoute reste sur le Mac. Utiliser Ctrl + C pour arrêter le serveur. Réutiliser le même protocole, la même adresse et le même port pour retrouver la galerie. Pour conserver une copie transportable de la scène ouverte, choisir **Dossier → Exporter → Projet JSON**.

### Relever les gestes

1. Ouvrir **Réglages → Diagnostic des gestes** puis **Démarrer**. Fermer la fiche et effectuer une seule séquence à la fois. Commencer par le doigt, ajouter un second contact, poser la pointe, la lever et retirer les doigts.
2. Rouvrir la fiche, arrêter puis choisir **Exporter le relevé**. Le relevé local conserve les 512 derniers événements du canevas, 600 intervalles d’image et jusqu’à 60 délais de chaque type. Il omet le nom, les coordonnées de dessin et le contenu du projet. Un nouveau démarrage vide les mesures.
3. La fiche affiche les pressions minimale et maximale reçues du stylet pendant les contacts du relevé. Le survol, le lever de la pointe et les doigts sont exclus de cette plage. Vérifier le type, l’identifiant, l’ordre, la pression, le survol et les événements d’interruption. Refaire l’essai en **Fixe** avec un Pencil sans pression. Une valeur isolée de 0,5 ne permet pas d’identifier un modèle.
4. Le délai vers le prochain rendu et la durée de projection en attente sont des repères. Pour mesurer le décalage réellement visible, filmer la pointe et l’écran ensemble. Arrêter le diagnostic avant les mesures de cadence finales.

## Référence sur ordinateur

Mac Studio Mac13,1, Apple M1 Max, 64 Gio, macOS 27.3. Node 24.24.0, Playwright 1.62.1, Chrome 159.0.8154.113 et WebKit de Playwright. Les parcours WebKit distinguent la tablette tactile à 2×, les accessoires avec molette et le bureau à 1 440 × 900. Les scénarios multipointeurs de Chrome injectent des événements tactiles et stylet. Le ressenti du Pencil, les délais d’affichage et la mémoire d’un iPad restent à mesurer sur chaque appareil.

Rejouer les commandes séparément sur le port 4174. Installer les navigateurs de Playwright au besoin. Avec Chromium fourni par Playwright, omettre `PLAYWRIGHT_CHANNEL=chrome`.

```sh
npm run check
PLAYWRIGHT_CHANNEL=chrome npm run test:browser
npm run test:tablet
npm run test:fusion
IPAD_GALLERY=1 npm run test:fusion
PLAYWRIGHT_CHANNEL=chrome npm run test:performance
IPAD_MOTION=1 IPAD_LIGHTS=1 PLAYWRIGHT_CHANNEL=chrome npm run test:performance
PLAYWRIGHT_CHANNEL=chrome npm run test:charges
PLAYWRIGHT_CHANNEL=chrome npm run test:tenue
```

Le [test de fusion](../tests/performance/fusion.spec.mjs) rejoue les douze passages à appui fort puis léger dans WebKit de Playwright. Il relève les intervalles de rendu, le nombre maximal de transferts par image et le temps de stabilisation. Avec `IPAD_GALLERY=1`, il ouvre d’abord la démo du Jardin depuis la Galerie, l’enregistre, crée un projet vide, rouvre la sauvegarde puis reprend la carte **Ouvert**. Lancer les deux variantes séparément sur une machine au repos pour les comparer.

**0.1.8 (build 10).** Les 185 tests Node, la vérification TypeScript et les 20 scénarios Chrome de la commande avec `IPAD_PORT=1 IPAD_LIGHTS=1` passent. Les mesures suivantes ont été prises dans Chrome à 2×.

Sur le Port, les quatre séquences du test donnent 60 ips, avec une surface de rendu de 1 469 × 918 pixels. Le transfert maximal de texture est de 880 octets par image à l’arrêt, 624 lors des sauts et zéro pendant le tour de caméra et la vue d’ensemble. Les deux transformations changent dans chaque séquence, avec 999 360 à 999 488 points soumis en vue large.

Dans le [test des groupes](../tests/performance/studio.spec.mjs), le geste de rotation à 500 000 points avait un intervalle maximal entre deux soumissions de 52,2 à 57,8 ms sur trois passages du build 9. Les deux passages isolés du build 10 donnent 20,9 ms et 21,1 ms. Le passage dans la suite complète donne 21,0 ms. Le test vérifie aussi le débit des événements de déplacement. Lancer les essais de performance sans compilation en parallèle, car le navigateur peut envoyer moins de 55 mouvements par seconde même quand le rendu tient 60 ips. Pour le placement du pantin, le test compte séparément les 12 points du repère et le dessin du corps articulé.

La référence avant intégration, à `661ea97`, passe 135 tests Node et 76 scénarios Chrome. Le banc de performance initial passe 11 scénarios sur 12. L’intervalle maximal entre deux soumissions à froid a atteint 34,7 ms à 1× pour un seuil strict inférieur à 34 ms. Les seuils restent inchangés.

La version 0.1.2 passe **157 tests Node**, la vérification TypeScript, la compilation, **102 scénarios Chrome** et **79 scénarios WebKit**. Les 23 scénarios propres à Chrome utilisent son protocole de pilotage, notamment pour le stylet et les contacts simultanés. Un chargement de page WebKit a atteint le délai de 45 secondes lors du premier passage. Le scénario de transformation concerné a ensuite réussi trois fois de suite, puis la suite WebKit complète est passée sans modifier les délais.

Sur cette machine, la version 0.1.2 passe les **12 scénarios sur 12** dans Chrome. Au démarrage à froid, la première soumission de l’aperçu arrive après 16,1 ms à 1× et 14,3 ms à 2×. L’intervalle maximal entre deux soumissions pendant ce premier geste atteint respectivement 20,0 et 20,8 ms. Aucun des 25 intervalles de chaque essai ne dépasse le seuil de retard. Les gestes continus restent au-dessus de 59 images/s.

Dans WebKit sur ce même Mac, le premier essai en accès direct a atteint un intervalle maximal de 22 ms entre les soumissions à appui fort et à appui léger. Le nombre de projections en attente est revenu à zéro à chaque fin de série.

Après enregistrement et réouverture depuis la Galerie, trois essais successifs ont reproduit les mêmes décomptes de points. Chaque essai comportait douze passages à appui fort puis douze à appui léger. Les décomptes finaux étaient de 89 778 et 77 589 points, comme en accès direct. Le premier essai a compté cinq intervalles au-delà de 23,5 ms sur 784, avec un maximum de 43 ms. Les deux essais suivants ont atteint respectivement 22 et 21 ms au maximum. Ces mesures portent sur des gestes simulés.

### Charges répétées

Le [banc](../tests/performance/studio.spec.mjs) observe les appels WebGL de l’application compilée dans une fenêtre de 1 440 × 900 pixels CSS. Les densités 1× et 2× désignent le rapport de pixels du navigateur. Elles sont indépendantes de la précision de la sculpture. Le moteur adapte sa résolution de dessin. Les gestes sont pilotés à la souris avec le profil **Tablette**.

Chaque passage utilise une page neuve, déclenche un premier geste de modelage, l’annule, peint pendant dix secondes, annule, tourne la caméra et répète la rotation en gros plan. Le premier dessin correspond à l’aperçu ou à la première surface modifiée si celle-ci arrive plus tôt. La colonne surface mesure le délai entre le contact et la première mise à jour du nombre de points. Les intervalles sont calculés sur les images qui ont soumis un dessin de splats.

| Charge | Densité | Premiers dessins des trois passages (ms) | Surface (ms) | P95 maximal (ms) |
|---|---|---|---|---|
| Jardin | 1× | 15,7 · 14,1 · 16,3 | 36,5–51,8 | 16,8 |
| 100 000 | 1× | 15,4 · 16,3 · 16,2 | 35,9–50,7 | 16,8 |
| 250 000 | 1× | 16,3 · 16,3 · 14,8 | 52,2–52,4 | 16,8 |
| 495 000 | 1× | 16,9 · 16,5 · 16,2 | 53,8–54,8 | 16,8 |
| Jardin | 2× | 14,9 · 14,2 · 16,4 | 35,5–50,2 | 16,8 |
| 100 000 | 2× | 16,2 · 16,2 · 16,2 | 36,2–50,8 | 16,8 |
| 250 000 | 2× | 16,3 · 16,7 · 16,2 | 37,2–52,6 | 16,8 |
| 495 000 | 2× | 17,1 · 15,1 · 14,7 | 52,9–54,7 | 16,8 |

Les 24 passages ont réussi. La médiane des intervalles est de 16,7 ms. La cadence minimale relevée pendant ces séries est de 59,99 images/s, avec au moins 59,7 mouvements reçus par seconde. Aucun des 19 736 intervalles mesurés entre images n’a dépassé 24 ms. L’écart maximal entre la fin de deux soumissions WebGL a atteint 30,1 ms. La scène de 500 000 points fait l’objet d’essais distincts de teinte, effets, creusement, déplacement, caméra, jeu et refus d’ajout.

### Tenue après quinze minutes de jeu

Le profil Tablette a effectué cinq cycles de trois minutes dans Chrome à 2× avec **Jardin 495000**. Chaque cycle ouvre le JSON, lance le jeu, déplace le personnage, revient au relais, quitte le jeu et vérifie le JSON et la taille du SPLAT. Le troisième cycle simule une perte de focus puis reprend le jeu. La fenêtre est restée ouverte. Le test a compté 10 760, 10 759, 10 698, 10 761 et 10 761 images de jeu sur les cinq cycles, hors chargement et pause.

| Mesure sur le même Mac | Avant | Après 15 min |
|---|---:|---:|
| Premier dessin | 15,8 ms | 16,4 ms |
| Première mise à jour de la surface | 39,1 ms | 52,7 ms |
| Peinture pendant 10 s | 60,00 images/s | 60,00 images/s |
| Rotation puis gros plan | 60,00 images/s | 60,00 images/s |
| P95 maximal des intervalles | 16,8 ms | 16,8 ms |

Les cinq JSON correspondent au document chargé. Chaque SPLAT contient 495 000 points. Le test n’a relevé ni rechargement ni perte du contexte WebGL. La mise en veille réelle et la tenue thermique sur iPad restent à vérifier.

### Calcul de surface et enregistrement

Sur **Perles**, le chargement synchrone dans `SceneProject` sous Node est passé de **6,963 s à 0,910 s** en médiane sur ce Mac. La lecture du fichier et l’affichage sont exclus. Les 43 323 984 octets produits pour les 492 318 points sont identiques à chaque passage.

| Version | Passage 1 | Passage 2 | Passage 3 |
|---|---:|---:|---:|
| `661ea97` | 7,001 s | 6,934 s | 6,963 s |
| Version d’essai | 0,922 s | 0,904 s | 0,910 s |

Le moteur écarte les zones vides par groupes de cellules. Une comparaison sur 1 200 zones mêlant sept formes, des ajouts et des creux a retrouvé les mêmes échantillons et pondérations de matière. La projection et le mélange de matières réutilisent ensuite les mêmes formes proches de chaque point. Ce second changement a été comparé au calcul précédent sur 994 862 points des scènes de départ, de Perles et de rubans de plusieurs épaisseurs. Aucun écart dans les positions, normales, niveaux de détail ou matériaux. Les [tests de projection](../tests/projection.test.mjs) couvrent également les transitions entre zones et les creux sur un trait fin.

Le coût dépend de la densité locale des empreintes. Dans le même essai sous Node, un ruban de 1 m à 90°/m et de rayon 0,04 a pris 1,35 s pour 41 045 points au lieu de 3,01 s avant le second changement. Ce temps de reconstruction complète est distinct du délai du premier aperçu pendant le tracé.

Mesures de sauvegarde en galerie après projection, avec une fenêtre tactile de 1 194 × 834 à 2×. Chaque durée est la médiane de trois enregistrements, entre le clic et l’observation du message de réussite. La dernière ligne utilise la sphère et un maillage PLY de quatre sommets rééchantillonné au maximum. La taille correspond au JSON avant écriture de la vignette.

| Projet | Points | Octets JSON | Chrome | WebKit |
|---|---:|---:|---:|---:|
| Jardin des orbes | 68 289 | 2 241 829 | 67 ms | 66 ms |
| Jardin et copies | 495 000 | 2 380 622 | 67 ms | 84 ms |
| Perles | 492 318 | 83 162 | 34 ms | 55 ms |
| Sphère et scan | 500 000 | 56 530 558 | 218 ms | 275 ms |

Avant le remplacement d’une création, le studio vérifie la structure et les limites de construction qui s’appliquent à l’ouverture. Une erreur de validation laisse la copie précédente intacte. La vignette et le projet sont enregistrés dans la même transaction.

Chaque réouverture a produit un SPLAT identique à celui d’avant l’enregistrement dans le même navigateur. Un aller-retour distinct entre WebKit, Chrome et WebKit a conservé une peinture, neuf exemplaires, un scan et trois fils de logique, ainsi que le cône ajouté dans Chrome. Le JSON final est resté identique après rechargement de la galerie WebKit.

La médiane du scan dans Chrome est passée de 1 002 ms avec l’ancien encodage à 218 ms avec l’encodage Base64 natif et la validation avant écriture. L’ancienne méthode reste disponible quand le navigateur ne propose pas le codec. **Décision sur le brouillon automatique** — Une sauvegarde intégrale de ce scan réécrirait plus de 56 Mo après chaque geste. L’enregistrement reste explicite. Un point signale les modifications. Pour un futur brouillon séparé, évaluer le partage des scans immuables et une écriture différée sur iPad.

## Essayer une manette

**Les essais automatisés utilisent des manettes simulées.** Les essais avec une manette physique restent à faire. Les sources ci-dessous concernent le navigateur et le système.

| Comportement | Source | Dans le studio |
|---|---|---|
| Le navigateur peut attendre un premier geste sur la manette avant de la signaler. | [Spécification Gamepad](https://w3c.github.io/gamepad/#dom-navigator-getgamepads) | La liste est relue à chaque image. L’aide demande d’appuyer sur un bouton. |
| WebKit reconnaît la disposition standard de certaines manettes. Un accessoire sans disposition connue peut occuper le premier emplacement. | [WebKit 206033](https://bugs.webkit.org/show_bug.cgi?id=206033) | Une manette standard est choisie en premier, quel que soit son emplacement. |
| Depuis l’écran d’accueil, un premier toucher peut être nécessaire pour activer la page. Ce comportement a été rapporté sur iPhone. | [Constat](https://github.com/NahuelGenchi/dreamports/issues/57), [WebKit et cordova-ios](https://github.com/apache/cordova-ios/issues/1397) | L’aide propose de toucher la scène avant le premier appui. |
| Le bouton central peut être réservé au système. | [Assistance Apple](https://support.apple.com/en-us/ht210414) | Ce bouton n’est pas utilisé. |
| Sur iOS 26, le bouton B pouvait retirer la manette à la page. Corrigé dans Safari 26.1. | [Notes de Safari 26.1](https://developer.apple.com/documentation/safari-release-notes/safari-26_1-release-notes) | B quitte le jeu. Mettre à jour iPadOS si B fait autre chose. |

Répéter ces essais dans l’app installée avec Xcode, puis dans Safari et depuis l’écran d’accueil.

- [ ] Ouvrir le studio, manette déjà jumelée. Appuyer sur un bouton puis tourner la vue au stick droit. Noter s’il faut d’abord toucher l’écran.
- [ ] En édition, vérifier les deux sticks, L2 et R2. Appuyer sur tous les autres boutons. La scène et **Annuler** ne doivent pas changer.
- [ ] En **Vol libre**, avancer, regarder, monter et descendre.
- [ ] Jouer, marcher, courir, sauter deux fois, mettre en pause et reprendre avec Options ou Menu, puis quitter avec B ou Rond.
- [ ] En jeu, passer dans une autre app et revenir. Le jeu doit être en pause. Reprendre à la manette, puis contrôler le son. S’il manque, toucher l’écran une fois.
- [ ] Éteindre la manette stick poussé, la rallumer puis appuyer sur un bouton. Rien ne doit dériver.
- [ ] Jouer sans toucher l’écran plus longtemps que le délai de verrouillage automatique. Noter si l’iPad se met en veille.
- [ ] Refaire un passage avec le profil **Classique**, puis **Tablette**.

## Fiche de validation physique

Dupliquer la fiche par couple iPad et Pencil. Commencer par l’iPad Air visé. Garder le profil Classique disponible pendant toute la campagne.

| Élément à consigner | Relevé |
|---|---|
| Modèle, iPadOS, Safari, Pencil, clavier, pavé tactile et manette | À relever |
| Orientation, dimensions, plein écran ou vue partagée, état de charge | À relever |
| Premier dessin dans l’atelier vide puis dans la pyramide, trois passages | À relever |
| Médiane, P95, gestes manqués, délai pointe-écran et cadence des mouvements | À relever |
| Après quinze minutes, import, export, veille et changement d’app | À relever |
| Pertes WebGL, rechargements, dégradation de la précision ou de l’audio | À relever |

- [ ] Sculpter une dune, allonger une planche, tordre un ruban à deux vitesses et poser un cône en miroir. Comparer le fantôme, la surface et la scène rouverte.
- [ ] Poser la paume avant, pendant et après le trait. Interrompre un déplacement. Annuler une retouche, naviguer vingt fois, rétablir et vérifier le projet.
- [ ] En portrait et paysage, parcourir les six modes, tester les deux plans de déplacement, le clavier virtuel, la commande **Tordre**, le suivi de surface et la sonde. Recommencer palette à droite.
- [ ] Avec Fichiers, ouvrir JSON, PLY, OBJ, STL et SPLAT. Exporter vers un ordinateur puis revenir sur iPad. Quitter et relancer l’app ou Safari. Vérifier la dernière création après un échec d’écriture.
- [ ] Collecter deux orbes, tester le relais, courir, sauter, mettre en pause et reprendre le son. Refaire avec une manette et des accessoires. Vérifier le cadrage et le projet au retour en édition.
- [ ] Mesurer la tenue avec le diagnostic éteint. Consigner la charge maximale confortable par appareil avant d’envisager une activation automatique. Vérifier **Scène dense** dès 800 000 points et **Au-delà de 1 M** au premier point supplémentaire. La création et l’ouverture restent possibles au-delà de ces seuils.
