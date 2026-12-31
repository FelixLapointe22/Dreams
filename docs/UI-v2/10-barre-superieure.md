[Retour au dossier](README.md) · [Gestes](02-gestes.md) · [Scènes, réglages et jeu](04-parcours.md) · [Objets](09-objets-arborescence.md)

# 10 · Simplifier la barre supérieure de l’atelier

**Intégrée dans l’éditeur · Validation sur iPad physique à faire · Atelier iPad et web · Projet, gestes et réglages rapides**

> Quand je crée une scène, je veux retrouver mes fichiers sous le nom du projet, savoir ce que fera mon doigt et lancer un essai en un geste. Je veux pouvoir explorer la scène ou déplacer le départ du personnage quand j’en ai besoin.

## Ce qui change

![Barre actuelle. Créer, Vue et Tablette sont côte à côte. Vol libre et Départ occupent une capsule à droite.](assets/barre-superieure/barre-actuelle.png)

La barre actuelle présente le profil de l’appareil comme un troisième choix de geste. Elle donne aussi autant de place à deux commandes occasionnelles qu’à la création. La nouvelle barre répartit les commandes en **trois zones stables** dans les six outils de l’atelier.

| Zone | Visible au repos | Au toucher |
| --- | --- | --- |
| Gauche · Projet et historique | Comète, nom du projet, chevron, séparateur, deux flèches | Le nom ouvre les fichiers. Chaque flèche agit directement sur l’historique. |
| Centre · Au doigt | Icône de doigt, libellé **Au doigt**, choix **Créer** et **Naviguer** | Un seul choix actif indique le rôle d’un doigt dans la scène. |
| Droite · Réglages et jeu | Bouton rond à deux curseurs et bouton abricot **Jouer** | Les curseurs ouvrent **Réglages rapides**. **Jouer** lance la partie directement. |

![Maquette retenue. Le menu Réglages rapides est ancré sous les curseurs et laisse le centre de la scène visible.](assets/barre-superieure/reglages-rapides.png)

Au démarrage, les menus sont fermés. La maquette montre **Créer** actif et le menu de droite déployé pour en illustrer le contenu. Le choix actif au lancement dépend des préférences de l’appareil.

## À gauche, le menu du projet

La comète, le nom et le chevron forment un seul bouton **Projet**. Le panneau s’ouvre en dessous, aligné à gauche. Le chevron se retourne. Un point sur le bouton signale les changements en attente. Dans ce cas, afficher aussi **Modifications non enregistrées** dans le panneau.

![Maquette complémentaire du menu Projet sous le titre. Deux séparateurs regroupent les six commandes de fichiers. Les flèches d’historique restent à côté du titre.](assets/barre-superieure/menu-projet.png)

Présenter les six actions dans cet ordre, avec une séparation entre les trois paires.

| Commande | Résultat attendu |
| --- | --- |
| **Nouveau projet** | Démarrer directement dans **Atelier vide** en réutilisant la commande de la galerie. |
| **Ouvrir la galerie** | Retrouver **Mes créations** et **Démos**. Reprendre le projet déjà ouvert conserve la vue, la sélection et l’historique. Garder **⌘ / Ctrl + O**. |
| **Enregistrer** | Mettre à jour la copie locale active. Pour un premier enregistrement, proposer le nom et l’auteur. Retirer le point uniquement après confirmation du stockage. Garder **⌘ / Ctrl + S** pour accéder à l’enregistrement. |
| **Créer un remix** | Créer une nouvelle copie liée à son origine. Le titre de la barre devient celui de la copie après réussite. |
| **Importer** | Ouvrir le volet d’import avec **Choisir ou déposer un fichier**. Un projet **JSON** ouvre une autre scène. Un fichier **PLY, SPLAT, OBJ ou STL** ajoute un objet à la scène actuelle après l’aperçu. |
| **Exporter** | Proposer le projet modifiable en **JSON** ou la géométrie visible en **PLY** ou **SPLAT**. L’export conserve l’indicateur des modifications en attente. |

**Protéger le travail en cours.** Consulter la galerie ou ouvrir le sélecteur de fichiers laisse la scène intacte. Avant de la remplacer par un atelier vide, une autre création, une démo ou un JSON valide, vérifier les changements en attente. S’il y en a, nommer le projet concerné et proposer **Enregistrer et continuer**, **Continuer sans enregistrer** et **Annuler**. En cas d’annulation, de fichier invalide ou d’échec de sauvegarde, conserver la scène et son historique.

**Annuler** et **Rétablir** partagent le fond de la capsule avec le projet. Chaque flèche a sa propre cible et reste visible, atténuée et désactivée quand aucune action ne lui correspond. Un toucher sur une flèche n’ouvre jamais le menu.

## Au centre, le rôle du doigt

**Au doigt** est le libellé du sélecteur. Seuls **Créer** et **Naviguer** sont des boutons. Le choix actif porte un fond bleu plus clair, une graisse renforcée et un texte abricot. Toucher le choix déjà actif le conserve.

| Entrée dans la scène | **Créer** | **Naviguer** |
| --- | --- | --- |
| Un doigt | Utiliser l’outil actif, par exemple modeler du relief ou sélectionner une pièce. | Tourner la caméra ou la déplacer selon la préférence de navigation à un doigt. |
| Deux doigts | Pincer pour zoomer ou glisser pour recadrer. Abandonner le geste tactile provisoire. | Pincer pour zoomer ou glisser pour recadrer. |
| Pencil | Utiliser l’outil actif. | Continuer à utiliser l’outil actif. Les doigts reprennent la caméra après le lever de la pointe. |

Conserver les préférences locales. En profil **Tablette**, le réglage automatique démarre sur **Naviguer**. Sélectionner **Créer** autorise le travail au doigt sans changer de profil. En profil **Classique**, conserver les règles de détection du tactile et du stylet. Sur un ordinateur sans écran tactile en profil Classique, laisser le centre dégagé.

Garder le choix **Classique / Tablette** dans **Réglages rapides → Tous les réglages → Profil de cet appareil**. La galerie passe sous le nom du projet et le recentrage sous les curseurs. Ces raccourcis ne s’ajoutent plus à la capsule centrale quand on active le profil Tablette.

## À droite, les réglages rapides et le jeu

Le bouton rond à deux curseurs ouvre un panneau intitulé **Réglages rapides**, ancré sous ce bouton. Mettre en évidence les curseurs pendant l’ouverture. Afficher les raccourcis clavier à droite des lignes correspondantes. Séparer la dernière ligne par un trait fin.

| Ordre | Commande | Résultat attendu |
| --- | --- | --- |
| 1 | **Recentrer la vue** | Retrouver le cadrage initial de la scène ou celui du modèle en cours d’édition. Conserver la sélection et le départ du personnage. **Cadrer la sélection** reste une action distincte. |
| 2 | **Vol libre** · **F** | Fermer le panneau et entrer en vol. **Terminer**, **F** ou **Échap** rendent la main à l’atelier avec le nouvel angle de vue. Le vol ne crée aucune modification du projet. |
| 3 | **Point de départ** · **P** | Afficher le personnage à sa position initiale. Conserver les modes **Surface**, **Libre**, **Vue** et les coordonnées X, Y, Z. **Valider** enregistre une position modifiée en une opération. **Annuler**, **P** ou **Échap** abandonnent l’aperçu. |
| 4 | **Tous les réglages** | Remplacer le panneau par la fiche complète. Conserver notamment les réglages de l’outil, du profil, du Pencil, de la caméra, des guides, de la lumière et des performances. |

La [story 11](11-masquer-interface.md) ajoute **Masquer l’interface** entre **Recentrer la vue** et **Vol libre**. Sa maquette donne l’ordre des cinq commandes après cette évolution.

**Jouer** reste une action indépendante, sans chevron. Un toucher lance la partie. Les commandes d’édition disparaissent et **Éditer** prend la place de **Jouer**. Au retour, restituer l’outil, le rôle du doigt et la vue d’édition, menus fermés.

## Fermeture, interruptions et cas particuliers

- **Un seul menu ouvert.** Passer du projet aux curseurs remplace le panneau en un toucher. Un second appui sur le même bouton ou **Échap** ferme le panneau. Toucher le décor ferme le menu. Attendre le prochain geste pour dessiner, sélectionner ou déplacer la caméra.
- **Changement de contexte.** Ouvrir la galerie, les réglages complets, le vol, le placement du départ ou le jeu referme le menu au préalable. Ne pas laisser de panneau sous la nouvelle surface. Ouvrir ou fermer un menu ne change ni l’outil, ni la sélection, ni l’historique.
- **Geste en cours.** Un appui sur la barre pendant un trait au Pencil ne déclenche aucune commande, même au lever. Respecter les blocages existants pendant une opération de fichier, un placement ou un test logique. Les raccourcis clavier suivent les mêmes règles que les boutons.
- **Atelier d’un modèle.** Le champ du nom de l’objet remplace le projet. Conserver l’historique de l’objet et les actions **Annuler** et **Terminer**. Masquer **Vol libre** et **Point de départ**. Le recentrage concerne le modèle.

## Mise en page et accessibilité

- **Paysage.** À 1 180 × 820 et 1 194 × 834, conserver les trois zones sur une ligne, avec du ciel visible entre elles. Reprendre les marges de l’atelier et ses fonds bleu nuit. Réserver le remplissage abricot plein à **Jouer** pendant l’édition de scène. Les menus s’ouvrent au-dessus du décor sans modifier le cadrage.
- **Portrait et fenêtre étroite.** Raccourcir d’abord le titre avec des points de suspension, puis garder la comète seule si nécessaire. Le nom complet reste dans le panneau et dans le nom accessible. Si les zones se chevauchent, passer **Au doigt** sur une seconde ligne. Garder l’historique et **Jouer** accessibles. Repositionner les panneaux dans la zone sûre et permettre le défilement vertical si la hauteur manque.
- **Toucher.** Prévoir au moins 44 × 44 px CSS par action, y compris les flèches et chaque ligne de menu. Éviter tout chevauchement avec les poignées d’objets, le bouton de retour d’un groupe ou la palette placée à droite.
- **Clavier et VoiceOver.** Annoncer le nom du projet, son état d’enregistrement, l’ouverture de chaque panneau et le choix actif dans **Au doigt**. À l’ouverture au clavier, placer le focus sur la première action disponible. **Tab** parcourt les commandes sans lancer le jeu. **Échap** ferme le panneau actif et rend le focus au déclencheur. Une saisie de texte ne déclenche ni **F** ni **P**.

## Critères d’acceptation

Ouvrir `/?scene=pyramide-du-soleil` en profil **Tablette**. Utiliser une copie de test pour les essais de remplacement. Vérifier les deux menus sur iPad, puis les raccourcis dans l’éditeur web.

- [ ] **Barre au repos.** Les trois zones correspondent à la maquette. Aucun bouton permanent **Vol libre**, **Départ** ou **Tablette**. Un toucher ouvre le menu voulu et deux suffisent pour lancer le vol ou accéder au placement du départ.
- [ ] **Fichiers.** Toucher le nom du projet puis **Nouveau projet** ouvre un atelier vide. L’enregistrer sous un nom, effectuer une modification, ouvrir la galerie puis reprendre le projet. Les flèches permettent toujours d’annuler et de rétablir cette modification.
- [ ] **Protection.** Demander un nouveau projet avec une modification en attente. **Annuler** conserve le travail. **Enregistrer et continuer** permet de le retrouver dans la galerie. Simuler un échec de stockage et vérifier que le remplacement s’arrête.
- [ ] **Remix.** Enregistrer une création, puis choisir **Créer un remix**. Modifier et enregistrer la copie. Retrouver les deux titres dans la galerie et vérifier que l’original n’a pas changé.
- [ ] **Import et export.** Importer un OBJ dans une scène existante et annuler l’ajout en un geste. Exporter la scène en JSON, puis la rouvrir par **Importer**. Vérifier qu’un JSON invalide laisse le document actif intact.
- [ ] **Rôle du doigt.** En **Naviguer**, un glissement au doigt change la vue sans tracer. En **Créer**, il applique l’outil. Le Pencil fonctionne dans les deux cas. Changer de profil puis rouvrir l’atelier restitue les préférences locales.
- [ ] **Fermeture.** Ouvrir le menu du projet, passer aux réglages rapides, puis toucher la scène en **Créer**. Seul le menu se ferme. Refaire l’essai avec un objet sélectionné et vérifier que son contour reste visible.
- [ ] **Caméra.** Entrer en vol par le menu, changer d’angle et terminer. Vérifier le nouveau cadrage puis le recentrage. Refaire le parcours avec **F**. Aucune entrée d’historique ni modification du départ.
- [ ] **Départ et jeu.** Déplacer le départ puis annuler. Recommencer avec **P** et valider une autre position. **Jouer** utilise cette position. Après **Éditer**, une annulation rétablit le départ initial.
- [ ] **Réglages complets.** Changer le côté de la palette via **Tous les réglages**. Dans l’atelier d’un modèle, vérifier le recentrage sur le modèle et l’absence des deux commandes de navigation de scène.
- [ ] **Formats et accès.** Essayer un titre long à 834 × 1 194, 390 × 844 et 844 × 390. Vérifier les deux panneaux, la rotation avec un panneau ouvert, le parcours au clavier et les annonces VoiceOver. Aucune commande ne déborde ou ne devient inaccessible.

## Repères pour l’intégration

- **Composition.** Adapter [index.html](../../index.html), [toolbar.css](../../src/styles/toolbar.css), [responsive.css](../../src/styles/responsive.css) et [navigation.css](../../src/styles/navigation.css). Regrouper visuellement `#project-btn` et `#history` sans imbriquer les boutons. Retirer `#nav-quick` de la barre à toutes les largeurs. Mettre à jour les références aux anciens raccourcis dans [toolbar.ts](../../src/ui/toolbar.ts).
- **Fichiers.** Réutiliser [filePanel.ts](../../src/ui/filePanel.ts) et [gallery.ts](../../src/ui/gallery.ts). Relier **Nouveau projet** au même parcours que `#gallery-new` avec `BLANK_STUDIO` et la protection `confirmReplace`. Conserver les scènes de départ dans la galerie. À sa fermeture, rendre le focus au bouton du projet une fois `#tablet-files` retiré.
- **Gestes.** Dans [guides.ts](../../src/ui/guides.ts), conserver les valeurs `draw` et `view` de [interactionSettings.ts](../../src/editor/interactionSettings.ts). Remplacer **Vue** par **Naviguer** dans les aides concernant le doigt. Conserver **Vue** pour le plan de déplacement d’un objet et le placement du personnage.
- **Menus.** Coordonner [toolSheet.ts](../../src/ui/toolSheet.ts), [les commandes de navigation](../../src/ui/navigation.ts) et [les raccourcis](../../src/editor/editorShortcuts.ts). Réutiliser les actions de [navigation.ts](../../src/editor/navigation.ts) et leur état de disponibilité. Éviter un second déclenchement quand un raccourci ferme un panneau.
- **Tests à adapter.** Vérifier les dimensions dans [atelier](../../tests/browser/atelier.spec.mjs), le profil et les raccourcis déplacés dans [tablette](../../tests/browser/tablet.spec.mjs), puis les flux de [navigation](../../tests/browser/navigation.spec.mjs), [galerie](../../tests/browser/gallery.spec.mjs) et [scans](../../tests/browser/scans.spec.mjs). Les tests qui ouvrent directement les réglages complets doivent désormais passer par **Tous les réglages**.
