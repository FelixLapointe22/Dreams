# Plan d'Implémentation — Phases 4 & 5 (*Dreams SplatShaper*)

Ce document décrit les fonctions livrées et les vérifications des phases 4 et 5 de **SplatShaper**.

---

## 0. État du projet

| Phase | Statut | Modules clés livrés |
| :--- | :---: | :--- |
| **Phase 1 — Socle SDF & Rendu Hybride** | ✅ Terminé | `src/sdf/sdfEngine.ts` (CSG par briques + `smin` + raycasting), `src/splats/splatRenderer.ts` (5 noyaux 3DGS/Flecks + tri `O(N)`), Undo/Redo, Thermomètre. |
| **Phase 2 — Coat, Style, Effects GPU & Ciel** | ✅ Terminé | Axe Cire (SSS) ↔ Métal, Toupie *Colour Mixer*, 5 animations GPU (*Wave, Boil, Flow, Evaporate, Throb*), *Hue Cycle*, dôme 3D *Sun & Sky · Fog*. |
| **Phase 3 — Assembly, Multi-Clone & Play** | ✅ Terminé | `src/editor/assemblySystem.ts` (6 Éléments instanciés, ponts *Multi-Clone*), `src/editor/puppetController.ts` (*Puppet* 100 % splats, physique SDF, double-saut, `Tab`). |
| **Phase 4 — Gadgets, Fils, Animation & Audio** | ✅ Terminé | Mode Logic, animation par démonstration, plateformes mobiles, relais, orbes, score et synthétiseur spatial Web Audio. |
| **Phase 5 — Import/Export `.ply`/`.splat`** | ✅ Terminé | Export 3DGS, import de scans avec collisions, galerie IndexedDB, vignettes WebP ou JPEG et remix JSON v4. |

---

## 1. Phase 4 — Logique Visuelle (« Gadgets & Fils »), Animation & Audio Réactif

### Objectif
Permettre de transformer un décor explorable en véritable **jeu interactif et vivant** sans écrire une ligne de code : portes qui s'ouvrent à l'approche du joueur, plateformes mobiles, orbes à collecter, ambiances lumineuses dynamiques et effets sonores spatiaux.

### Utiliser le mode Logic

1. Choisissez **Logique** ou appuyez sur **6**. Ouvrez le sélecteur en haut de la palette, choisissez un gadget puis touchez le décor pour le poser. Le réglage **Surface** prend en compte les sculptures et les clones. Glissez le boîtier pour le déplacer horizontalement, ou utilisez **Maj + glisser** dans le plan de la caméra. Les champs X, Y et Z permettent un réglage précis.
2. Cliquez sur le point plein à droite d’un boîtier puis sur la destination. Vous pouvez aussi sélectionner la destination et choisir une **Source** dans le panneau. Cliquez sur **Retirer** pour couper un fil. **Suppr** enlève le gadget sélectionné et demande confirmation si des fils sont reliés. **Échap** annule l’opération en cours.
3. Touchez **Tester** puis touchez ou survolez la scène. La sonde remplace le personnage et les jauges indiquent le signal de chaque gadget. **Espace** met le test en pause. **Jouer** ou **Tab** depuis la scène lance une nouvelle partie avec la physique et masque les boîtiers.
4. Quittez avec **Tab** ou **Échap**. La pose de repos, le ciel et le départ de la scène sont restaurés. En jeu, **R** ou une chute ramènent au dernier relais en conservant le score.

#### Exemples à reproduire

- **Plateforme mobile** — Dans Assembly (`5`), posez une dalle. Dans Logic, reliez une horloge *Ping-pong* à un moteur et choisissez la dalle comme cible. Un déplacement Y de 1 et une rotation de 90° lui font parcourir un mètre et un quart de tour à l’aller, puis le trajet inverse. En vitesse continue ou sans fil, les valeurs indiquent des mètres et des degrés par seconde.
- **Porte de proximité** — Reliez une zone à une **Pose clé**. Choisissez le clone, cliquez sur **Enregistrer la pose**, déplacez ou teintez le clone, puis **Valider la pose**. Les réglages du menu **Réglages → Ciel et lumière** peuvent être enregistrés en même temps ou seuls. Seuls les paramètres modifiés sont enregistrés. L’option *Garder les changements* conserve le signal maximal reçu jusqu’à la fin du test ou de la partie.
- **Condition de victoire** — Reliez un orbe à une **Pose clé** et choisissez **Tous les orbes** sur le fil. La sortie s’active dès la dernière collecte, quel que soit l’ordre. Une entrée sur un orbe autorise sa collecte lorsque le signal est positif. Sur un relais, une entrée remplace la détection de proximité.
- **Son de passage** — Reliez une zone à un son. Choisissez le timbre, la gamme et le degré, puis utilisez **Écouter**. Le son se déclenche lorsque le signal passe de zéro à une valeur positive. Pour que la zone réagisse à un clone, attribuez-lui un tag dans Assembly puis sélectionnez ce tag dans *Détection*.

### 1.1. Architecture du Graphe Logique & des Fils 3D
* **Modules**
  * `src/logic/logicTypes.ts` — Définition sérialisable des gadgets, ports d'entrée/sortie et câbles (`LogicGadget`, `LogicWire`).
  * `src/logic/logicEngine.ts` — `LogicClock.advance` accumule le temps de rendu et fait avancer `stepLogic` et la physique par pas de 1/60 s. Les retards de plus de 250 ms sont plafonnés.
  * `src/logic/wireRenderer.ts` — Rendu Three.js des boîtiers de gadgets 3D et des fils courbes (splines de Bézier avec impulsions lumineuses animées proportionnelles au signal `0..1`), visibles en mode Édition / *Test Mode* et masqués automatiquement en mode *Play / Possess*.
  * `src/editor/logicEditor.ts` et `src/ui/logicPanel.ts` — Placement, câblage, enregistrement et isolation des états de test et de jeu. L’historique et l’export JSON v4 utilisent uniquement les données de création.
* **Ordre de calcul** — Les zones lisent la position du personnage et la dernière position calculée des clones. Les horloges, les relais et orbes, puis les moteurs, Keyframes et sons reçoivent leurs entrées dans cet ordre. Les fils peuvent sauter des étapes. Les connexions dans le même groupe, les retours et les doublons sont refusés. Une horloge câblée est modulée par son entrée et repart du début si celle-ci tombe à zéro.
* **Modèle de Signal inspiré de *Dreams*** :
  * Tout port transporte un flottant normalisé (`0` = éteint, `1` = actif, valeurs intermédiaires = modulation analogique).
  * **3 modes de combinaison d'entrées** : `overwrite` (valeur la plus éloignée de 0 — comportement `OR`), `modulate` (multiplication) et `blend` (moyenne pondérée).

```mermaid
flowchart LR
    TZ["Trigger Zone\n(Détection Puppet / Falloff)"] -->|Signal 0..1| KF["Keyframe\n(Interpolation Pose A → B)"]
    TZ -->|Front montant| SND["Sound Gadget\n(Accord Web Audio 3D)"]
    TMR["Timer / LFO\n(Loop / Ping-Pong)"] -->|Phase 0..1| MOV["Mover / Rotator\n(Plateforme Mobile)"]
    MOV -->|Vélocité delta| PUP["PuppetController\n(Entraînement physique)"]
    KF -->|Delta non-destructif| CLN["Clone / Sun & Sky\n(Position, Teinte, Lumière)"]
```

### 1.2. Les 6 Gadgets Prioritaires à Implémenter
1. **`Trigger Zone` (Capteur spatial)**
   * Formes : Sphère ou Boîte redimensionnable avec rayon cœur (`100%`) et zone d'atténuation progressive (`Falloff`).
   * Détecte la présence du `Puppet` (ou d'un clone portant un *Tag*) et émet un signal continu $[0, 1]$.
2. **`Keyframe` (Animation par démonstration)**
   * Workflow *Dreams* : cliquer sur *Enregistrer Keyframe*, déplacer/tourner/teinter un clone d'assemblage ou modifier un curseur *Sun & Sky*, puis quitter l'enregistrement.
   * Tant que le `Keyframe` reçoit une alimentation $p \in [0, 1]$, il interpole linéairement (ou en courbe *ease-in-out*) entre l'état de repos et l'état enregistré — avec option *Keep Changes*.
3. **`Timer / Signal Generator` (Horloge & Oscillateur)**
   * Modes : `Count Up`, `Countdown`, `Loop` et `Ping-Pong` sinusoïdal (idéal pour faire osciller des îles flottantes ou pulser des lumières).
4. **`Mover & Rotator` (Cinématique physique)**
   * Anime la translation ou rotation continue d'un `PlacedCloneInstance`.
   * **Couplage physique avec `PuppetController`** : lorsque la sphère des pieds du joueur touche un clone animé, le déplacement $\Delta \mathbf{p}$ du clone pendant la sous-étape physique est transmis au `Puppet` afin qu'il reste stable sur une plateforme en mouvement.
5. **`Sound / Synth Gadget` (`src/audio/webAudioEngine.ts`)**
   * Synthèse procédurale pure **Web Audio API** (zéro dépendance audio lourde) :
     * Presets d'instruments : *Carillon Cristallin*, *Pad Atmosphérique*, *Basse Chaude*, *Effet Saut / Collecte*, *Eau / Vent (bruit filtré)*.
     * Verrouillage sur une **gamme musicale** (Pentatonique, Majeure, Mineure dorienne) pour garantir une harmonie agréable.
     * Spatialisation 3D via `PannerNode` synchronisé avec la caméra / le `Puppet`.
6. **`Checkpoint & Prize / Score`**
   * **`Checkpoint`** : met à jour `puppet.spawnPoint` avec effet visuel/sonore au passage du joueur.
   * **`Prize Bubble / Orbe`** : disparaît à la collecte, incrémente un compteur de score affiché dans le `#play-hud-banner` et peut déclencher une porte de fin de niveau lorsque tous les orbes sont réunis.

---

## 2. Phase 5 — Interopérabilité 3D Gaussian Splatting (`.ply` / `.splat`) & Persistance

### Objectif
Ouvrir l'éditeur à l'ensemble de l'écosystème *3D Gaussian Splatting* moderne (export vers *SuperSplat*, *Three.js*, *Blender*, *Unreal/Unity*, et import de captures réelles dans ses niveaux jouables).

### Utiliser les fichiers

Au lancement, choisissez une vignette dans **Mes créations** ou **Démos**. En édition, ouvrez le dossier, choisissez **Nom du projet → Ouvrir la galerie** ou utilisez **Ctrl + O** ou **⌘ + O**. **Ctrl + S** et **⌘ + S** accèdent à l’enregistrement. Vous pouvez déposer un fichier directement dans la vue.

| Action | Résultat |
| --- | --- |
| Ouvrir une scène JSON | Charge le projet après validation. Les anciens documents v3 et v4 sans généalogie restent lisibles. Les changements non enregistrés déclenchent une demande de confirmation. |
| Ajouter un scan PLY ou SPLAT | Ouvre un aperçu avec choix de résolution. La validation inscrit le scan dans **Objets** et sélectionne sa première instance. Cliquez sur sa carte pour créer des clones. Annuler et rétablir restaurent aussi le catalogue. |
| Enregistrer | Crée ou met à jour une entrée dans **Mes créations**. La vignette de 640 × 400 (WebP ou JPEG), le cadrage et le document sont écrits dans la même transaction IndexedDB. |
| Créer un remix | Produit une nouvelle entrée qui hérite des identifiants des ancêtres et du parent. Le champ auteur est modifiable avant l’enregistrement. |
| Exporter la scène JSON | Conserve la pose de repos, les réglages, le graphe, les scans et les clones. Ce fichier permet de transférer le projet entre navigateurs et appareils. |
| Exporter PLY ou SPLAT | Fige les sculptures, la peinture et les clones, dans leur pose courante pendant un test. Les gadgets, le personnage, les guides et la surbrillance de sélection sont exclus. |

L’app iPad conserve ses données sur l’appareil. Sur le web, la galerie appartient au profil du navigateur et à l’origine du site, y compris son port. Effacer les données du site supprime aussi les créations locales. **Supprimer** demande confirmation et laisse la scène en cours ouverte.

### 2.1. Export « Bake » vers `.ply` (3DGS Inria) et `.splat` (`src/io/splatExporter.ts`)
Cuisson à la demande de tous les splats actifs de la scène (sculptures SDF + rubans Paint 3D + clones instanciés) :
* **Position** : $(x, y, z) = \boldsymbol{\mu}_i$.
* **Harmoniques Sphériques DC (`f_dc_0, f_dc_1, f_dc_2`)** :
  Conversion depuis la couleur RGB linéaire $(r, g, b)$ (avec option d'intégrer ou non l'éclairage *Sun & Sky* courant) via la constante SH d'ordre 0 ($C_0 = 0.28209479177$) :
  $$f_{\text{dc}} = \frac{\mathbf{c} - 0.5}{C_0}$$
* **Opacité (`opacity`)** : Transformation inverse sigmoïde (*logit*) attendue par les visionneuses 3DGS :
  $$o_{\text{ply}} = \ln\!\left(\frac{\mathrm{clamp}(\alpha_i, 0.01, 0.99)}{1 - \mathrm{clamp}(\alpha_i, 0.01, 0.99)}\right)$$
* **Échelles 3D (`scale_0, scale_1, scale_2`)** : Logarithme népérien des rayons principaux $(\ln \sigma_x, \ln \sigma_y, \ln \sigma_z)$ avec $\sigma_z = \text{thickness} \cdot \min(\sigma_x, \sigma_y)$.
* **Orientation (`rot_0, rot_1, rot_2, rot_3`)** : Quaternion unitaire $(w, x, y, z)$ extrait de la matrice de rotation $3 \times 3$ formée par la base orthonormée $(\hat{\mathbf{u}}_i, \hat{\mathbf{v}}_i, \hat{\mathbf{n}}_i)$.
* **Export `.splat` compact (32 octets / splat)** : Position `float32×3`, Échelle `float32×3`, Couleur/Alpha `uint8×4`, Quaternion `uint8×4` pour un chargement web instantané.

Le PLY contient 17 flottants par sommet en binaire petit-boutiste. Le SPLAT encode les composantes du quaternion dans l’ordre `w, x, y, z` avec un biais de 128. Les deux formats conservent les couleurs de base par défaut. L’option d’éclairage ajoute les contributions diffuses du soleil et du ciel ainsi que l’émission. Les déformations temporelles du GPU, les touches de pinceau et les reflets dépendant de la caméra restent propres à l’éditeur.

### 2.2. Import de Fichiers `.ply` / `.splat` Externes avec Proxy de Collision (`src/io/splatImporter.ts`)
Choisissez un fichier ou déposez-le dans la vue. La boîte d’import montre le nom et le contenu détecté. Le lecteur accepte les PLY non compressés en ASCII, en binaire petit-boutiste ou grand-boutiste, ainsi que le format SPLAT de 32 octets par point.

| Source | Conversion | Résolution initiale |
| --- | --- | --- |
| Maillage PLY | Répartition sur les faces selon leur aire, interpolation des couleurs et des normales. Les polygones concaves sont triangulés. | Équilibré |
| Nuage de points PLY | Taille selon la densité locale et estimation des normales manquantes quand le voisinage le permet. | Maximum |
| PLY 3DGS ou SPLAT | Conservation des axes et des opacités des échantillons choisis. Pour le PLY 3DGS, seule la couleur SH0 est conservée. | Maximum |

**Maximum** dépend des places restantes sur les 500 000 de la scène. Pour les nuages et les gaussiennes, il tient aussi compte du nombre d’enregistrements dans le fichier. **Léger** vise un cinquième du maximum avec un plafond de 50 000 et **Équilibré** la moitié avec un plafond de 150 000. Le champ **Points à importer** permet de choisir un nombre exact. Le travail de conversion s’effectue dans un worker. L’aperçu utilise les points qui seront ajoutés à la scène.

**Adapter le scan à la scène** applique une échelle uniforme et place le scan à l’endroit du dépôt ou au centre de la vue. Désactivez cette option pour conserver ses coordonnées et son échelle. Décochez **Autoriser la réduction des nuages trop denses** pour refuser les fichiers de points dépassant le budget. Une réduction demande une confirmation. Le personnage et ses particules disposent de 120 emplacements supplémentaires.

Le module `scanCollision.ts` calcule deux transformées de distance par chanfrein sur 26 voisins, puis interpole le champ en coordonnées locales. Les instances partagent la grille. Les surfaces fines, très espacées ou translucides peuvent laisser passer le personnage.

### 2.3. Sauvegarde Locale `IndexedDB` & Métadonnées de Remixage
* **Mes créations** conserve les projets locaux dans `IndexedDB`. À chaque enregistrement, l’éditeur mémorise le cadrage et capture une vignette WebP ou JPEG du canevas WebGL 2.
* Format de fichier JSON `v4` enrichi d'un bloc `genealogy` (identifiant de création, auteur, liste des ancêtres/éléments remixés) fidèle à l'esprit collaboratif du *Dreamiverse*.

Le tableau `scans` conserve une seule copie des attributs flottants de chaque scan en base64. Les clones référencent leur source par `blueprintId`. Les grilles de collision sont recalculées à la lecture. Les fichiers contenant des scans sont donc plus volumineux que les scènes entièrement procédurales.

### Vérifications

- `npm test` couvre le chargement PLY par Three.js, les conversions PLY et SPLAT, les fichiers tronqués, le budget, les collisions du personnage sur un sol synthétique transformé et la migration JSON.
- Dans Chrome, le Jardin des orbes a produit 27 270 gaussiennes dans chaque format. La visionneuse indépendante GaussianSplats3D 0.4.7 a chargé et affiché les deux fichiers en local.
- La réouverture après rechargement, la création d’un remix, les conflits d’identifiant, la suppression et le glisser-déposer ont été vérifiés dans un profil temporaire. Un scan synthétique de 500 100 splats a été réduit aux 471 617 places libres du jardin. L’annulation a rétabli les 28 383 splats de départ.

---

## 3. Découpage en Jalons d'Exécution Recommandés

1. ✅ **Jalon 4A — Mode Logic (`6`) et câblage visuel** — Zones, horloges, moteurs, fils 3D et transport physique sur plateformes mobiles.
2. ✅ **Jalon 4B — Keyframes et jeu** — Enregistrement par démonstration, relais, orbes et compteur de score.
3. ✅ **Jalon 4C — Web Audio spatial** — Synthétiseur en gamme et effets procéduraux de pas, de saut et de collecte.
4. ✅ **Jalon 5A — Export `.ply` et `.splat`** — Géométrie 3DGS vérifiée dans une visionneuse externe.
5. ✅ **Jalon 5B — Import et galerie IndexedDB** — Glisser-déposer de scans, collisions, sauvegarde locale et remix.
