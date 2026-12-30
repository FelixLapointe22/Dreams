[Retour au dossier](README.md) · [Atelier](01-atelier.md) · [Outils](03-outils.md)

# 02 · Doigt, Pencil et caméra

**Règle centrale — le geste qui sert à regarder ne modifie jamais le projet.** Le Pencil peut marquer dès le contact. Avec les doigts seuls, l’éditeur doit distinguer l’amorce d’un trait de celle d’un pincement. Les durées et distances ci-dessous sont des valeurs de départ à éprouver sur tablette.

## Choisir comment travailler

Dans **Réglages → Gestes**, proposer **Automatique** par défaut, **Pencil et caméra** et **Doigt**. Afficher la règle courante en une phrase. Les profils sont des préférences locales, indépendantes du document.

| Profil | Un doigt dans le canevas | Deux doigts dans le canevas | Pencil |
| --- | --- | --- | --- |
| Automatique, avant toute pointe reconnue | Comportement Doigt | Zoom et déplacement | Le premier contact de la pointe utilise l’outil et active le profil Pencil pour la session |
| Pencil et caméra | Orbite autour du point visé | Pincement pour zoomer et déplacement du centre pour recadrer | Outil actif, pression si pertinente |
| Doigt · Créer | Outil actif avec protection contre le pincement | Zoom et déplacement | Même outil, sans changer de profil explicite |
| Doigt · Vue | Orbite | Zoom et déplacement | Conserve l’outil de précision si une pointe est disponible |

**Créer / Vue** s’affiche au premier usage tactile sans Pencil, au centre du haut ou dans la palette si l’espace manque. Le mode initial est Créer. Le premier geste est traité selon les règles ci-dessous, sans obliger à répondre à une question. À l’entrée dans le profil Pencil, une indication discrète « Le doigt déplace la vue » propose **Dessiner au doigt**. Le profil automatique repart sans présumer de la présence d’un Pencil à la session suivante. Un survol éventuel ne change jamais de profil.

Dans tous les profils, le doigt, la souris et le Pencil peuvent activer les boutons. Un appareil qui ne distingue pas le stylet reste utilisable avec **Doigt**. La pression, le survol et les gestes matériels spéciaux restent facultatifs. Ces choix suivent les principes de [prise en charge du Pencil](https://developer.apple.com/design/human-interface-guidelines/apple-pencil-and-scribble) et d’[alternatives aux gestes](https://developer.apple.com/design/human-interface-guidelines/gestures).

## Répartition des contacts

Un contact reçoit un propriétaire dès le départ. Le fait de passer au-dessus d’un autre élément ne le transfère pas. Le contrôleur suit chaque identifiant de pointeur jusqu’à sa fin.

| Situation | Comportement proposé |
| --- | --- |
| Toucher un bouton, puis glisser hors de sa zone | Afficher l’enfoncement. Relâcher dehors annule le bouton et ne trace rien. |
| Toucher hors d’une fiche ordinaire | La fermer. Consommer toute cette séquence, y compris le relâchement. Un nouveau geste peut dessiner. |
| Un doigt démarre sur un curseur | La valeur suit le doigt jusqu’au relâchement, y compris hors du rail. Le doigt ne participe pas au pincement. |
| La pointe touche le canevas dégagé | Commencer le trait à la position projetée. Montrer immédiatement l’empreinte ou l’aperçu. |
| La paume touche le canevas pendant un trait au Pencil | Ignorer ces contacts pour la caméra et les outils jusqu’à leur levée. Ne jamais en faire des traits différés. |
| Le pouce ajuste la taille pendant le trait au Pencil | Accepter le contact parti du rail. Les prochains échantillons prennent le nouveau rayon. L’historique garde un seul trait. |
| Un deuxième contact demande un changement de mode, de scène ou d’opération pendant le trait | Le contrôle est temporairement indisponible. Le lever de la pointe ne déclenche pas de commande différée. |
| La pointe arrive pendant une orbite à un doigt en profil automatique | Immobiliser la caméra et sa vitesse résiduelle avant de projeter le premier point. Attendre la levée du doigt avant de le réutiliser. |
| La pointe arrive pendant un pincement déjà reconnu | Le cadrage garde la priorité. Attendre un nouveau contact de pointe après la fin du pincement. |
| Un doigt de création est encore actif quand la pointe arrive | En automatique, abandonner le geste tactile provisoire et commencer à la pointe. En profil Doigt explicite, terminer le geste en cours avant d’accepter un autre outil. |

Pendant un trait au Pencil, la première version autorise uniquement le **réglage du rayon sur le rail** en parallèle. Les contacts système, les barres et les autres doigts sur le décor ne doivent pas déplacer la surface sous la pointe. La présence d’un Pencil ne garantit pas à elle seule le rejet de la paume. Vérifier notamment la paume posée *avant* la pointe.

## Du toucher au trait au doigt

1. **Contact en attente.** En Créer, afficher une empreinte dès le premier contact valide. Conserver le premier point, le plan de travail et les points intermédiaires. Ne pas empiler d’état d’annulation.
2. **Décision.** Un relâchement bref et immobile effectue une touche unique. Pour un trait, ouvrir un geste provisoire après 6 pixels CSS de déplacement ou 90 ms de maintien. Rejouer les points gardés dans l’ordre. Un maintien immobile ne produit qu’un point.
3. **Deuxième doigt.** S’il arrive pendant l’attente ou pendant le geste tactile, retirer intégralement l’aperçu ou les modifications provisoires, puis transférer les deux contacts à la caméra. Préserver les piles Annuler et Rétablir. Cette règle vaut aussi pour une teinte et le déplacement d’un objet.
4. **Fin normale.** Au relâchement d’un trait valide et modifiant réellement la scène, inscrire une seule opération. Un geste vide ne change rien. Le tampon et les placements avec validation suivent la règle ci-dessous.
5. **Fin de navigation.** Lorsque le pincement se termine, le doigt restant ne peut pas devenir un pinceau. Attendre que tous les doigts du canevas soient relevés pour réarmer l’outil.

Un trait déjà terminé avant le deuxième contact reste une action autonome. Les intervalles ci-dessus servent à limiter le travail provisoire. Ils ne suffisent pas à prévenir les marques parasites. Il faut pouvoir revenir à l’état initial si le second doigt arrive tard.

### Cas du tampon et de la pose d’objets

- **Au doigt**, déplacer une empreinte à environ 28 pixels CSS au-dessus du contact lorsqu’une visée décalée est active. Replier ce décalage vers le bas près du bord supérieur. Montrer le point de contact et son lien avec l’aperçu. La projection 3D utilise exactement le point prévisualisé.
- Au lever du doigt, l’aperçu reste en place. On peut recadrer, ajuster la forme, la couleur ou la taille, puis toucher **Poser** ou **Annuler** au-dessus de la barre. Une pose soustractive emploie **Creuser**. Le contenu définitif correspond à l’aperçu. Un passage au jeu ou aux fichiers propose d’abord de résoudre cet aperçu.
- **Au Pencil ou à la souris**, un tampon suit la pointe jusqu’au relâchement, puis se pose directement. Proposer « Confirmer chaque pose » dans Gestes. Le tracé continu garde son retour immédiat.
- Un pincement pendant la visée initiale l’abandonne. Un pincement commencé **après** le lever d’un doigt qui a laissé un aperçu en attente garde celui-ci ancré dans le monde. L’action reste en attente.

### Caméra et aides de précision

Un glissement à un doigt en Vue fait orbiter la caméra sans retourner l’horizon. Deux doigts combinent changement d’échelle et translation. Conserver sous le milieu du pincement le point 3D initialement visé, ou utiliser le plan de la cible si le geste démarre dans le ciel. Garder les bornes du moteur et neutraliser l’inertie pendant l’édition.

Dans **Réglages → Caméra**, fournir **Recentrer**, **Rapprocher**, **Éloigner**, des boutons d’orbite par pas et un mode de déplacement à un doigt. Recentrer restaure la vue d’édition du projet, sans modifier les objets. Les commandes numériques et listes remplacent les glissements précis pour les paramètres, objets et connexions. Voir le [critère sur le glissement](https://www.w3.org/TR/WCAG22/#dragging-movements).

La forme de l’empreinte suit celle du pinceau. Ajouter utilise un contour plein et Creuser un contour interrompu avec un signe moins. En absence de cible valable, retirer la surbrillance d’application et expliquer brièvement l’action possible. Avec un appareil compatible, le survol prévisualise uniquement. Sans survol, le premier contact fournit le même repère.

## Taille et pression

Le nombre du rail indique le **rayon de base** du pinceau en unités du monde. La pression ne réécrit pas le curseur. Avec une pression exploitable, reprendre les courbes différenciées du moteur pour la sculpture, la peinture et les retouches. Offrir une option de rayon constant. Avec la souris, le doigt et les sources sans pression exploitable, prendre la taille nominale. Une valeur médiane isolée ne prouve pas l’absence de capteur.

Le rail, le champ numérique, le clavier et la molette couvrent **0,01 à 2,20**. Le premier quart de la course est consacré aux rayons de **0,01 à 0,08** pour les détails. Le milieu reste à **0,46**. Afficher deux décimales.

| Course depuis le bas | 0 % | 25 % | 50 % | 75 % | 100 % |
| --- | --- | --- | --- | --- | --- |
| Rayon | 0,01 | 0,08 | 0,46 | 1,33 | 2,20 |

Le réglage numérique accepte virgule et point, avec pas fin de 0,01 et retour au rayon initial proposé dans la fiche. Conserver une seule valeur dans le moteur. Les trois segments et leur inverse ne concernent que la conversion position–valeur. L’aide vocale lit le rayon réel.

## Interruptions

| Événement | Sortie obligatoire |
| --- | --- |
| `pointerup` valide | Intégrer la position finale du trait continu, finaliser une fois et ignorer la notification de perte de capture ultérieure. |
| Perte de capture à la souris pendant un trait continu de modelage ou de peinture | Suivre le même pointeur dans la fenêtre jusqu’au relâchement, même au-dessus des outils. Si le bouton a été relâché hors de la fenêtre, terminer au dernier point connu sans tracer au survol. |
| `pointercancel` ou perte de capture dans les autres cas | Annuler la transaction active, libérer les contacts concernés et restaurer l’état initial, historique compris. |
| Changement de fenêtre, mise en arrière-plan ou rotation pendant le trait | Abandonner le geste inachevé, neutraliser caméra et contrôles du jeu. Conserver les actions validées. |
| Rotation après pose en attente | Garder la position 3D de l’aperçu, recalculer les contrôles et ne rien poser automatiquement. |
| Clavier logiciel ou dialogue natif | Suspendre les raccourcis de scène. Rendre le focus au champ ou à l’appelant à la fermeture. |

S’appuyer sur les [Pointer Events du W3C](https://www.w3.org/TR/pointerevents3/) pour distinguer les identifiants, la capture, la pression et l’annulation. Déclarer la politique [touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action) avant le début du geste. Limiter le contrôle exclusif au canevas actif et aux curseurs concernés. Préserver le défilement des fiches et le zoom du navigateur hors surface manipulée.

## Commandes de bureau à conserver ou adapter

| Action | Raccourci proposé | Remplacement tactile |
| --- | --- | --- |
| Changer d’outil | 1 à 6 selon les outils présents | Barre des modes |
| Utiliser / orbiter / déplacer / zoomer | Clic principal / droit ou Alt + glisser / bouton central / molette | Pointe ou Créer / Vue / deux doigts / pincer |
| Rayon, opération | Crochets ou Maj + molette, X en modelage | Rail et boutons Ajouter / Creuser |
| Miroir, rosace, surface, grille | M, K, S, G | Réglages → Grille, guides et animation |
| Aimanter le pivot ou le tampon | A | Objets → Aimanter ou Réglages → Grille, guides et animation |
| Cadrer puis revenir | C, Maj + C | Cadrer puis Vue précédente dans les actions de la sélection ou les réglages |
| Annuler / rétablir | ⌘ ou Ctrl + Z, avec Maj pour rétablir, Ctrl + Y | Flèches du haut |
| Gérer les fichiers | ⌘ ou Ctrl + S | Projet → Fichiers |
| Déplacement dans le plan de vue | Maj + glisser | Vue pour le plan de l’écran, Hauteur pour Y seul |
| Supprimer la sélection | Suppr ou retour arrière hors champ | Supprimer dans sa fiche |
| Suspendre les effets / le test | Espace dans le canevas concerné | Pause du mode concerné |
| Entrer en jeu et revenir | Tab seulement si la capture de jeu a été explicitement activée, Échap pour sortir | Jouer / Éditer |
| Fermer ou interrompre | Échap du niveau le plus local vers le plus global | Fermer, Annuler ou Arrêter |

**Arbitrage à valider.** Le prototype emploie Tab globalement pour jouer. Dans la V2, la navigation au clavier doit rester possible. Par défaut, Tab parcourt les commandes et Entrée active Jouer. Un réglage facultatif conserve l’ancien raccourci dans la vue 3D avec une sortie documentée. Une saisie de texte ou un contrôle focalisé conserve ses raccourcis natifs.
