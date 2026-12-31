[Retour au dossier](README.md) · [Essayer les six modes](planche.html) · [Gestes](02-gestes.md) · [Parcours](04-parcours.md) · [Inventaire](07-correspondance.md)

# 03 · Les six outils de création

## Un comportement commun

**Toucher un mode inactif** l’active et remplace la palette latérale. La scène reste en place. **Toucher le mode actif** ouvre ou ferme sa fiche. **Maintenir un mode** environ 420 ms l’active et ouvre directement sa fiche. Une dérive supérieure à 8 pixels annule cet appui long. Relâcher après ouverture ne déclenche pas un second toucher. Le clavier et le lecteur d’écran ont une action nommée « Réglages de l’outil ».

La première utilisation peut afficher « Touchez à nouveau Modeler pour ses réglages ». Les boutons de palette ouvrent directement le bon sous-ensemble. Un changement de mode ordinaire ferme les choix rapides, conserve les paramètres et réinitialise les aperçus sans contenu. Une pose en attente, un test ou un fil en cours doit d’abord être résolu. Le changement ne crée aucune action dans l’historique.

| Mode | À portée du pouce | Dans la fiche | Geste principal |
| --- | --- | --- | --- |
| Modeler | Forme, Ajouter, Creuser, Détail, taille, pression, couleur | En continu / Tampon, fusion, précision, matière, texture | Construire ou retirer du volume |
| Peindre | Texture, surface ou air, taille, couleur | Étirement, opacité, matière, mélangeur | Tirer un ruban sur le décor ou dans l’espace |
| Teinter | Canaux, taille, couleur si active | Teinte, matière, texture | Modifier uniquement les propriétés cochées |
| Animer | Mouvement, pause, taille | Intensité, cycle des couleurs | Donner un mouvement à la matière |
| Objets | Catalogue, placer / sélectionner, transformation | Copies, courbure, échelle, rotation, teinte, étiquette | Poser une instance ou tirer une série |
| Logique | Ajouter, sélectionner, relier, tester | Paramètres, connexions, cible, signaux | Donner un comportement au monde |

Les paramètres partagés gardent leur valeur entre modes. Reprendre notamment le pigment et le rayon. Un réglage de brosse ne modifie aucune création passée. Une action sur une sélection nommée modifie cette sélection. Afficher « Prochain objet » ou le nom de l’objet pour distinguer ces cas.

## 1 · Modeler

**État de la référence.** Sphère, Ajouter, En continu, rayon 0,46, pigment terre cuite. Aucun panneau ouvert. Afficher la dernière opération par le bouton enfoncé et par le contour du pinceau.

- **Forme** ouvre une grille de cinq miniatures légendées, Sphère, Cube, Cylindre, Capsule, Anneau. La forme choisie remplace celle du rail. Garder les cinq choix visibles ensemble sur iPad. Changer de forme ne dépose rien.
- **Ajouter / Creuser** sont exclusifs. Toucher l’opération déjà sélectionnée la conserve. Au changement, afficher brièvement son nom et actualiser l’empreinte. Une soustraction dans le vide ne consomme aucune annulation.
- **En continu** suit la surface du début du trait pour éviter de grimper sur le matériau que l’on vient de déposer. Un contact immobile produit une seule touche. Un trait résultant d’un miroir ou d’une rosace reste une opération.
- **Tampon** produit une seule empreinte par validation, éventuellement répétée par symétrie. Le [placement au doigt](02-gestes.md) reste ajustable après le lever. La forme peut être reposée plusieurs fois sans rouvrir la fiche.
- **Pression** règle le relief maximal au contact d’une surface. Le Pencil fait varier la profondeur sans changer la largeur. Dans l’air, la pression fait varier toutes les dimensions de la forme.
- **Détail** remplace les opérations de sculpture par **Affiner**, **Alléger** et **Réinit.** La taille du pinceau délimite la zone de densité. Chaque geste se défait en une fois et conserve les volumes d’origine.
- **Fusion** ajuste le raccord pour les prochaines touches. **Précision de la scène** lance un recalcul global. Séparer ce dernier réglage dans une section explicitement nommée, indiquer le coût possible et ne recalculer qu’à la validation.

**Exemple de prise en main.** Choisir Cube, activer Tampon et poser une base. Revenir à Sphère, sélectionner Creuser, puis viser le haut. Annuler une fois doit restituer le cube plein sans retirer la base.

## 2 · Peindre

Le bouton de texture ouvre les cinq profils de matière. Un contrôle à deux états affiche **Surface** ou **Air** en toutes lettres à l’ouverture, puis un symbole distinct sur le rail. Le raccourci et le guide Surface pilotent la même valeur.

- En **Surface**, projeter le ruban sur une cible compatible. En cas de perte de surface, suspendre le dépôt et montrer « Aucune surface ici. Passer dans l’air » entre deux gestes. Éviter de relier deux points à travers un trou par un trait involontaire.
- Dans **Air**, fixer le plan perpendiculaire à la vue au début du trait. Un plan discret peut apparaître au premier contact. Changer de caméra après le geste révèle le ruban dans l’espace.
- **Étirement** règle l’allongement des touches. **Opacité** module leur couverture. Éviter de présenter la taille comme une valeur en pixels écran. Un changement de zoom ne change pas le rayon en unités du monde.

**Exemple.** Choisir Brins et Mousse clairière, suivre la pelouse, passer dans l’air et dessiner un ruban de lumière. Annuler retire uniquement le ruban. Le groupe d’herbe reste sur la pelouse.

## 3 · Teinter

La première section de la fiche affiche **Ce qui change** avec trois cases indépendantes. Par défaut, **Teinte** et **Matière** sont cochées. **Texture** reste décochée. Le rail indique le nombre de canaux actifs et propose un accès direct à cette section.

| Canal | Change | Préserve si décoché |
| --- | --- | --- |
| Teinte | Pigment et mélange choisi sur les cibles compatibles | Couleur d’origine |
| Matière | Cire ou métal, rugosité, lueur | Réponse à l’éclairage |
| Texture | Profil, épaisseur, relief | Silhouette des touches et aspect du grain |

Si toutes les cases sont décochées, laisser le choix visible, désactiver l’application et proposer « Choisissez au moins une propriété ». Une instance du catalogue accepte la teinte. Pour sa matière ou sa texture non gérée, indiquer « Sur cet objet, seule la teinte est modifiable ». Sur un ruban, la finition et le profil peuvent concerner le trait entier. Mettre en évidence l’étendue réelle de la modification.

**Exemple.** Décocher Teinte, régler la rugosité, puis passer sur une pierre. L’éclairage change sans décolorer la mousse. Une annulation restitue la finition d’origine.

## 4 · Animer

Choisir un mouvement, régler l’intensité et balayer une sculpture ou un ruban. Le bouton de pause suspend l’affichage des effets et indique **Reprendre**. Il conserve les effets affectés. Les objets qui doivent suivre une trajectoire passent par **Logique → Moteur** ou **Pose clé**.

| Libellé V2 | Identifiant de rendu | Effet attendu |
| --- | --- | --- |
| Immobile | 0 · None | Retirer le mouvement. « Effacer tous les effets » remet également le cycle des couleurs à zéro. |
| Brise | 1 · Wave | Ondulation, utile sur les brins |
| Frisson | 2 · Boil | Petites variations de surface |
| Courant | 3 · Flow | Écoulement directionnel |
| Vapeur | 4 · Evaporate | Dispersion ascendante |
| Pulsation | 5 · Throb | Variation rythmée du volume apparent et de la lumière |

Le **cycle des couleurs** est indépendant du mouvement. Une ligne de synthèse indique si seule la couleur varie. Éviter d’animer simultanément toutes les miniatures. En mode de réduction des mouvements, les aperçus ne s’animent que sur demande. Un ruban touché peut recevoir l’effet sur toute sa longueur.

## Réglages transversaux de la matière

**Couleur** réunit les neuf pigments existants et une couleur personnalisée. Sur iPad, placer deux rangées de cinq cibles. Une coche et le nom du pigment complètent la couleur. L’échantillon du rail conserve le pigment de travail quand la fiche se ferme.

| Pigment | Valeur | Pigment | Valeur | Pigment | Valeur |
| --- | --- | --- | --- | --- | --- |
| Terre cuite | `#D47C4B` | Ocre doré | `#E2A857` | Argile ivoire | `#DFD3C3` |
| Mousse clairière | `#4F9D59` | Sauge profonde | `#388E84` | Azur céleste | `#4A86B8` |
| Braise corail | `#C8523B` | Écorce brune | `#6E5243` | Acier poli | `#8C96A0` |

**Mélangeur** affiche le nombre de gouttes et les commandes Ajouter, Mélanger / Arrêter et Réinitialiser. Ajouter lance le mélange. À sept gouttes, indiquer avant l’ajout que la plus ancienne sera remplacée. Réinitialiser revient au pigment courant seul et arrête la rotation. **Variation** conserve sa valeur séparément.

La sphère dans **Matière** se tourne au doigt et suit la couleur et l’éclairage de la scène. **Matière** offre Cire — Argile — Métal sur un axe avec repère central, Rugosité et Lueur. **Texture** montre les cinq profils avec un vrai échantillon visuel sur fond neutre. Les noms Velours, Gouache, Brins, Mosaïque et Nuage correspondent dans l’ordre aux profils 0 à 4, suivis d’Épaisseur et Relief. Ne pas modifier les identifiants des scènes lors du changement de vocabulaire.

### Valeurs proposées au premier usage

Les valeurs d’un projet chargé prévalent pour les paramètres du projet. Conserver les valeurs intermédiaires déjà enregistrées, même si elles ne tombent pas sur un cran du contrôle.

| Paramètre | Plage | Départ | Portée |
| --- | --- | --- | --- |
| Rayon | 0,01 à 2,20 | 0,46 | Outil commun |
| Fusion | 0,02 à 0,85 | 0,24 | Prochaine opération |
| Précision | 0,40 à 1,55 × | 1,00 × ou valeur du projet | Toute la sculpture |
| Étirement / opacité | 0,5 à 2,8 × / 15 à 100 % | 1,25 × / 96 % | Ruban suivant |
| Variation des couleurs | 0 à 45 % | 8 % | Pigments du geste |
| Cire à métal | −1 à 1 | 0, argile | Finition |
| Rugosité / lueur | 0 à 100 % / 0 à 100 % | 58 % / 0 % | Finition |
| Épaisseur / relief | 0,70 à 1,85 × / 0 à 100 % | 1,00 × / 12 % | Texture |
| Intensité du mouvement / cycle | 10 à 140 % / 0 à 100 % | 70 % / 0 % | Effet |

## 5 · Objets

Le premier bouton latéral ouvre le catalogue. Prévoir deux colonnes sur tablette avec une miniature, un nom et, à la sélection, une indication du coût. Les éléments de départ sont **Dalle, Pilier, Rocher, Cristal, Buisson et Arche**. Les scans importés apparaissent à la suite, identifiés comme tels. Un filtre « Importés » apparaît si la collection le justifie.

### Placer une série

1. Choisir Dalle. La commande **Placer** est active. Afficher « Touchez pour poser, glissez pour répéter » et une alternative **Deux points**.
2. Poser un élément ou définir un segment par glissement ou deux contacts successifs. Sous le seuil actuel de 0,25 unité de distance, afficher un seul exemplaire. Au-delà, répartir le nombre choisi, avec un aperçu de l’arc.
3. Montrer le nombre réel avant validation. Afficher **Scène dense** à partir de 800 000 points et **Au-delà de 1 M** après un million. Conserver la série entière.
4. Confirmer la série en une opération. **Annuler** retire l’ensemble. Les copies partagent la même source. En mode doigt, l’aperçu reste ajustable comme un tampon.

### Sélectionner et ajuster

Un toucher en **Sélectionner** désigne une instance. Une liste offre le même accès si elle est masquée. Un second geste la déplace dans le plan choisi. **Sol** conserve la hauteur. **Surface** suit la pente. **Hauteur** agit uniquement sur Y. **Vue** suit le plan de l’écran. Les champs X, Y et Z permettent une position précise.

Dans l’éditeur, **Afficher la grille** et **Aimanter** sont indépendants. Les pas **0,10 m**, **0,25 m**, **0,50 m** et **1 m** restent accessibles d’un toucher dans la fiche. Un point orange indique le pivot retenu. Le groupe se déplace d’un bloc. **Cadrer** centre l’orbite et laisse la place à **Vue précédente**. Sur le plateau, **Réglages → Décor de l’atelier** permet de rendre les voisins visibles, atténués ou masqués.

| Réglage | Plage et valeur initiale | Contexte |
| --- | --- | --- |
| Copies | 1 à 10, départ 4 | Série en placement |
| Courbure | −0,60 à +1,80 m, départ +0,45 m | Au moins deux copies |
| Taille | 0,40 à 2,00 ×, départ 0,90 × | Instance ou prochain placement |
| Rotation | 0 à 360°, pas 15°, départ 0° | Axe vertical |
| Teinte | 0 à 85 %, départ 0 % | Pigment et force appliquée à l’instance |
| Étiquette | 32 caractères au plus | Instance sélectionnée, réutilisable par une zone |

À l’ouverture d’un atelier vide, **Disque de sol** est une pièce indépendante. La sélectionner fait apparaître **Retirer le sol** dans la barre au-dessus des modes. Il reste disponible dans le catalogue.

En entrant dans un groupe, désaturer le ciel et le reste de la scène. Garder les membres actifs en couleur et masquer les repères du jeu. En modifiant un modèle, garder le plateau et un rappel estompé du décor. **Sortir** retrouve le niveau précédent. Les vignettes et le jeu conservent les couleurs de la scène.

Nommer la cible avant toute modification. Supprimer une instance garde sa source dans le catalogue. Si elle est visée par un gadget, afficher le nombre de références concernées et proposer une réaffectation ou la suppression avec détachement explicite. Annuler récupère l’instance et ses liens. Une simple sélection ou un déplacement nul ne pousse aucun historique.

## 6 · Logique

Le rail de Logique remplace les commandes du pinceau. **Ajouter**, **Sélectionner**, **Relier** et **Tester** sont accessibles sans survol. La fiche présente **Gadgets**, **Propriétés** et **Fils**. Le graphe est visible dans le décor en édition logique et pendant le test. Les autres modes et le jeu masquent les boîtiers.

| Gadget | Données à exposer | Comportement à expliquer |
| --- | --- | --- |
| Zone | Sphère ou boîte, rayon ou demi-axes, atténuation, personnage ou étiquette | La cible détectée fait varier le signal. Signaler une étiquette absente. |
| Horloge | Croissant, décompte, boucle, ping-pong, durée de 0,1 à 600 s | Une entrée peut moduler et relancer le cycle. |
| Moteur | Cible, déplacement XYZ, rotation, vitesse continue | Avec signal, course en mètres et degrés. En continu, vitesse en m/s et degrés/s. |
| Pose clé | Cible ou ciel seul, transition douce, maintien, enregistrement | Modifier la pose ou la lumière pendant l’enregistrement puis valider. Conserver la clé technique `keyframe`. |
| Relais | Position, rayon, entrée éventuelle | Point de retour de la partie. Un fil remplace la détection de proximité. |
| Orbe | Position, rayon, condition d’entrée, signal individuel ou collectif | La collecte peut dépendre d’un autre signal. |
| Son | Timbre, gamme, degré, volume, Écouter, état muet | Le son réagit au signal. Toujours montrer aussi une activité visuelle. |

### Relier sans viser un port minuscule

Sélectionner une source puis **Relier la sortie**. Élargir la zone de visée des boîtiers compatibles. La liste **Relier à** propose exactement les mêmes destinations. Depuis une destination, **Ajouter une source** suit la même règle. Un fil en cours a une extrémité libre et une commande **Annuler le fil**.

Autoriser les connexions d’un niveau vers un niveau strictement supérieur, en permettant de sauter un niveau. Ordre des niveaux — Zone, puis Horloge, puis Relais ou Orbe, enfin Moteur, Pose clé ou Son. Refuser les doublons, retours et liens dans un même niveau, avec motif lisible. Quand plusieurs cibles se recouvrent, présenter leurs noms au lieu de choisir arbitrairement.

Avec plusieurs entrées, proposer Maximum, Produit et Moyenne pondérée. Montrer le poids de chaque entrée uniquement en mode pondéré. Pour une sortie d’orbe, indiquer **Cet orbe** ou **Tous les orbes**. **Retirer le fil** supprime seulement cette liaison. Supprimer un gadget avec des fils affiche le nombre de liaisons concernées. Annuler les restaure ensemble.

### Enregistrer une pose, tester et jouer

- **Enregistrement.** Ouvrir une copie de travail avec bandeau fixe « Enregistrement de pose », **Annuler** et **Valider la pose**. Autoriser position, angle, échelle, couleur, teinte et ciel selon la cible. Verrouiller modes, fichiers, jeu et historique global. Valider enregistre les seules différences. Annuler restitue la pose et le ciel initiaux.
- **Test.** Si le graphe est vide, proposer d’ajouter un gadget. Sinon, **Tester** lance une simulation isolée. Le contact ou le déplacement au doigt place une sonde qui remplace le personnage. Une liste montre les valeurs de 0 à 100 %. Pause, reprise, son et arrêt restent accessibles. La sonde n’exige aucun survol.
- **Sortie.** Arrêter rétablit le repos. Jouer depuis le test démarre une nouvelle partie avec la physique. Les signaux, poses simulées, orbes collectés et relais de la session ne deviennent jamais des données d’édition.

**Parcours de référence.** Placer une Dalle, puis une Horloge en ping-pong et un Moteur qui cible la dalle. Régler le déplacement vertical à 1 m, relier l’horloge au moteur et tester. La dalle doit monter et redescendre. Arrêter, vérifier le repos, puis monter sur la dalle en jeu et revenir à l’édition.
