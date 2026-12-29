# Plan Haut Niveau : Éditeur Web « *Dreams* × *3D Gaussian Splatting* »

## 1. Vision & Concept Clé

Aujourd'hui, les outils web de *3D Gaussian Splatting* (comme *SuperSplat*) servent presque exclusivement à **nettoyer des captures photogrammétriques statiques** : les fichiers pèsent des dizaines de Mo, l'éclairage est figé, il est difficile de sculpter de la matière à partir de zéro, et les splats n'ont **aucune surface de collision physique** (un joueur passe à travers les murs).

Notre objectif est de prendre le contrepied créatif à la manière de *Dreams* : **utiliser un noyau hybride SDF (Signed Distance Fields) + Rubans 3D pour générer, peindre et animer de vrais *3D Gaussian Splats* en temps réel dans le navigateur.**

> [!IMPORTANT]
> **Le « super-pouvoir » de l'architecture hybride SDF → Gaussian Splats**
> 1. **Création organique sans polygones ni UVs** : Fusion douce (*Soft Blend*) d'argile virtuelle, creusement booléen instantané et peinture de splats en plein vol.
> 2. **Physique et Raycasting gratuits** : Le champ de distance SDF sous-jacent fournit nativement les normales exactes, l'accrochage de surface (*Surface Snap*) et les collisions d'un personnage jouable, là où un nuage de splats classique est « fantôme ».
> 3. **Fichiers minuscules & interopérables** : Une scène procédurale pèse quelques kilo-octets en JSON (historique CSG + traits), tout en pouvant être exportée en `.ply` / `.splat` standard.

---

## 2. Architecture Technique Cible

```mermaid
flowchart LR
    subgraph Authoring["1. Couche Création (Non-destructive)"]
        CSG["Arbre CSG / Sculpt\n(Primitives, Add/Sub, Soft Blend)"]
        Paint["Rubans Paint 3D\n(Courbes spatiales & Surface Snap)"]
        Logic["Assemblage & Gadgets\n(Clones, Keyframes, Triggers)"]
    end

    subgraph Core["2. Noyau Géométrique & Physique"]
        SDF["Évaluateur SDF Hiérarchique\n(Distance f(p) & Normale ∇f)"]
        Sampler["Générateur de Splats\n(Position μ, Orientation q, Échelle 3D σ)"]
        Phys["Collisions & Raycasting\n(Sphere-Tracing & Contrôleur Joueur)"]
    end

    subgraph Render["3. Pipeline Rendu WebGPU / WebGL 2"]
        Sort["Tri de Profondeur Rapide\n(GPU / WebWorker)"]
        Shader["Shaders de Splats & Effets GPU\n(Gaussienne / Flecks, Wave, Boil, Flow, Glow)"]
        Atmo["Atmosphère Temps Réel\n(Sun & Sky, Éclairage dynamique, Fog)"]
    end

    CSG --> SDF
    SDF --> Sampler
    SDF --> Phys
    Paint --> Sampler
    Logic --> Core
    Logic --> Render
    Sampler --> Sort --> Shader --> Atmo
```

### Choix Technologiques Recommandés
* **Stack Applicative** : **TypeScript + Vite** (architecture modulaire propre, rechargement à chaud, WebWorkers dédiés pour le maillage/échantillonnage SDF et le tri).
* **Rendu 3D & Splats** : **Three.js** (`WebGPURenderer` / TSL avec repli automatique **WebGL 2** universel) combiné à un pipeline de *Gaussian Splatting* instancié sur mesure permettant :
  * l'ajout/suppression dynamique de milliers de splats pendant un coup de pinceau sans figer le framerate ;
  * l'éclairage dynamique (normales héritées du SDF) et les déformations GPU en temps réel (*Effects Mode*) que les visionneuses 3DGS statiques ne supportent pas.
* **Audio** : **Web Audio API** native pour les effets sonores spatiaux et synthétiseurs procéduraux légers.

---

## 3. Feuille de Route par Phases Incrémentales

### Phase 1 — Socle de Rendu, Sculpture SDF & Peinture de Splats (MVP Créatif)
*Objectif : Ressentir immédiatement le plaisir tactile de sculpter et peindre un décor en Gaussian Splats à 60 FPS.*
* **Navigation & Guides spatiaux** : Caméra fluide (orbite + vol libre), curseur spatial 3D projeté sur les surfaces, Grille 3D désactivable, symétrie **Mirror** et répétition radiale **Kaleidoscope**, Undo/Redo complet.
* **Sculpt Mode (Volumétrique → Splats)** :
  * Primitives SDF (Sphère, Cube arrondi, Cylindre, Capsule, Tore).
  * Opérations **Add** (ajout) et **Subtract** (creusement) avec curseur **Soft Blend** (fusion organique douce type argile).
  * Modes **Stamp** (pose unitaire) et **Smear** (étirement continu).
  * Échantillonnage adaptatif de l'isosurface SDF en **Gaussian Splats 3D anisotropes** aplatis le long de la tangente de surface.
* **Paint Mode (Rubans 3D de Splats)** :
  * Peinture à main levée dans l'espace 3D ou aimantée sur les sculptures (**Surface Snap**).
  * Réglage d'épaisseur, d'étirement directionnel et d'opacité des splats.
* **Thermomètre temps réel** : Jauge visuelle inspirée de *Dreams* affichant en direct le budget de Splats actifs, d'objets et la fluidité FPS.

### Phase 2 — Direction Artistique : *Coat*, *Style* & *Effects* GPU
*Objectif : Donner à la scène cette esthétique vivante, picturale et atmosphérique unique.*
* **Coat Mode** :
  * Mélangeur de couleurs organique (variations subtiles de teinte par coup de pinceau), outil **Tint** non-destructif, réglage de brillance et d'émission lumineuse (**Glow**).
* **Style Mode (Du photoréalisme à l'impressionnisme)** :
  * Réglage de **Looseness** (densité vs taille des splats), **Ruffle** (désordre angulaire organique) et **Anisotropie** (splats ronds, étirés comme des brins d'herbe *Streaky*, ou facettés).
  * Choix du noyau visuel : *Gaussienne analytique pure* (douce et volumétrique) ou *Fleck pictural* (coup de pinceau, éclaboussure, carré net).
* **Effects Mode (Vie procédurale sur GPU)** :
  * Shaders animés par objet sans coût CPU : **Wave** (vent dans l'herbe/feuillage), **Boil** (vibration vivante), **Flow** (eau/cascades), **Evaporate** (fumée/flammes).
* **Atmosphère (*Sun & Sky* + *Fog*)** : Ciel procédural dynamique, direction/couleur du soleil éclairant les splats, et brouillard de profondeur atmosphérique.

### Phase 3 — Assemblage, Clones & Mode *Play* Instantané (« Possession »)
*Objectif : Transformer une nature morte en véritable environnement de jeu explorable en un clic.*
* **Assembly Mode** : Sélection/déplacement/rotation/échelle d'objets, **Clone & Multi-Clone** interpolé (créer une allée de colonnes ou une forêt sans multiplier le coût mémoire source grâce à l'instanciation GPU), groupes.
* **Possession en 1 clic (*Play / Edit Toggle*)** :
  * Placement d'un **Puppet** (petit personnage stylisé composé lui-même de splats).
  * Bascule instantanée en **Mode Jeu** (`Tab` / bouton *Possess*) : caméra 3e personne (ou 1re personne), déplacements `ZQSD/WASD`, saut, gravité et glissement physique fluide contre le champ SDF des sculptures.

### Phase 4 — Logique Légère (« Gadgets & Fils ») & Animation
*Objectif : Permettre de créer de vraies micro-mécaniques de jeu et des scènes animées.*
* **Animation par démonstration (*Keyframe* & *Mover/Rotator*)** : Faire tourner des plateformes, flotter des îles ou ouvrir une porte en enregistrant simplement l'état A et l'état B.
* **Premiers Gadgets câblables en 3D** :
  * *Trigger Zone* (détecte le joueur) → reliée par un **fil visuel 3D** à un *Keyframe*, une lumière/*Sun & Sky*, un émetteur sonore Web Audio ou un *Checkpoint / Objectif*.

### Phase 5 — Persistance, Export `.ply` / `.splat` & Scènes de Démo
*Objectif : Sauvegarder, partager et connecter l'outil à l'écosystème 3D Gaussian Splatting existant.*
* **Sauvegarde/Chargement JSON** ultra-compact (+ galerie de scènes pré-construites remixables au démarrage : île flottante, clairière venteuse, mini-parcours de plateforme).
* **Export 3DGS standard (`.ply` / `.splat`)** : Cuisson (*baking*) de la scène sculptée en véritable nuage de Gaussian Splats ouvrable dans *SuperSplat*, *Blender*, *Three.js* ou *Unreal/Unity*.
* **Import `.ply` / `.splat`** optionnel : Importer un petit scan externe comme décor et peindre/sculpter autour.

---

## 4. Questions & Arbitrages pour Lancer la Phase 1

1. **Rendu des primitives visuelles** : Souhaitez-vous que l'on supporte dès la Phase 1 **à la fois** les *Gaussian Splats* analytiques purs (ellipsoïdes doux) et quelques profils de *Flecks* stylisés à la *Dreams* (ex. brins d'herbe étirés, touches de peinture), ou uniquement de purs *Gaussian Splats* ?
2. **Périmètre du premier prototype jouable** : Préférez-vous que le premier jet exécutable couvre **uniquement la Phase 1** (Sculpt SDF + Paint 3D + Thermomètre), ou qu'il inclue d'emblée un bout des **Phases 2 & 3** (effets *Wave/Flow* + bascule *Possess/Play* pour pouvoir marcher immédiatement dans le décor que l'on vient de peindre) ?
3. **Contrôles cibles** : Souris + Clavier en priorité sur navigateur desktop (avec prise en charge optionnelle du stylet/pression `PointerEvents` ou d'une manette Gamepad API plus tard) ?
