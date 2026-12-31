[Retour au dossier](README.md) · [Cas de référence](references.md) · [Plan de recette](recette.md)

# Contrats partagés par les stories

Ces choix de conception sont proposés pour que plusieurs fonctionnalités puissent évoluer sans perdre une scène, déplacer la caméra ou casser le rendu d’un ancien projet. Les valeurs d’essai servent de point de départ. Les chemins et les observations décrivent la révision `97aa8f0`.

## 1 · Distinguer les données de la création et les réglages de travail

| Propriétaire | Ce qui lui appartient | Réouverture et partage |
| --- | --- | --- |
| Scène | Retouches sur la sculpture libre, éclairage, brume, étalonnage actif, plans | Historique de scène, Galerie, remix, JSON |
| Modèle personnel | Retouches partagées et paramètres de style du modèle | Édition immuable dans `objects` et dans **Mes objets** quand elle est publiée |
| Exemplaire placé | Retouches propres à cet exemplaire, transformées avec lui | Dans la copie référencée par son identifiant, jamais dans le cache du modèle partagé |
| Geste en cours | Cible, force, aperçu, sélection temporaire | Disparaît à l’abandon. Aucun enregistrement ou export du demi-geste |
| Appareil | Qualité d’affichage, préférences tactiles, bibliothèque privée d’ambiances | Stockage local distinct, la création reste autonome sans lui |
| Image calculée | Ombres, profondeurs, historiques temporels, masques échantillonnés, textures GPU | Recalculables, absents du projet et de l’historique |

Le [projet](../../src/editor/sceneProject.ts) garde quarante entrées d’annulation. Ajouter chaque donnée d’auteur à la création, à l’instantané, à la restauration, à la comparaison d’état et à la sérialisation. Préserver la distinction entre le projet ouvert, le modèle en cours de modification et la publication dans [la bibliothèque locale](../../src/io/objectLibrary.ts).

### Une action, une validation

1. Lire le contexte de départ avant la première écriture. Un survol ou l’ouverture d’une fiche ne change rien.
2. Immobiliser les paramètres qui définissent la cible. Permettre seulement les ajustements explicitement prévus pendant un geste. Calculer un aperçu à partir des données antérieures au geste.
3. Utiliser la transaction du projet. Un glissement sur un réglage immédiat devient une entrée au relâchement. Un panneau **Appliquer / Annuler** regroupe toutes ses modifications en une entrée. Un retour aux valeurs d’origine n’en crée aucune.
4. Au deuxième doigt en **Créer**, à `pointercancel`, au changement de scène ou à la perte du contexte, abandonner le travail provisoire. Garder sélection, branche **Rétablir**, état enregistré et pose. Attendre la levée de tous les doigts concernés.
5. Un calcul différé porte l’identité du projet, de la révision et de la cible. Ignorer sa réponse si l’un a changé. Empêcher un résultat tardif de remplacer un état restauré. La dernière prévisualisation valide et le résultat final doivent coïncider.

Utiliser les conventions de [l’éditeur](../architecture.md) et des [gestes tactiles](../UI-v2/02-gestes.md). Un geste de caméra, un rappel de vue temporaire et un changement de qualité locale laissent inchangé le statut de sauvegarde de la scène.

## 2 · Représenter une retouche locale

**Proposition pour QV-01 à QV-04 et QV-08 à QV-10.** Décrire la touche dans le repère de son propriétaire. Un trait ordonné regroupe un identifiant stable, l’action, les seules propriétés actives et une liste d’échantillons. Chaque échantillon porte le point, la normale, le rayon, l’intensité et une ancre. Les données de direction ou de masque sont présentes seulement quand utiles.

Exemple de fragment pour une retouche de rugosité dans l’éprouvette D. Les noms de champs sont proposés. Cet extrait ne constitue pas un fichier à importer.

```json
{
  "surfaceStrokes": [
    {
      "id": "poli-01",
      "action": "apply",
      "values": { "roughness": 0.23 },
      "hardness": 0.6,
      "samples": [
        {
          "anchor": "Calcaire",
          "position": [0.72, 0.027, 0],
          "normal": [0, 1, 0],
          "radius": 0.1,
          "strength": 1
        }
      ]
    }
  ]
}
```

- **Ancrage.** Identifier une primitive dans sa sculpture, ou un trait et une portion de ses échantillons dans sa peinture. Les noms visibles et les indices de splats ne sont pas des identifiants. Si une ancienne forme n’a pas d’identifiant exploitable ou s’il est ambigu, attribuer une identité interne stable avant la première retouche, sans invalider les anciens fichiers. Ne jamais rattacher arbitrairement une marque à une autre forme.
- **Repère.** Le point et la normale sont locaux. Pour une copie étirée, conserver aussi la métrique du pinceau à la pose, par exemple les trois échelles positives de l’exemplaire. Lors du dépôt, un rayon de 10 cm en coordonnées monde reste de 10 cm sur les deux axes de la face. Un étirement ultérieur étire aussi la peinture. Un changement de pivot convertit positions et orientations une seule fois.
- **Matière.** Partir du mélange des primitives ou des échantillons du trait. Appliquer les retouches de la source, la teinte globale de l’exemplaire, puis ses retouches particulières. Dans chaque couche, respecter l’ordre des gestes. Une gomme locale ramène progressivement à la couche inférieure. Aucun changement sur un canal absent. Mélanger les pigments en espace linéaire.
- **Calcul.** Réutiliser l’index spatial du [détail local](../../src/sdf/localDetail.ts) comme modèle. Évaluer les marques aux centres projetés avant les variations de style. Pour une couleur ou un fini, conserver centres, nombre, ordre et identifiants de tri. Ne recalculer que les briques ou plages touchées. Le détail local reste indépendant de la matière.
- **Données dérivées.** Préserver les entrées immuables de l’historique. Ne conserver ni un tableau de millions de points par touche ni une copie complète de la géométrie par exemplaire. Une opération qui laisse les valeurs intactes ne crée aucune marque.

## 3 · Compatibilité des projets

Le [lecteur](../../src/io/sceneFile.ts) accepte aujourd’hui les versions 3 et 4. Le [schéma](../../src/io/sceneSchema.ts) vérifie la version, les modèles, les groupes et les liens. Un ancien lecteur pourrait ignorer un champ nouveau d’un document v4 et le perdre lors d’une sauvegarde.

**Stratégie proposée.** Continuer d’écrire en v4 pour un projet entièrement exprimable en v4. Dès qu’une donnée exige les extensions, écrire une v5 explicite avec une liste de capacités requises. Centraliser la décision au moment d’enregistrer, y compris dans [le worker](../../src/io/fileWorker.ts). Réutiliser le même numéro pour les lots suivants et refuser une capacité obligatoire inconnue avant de remplacer la scène. Si une autre évolution de format a déjà été intégrée, reprendre son mécanisme.

| Situation | Résultat à garantir |
| --- | --- |
| v3 ou v4 sans extension | Lecture avec effets nouveaux éteints, champ de 46°, tableaux de retouches vides. Aucun changement visuel par simple ouverture. |
| Projet enrichi | Prévenir au premier export que la copie demande une version compatible. Laisser le document original intact tant que l’utilisateur n’a pas demandé son remplacement. |
| Valeur non finie, rayon négatif, identifiant ambigu, référence absente ou version inconnue | Indiquer l’élément en cause. Conserver projet, historique, sélection et sauvegarde précédente. Vérifier aussi les charges disproportionnées avant allocation. |
| Modèle autonome | Valider les extensions à la publication et à la relecture de **Mes objets**. Le JSON embarque les sources réellement utilisées. Ne dépendre ni d’une miniature ni d’un kit installé. |
| Projet sans donnée nouvelle après annulation | Ne pas forcer un changement de version à cause des préférences de l’appareil, des caches ou de tableaux vides. |

Les [22 flottants par point](../../src/splats/layout.ts) et l’encodage `splatshaper-f32-v1` des scans sont partagés avec les anciens fichiers. Privilégier des données complémentaires facultatives. Si l’encodage binaire change, prévoir un identifiant distinct, l’ancien décodeur et des fichiers témoins. Le profil interne 5 est réservé aux surfaces de scans. Les valeurs négatives servent au shader. Le plafond de six lumières locales est distinct des alertes de densité de la scène.

### Ce que chaque sortie doit montrer

| Sortie | Engagement |
| --- | --- |
| Édition et jeu | Même intention artistique en pose identique. Les animations et la logique peuvent modifier l’image pendant la partie. **Éditer** rétablit la création. |
| Éclairage de travail | Afficher la matière avec une lumière neutre, en suspendant les effets d’ambiance. Les réglages et l’historique restent disponibles. |
| Vignette de projet | Utiliser l’éclairage de la création, la vue choisie, le format 640 × 400 actuel et le même chemin de rendu que la scène. Exclure outils, fils, sélection et effets temporaires de comparaison. |
| JSON | Conserver les valeurs d’auteur, les poses au repos et les liaisons. Ne pas figer l’état d’un circuit en jeu. |
| PLY et SPLAT | Capturer la géométrie visible au sens du [chemin d’export](../../src/io/splatExporter.ts), y compris les objets hors champ, avec leurs pigments et axes résolus. L’option soleil et ciel garde sa sémantique actuelle. Les masques artistiques du shader, la caméra, les lampes, la brume et les effets d’image ne sont pas restitués à l’identique. Informer avant l’export. |

## 4 · Chemin de rendu partagé

La passe des [touches transparentes](../../src/splats/splatRenderer.ts) utilise l’alpha prémultiplié et n’écrit pas la profondeur. Le [disque](../../src/splats/groundRenderer.ts) et le pantin opaque l’écrivent. Les [cartes d’ombres](../../src/splats/shadowAtlas.ts) voient la scène depuis les lampes. Aucune de ces textures prise seule ne décrit la première surface visible depuis la caméra.

1. **Préparer la vue.** Résoudre les poses de jeu et les transformations d’aperçu, la lumière et les bornes. Conserver le tri stable et la résolution adaptative. Si tous les nouveaux effets sont neutres, reprendre le chemin de référence sans passe supplémentaire.
2. **Produire la profondeur utile si nécessaire.** QV-05 définit une représentation de la première surface avec distance, orientation et confiance. Distinguer ciel, géométrie, touches peu opaques et guides. Son accès est partagé avec QV-14 et QV-15. Préserver l’ordre de dessin des transparences.
3. **Éclairer et composer.** Quand la chaîne enrichie est active, calculer corps diffus, contacts, rebond, spéculaire et émission en couleur linéaire. Respecter la couverture et l’alpha. Appliquer la brume existante une fois, puis les zones locales. Les objets isolés et les aides d’édition gardent un traitement explicite.
4. **Finir l’image si demandé.** Dans l’ordre proposé, composer le flou de mise au point, extraire et réintégrer le halo, exposer, étalonner, comprimer les hautes lumières et convertir une seule fois vers l’écran. Ne jamais appliquer une seconde correction sRGB aux chemins optimisés en jeu. Conserver les guides, les fils et le texte nets, en respectant leur occultation attendue.
5. **Réutiliser le même chemin** dans [la boucle](../../src/editor/editorController.ts) et [la capture](../../src/editor/viewport/editorViewport.ts). Sauvegarder puis restaurer cibles, dimensions, masques et caméra même en cas d’erreur. Lors d’une rotation ou d’une perte de contexte, invalider les ressources liées à la vue et reconstruire depuis le document.

## 5 · Coût et repli sur iPad

Une fonction indisponible doit laisser la scène éditable et ses valeurs intactes. Un avertissement local précise l’effet suspendu. Ne jamais réduire la densité enregistrée, supprimer une lampe ou atténuer un matériau comme effet secondaire d’une baisse de qualité.

- Allouer les ressources à la demande. À 1 280 × 720, une cible RGBA 16 bits flottants par canal occupe environ 7,03 Mio avant surcoûts. Deux cibles de demi-largeur et demi-hauteur ajoutent 3,52 Mio. Mesurer avec les dimensions réelles du tampon, y compris sur les écrans 2×.
- Vérifier la complétude et le mélange du format retenu avec une petite mire. D’abord réduire la résolution des passes secondaires et le nombre d’échantillons. Puis suspendre les effets coûteux indépendamment. Ne pas laisser un écran noir ou une fiche inutilisable.
- Les seuils **800 000** et **1 000 000** points restent des avertissements. Rapporter séparément mémoire des passes, nombre de points et durée des images. Réutiliser les [mesures du projet](../validation-ipad.md).
- Un clavier, le doigt et le Pencil doivent chacun permettre de sortir d’un aperçu. Viser des zones tactiles de 44 × 44 px CSS, annoncer valeur et unité, distinguer la sélection autrement que par la couleur et vérifier le focus après fermeture. Tester le français avec virgule décimale.
