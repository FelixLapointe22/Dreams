# Plan d'Implémentation — Phases 4 & 5 (*Dreams SplatShaper*)

Ce document constitue la feuille de route technique détaillée des prochaines étapes du projet **Dreams (`SplatShaper`)**, faisant suite aux Phases 1, 2 et 3 déjà implémentées sur `main`.

---

## 0. Rappel de l'État Actuel (`main` — v0.3)

| Phase | Statut | Modules clés livrés |
| :--- | :---: | :--- |
| **Phase 1 — Socle SDF & Rendu Hybride** | ✅ Terminé | `src/sdf/sdfEngine.ts` (CSG par briques + `smin` + raycasting), `src/splats/splatRenderer.ts` (5 noyaux 3DGS/Flecks + tri `O(N)`), Undo/Redo, Thermomètre. |
| **Phase 2 — Coat, Style, Effects GPU & Ciel** | ✅ Terminé | Axe Cire (SSS) ↔ Métal, Toupie *Colour Mixer*, 5 animations GPU (*Wave, Boil, Flow, Evaporate, Throb*), *Hue Cycle*, dôme 3D *Sun & Sky · Fog*. |
| **Phase 3 — Assembly, Multi-Clone & Play** | ✅ Terminé | `src/editor/assemblySystem.ts` (6 Éléments instanciés, ponts *Multi-Clone*), `src/editor/puppetController.ts` (*Puppet* 100 % splats, physique SDF, double-saut, `Tab`). |
| **Phase 4 — Gadgets, Fils, Animation & Audio** | 📋 Planifié | Logique visuelle 3D, *Keyframes* par démonstration, plateformes mobiles et synthétiseur spatial Web Audio. |
| **Phase 5 — Import/Export `.ply`/`.splat`** | 📋 Planifié | Export *bake* 3DGS standard, import de scans externes avec proxy SDF de collision, et sauvegarde `IndexedDB`. |

---

## 1. Phase 4 — Logique Visuelle (« Gadgets & Fils »), Animation & Audio Réactif

### Objectif
Permettre de transformer un décor explorable en véritable **jeu interactif et vivant** sans écrire une ligne de code : portes qui s'ouvrent à l'approche du joueur, plateformes mobiles, orbes à collecter, ambiances lumineuses dynamiques et effets sonores spatiaux.

### 1.1. Architecture du Graphe Logique & des Fils 3D
* **Nouveaux modules prévus** :
  * `src/logic/logicTypes.ts` — Définition sérialisable des gadgets, ports d'entrée/sortie et câbles (`LogicGadget`, `LogicWire`).
  * `src/logic/logicEngine.ts` — Évaluateur déterministe à 60 Hz (`stepLogic(dt, puppetState)`).
  * `src/logic/wireRenderer.ts` — Rendu Three.js des boîtiers de gadgets 3D et des fils courbes (splines de Bézier avec impulsions lumineuses animées proportionnelles au signal `0..1`), visibles en mode Édition / *Test Mode* et masqués automatiquement en mode *Play / Possess*.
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

### 2.2. Import de Fichiers `.ply` / `.splat` Externes avec Proxy de Collision (`src/io/splatImporter.ts`)
* Glisser-déposer d'un fichier `.ply` ou `.splat` externe dans la fenêtre :
  1. Parsing en `WebWorker` pour ne pas bloquer le thread principal et décimation automatique optionnelle si le fichier dépasse le budget restant du Thermomètre.
  2. Enregistrement comme nouvel *Element* réutilisable et clonable dans `AssemblySystem`.
  3. **Voxelisation SDF Approximative de Collision** : construction automatique d'un champ de distance grossier (`32³` par *Jump Flood / chamfer distance* autour des gaussiennes d'opacité $\alpha > 0.35$) afin que le `Puppet` puisse **marcher, grimper et sauter physiquement sur un scan 3DGS réel importé** !

### 2.3. Sauvegarde Locale `IndexedDB` & Métadonnées de Remixage
* Bibliothèque locale dans le navigateur (`Mes Créations`) stockée dans `IndexedDB` avec vignette `WebP` capturée automatiquement depuis le canvas WebGL2.
* Format de fichier JSON `v4` enrichi d'un bloc `genealogy` (identifiant de création, auteur, liste des ancêtres/éléments remixés) fidèle à l'esprit collaboratif du *Dreamiverse*.

---

## 3. Découpage en Jalons d'Exécution Recommandés

1. **Jalon 4A — Mode Logic (`6`) & Câblage Visuel** : `Trigger Zone` + `Timer` + `Mover/Rotator` + rendu des fils 3D + transport physique du `Puppet` sur plateformes mobiles.
2. **Jalon 4B — Keyframes & Gameplay** : Enregistreur `Keyframe` par démonstration + `Checkpoint` + `Prize Orbs` + compteur de score en mode *Possess*.
3. **Jalon 4C — Web Audio Spatial** : `Sound Gadget` synthétique verrouillé en gamme + sons procéduraux de pas/saut/collecte du `Puppet`.
4. **Jalon 5A — Export `.ply` & `.splat`** : Bouton d'export 3DGS standard validé dans un visualiseur externe.
5. **Jalon 5B — Import `.ply`/`.splat` & Galerie `IndexedDB`** : Glisser-déposer d'un scan externe avec proxy SDF de collision + galerie de sauvegarde locale.
