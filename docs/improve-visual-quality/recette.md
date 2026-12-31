[Dossier](README.md) · [Contrats communs](contrats.md) · [Captures et scènes témoins](references.md)

# Recette de la qualité visuelle

**But.** Donner à chaque story un cas de reproduction, une vérification technique et une décision artistique. Les seuils du dossier sont des **cibles proposées** à étalonner avec les premiers prototypes. Le nombre de points du calcaire est une mesure du moteur actuel. Les résultats iPad des nouvelles fonctions restent à établir.

## 1 · Préparer une comparaison reproductible

1. Inscrire la révision, le moteur de navigateur, sa version, le modèle d’appareil, le système, le profil d’interaction, l’orientation, les dimensions CSS et celles du tampon WebGL. Indiquer la qualité demandée et la qualité réellement active.
2. Garder une copie de la création intacte. Pour A, B et C, utiliser [la commande de génération](references.md). Pour D, reprendre le test de matière du même document. Préparer les autres mires dans l’atelier ou à partir des [scènes de test existantes](../../tests/fixtures/workbench.mjs) au moment d’implémenter les stories.
3. Sur le web, commencer en 1 280 × 720 paysage, champ vertical de 46°, zoom nominal et facteur de densité 1. Conserver le même moteur pour toute comparaison au pixel. Répéter ensuite à 2× puis avec la résolution adaptative normale. Noter toute variation du tampon entre deux images.
4. Fixer caméra, cible, plan lointain, temps de simulation et graines des motifs. Suspendre les effets et circuits animés pour la paire fixe. Désactiver éclairage de travail, aides, cadres et diagnostics. Attendre la fin des projections, des transferts, des cartes d’ombres et des calculs différés. Conserver aussi une prise pendant la manipulation.
5. Capturer le témoin sans effet, la version activée et la version après annulation en PNG ou en pixels bruts. Exporter le JSON du cas et noter le réglage modifié. Dans une seconde séquence, réactiver les mouvements, effectuer un tour de caméra et filmer le changement de plan.
6. Passer en **Jouer** depuis le même départ puis revenir en édition. Comparer à pose identique quand le test le demande. Sauvegarder une copie, fermer, rouvrir, créer un remix et ouvrir le JSON dans un stockage vierge. Inspecter aussi la vignette. Éviter les mesures photométriques sur un JPEG ou une vignette compressée.

## 2 · Tableau de passage des dix-huit stories

Chaque ligne définit le cas minimal. Les autres cases de la fiche restent à exécuter. Le repère Y est vertical et les dimensions indiquées sont les dimensions complètes. Pour chaque mire fabriquée, enregistrer une fois la scène, les positions des caméras et les régions de mesure avant de lancer la comparaison.

| Story | Préparation et geste discriminant | Preuve à garder |
| --- | --- | --- |
| [01](01-matiere-locale.md) | D puis une planche de 2 cm. Une touche de rugosité à 23 %, rayon 10 cm. | Comptes avant et après, dessous, nouveau calcul à 1,55× et retour. |
| [02](02-copies-liees.md) | E sur `parvis-0`. Viser à 1,35 m du pivot, tourner, étirer puis dupliquer. | Identités et valeurs des dix dalles, comparaison de la copie gommée. |
| [03](03-retouche-traits.md) | Ruban de 101 points à 1 cm d’intervalle, un autre derrière et un retour en U. Viser le point 90. | Indices des valeurs modifiées et reprise de la brise. |
| [04](04-masques-patine.md) | Plaque de 1 m avec rainure et moulure de 6 cm de largeur, séparées de 20 cm. | Poids du masque dans la gorge, au sommet et sur le plan. |
| [05](05-occlusion-contacts.md) | Cube de 1 m centré sur le disque, soleil et lampes à zéro. Le soulever de 0, 5 puis 50 cm. | Luminance près du contact et loin, photo des pieds en saut. |
| [06](06-ombres-douces.md) | Deux plaques de 60 cm de côté à 5 et 150 cm de hauteur, séparées de 3 m. Soleil à 45°. | Profils des pénombres et passage sur les deux hémisphères de la lampe. |
| [07](07-lampe-liee.md) | B, brasero du seuil. Lier la source existante et translater le groupe de 2 m. Refaire sur C à six lampes. | Trajet du marqueur et de la zone chaude, état du fil après annulation. |
| [08](08-peigne.md) | Plan, sphère et deux palmes croisées. Trois directions, sans dispersion pour la mesure. | Écart angulaire des axes locaux sur le plan et gros plan au sommet de la sphère. |
| [09](09-touches.md) | Surface de 10 000 centres, dosage 0, 30, 40 puis 100 %, deux directions de soleil. | Distribution par centre, capture rasante et zoom sur les quatre profils. |
| [10](10-aretes.md) | Cinq marches hautes de 20 cm, giron de 30 cm, largeur de 2 m, touches à 1,50×. | Masques de silhouette avant et après, nombre de points, comparaison sur l’aplat. |
| [11](11-etalonnage.md) | Plages linéaires de 0, 0,02, 0,18, 0,5, 1, 1,5, 2 et 4, plus rouge, vert, bleu et gris. | Mesure avant et après conversion, valeurs des canaux et capture de C. |
| [12](12-halo.md) | Disque lumineux de rayon 2 px à 720p sur fond noir, au centre puis près du bord. Brasero avec et sans lampe. | Profil radial de l’énergie ajoutée et les quatre vues du brasero. |
| [13](13-camera.md) | A, puis plans Médaillon et Bassin. Enregistrer depuis Bassin avec Médaillon choisi. | Positions projetées de trois repères, carte, réouverture et retour de jeu. |
| [14](14-mise-au-point.md) | Trois mires frontales à 2, 5, 12 m. Adapter leurs dimensions pour obtenir des bandes alternées de 3 px à 720p. | Contraste sur au moins huit périodes au centre de chaque mire. |
| [15](15-brume.md) | Volume de brume noire de 2 m de profondeur devant un fond blanc, puis spot, volet et mur. | Transmission à 1 et 2 m, capture volet ouvert, à demi fermé et fermé. |
| [16](16-rebond.md) | Panneau de 2 m éclairé au soleil près de deux parois blanches dans l’ombre, une derrière une cloison. | Contributions rouge et bleue isolées, mesure de fuite et délai de mise à jour. |
| [17](17-ambiances.md) | A, B, C puis atelier vide. Charger le ciel seul et ensuite toutes les familles. | Différence des champs du JSON, comptage des lampes et réouverture sans la carte. |
| [18](18-bibliotheque.md) | App installée sans réseau, bibliothèque personnelle vide. Composer l’oasis puis modifier le second palmier. | Durée, points et poids par entrée, vue de l’oasis et essai en jeu. |

## 3 · Comment lire les mesures

### Luminance et différences

Pour une image sRGB opaque, ramener chaque composante dans 0 à 1. Si `c ≤ 0,04045`, utiliser `c / 12,92`. Sinon prendre `((c + 0,055) / 1,055)^2,4`. Calculer ensuite `Y = 0,2126 R + 0,7152 G + 0,0722 B`. Si la capture vient déjà d’une cible linéaire, employer directement ces composantes. Pour un alpha partiel, comparer les deux prises sur le même fond.

- **Contact.** Projeter sur le sol une bande de 2 à 5 cm parallèle au pied du cube, en évitant les coins et l’objet. Choisir une seconde bande de même surface à plus de 1 m. Utiliser `1 − médiane(Y actif) / médiane(Y témoin)`. Écarter un dénominateur quasi nul et refaire la prise dans une ambiance plus claire. Grossir le plan si la bande n’occupe pas trois pixels.
- **Pénombre.** Sur dix coupes perpendiculaires au même bord d’ombre, mesurer le plateau sombre et le plateau clair. Ramener leur intervalle à 0–1. Relever la distance en centimètres entre les passages à 0,1 et 0,9, puis la médiane des coupes. Exclure les zones où deux projections se superposent.
- **Arête.** Pour les marches sans lissage, projeter les faces exactes des boîtes comme masque de référence. Sur fond transparent séparé, seuiller la couverture du rendu à 50 %. Pour chaque point du contour extérieur, mesurer le dépassement en pixels, à zéro si intérieur. Relever le 95e centile et l’aire intérieure manquante. Une solution qui réduit les débordements en perçant les marches échoue.
- **Couleur.** Tester l’exposition sur une cible flottante avant la courbe. En sortie, demander au moins deux niveaux sur 255 entre les gris 1,5 et 2 en correction forte. Refaire sur le disque métallique. Une belle rampe seule ne garantit pas un reflet lisible.
- **Halo.** Soustraire le témoin en linéaire avant étalonnage. Sommer le gain positif en anneaux autour de la source. Relever le plus petit rayon contenant 90 % du gain total et le diviser par le petit côté du tampon. Doubler la taille de la source en pixels si on double les dimensions.
- **Mise au point.** Sur les plages claires et foncées alternées, calculer le contraste `(Y clair − Y sombre) / (Y clair + Y sombre)`. Comparer le rapport avec et sans effet sur chaque panneau. Éviter les silhouettes et utiliser la même exposition sans halo.
- **Brume et rebond.** Travailler avant la courbe de sortie. Pour la brume noire, diviser la luminance du panneau par celle du panneau sans brume. Pour le rebond, soustraire l’image sans effet à pose identique. Comparer l’amplitude moyenne du gain dans les deux zones blanches. Mesurer le bruit sur deux répétitions du témoin.

### Stabilité et performance

Le [contrôle de visibilité](../../scripts/check-visibility.mjs) compare 36 vues sur chacun de trois cas avec et sans filtrage dans le même moteur. Le cas animé vérifie aussi 48 prises à 15 pas de simulation d’intervalle à 60 Hz. Ces contrôles existants ne couvrent pas automatiquement les nouveaux effets. Pour chaque passe ajoutée, inclure le rendu final dans le test et enregistrer séparément une région fixe et une région volontairement animée.

1. Faire un passage à froid puis trois passages après stabilisation sur la pyramide et la [charge animée](../../tests/fixtures/animated.mjs). Pour chaque essai, enchaîner 10 s fixes, 10 s d’orbite, 10 s de geste et 10 s de jeu. Alterner l’ordre effet éteint et actif pour limiter le biais thermique.
2. Mesurer sans lecture de pixels. Rapporter médiane et 95e centile des intervalles d’image, délai entre geste et premier retour visible, temps de stabilisation, activité de projection, nombre de passes, octets transférés, mémoire des textures et nombre de points. Signaler les valeurs indisponibles. Séparer les durées CPU des mesures GPU réellement disponibles.
3. **Budgets de discussion.** À effet coupé, viser zéro passe et zéro cible supplémentaires propres à cet effet. À qualité active sur la pyramide, examiner toute hausse du 95e centile supérieure à 10 % par fonction, tout franchissement de 33,3 ms par image ou tout premier retour de brosse au-delà de 50 ms. Si le témoin dépasse déjà une cible, fournir le différentiel. Mesurer aussi la combinaison d’effets prévue à la fin de chaque étape.
4. Répéter après cinq cycles d’ouverture et fermeture, quinze minutes d’utilisation et une rotation d’écran. Vérifier que les ressources atteignent un plateau et que le repli est explicite. Un écran vide, une ancienne image, une perte de projet ou des données d’auteur dégradées bloquent la livraison.

## 4 · Commandes du dépôt

Après installation des dépendances et des navigateurs de test, lancer depuis la racine les commandes concernées de [package.json](../../package.json). Étendre les suites indiquées en bas des fiches avant de conclure sur le comportement nouveau.

```sh
npm run check
npm run test:browser
npm run test:tablet
npm run test:quality
PLAYWRIGHT_CHANNEL=chrome npm run test:quality
npm run test:visibility
PLAYWRIGHT_CHANNEL=chrome npm run test:visibility
```

Pour les lots de rendu, ajouter les mesures de charge et la préparation de l’app. La commande utilisant Chrome demande une installation locale de ce navigateur. Le paquet iPad se vérifie ensuite sur appareil selon [la procédure du dépôt](../validation-ipad.md).

```sh
npm run test:performance
npm run test:charges
npm run test:tenue
npm run test:fusion
npm run build:ipad
```

## 5 · Décision de livraison

- [ ] Tous les critères de la story ont une preuve identifiée. Les écarts par rapport aux cibles proposées sont chiffrés et expliqués. Joindre au moins un cas de réussite et un cas limite.
- [ ] Vérifier Classique avec clavier et souris, Tablette en portrait et paysage, Pencil avec pression, doigt en **Vue** puis **Créer**, paume, deux doigts pendant un tracé et retour après mise en arrière-plan. Comparer Safari et l’application installée sur matériel réel.
- [ ] Lire un v3 et un v4, annuler jusqu’à la scène d’origine, rétablir, sauvegarder, réimporter et remixer. Essayer une capacité inconnue, un lien invalide et un échec de stockage. Aucune session en cours ne doit disparaître.
- [ ] Vérifier le repli graphique et la restauration après perte de contexte. Revenir à tous les réglages neutres. Vérifier l’absence d’actions ou de caches parasites dans l’historique et le fichier.
- [ ] Présenter les deux images dans un ordre alterné à une personne qui découvre la scène. Lui faire indiquer le premier élément remarqué, le chemin pour atteindre la porte et la matière qu’elle reconnaît. Noter ses mots et la position de la caméra. Refaire le trajet en jeu.
- [ ] Consigner la décision de l’étape dans la revue de changement. Une fonctionnalité expérimentale désactivée reste signalée comme telle.

### Fiche de résultat à copier

| Champ | À renseigner |
| --- | --- |
| Story et critère | QV-… / …-… |
| Révision, appareil, moteur et profil | … |
| Scène, graine, plan, temps et dimensions | … |
| Valeurs comparées, qualité demandée et active | … |
| Témoin, résultat, écart et unité | … |
| Captures, JSON et journal de mesure | … |
| Observation de la personne qui essaie | … |
| Décision, risque restant et vérification suivante | … |
