[Retour au dossier](README.md) · [Essayer les six modes](planche.html) · [Planche commentée](reperes.html) · [Gestes](02-gestes.md)

# 01 · Composition de l’atelier

**Le canevas remplit la fenêtre.** L’interface s’organise autour de la zone où l’on travaille. Sur le [PNG choisi](assets/atelier-ipad.png), l’île s’étend à peu près de 28 à 89 % de la largeur et de 13 à 74 % de la hauteur. L’anneau blanc posé sur la pelouse appartient à la scène 3D. Il suit la surface, la perspective et le rayon réel.

## Mesures de référence

Le fichier source mesure **1 501 × 1 048 pixels**. Les mesures ci-dessous sont des estimations sur l’image, hors ombres. La colonne de droite traduit la composition dans une fenêtre de conception **1 194 × 834 pixels CSS**, sans marge système additionnelle. La taille utile dépend de la fenêtre et des marges système de l’appareil. L’origine des coordonnées est le coin supérieur gauche.

| Repère | Groupe | Image · x, y, largeur × hauteur | Cible web · x, y, largeur × hauteur |
| --- | --- | --- | --- |
| A | Projet | 40, 36, 250 × 46 | 32, 29, 200 × 36 |
| B | Annuler / Rétablir | 306, 36, 105 × 46 | 244, 29, 88 × 36 |
| C | Réglages | 1 254, 34, 56 × 50 | 998, 27, 44 × 40 |
| D | Jouer | 1 330, 36, 131 × 46 | 1 058, 29, 104 × 36 |
| E | Palette de l’outil | 42, 302, 68 × 376 | 34, 240, 54 × 300 |
| F | Barre des modes | 428, 916, 645 × 86 | 341, 729, 512 × 68 |

La somme des six rectangles de l’image donne environ 106 200 pixels sur 1 573 048, soit **6,75 %**. C’est un indicateur de place visuelle, distinct des zones interactives. L’objectif de 8 % s’applique à cette fenêtre, au repos, en taille de texte normale, sans fiche ouverte. Les cibles agrandies et l’accessibilité ont priorité sur ce ratio.

Les changements intentionnels face à l’image sont limités. L’historique gagne quelques pixels pour deux zones de 44. La palette répartit mieux les cibles Ajouter et Creuser. La valeur numérique a sa propre cible. Les textes et les icônes restent indépendants de la résolution du canevas.

## A à D · Commandes globales

- **Projet.** Le symbole de comète et le nom forment un seul bouton avec chevron. Nom sur une ligne, ellipses en fin de ligne si nécessaire. Nom intégral dans le menu et le nom accessible. Les changements non enregistrés s’indiquent par un point et le libellé « Modifications non enregistrées » dans le menu. Réserver la place du point pour éviter de décaler le nom.
- **Historique.** Deux boutons contigus de 44 × 44 dans une capsule de 88 × 36. Flèches de 18 à 20. Garder la place des actions indisponibles. Atténuer l’icône et exposer le véritable état désactivé. Après validation, le libellé peut préciser « Annuler le trait » ou « Rétablir le pont de 4 dalles ».
- **Réglages.** Bouton à deux curseurs, icône de 19, zone active 44 × 44. Ouvre les sections décrites dans [Scènes, réglages et jeu](04-parcours.md). Un indicateur discret avec libellé signale une capacité proche de la limite.
- **Jouer.** Triangle plein et texte sombre sur abricot. Le même emplacement devient **Éditer** en jeu. Pendant l’enregistrement d’une pose, le libellé d’aide indique la raison de l’indisponibilité.

Le haut reste ouvert entre B et C. Un éventuel sélecteur **Créer / Vue** au doigt ou un bandeau **Test en cours** y apparaît uniquement dans l’état concerné. Si l’espace manque, voir les règles de repli.

## E · Palette réversible

En mode Modeler, le fond fait **54 × 300**. Le centre se situe vers 47 % de la hauteur. La main qui ne dessine pas règle la taille. La palette peut passer à droite en miroir, sans inverser l’ordre des modes, des libellés ni le sens des curseurs.

| Position locale verticale | Visuel | Zone active | Résultat |
| --- | --- | --- | --- |
| 0 à 44 | Forme en volume de 24 et chevron | 54 × 44 | Ouvrir les cinq formes |
| 44 à 88 | Disque Ajouter de 28 | 54 × 44 | Sélectionner l’ajout |
| 88 à 132 | Disque Creuser de 28 | 54 × 44 | Sélectionner la soustraction |
| 132 à 212 | Piste verticale de 8, poignée de 18 | 54 × 80 | Régler le rayon, plus grand vers le haut |
| 212 à 256 | Valeur « 0,46 » | 54 × 44 | Saisir une valeur ou la régler par pas |
| 256 à 300 | Pastille de couleur de 32 | 54 × 44 | Ouvrir Couleur |

Chaque intervalle s’arrête avant le début du suivant. La piste peut dépasser visuellement dans son espacement de quelques pixels. Ses événements restent bornés à sa ligne au départ du geste. Une fois saisie, elle garde le doigt même si celui-ci glisse au-dessus de Creuser. La valeur apparaît aussi à côté du pouce, vers l’intérieur du canevas, pendant le réglage.

La palette suit le mode. Garder l’axe de la piste stable entre Modeler, Peindre, Teinter et Animer. Pour Objets et Logique, privilégier des commandes propres à la sélection. Les places inutilisées sont supprimées. [Contenu par outil](03-outils.md).

## F · Barre des modes

Largeur 512, hauteur 68, coins de 24, marge basse de 37. Six cellules de 82 × 60, espacées de 2, avec 5 de marge horizontale et 4 de marge verticale. Chaque cellule entière est activable. L’icône sculptée de 28 à 34 de haut a une lumière douce venant du haut gauche. Le libellé de 13 à 14 est centré. L’outil actif porte une petite pastille chaude derrière le texte, un traitement typographique renforcé et un état sémantique sélectionné.

| Ordre fixe | Libellé exact | Motif à produire | Indice de reconnaissance |
| --- | --- | --- | --- |
| 1 | Modeler | Masse d’argile avec ébauchoir | Creux au centre, terre cuite |
| 2 | Peindre | Pinceau oblique | Pointe verte et manche miel |
| 3 | Teinter | Deux gouttes | Bleue et corail, silhouettes décalées |
| 4 | Animer | Coup de vent | Deux volutes bleu pâle |
| 5 | Objets | Deux cubes arrondis | Vert jade, deux échelles |
| 6 | Logique | Trois nœuds reliés | Triangle doré asymétrique |

Préparer six ressources transparentes séparées, dans des cadres optiques de 40 × 36 avec variantes haute densité. Conserver une silhouette distincte à 28. Le texte reste du texte et chaque icône décorative a un équivalent fourni par le libellé. Les flèches, chevrons, curseurs, signes d’opération et commandes de lecture emploient une même famille de pictogrammes simples. Conserver la comète du produit.

## Surfaces temporaires

| Surface | Ancrage proposé | Contenu et sortie |
| --- | --- | --- |
| Choix rapide | À 12 de la palette, du côté intérieur, largeur 260 à 304 | Forme, couleur ou mouvement. Le choix simple ferme la liste et rend le focus. |
| Fiche d’outil | Entre la palette et le centre, largeur 312, hauteur bornée par les barres | Titre, fermer, réglages courants puis sections dépliables. La zone centrale défile. |
| Réglages ou Projet | Sous le bouton d’origine, largeur 320 à 360 | Navigation interne avec Retour et Fermer. Le menu garde le contexte du projet. |
| Fichiers | Fenêtre modale centrée, largeur maximale 760 | Galerie et opérations longues. En fenêtre étroite, occupe l’espace utile. |
| Message | Au-dessus de F, sur fond lisible | Confirmation brève ou erreur persistante avec issue. Ne masque pas une action de validation. |
| Pose, test ou placement | Bandeau compact réservé à l’état | Une action principale et une sortie explicite. Garder la cible 3D dégagée. |

Une seule fiche secondaire est ouverte à la fois. Les sous-pages remplacent son contenu. Fermer par le bouton, par Échap ou par un premier toucher extérieur qui est consommé. Une fiche de réglages peut rester ouverte pendant un ajustement. Pour dessiner de nouveau, la fermer. Une opération en attente de validation garde ses propres boutons jusqu’à la décision. Une modale isole le canevas et rend le focus à sa fermeture.

Afficher d’abord le rendu et les guides, puis l’aperçu de l’outil, les barres, les fiches et les messages. Les fenêtres modales et les confirmations passent au premier plan. Un calque inactif ne bloque ni le pointeur ni le focus. La mise à jour d’un panneau ne déplace jamais la caméra pour lui faire de la place.

## Palette et typographie

Les couleurs sont des valeurs de production proposées à partir de l’image. Les rapports indiqués sont calculés pour les aplats opaques. Vérifier à nouveau tout fond translucide sur Jour, Nuit et Crépuscule.

| Usage | Couleurs de premier plan et de fond | Contraste approximatif |
| --- | --- | --- |
| Texte courant | `#FAF9FC` sur `#1C2335` | 14,9 pour 1 |
| Texte secondaire en fiche | `#BFC8DC` sur `#293248` | 7,6 pour 1 |
| Action principale | `#1C2335` sur `#FBB679` | 9,0 pour 1 |
| Mode actif | `#FFC185` sur `#4F4344` | 6,0 pour 1 |
| Erreur sur l’atelier | `#FFAD9F` sur `#1C2335` | 8,8 pour 1 |
| Limite fonctionnelle d’un champ | `#8896AF` sur `#293248` | 4,3 pour 1 |

Utiliser la police système du terminal, des chiffres tabulaires et des tailles relatives. Base de 16 pour les champs et le corps, 17 pour les en-têtes, 15 à 16 pour les actions globales. Interligne de 1,35 à 1,5 hors commandes compactes. Le signe de l’opération, la forme du curseur, une coche et les libellés doublent les changements de couleur.

- Espacements internes de 4, 8, 12, 16 et 24. Rayon de 14 sur les fiches internes et 20 à 24 sur les surfaces flottantes. Les contrôles d’une même liste partagent leur fond.
- Ombre de contact douce sous les groupes, sans halo. Fond suffisamment dense pour isoler les commandes du ciel. Prévoir une variante opaque. Éviter de flouter la totalité de la scène.
- Afficher immédiatement l’état enfoncé. Ouverture de fiche en 140 à 180 ms, fermeture en 120 ms. Un fondu court ou une apparition instantanée remplace tout déplacement si la réduction des animations est activée. L’empreinte du pinceau suit le geste sans interpolation décorative.

## Adaptation à la fenêtre

Calculer les positions dans le rectangle utile, avec une marge extérieure égale au plus grand de la marge de dessin et de la zone sûre augmentée de 8. Employer les [informations de zone sûre fournies au CSS](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/env). Recalculer après rotation, redimensionnement ou ouverture du clavier. Conserver le point visé et le mode. Ne pas agrandir toutes les commandes proportionnellement à l’écran.

| Espace utile | Traitement attendu |
| --- | --- |
| Paysage à partir de 1 024 de large, hauteur ≥ 700 | Taille nominale, F centrée, E proche du pouce. Le surplus de largeur profite au décor. |
| 768 à 1 023 de large, dont portrait 834 × 1 194 | Marges de 20 à 24, F toujours sur une ligne, E réversible. Fiche latérale si au moins 420 restent pour le canevas, sinon volet bas. |
| 560 à 767 de large | Raccourcir le nom du projet. Réduire les marges à 12. F s’ajuste à la place disponible. Volet défilant au-dessus de F. |
| Moins de 560, ou texte qui ne tient plus | A devient le symbole Projet avec son nom accessible. B, C et D conservent leurs cibles. F affiche l’outil actif et « Tous les outils », qui ouvre les six choix en grille. Si besoin, grouper l’historique derrière un bouton nommé. |
| Moins de 520 de haut, clavier logiciel ou très fort zoom | Replier E en bouton d’outil, puis proposer les réglages dans une fiche défilante. Garder le champ focalisé, sa validation et la sortie visibles. L’édition du canevas attend la fermeture du clavier. |

Les contraintes de hauteur et de lisibilité priment sur la largeur. Un volet bas occupe au départ au plus 45 % de la hauteur utile, puis peut s’étendre pour une tâche complexe. En portrait, maintenir la composition autour du sujet 3D, sans étirer l’image ni couper la barre inférieure. À la souris, les mêmes emplacements restent stables et les infobulles peuvent préciser les raccourcis.

## Contrats d’accessibilité

La cible de **44 × 44 pixels CSS** est un choix web de la V2 inspiré de la taille par défaut de 44 × 44 points indiquée par [Apple pour iPadOS](https://developer.apple.com/design/human-interface-guidelines/accessibility). Les unités dépendent du contexte. Le [critère WCAG 2.2 de taille minimale](https://www.w3.org/TR/WCAG22/#target-size-minimum) définit séparément un seuil de 24 pixels CSS avec exceptions. Ne pas englober deux commandes dans la même cible élargie.

- Conserver un contraste minimal de 4,5 pour 1 pour le texte courant et de 3 pour 1 pour les limites et états nécessaires. Contrôler [le texte](https://www.w3.org/TR/WCAG22/#contrast-minimum) et [les composants](https://www.w3.org/TR/WCAG22/#non-text-contrast) sur les fonds réellement composités.
- Ordre de lecture proposé — projet, historique, réglages, jeu, modes, palette, canevas. Le focus visible utilise un double contour clair et sombre. Le rail se déplace sans réordonner les commandes pour les technologies d’assistance.
- Une fiche nomme son titre et sa sortie. Les erreurs importantes sont annoncées. Réserver les annonces de taille à la fin du réglage. Ne pas vocaliser toutes les images, coordonnées ou variations du curseur.
- Vérifier les libellés à 200 %, le contrôle vocal et VoiceOver. Offrir des listes pour choisir objets, gadgets et connexions. La couverture des commandes ne suffit pas à établir l’accessibilité complète de la sculpture libre en 3D.
