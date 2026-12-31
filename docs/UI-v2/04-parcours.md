[Retour au dossier](README.md) · [Outils](03-outils.md) · [Intégration](05-integration.md)

# 04 · Scènes, réglages et jeu

## Lancer l’atelier

Afficher la **Galerie** dès le lancement. Les créations locales les plus récentes précèdent les sept démos sur la même page. Une pression sur l’image ou le nom ouvre le projet. **Nouveau projet** crée un atelier vide. **Importer** donne accès aux documents et aux scans. Tant que l’application se prépare, afficher « Préparation de la galerie… ».

En édition, le dossier de la barre d’outils ou **Nom du projet → Ouvrir la galerie** ramène à cette page. Laisser la scène en mémoire et suspendre son rendu. La flèche de retour et la carte marquée **Ouvert** conservent la caméra et l’historique de la session. Une nouvelle ouverture d’une création locale retrouve le cadrage enregistré avec sa vignette.

Proposer une aide courte et refermable au premier usage d’une fonction. Une préférence **Réglages → Aide → Revoir les gestes** réactive ces indications. Aucune action n’est conditionnée à un tutoriel.

| Moment | Texte proposé | Indice visuel |
| --- | --- | --- |
| Premier geste au Pencil | « Modelez avec la pointe. Tournez la vue avec un doigt. » | Empreinte sur la surface |
| Premier geste au doigt | « Créer pour modeler, Vue pour tourner. Pincez pour zoomer. » | Sélecteur Créer / Vue |
| Première utilisation de la palette | « Touchez la forme pour en changer. » | Forme courante et chevron |
| Premier mode sélectionné | « Touchez à nouveau cet outil pour le régler. » | État actif de la barre |
| Premier atelier vide | « Pour retirer le disque, touchez-le dans Objets. » | **Retirer le sol** au-dessus des modes |
| Premier lancement du jardin en jeu | « Ramassez les deux orbes pour ouvrir le passage. » | Compteur lié à cette scène seulement |

Si le chargement échoue, proposer **Réessayer** et, si possible, **Revenir à ma scène**. Si le rendu 3D est indisponible, expliquer la limite et conserver l’accès aux documents récupérables. Ne pas laisser une fenêtre noire sans issue.

## Projet · Bouton en haut à gauche

Le nom de scène devient l’entrée commune aux démos, à la galerie et aux fichiers. Le menu compact permet d’**Enregistrer** immédiatement un document déjà nommé. **Ouvrir la galerie** donne accès à la gestion détaillée. Les commandes rapides et détaillées emploient la même logique.

| Destination | Contenu initial | Comportement |
| --- | --- | --- |
| Scène actuelle | Nom complet, état local, auteur facultatif | Renommer et identifier le projet actif |
| Enregistrer | Nom demandé si nécessaire | Écrire une création locale et sa vignette |
| Créer un remix | Nom proposé, auteur et origine | Créer une copie indépendante avec une nouvelle identité |
| Mes créations | Vignettes, titres, date, recherche par nom ou auteur, tri | Ouvrir, reprendre, exporter ou supprimer une sauvegarde locale |
| Scènes de départ | Jardin des orbes, La cascade, Archipel céleste, Temple lunaire, Sanctuaire des vents, L’Horloge des marées, Le port des nuages, Atelier vide | Ouvrir un exemple ou partir de zéro |
| Galerie | Projet, créations, démos, import et export | Donner accès à toutes les opérations sur une seule surface |

Dans la base à cinq modes, présenter les scènes du catalogue réellement chargé et **Exporter le projet JSON**. Le catalogue local est la source d’autorité. Une commande future ne figure pas dans le menu tant que le service correspondant est absent.

### Enregistrer sans perdre une version

1. Afficher **Nom** (100 caractères) et **Auteur** (80, facultatif). Protéger les accents et les espaces internes. Refuser un nom vide après retrait des espaces périphériques. Garder les champs visibles au-dessus du clavier.
2. Pour une scène de départ, créer une entrée personnelle. Pour une entrée déjà ouverte, mettre à jour sa copie. Si un fichier importé entre en conflit avec une autre entrée, proposer **Créer un remix**, **Remplacer la copie locale** ou **Annuler**.
3. Attendre les calculs requis pour produire une vignette propre. Exclure guides, sélection et gadgets. Enregistrer le document et la vignette ensemble. Afficher le succès uniquement après confirmation du stockage.
4. Un remix conserve l’origine et les ancêtres, reçoit un nouvel identifiant et devient le document actif. Le document initial reste intact. Un échec laisse le document courant modifié et récupérable.
5. Une suppression de galerie nomme la copie concernée et demande confirmation. La scène en mémoire reste ouverte. Si la copie était active, la présenter comme à enregistrer de nouveau.

Préciser à proximité de **Mes créations** que les copies sont locales au site et au profil du navigateur. Un changement d’adresse, de port ou d’appareil peut donner accès à une autre galerie. Proposer **Exporter le projet JSON** pour transporter ou conserver le document. Un téléchargement lancé n’équivaut pas à une sauvegarde locale confirmée.

### Sortir d’une scène modifiée

Lors d’une ouverture, d’un changement de démonstration ou d’un retour à l’atelier vide, garder la scène active jusqu’à validation de la suivante. En présence de modifications, afficher « Enregistrer les changements de “Jardin des orbes” avant de continuer ? ». Proposer **Enregistrer et continuer**, **Continuer sans enregistrer** et **Annuler**. Si l’enregistrement échoue, interrompre le remplacement. Dans une version limitée au téléchargement, proposer explicitement **Exporter JSON**, puis laisser confirmer la suite.

L’utilisateur qui passe en jeu, change d’outil ou ferme une fiche conserve son projet sans cette question. L’interface ne promet aucune sauvegarde automatique en arrière-plan.

## Importer ou exporter

Sur iPad, **Choisir un fichier** est toujours disponible dans le formulaire adapté. Le glisser-déposer est un complément. Au dépôt, préciser si le fichier va ouvrir un document ou ajouter un objet. Une seule opération de fichier à la fois. Afficher l’étape réellement en cours et conserver une issue en cas d’erreur.

| Format | À l’ouverture | À l’export |
| --- | --- | --- |
| JSON | Valider complètement la scène avant remplacement. Dans la version complète, accepter les documents v3 compatibles et v4. | Projet modifiable avec pose de repos, ciel, logique, instances et scans disponibles dans le format de la version active. |
| PLY | Ajouter un scan pris en charge au catalogue Objets. Signaler clairement un PLY compressé non pris en charge. | Géométrie statique des volumes, rubans et instances, lumière facultative. |
| OBJ et STL | Échantillonner les faces à la résolution choisie. Garder les couleurs de sommet OBJ disponibles. | Choisir PLY ou SPLAT pour la capture statique. |
| SPLAT | Ajouter un scan valide et sa première instance. Refuser un fichier incomplet. | Capture 3D statique destinée à une visionneuse compatible. |

Pour un scan, cocher par défaut **Adapter le scan à la scène** (étendue de 2,4 m). La résolution se choisit dans l’aperçu. Le choix d’un fichier et le dépôt direct ouvrent la même boîte d’import.

Présenter le nom, le type détecté et les quantités d’origine. Un maillage peut produire plus de points que de sommets en répartissant les échantillons sur les faces. Un nuage ou un fichier de gaussiennes fournit au maximum son nombre de points d’origine. Le total prévu après import détermine le niveau de l’alerte de densité.

À gauche, montrer le résultat de la conversion. Glisser pour tourner, pincer pour zoomer, utiliser **−**, **Recentrer** et **+** pour ajuster la vue. À droite, proposer **Léger**, **Équilibré**, **Maximum**, un curseur et le champ **Points à importer**. Sur un écran étroit, empiler l’aperçu et les réglages. Indiquer la taille des données brutes et prévenir si la scène atteindra un seuil de densité.

Quand la résolution change, conserver le cadrage et interrompre le calcul précédent. Activer **Importer** quand le résultat correspond au choix actuel. Si un nuage est réduit, demander **Importer la version réduite**. **Annuler** revient aux fichiers en laissant le projet intact. Le personnage peut traverser les parties fines ou transparentes en jeu.

Après import réussi, activer Objets, sélectionner la première instance et cadrer sa présence sans perdre le repère antérieur. Une seule annulation restaure le catalogue et les instances précédents. Un mouvement de caméra ne fait pas partie de l’historique du document.

**Pendant un test**, le JSON enregistre l’état de création. PLY et SPLAT capturent les transformations visibles à l’instant choisi. Préciser l’exclusion du personnage, des fils, de la surbrillance, des contrôles, des déformations temporelles et des reflets dépendants de la caméra. Les modifications de pose à conserver doivent avoir été validées avant l’export. Suspendre le test pour une capture stable et rendre à l’utilisateur son état de lecture à la fin.

## Réglages · Bouton en haut à droite

La première vue contient des entrées courtes, avec une synthèse lisible du réglage actif. Une action fréquente présente dans une fiche et dans la palette partage la même valeur.

| Entrée | Commandes et état |
| --- | --- |
| Guides | Miroir X, Rosace de 3 à 12 branches, Surface, Grille. Aperçu des répétitions et indication du nombre réel de touches. |
| Caméra | Recentrer, orbite par pas, déplacement, rapprochement et éloignement. |
| Lumière | Crépuscule, Aube, Jour, Nuit, éclairage de travail et réglages du ciel. |
| Animation et son | Pause / reprise des effets, son du test et du jeu. Afficher la portée de la pause. |
| Capacité | Pourcentage, éléments en cours de calcul, détail du coût et fluidité. |
| Gestes | Profil d’entrée, position de la palette, pression, visée décalée, confirmation du tampon. |
| Accessibilité et aide | Texte agrandi, mouvement réduit, contraste renforcé ou fond opaque, alternatives tactiles, raccourcis et aide initiale. |

### Lumière et guides

Le choix d’une ambiance et les ajustements du ciel appartiennent à la création. **Éclairage de travail** est une aide temporaire pour mieux voir les surfaces. Son activation ne doit ni modifier le ciel enregistré ni contaminer une capture. En enregistrement de pose, une mention « Lumière de la pose » précise où vont les modifications.

| Commande | Plage proposée à partir des contrôles existants | Unité |
| --- | --- | --- |
| Direction du soleil | 0 à 360 | Degrés, pas de 2 |
| Hauteur du soleil | 6 à 86 | Degrés, pas de 1 |
| Intensité | 25 à 190 | Pourcentage |
| Brume | 0 à 95 | Pourcentage |
| Vent | 0 à 180 | Pourcentage |

Les guides n’altèrent pas les créations déjà posées. L’aperçu suit les transformations produites par le moteur. Si Miroir ou Rosace reste actif après fermeture, le signaler près du sélecteur de forme pendant la visée. Pour interrompre une symétrie, l’action reste disponible dans Guides.

### Capacité et fluidité

Les statistiques de diagnostic quittent le canevas au repos. Conserver dans **Capacité** le total de points, le coût des volumes, des traits et des objets, le nombre de copies, les briques de sculpture actives, les images par seconde et le temps de tri lorsque ces données existent.

- Sous 800 000 points, laisser le détail dans les réglages.
- De 800 000 à 1 000 000 de points inclus, signaler **Scène dense**.
- Au-dessus de 1 000 000 de points, afficher **Au-delà de 1 M**. L’ouverture, l’ajout et l’export restent disponibles. Recalculer l’avertissement après un retrait ou une annulation.
- **Calcul en cours**, distinguer estimation et valeur confirmée. Ne pas annoncer de place libérée avant mise à jour effective. Ne jamais alléger le document silencieusement pour gagner en fluidité.

## Jouer sur iPad

**Jouer** conserve la caméra et les sélections d’édition puis remplace les commandes de création par celles de la partie. Les commandes de fichier sont indisponibles en jeu. La partie repart du départ prévu par la scène. Le décor reste au même format.

| Zone | Commande | Règle |
| --- | --- | --- |
| Haut gauche | Progression, par exemple « 1 sur 2 » | Seulement si le niveau possède des orbes. Retour visuel lors d’un relais. |
| Haut droit | Éditer, Son, Pause | Éditer conserve l’emplacement de Jouer. Pause donne accès à Reprendre et Revenir au relais. |
| Bas gauche | Disque de déplacement de 112 à 128, zone neutre centrale | Distance au centre pour l’allure. Proposer un bouton Courir qui peut rester activé. |
| Zone libre à droite | Glisser pour regarder | Exclure les commandes. Pas de brusque rotation au premier contact. |
| Bas droit | Saut, cible de 64 | Un toucher pour sauter, un second en l’air pour le double saut si disponible. Maintenir ne répète pas le saut. |

Les doigts de déplacement, de caméra et de saut fonctionnent simultanément. Chaque zone capture son propre contact. Lever le pouce droit ne relâche pas la marche. Une interruption système remet toutes les entrées à zéro et présente **Reprendre**. Une commande permet d’inverser les côtés du jeu indépendamment de la palette de création.

Conserver ZQSD, WASD, flèches, Maj pour courir, Espace pour sauter, R pour revenir au relais et Échap pour quitter. Conserver les sticks et commandes de la manette. Lorsqu’une manette est utilisée, atténuer les commandes tactiles de déplacement et saut. Les restituer dès le premier toucher ou à la déconnexion. Éditer reste disponible.

**Éditer** restaure pose de repos, ciel, caméra, cible, mode, sélection et préférences de création. Consommer les contacts restants pour éviter un trait de retour. Le score de session, la position du personnage, les relais et les effets sonores de partie n’écrivent rien dans le projet.

## États et messages à livrer

| Déclencheur | Message proposé | Issue ou action |
| --- | --- | --- |
| Galerie vide | « Vos créations apparaîtront ici après le premier enregistrement. » | Enregistrer cette scène |
| Espace local insuffisant | « La copie locale n’a pas été enregistrée. Votre scène reste ouverte. » | Exporter JSON, réessayer |
| Fichier incompatible | « Impossible de lire ce fichier. La scène est intacte. » | Expliquer le format attendu, choisir un autre fichier |
| Géométrie en préparation | « Mise à jour de la surface… » | Reporter uniquement les actions dépendantes |
| Dépassement | « Il manque de la place pour cette série. » | Afficher le nombre possible et proposer une réduction |
| Cible logique disparue | « Le moteur n’a plus de cible. » | Choisir un objet |
| Son indisponible | « Le son est suspendu. » | Activer le son par une action volontaire |
| Perte du rendu | « Rendu interrompu. Tentative de reprise… » | Restaurer à partir de la scène en mémoire, offrir l’export JSON si disponible |
| Copie enregistrée | « Enregistré dans ce navigateur. » | Mettre à jour l’état persistant dans Projet |
| Export lancé | « Fichier préparé. Vérifiez vos téléchargements. » | Rester dans l’atelier |

Une erreur exigeant une décision reste dans sa surface jusqu’à résolution. Les réussites non bloquantes peuvent disparaître après quelques secondes si leur résultat demeure consultable. Afficher les erreurs à proximité de la commande qui les a provoquées. Préférer une action de récupération explicite au seul bouton « OK ».
