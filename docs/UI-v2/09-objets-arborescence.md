[Retour au dossier](README.md) · [Gestes](02-gestes.md) · [Outils de création](03-outils.md)

# 09 · Sélectionner un objet dans la scène ou dans la liste

**Intégrée dans l’éditeur · Validation sur iPad physique à faire · Atelier iPad · Objets**

> Quand je travaille sur un assemblage, je veux toucher ce que je vois et retrouver les pièces difficiles à viser dans une liste, pour modifier la bonne pièce sans déplacer tout le groupe.

Aujourd’hui, il faut passer par **Objets → Plusieurs → Liste** pour parcourir les groupes. La fiche répète les commandes de la palette et place les réglages de grille avant les pièces. Pour choisir le cobra sur le front du pharaon, il faut déjà comprendre comment l’éditeur organise la sélection.

**Direction retenue.** Entrer dans **Objets** permet de sélectionner immédiatement. Une petite fiche près de la cible propose les actions utiles. **Liste** ouvre à la demande une arborescence illustrée. Les deux vues partagent la même sélection. Les cases à cocher apparaissent en **Sélection multiple** et les réglages de déplacement dans **Déplacer**.

## Deux vues d’une même sélection

| [Sélection directe](assets/objets/selection-directe.png) | [Après un appui sur Liste](assets/objets/liste-ouverte.png) |
| --- | --- |
| ![Le masque est entouré dans la scène. Sa fiche apparaît à droite et trois commandes restent accessibles en bas à gauche.](assets/objets/selection-directe.png) | ![Le masque reste entouré. À gauche, sa ligne est cochée et ses quatre pièces apparaissent en retrait.](assets/objets/liste-ouverte.png) |

La seconde maquette précise le libellé **Modifier les pièces**, à utiliser dans les deux vues à la place d’« Ouvrir le groupe ». Le chevron sert à regarder ce que contient un groupe. **Modifier les pièces** permet d’agir à l’intérieur.

## Parcours de référence

Dans **La pyramide du Soleil**, ouvrir **Objets**, puis **Liste**. Déplier **Pyramide → Salle du pharaon**. Sélectionner **Sarcophage**, choisir **Modifier les pièces**, puis **Cadrer**. Masquer le décor pour retrouver la vue des maquettes et refermer la liste.

1. **Toucher la tête.** Le contour suit le masque, sa coiffe et sa barbe. Le corps et le socle restent en dehors. La fiche indique **Masque funéraire** et **Groupe de 4 pièces**.
2. **Toucher Liste.** La ligne **Masque funéraire** apparaît sélectionnée et dépliée. Les quatre vignettes permettent de reconnaître **Coiffe rayée**, **Masque d’or**, **Cobra royal** et **Barbe cérémonielle**. La caméra reste en place.
3. **Toucher Cobra royal.** Le niveau actif devient **Masque funéraire**. Seul le cobra est entouré. Sa fiche remplace celle du groupe. Fermer **Liste** conserve cette cible.
4. **Ajuster le cobra.** Choisir **Déplacer → Hauteur**, puis glisser le cobra. Les trois autres pièces restent en place. **Annuler** rétablit sa hauteur en un geste.
5. **Revenir au sarcophage.** Toucher la flèche de retour près de **Masque funéraire**. Le masque entier est de nouveau sélectionné et peut être déplacé d’un bloc.

## Comportement attendu

### Une barre courte et une fiche près de la cible

Remplacer la palette verticale d’**Objets** et la rangée **Placer / Sélectionner / Plusieurs** par une seule barre au-dessus des six outils, du côté choisi pour la palette. Conserver le projet, l’historique, la caméra et **Jouer** à leur place.

| Commande | Résultat |
| --- | --- |
| **Ajouter** | Donne accès au catalogue, à **Mes objets**, à **Nouvel objet** et à **Grouper des formes**. Conserver l’aperçu, **Poser**, **Annuler** et les séries. Une pose simple validée sélectionne le nouvel exemplaire. |
| **Liste** | Ouvre ou ferme l’arborescence, même sans sélection. Le libellé reste **Liste** et le bouton signale l’ouverture. |
| **Sélection multiple** | Active ou quitte la sélection de plusieurs éléments. Ce choix reste indépendant de l’ouverture de la liste. |

Au repos, le premier toucher sélectionne l’élément du niveau actif et affiche son nom. La fiche propose **Déplacer** et **Dupliquer**, avec **Modifier les pièces** pour un groupe ou **Modifier le modèle** pour une pièce éditable. Préserver le choix entre cet exemplaire et les copies liées, ainsi que les actions propres aux scans et au disque de sol.

En sélection simple, toucher une autre cible remplace la précédente. La croix de la fiche près de la cible désélectionne l’élément et retire son contour. La croix de la liste referme uniquement le panneau. Aucun de ces gestes ne pose d’objet.

Conserver l’accès aux réglages détaillés par un second appui sur **Objets**. Y retrouver selon la cible le cadrage, la visibilité du décor, la transformation numérique, la teinte, le renommage, les actions de groupe et la suppression avec ses confirmations. Éviter de répéter la barre et l’arborescence dans cette fiche.

### Parcourir sans perdre sa place

| Geste | Effet sur la liste et la scène |
| --- | --- |
| Toucher le chevron d’un groupe | Déplier ou replier ses enfants sur place. Conserver le niveau d’édition, la sélection, le décor et la caméra. |
| Toucher le nom ou la vignette en sélection simple | Sélectionner exactement cette ligne. Pour un descendant, son parent devient le niveau actif. Un groupe compte comme un seul élément. |
| Choisir **Modifier les pièces** | Entrer dans le groupe sélectionné, afficher son nom en en-tête et libérer la sélection. Atténuer ou masquer le décor selon le réglage existant. |
| Toucher une pièce dans la scène, liste ouverte | Mettre à jour le contour, la fiche et la ligne en un geste. Rendre la ligne visible en défilant juste assez. Seul **Cadrer** déplace la caméra. |
| Toucher **Liste** à nouveau ou la croix du panneau | Fermer uniquement la liste. À la réouverture, retrouver les branches dépliées et la position de lecture si la sélection n’a pas changé. |
| Toucher le retour du niveau actif | Remonter d’un niveau et sélectionner le groupe quitté. Montrer ce retour dans l’en-tête quand la liste est ouverte, sous le projet quand elle est fermée. À la racine, afficher **Objets** sans flèche de retour. |

À la première ouverture sur un groupe sélectionné, montrer ses enfants immédiats. Chaque ligne présente une vignette, le nom et, pour un groupe, un chevron distinct du nom. La ligne choisie porte une coche et un fond teinté. Conserver l’ordre de la scène et distinguer les exemplaires de même nom par leur étiquette ou un numéro. Une pièce cachée derrière une autre reste accessible. Si la scène est vide, afficher **Aucun objet dans la scène** et laisser **Ajouter** accessible.

### Sélectionner plusieurs éléments

- À l’activation, garder la sélection courante. Toucher une pièce dans la scène ou sa case dans la liste l’ajoute ou la retire. Le compteur indique les éléments choisis au niveau actif. Un masque entier compte pour **1** malgré ses quatre pièces.
- Limiter les cases, **Tout** et **Aucun** aux enfants directs du niveau actif. Les chevrons permettent toujours d’inspecter les autres niveaux. Pour choisir le cobra et la barbe ensemble, entrer dans **Masque funéraire** puis les cocher. Un groupe et son contenu ne peuvent jamais être comptés deux fois.
- Afficher le compteur et les actions collectives à la place de la fiche individuelle. Garder **Déplacer** et **Dupliquer** accessibles liste fermée. Proposer **Grouper** pour au moins deux éléments, sauf si le nouveau groupe reproduirait tout le groupe actif. Proposer **Ajouter au groupe** quand la sélection admissible contient exactement un groupe et des pièces voisines. Sans sélection, retirer les actions qui exigent une cible.
- En quittant la sélection multiple, garder l’unique élément restant. S’il en reste plusieurs, revenir sans cible. Fermer la liste seule ne change ni le mode ni les coches.

### Afficher les réglages au moment de déplacer

Un glissement sur une cible déjà sélectionnée conserve le déplacement direct. **Déplacer** montre les plans **Sol**, **Surface**, **Hauteur** et **Vue**, puis **Afficher la grille** et **Aimanter**. Les deux interrupteurs sont indépendants. Les pas disponibles sont **0,10 m**, **0,25 m**, **0,50 m** et **1 m**. Refermer ces réglages conserve les valeurs choisies. Les guides globaux et les raccourcis restent disponibles.

Un déplacement collectif conserve les écarts entre les pièces. Garder les poignées de rotation et de taille, ainsi que la saisie numérique. Un second doigt ou **Échap** pendant le geste restaure la position initiale. Une transformation validée produit une seule entrée dans l’historique. Un geste sans déplacement n’en produit aucune.

## Critères d’acceptation

Ouvrir `/?scene=pyramide-du-soleil` en profil **Tablette**. Exécuter le parcours au doigt en **Créer**, puis au Pencil avec les doigts réservés à la caméra en **Naviguer**.

- [ ] **Accès direct.** À 1 180 × 820, un appui sur **Objets** suffit pour pouvoir toucher une cible ou ouvrir **Liste**. Aucun choix préalable de mode, aucune grille de réglages et aucune seconde palette.
- [ ] **Même cible.** Reproduire les deux maquettes. Ouvrir et refermer **Liste** deux fois conserve le masque, ses quatre membres, le cadrage et les piles **Annuler / Rétablir**. Un seul retour **Sarcophage** est visible.
- [ ] **Navigation.** Replier et déplier le masque laisse le sarcophage actif. Choisir **Cobra royal** cible uniquement le cobra. Le retour sélectionne le masque. Un défilement dans la liste ne déplace ni caméra ni pièce.
- [ ] **Sélection multiple.** Dans le masque, cocher le cobra et la barbe. Le compteur indique deux pièces. Fermer la liste, déplacer l’ensemble puis annuler. La coiffe et le visage n’ont jamais bougé. **Tout** sélectionne quatre pièces et **Aucun** les libère.
- [ ] **Groupes.** Grouper le cobra et la barbe dans le masque. Le nouveau sous-groupe compte pour un élément. Le déplier montre deux pièces. Annuler le regroupement rétablit les quatre lignes d’origine, sans doublon.
- [ ] **Ajout.** Ouvrir **Ajouter**, choisir une dalle et annuler l’aperçu. Aucune dalle ne reste dans le projet. Répéter avec **Poser** et retrouver le même exemplaire sélectionné dans la scène et dans la liste.
- [ ] **Précision.** Déplacer en hauteur avec aimantation à 0,50 m et grille masquée. Vérifier le pas sur Y et la stabilité de X et Z. Refaire le geste puis l’interrompre avec un deuxième doigt. La position et l’historique restent inchangés après l’interruption.
- [ ] **Intégrité.** Dupliquer le masque, vérifier les quatre pièces de la copie puis annuler. Les liens des originaux restent intacts. Sauvegarder et rouvrir la scène conserve les groupes. Les coches, la fiche et les contours restent propres à l’édition et disparaissent en jeu.
- [ ] **Adaptation.** En portrait, en fenêtre étroite et avec la palette à droite, garder la cible et les actions accessibles. Si la fiche manque de place, la déplacer de l’autre côté ou au-dessus des outils sans recadrer la scène. Tester une liste longue et des noms longs.
- [ ] **Accessibilité.** Prévoir des cibles tactiles distinctes d’au moins 44 × 44 px CSS. Au clavier et avec VoiceOver, annoncer le nom, l’état déplié et la sélection. Après fermeture au clavier, rendre le focus à **Liste**. Vérifier aussi la souris, **Maj + clic** et **Échap**.

## Repères pour l’intégration

- [assemblyPanel.ts](../../src/ui/assemblyPanel.ts) et [objectPanel.ts](../../src/ui/objectPanel.ts) construisent les listes et les actions actuelles. Partager la sélection de [assemblySystem.ts](../../src/editor/assemblySystem.ts) et garder les branches dépliées dans l’interface. Aujourd’hui, `browseGroup` change le niveau et vide la sélection. Un simple chevron doit seulement modifier l’affichage.
- [cloneGroups.ts](../../src/editor/cloneGroups.ts) distingue les éléments sélectionnables (`units`) des pièces rendues (`ids`). Compter les premiers pour la sélection multiple et utiliser les secondes pour le contour et les transformations. Réutiliser [objectThumbnail.ts](../../src/ui/objectThumbnail.ts) pour les modèles et prévoir les vignettes des groupes sans recalculer toute la scène à chaque toucher.
- [toolSheet.ts](../../src/ui/toolSheet.ts) intercepte le premier contact dans la scène pour fermer une fiche. Garder ce comportement pour les réglages ordinaires. **Liste** doit permettre la sélection directe pendant qu’elle reste ouverte. Vérifier aussi les règles qui masquent les actions dans [objects.css](../../src/styles/objects.css).
- Compléter les scénarios de [galerie](../../tests/browser/gallery.spec.mjs), de [groupes](../../tests/browser/groups.spec.mjs), de [placement](../../tests/browser/placement.spec.mjs), d’[objets](../../tests/browser/objects.spec.mjs) et de [sélection dans l’atelier](../../tests/browser/atelier.spec.mjs). Conserver la compatibilité des projets et les commandes de bureau. Aucun changement du format de sauvegarde n’est nécessaire.
