# Tester SplatShaper sur iPad

**Version d’essai du 30 décembre 2026** · [Utiliser l’éditeur](../README.md#créer-sur-ipad) · [Critères des étapes 6A à 6H](./plan-ipad-apple-pencil.md)

Le profil **Tablette** se choisit dans **Réglages → Profil de cet appareil**. Le crayon de la barre supérieure offre un accès direct sur écran tactile. Sur une nouvelle installation, **Classique** reste sélectionné par défaut. Les essais automatisés ont été réalisés sur Mac. La validation avec un iPad et un Pencil physiques reste ouverte.

## Préparer une session sans toucher à la galerie

Générer neuf documents dans un dossier neuf, puis transférer les JSON sur l’iPad. La commande refuse d’écraser les fichiers existants.

```sh
npm run scenes:ipad -- "$HOME/Documents/Essais-SplatShaper"
```

| Document | Essai utile |
|---|---|
| Atelier vide | Pose, annulation et rétablissement sans autre objet |
| Le sanctuaire des vents | Comparer les mêmes 184 volumes à 1× dans le sélecteur (102 433 points) et à 1,28× dans le fichier (147 843 points). Grouper le ruban et ses ornements. |
| Sphère isolée | Diagonale rapide sur la silhouette, miroir et incision très fine |
| Jardin des orbes | Caméra, tour des six modes, logique et jeu |
| Perles | 224 sphères sculptées à 1,50 ×, soit 492 318 points à recalculer à l’ouverture |
| Jardin 100000, 250000, 495000 | Comparaison à charge croissante avec des copies et un trait de remplissage |
| Jardin 500000 | Retouche et jeu à la limite, refus d’une nouvelle copie, historique intact |

### Ouvrir le studio dans Safari

Utiliser un réseau de confiance, une adresse IP précise du Mac et un certificat valide pour cette adresse, déjà reconnu par l’iPad. Conserver la clé privée sur le Mac. Placer le certificat et la clé hors du projet. Le lanceur refuse les chemins dans `public` et `dist`. Remplacer les trois valeurs d’exemple.

```sh
IPAD_HOST=192.168.1.25 \
IPAD_TLS_CERT="$HOME/Certificats/studio.pem" \
IPAD_TLS_KEY="$HOME/Certificats/studio-key.pem" \
npm run preview:ipad
```

Ouvrir l’adresse HTTPS affichée dans Safari. Le port par défaut est 4175. La commande construit la version de production puis sert uniquement cette version. Sans adresse explicite, l’écoute reste sur le Mac. Utiliser Ctrl + C pour arrêter le serveur. Réutiliser le même protocole, la même adresse et le même port pour retrouver la galerie. Pour conserver une copie transportable, choisir **Fichiers → Projet JSON**.

### Relever les gestes

1. Ouvrir **Réglages → Diagnostic des gestes** puis **Démarrer**. Fermer la fiche et effectuer une seule séquence à la fois. Commencer par le doigt, ajouter un second contact, poser la pointe, la lever et retirer les doigts.
2. Rouvrir la fiche, arrêter puis choisir **Exporter le relevé**. Le relevé local conserve les 512 derniers événements du canevas, 600 intervalles d’image et jusqu’à 60 délais de chaque type. Il omet le nom, les coordonnées de dessin et le contenu du projet. Un nouveau démarrage vide les mesures.
3. La fiche affiche les pressions minimale et maximale reçues du stylet pendant les contacts du relevé. Le survol, le lever de la pointe et les doigts sont exclus de cette plage. Vérifier le type, l’identifiant, l’ordre, la pression, le survol et les événements d’interruption. Refaire l’essai en **Taille fixe** avec un Pencil sans pression. Une valeur isolée de 0,5 ne permet pas d’identifier un modèle.
4. Le délai vers le prochain rendu et la durée de projection en attente sont des repères. Pour mesurer le décalage réellement visible, filmer la pointe et l’écran ensemble. Arrêter le diagnostic avant les mesures de cadence finales.

## Référence sur ordinateur

Mac Studio Mac13,1, Apple M1 Max, 64 Gio, macOS 27.3. Node 24.24.0, Playwright 1.62.1, Chrome 159.0.8154.113 et WebKit de Playwright. Les parcours WebKit distinguent la tablette tactile à 2×, les accessoires avec molette et le bureau à 1 440 × 900. Les scénarios multipointeurs de Chrome injectent des événements tactiles et stylet. Le ressenti du Pencil, les délais d’affichage et la mémoire d’un iPad restent à mesurer sur chaque appareil.

Rejouer les commandes séparément sur le port 4174. Installer les navigateurs de Playwright au besoin. Avec Chromium fourni par Playwright, omettre `PLAYWRIGHT_CHANNEL=chrome`.

```sh
npm run check
PLAYWRIGHT_CHANNEL=chrome npm run test:browser
npm run test:tablet
PLAYWRIGHT_CHANNEL=chrome npm run test:performance
PLAYWRIGHT_CHANNEL=chrome npm run test:charges
PLAYWRIGHT_CHANNEL=chrome npm run test:tenue
```

La référence avant intégration, à `661ea97`, passe 135 tests Node et 76 scénarios Chrome. Le banc de performance initial passe 11 scénarios sur 12. L’intervalle maximal entre deux soumissions à froid a atteint 34,7 ms à 1× pour un seuil strict inférieur à 34 ms. Les seuils restent inchangés.

La version d’essai passe **151 tests Node**, la vérification TypeScript et la compilation, **93 scénarios Chrome** et **71 scénarios WebKit**. Les scénarios WebKit couvrent trois configurations. Les 22 tests réservés à Chrome utilisent son protocole de pilotage, notamment pour le stylet et les contacts simultanés. Chaque moteur a ouvert les neuf documents, réexporté neuf JSON identiques et produit les neuf SPLAT avec le nombre attendu de points.

Le banc de performance de référence passe les **12 scénarios sur 12**. Au démarrage à froid, la première soumission de l’aperçu arrive après 19,2 ms à 1× et 22,3 ms à 2×. L’intervalle maximal entre deux soumissions pendant ce premier geste atteint respectivement 25,5 et 22,8 ms. Les deux essais comptent chacun un intervalle tardif sur 24. Les gestes continus passent le seuil de 59 images/s.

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

**Aucune manette physique n’a encore été testée, ni sur iPad ni sur ordinateur.** Les essais automatisés simulent la manette. Ce qui suit vient de la documentation.

| Comportement | Source | Dans le studio |
|---|---|---|
| La manette reste invisible jusqu’au premier appui sur un bouton. | [Spécification Gamepad](https://w3c.github.io/gamepad/#dom-navigator-getgamepads) | La liste est relue à chaque image. L’aide demande d’appuyer sur un bouton. |
| Depuis iOS 13, WebKit donne la disposition standard aux manettes complètes. Les autres accessoires gardent une disposition vide. | [WebKit 206033](https://bugs.webkit.org/show_bug.cgi?id=206033) | Une manette standard est choisie en premier, quel que soit son emplacement. |
| iOS envoie la manette à la page qui a le focus. Depuis l’écran d’accueil, il faudrait toucher l’écran une fois. Observé sur iPhone par un autre projet, non vérifié sur iPad. | [Constat](https://github.com/NahuelGenchi/dreamports/issues/57), [WebKit et cordova-ios](https://github.com/apache/cordova-ios/issues/1397) | L’aide le précise. Une page ne peut pas prendre ce focus seule. |
| Le bouton central ouvre une fonction du système, sauf dans les jeux déclarés auprès d’Apple. | [Assistance Apple](https://support.apple.com/en-us/ht210414) | Ce bouton n’est pas utilisé. |
| Sur iOS 26, le bouton B pouvait retirer la manette à la page. Corrigé dans Safari 26.1. | [Notes de Safari 26.1](https://developer.apple.com/documentation/safari-release-notes/safari-26_1-release-notes) | B quitte le jeu. Mettre à jour iPadOS si B fait autre chose. |

À faire quand une manette sera disponible, d’abord dans Safari puis depuis l’écran d’accueil :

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
| Premier dessin au Jardin puis à 100 000, 250 000 et 495 000 points, trois passages | À relever |
| Médiane, P95, gestes manqués, délai pointe-écran et cadence des mouvements | À relever |
| Après quinze minutes, import, export, veille et changement d’app | À relever |
| Pertes WebGL, rechargements, dégradation de la précision ou de l’audio | À relever |

- [ ] Sculpter une dune, allonger une planche, tordre un ruban à deux vitesses et poser un cône en miroir. Comparer le fantôme, la surface et la scène rouverte.
- [ ] Poser la paume avant, pendant et après le trait. Interrompre un déplacement. Annuler une retouche, naviguer vingt fois, rétablir et vérifier le projet.
- [ ] En portrait et paysage, parcourir les six modes, tester les deux plans de déplacement, le clavier virtuel, la commande **Tordre**, le suivi de surface et la sonde. Recommencer palette à droite.
- [ ] Avec Fichiers, ouvrir JSON, PLY et SPLAT. Exporter vers un ordinateur puis revenir sur iPad. Quitter et relancer Safari. Vérifier la dernière création après un échec d’écriture.
- [ ] Collecter deux orbes, tester le relais, courir, sauter, mettre en pause et reprendre le son. Refaire avec une manette et des accessoires. Vérifier le cadrage et le projet au retour en édition.
- [ ] Mesurer la tenue avec le diagnostic éteint. Consigner la charge maximale confortable par appareil avant d’envisager une activation automatique. Le plafond du projet reste à 500 000 points.
