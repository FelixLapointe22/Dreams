# Installer SplatShaper sur son iPad

**Version d’essai 0.1.14 · iPadOS 17 ou plus récent · Mac avec Xcode · câble de données**

L’app embarque le studio 3D dans une vue WebKit et utilise les sélecteurs de documents d’iPadOS. L’éditeur, les six modes, la forêt, la pyramide et le jeu fonctionnent sans serveur. La première signature dans Xcode nécessite une connexion à Apple.

## Essai rapide sur l’iPad

Dans la Galerie, ouvrez **[La forêt des veilleuses](foret-des-veilleuses/README.md)** et touchez **Jouer**. Suivez les chapeaux lumineux jusqu’à l’étang. Essayez le détour par les petites pousses roses puis le retour sur les deux troncs. Le compteur passe à trois quand vous avez aussi trouvé l’orbe du chemin. Revenez sur le disque aux croissants pour voir la Fileuse s’envoler.

Pour essayer l’autre démo, ouvrez **La pyramide du Soleil**. Touchez **Jouer** pour explorer le désert. La porte intérieure s’ouvre à votre approche. Vous pouvez ressortir à tout moment. **Éditer** rétablit la lumière du jour et la position initiale de la porte.

Dans **Objets → Plusieurs → Liste**, le chevron d’un groupe montre ses sous-groupes. Touchez l’œil pour isoler le contenu, puis fermez la liste et touchez **Cadrer** pour l’examiner.

Si vous avez une manette, appuyez sur un bouton, puis essayez les deux sticks. En édition, ils déplacent la vue. En jeu, **Options** ou **Menu** met la partie en pause et la reprend. [Essayer les commandes de la manette](./validation-ipad.md#essayer-une-manette).

Avec **Nouveau projet**, le sol est un disque gris pâle de 32 m de diamètre. Touchez **Objets**, puis le disque et **Retirer le sol** pour le supprimer. Utilisez **Annuler** ou le catalogue pour le retrouver.

**Scène dense** apparaît à partir de 800 000 points. Vous pouvez continuer à créer au-delà d’un million. Une scène trop lourde peut ralentir WebKit ou épuiser la mémoire disponible. Enregistrez dans la Galerie avant de multiplier les copies ou d’augmenter la précision.

## Première installation

1. Sur le Mac, décompressez **SplatShaper-iPad-0.1.14.zip** et ouvrez **SplatShaper.xcodeproj**. Gardez le dossier **SplatShaper** à côté du projet. L’archive contient déjà l’éditeur compilé. Si vous partez d’une copie Git, [préparez d’abord les ressources](#reconstruire-depuis-git).
2. Dans **Xcode → Settings → Apple Accounts**, ajoutez votre compte Apple s’il manque. Un compte personnel suffit pour tester sur votre appareil.
3. Branchez l’iPad déverrouillé au Mac. Acceptez le jumelage et confirmez **Faire confiance** sur l’iPad. Dans la barre d’outils de Xcode, choisissez le schéma **SplatShaper** et le nom de votre iPad comme destination. Si l’appareil est absent, ouvrez **Manage Devices** pour vérifier le jumelage.
4. Dans la barre latérale, cliquez sur le projet bleu **SplatShaper**. Sous **TARGETS**, sélectionnez **SplatShaper → Signing & Capabilities**. Laissez **Automatically manage signing** coché. Dans **Team**, choisissez votre équipe ou **votre nom (Personal Team)**. Si Xcode propose **Register**, acceptez pour cet iPad. [Guide de signature et d’exécution d’Apple](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices).
5. Si Xcode le demande, activez **Réglages → Confidentialité et sécurité → Mode développeur** sur l’iPad. Le réglage apparaît après le début du jumelage. Redémarrez l’iPad, confirmez l’activation et déverrouillez-le. [Aide Apple sur le mode développeur](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device/).
6. Lancez **Product → Run** avec **⌘R**. Après le premier lancement, arrêtez la session Xcode avec **⌘.**, puis ouvrez **SplatShaper** depuis l’écran d’accueil. Vous pouvez débrancher le câble.

Si Xcode indique que l’identifiant est indisponible, ajoutez un suffixe personnel au **Bundle Identifier** dans **Signing & Capabilities**. Pour les mises à jour, gardez le même identifiant et la même équipe. Avec une **Personal Team** gratuite, le profil expire après sept jours. Rebranchez alors l’iPad et relancez **⌘R** sans supprimer l’app. [Limites du compte personnel chez Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/).

Si Xcode affiche **Developer Mode disabled** après le jumelage, vérifiez le réglage sur l’iPad qui porte le nom choisi dans Xcode. Confirmez l’activation après le redémarrage et déverrouillez l’iPad. Si une demande de trousseau apparaît sur le Mac pendant la signature, vérifiez qu’elle vient de **codesign** et vise votre certificat **Apple Development**.

## Premier essai en deux minutes

1. Ouvrez l’app en paysage. Dans la **Galerie**, touchez **Nouveau projet**. L’éditeur démarre avec le profil **Tablette**. En **Naviguer**, dessinez au Pencil et tournez la caméra avec un doigt. Sans Pencil, touchez **Créer** en haut pour dessiner au doigt. Deux doigts servent à zoomer et à recadrer.
2. Dans **Modeler**, faites glisser les deux poignées. La sphère indique le rayon et la jauge indique la pression. Touchez les chiffres sous les pistes pour rétablir le rayon à **0,46** et la pression à **100 %**. Sur une surface, tracez en appuyant progressivement, puis essayez **−** au même endroit. Le relief et la profondeur changent à largeur constante. Réduisez le curseur à **40 %** pour limiter l’effet. Sans pression au Pencil, choisissez **Réglages rapides → Tous les réglages → Caméra et gestes → Réponse du Pencil → Fixe**. Au doigt et à la souris, le curseur donne directement la force utilisée. Dans le vide, la pression règle la taille en gardant la boule ronde. Un trait s’annule en une fois. Touchez la pastille de couleur puis **Matière** pour comparer les finis sur la sphère.
3. Touchez **Jouer**, essayez le manche et le saut puis revenez avec **Éditer**.
4. Cadrez votre scène et touchez le **dossier** en haut, puis **Enregistrer**. Saisissez son nom et confirmez avec **Enregistrer**. La vignette apparaît dans **Mes créations**. La flèche de retour garde le projet et son historique ouverts.
5. Touchez le dossier puis **Nouveau projet**. Revenez à la Galerie et touchez la vignette de votre essai. Vérifiez le cadrage. Pour repartir de la vue initiale, touchez **Recentrer la vue**.

## Retrouver ou transférer un projet

- **Mes créations** et **Démos** sont sur une seule page. Utilisez **Rechercher** pour filtrer les noms et les auteurs. Dès qu’il y a deux créations, vous pouvez passer des plus récentes au tri alphabétique.
- Dans l’éditeur, **Nom du projet → Ouvrir la galerie** ramène à cette page. La vignette **Ouvert** reprend la session. Pour abandonner les modifications en cours, son menu **… → Recharger la version enregistrée** demande confirmation.
- Pour emporter une sauvegarde, touchez **… → Exporter le projet JSON** sous sa vignette. **Exporter → Projet JSON** dans l’éditeur exporte l’état en cours, y compris les changements en attente. Choisissez un emplacement dans **Fichiers**.
- **Importer → Choisir ou déposer un fichier** ouvre un JSON. Un fichier PLY, OBJ, STL ou SPLAT s’ajoute à la scène en cours, ou à un atelier vide si vous lancez l’import depuis l’accueil. Vérifiez la résolution dans l’aperçu avant de confirmer.
- Une mise à jour conserve les sauvegardes de la même app. Les créations plus anciennes gardent leurs vignettes. Leur prochain enregistrement mémorise aussi le cadrage.

**La sauvegarde est manuelle.** La galerie et **Mes objets** restent dans l’app, séparément de Safari et du Mac. Conservez un **Projet JSON** dans Fichiers avant d’effacer l’app ou de changer d’identifiant. Un JSON conserve la scène modifiable et les objets qu’elle utilise. Les exports PLY et SPLAT conservent la géométrie visible.

## Reconstruire depuis Git

Ces commandes concernent le développement du studio. Depuis la racine du dépôt, utilisez Node et npm avec les versions du projet.

```sh
npm ci
npm run build:ipad
open ios/SplatShaper.xcodeproj
```

Pour conserver le choix de l’équipe sur ce Mac sans modifier le projet partagé, vous pouvez créer `ios/Signing.local.xcconfig` avec la ligne `DEVELOPMENT_TEAM = VOTRE_IDENTIFIANT_EQUIPE` en remplaçant la valeur par votre identifiant. Git et l’archive excluent ce fichier. En son absence, choisissez votre équipe dans Xcode.

Relancez `npm run build:ipad` après une modification du studio web, puis **⌘R** dans Xcode. Pour générer une nouvelle archive autonome, `npm run package:ipad` construit l’éditeur et crée le ZIP dans `ios/build/`. Le ZIP laisse le choix de l’équipe au destinataire. Il exclut les profils de signature et les données de travail de Xcode. Les ressources générées dans `ios/SplatShaper/StudioWeb/` restent hors de Git. Le projet Swift 6 utilise le SDK iOS 18.4 ou plus récent. La cible de déploiement reste iPadOS 17.

Pour contrôler le binaire iPad sans compte ni appareil sur un Mac équipé de Xcode, lancez la compilation suivante. L’installation par câble utilise la signature automatique du projet.

```sh
xcodebuild -project ios/SplatShaper.xcodeproj -scheme SplatShaper \
  -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath ios/DerivedData CODE_SIGNING_ALLOWED=NO build
```

[Commandes de l’atelier](../README.md#créer-sur-ipad) · [Essais avec un vrai iPad et un Pencil](./validation-ipad.md)
