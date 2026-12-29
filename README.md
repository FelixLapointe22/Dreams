# Dreams — SplatShaper (Hybrid CSG/SDF & 3D Gaussian Splatting World Builder)

Un moteur de création et d'exploration de mondes 3D dans le navigateur, inspiré de **Dreams (PlayStation 4 — Media Molecule)**, combinant un noyau volumétrique **CSG / Signed Distance Fields (SDF)** par briques spatiales avec un rendu temps réel hybride **3D Gaussian Splats & Flecks picturaux**.

## Fonctionnalités (Phases 1 à 3)

### Phase 1 — Sculpture SDF & Peinture 3D Hybride
- **Sculpt Mode (`1`)** : Modélisation volumétrique non-polygone sans UVs (`Sphère`, `Cube`, `Cylindre`, `Capsule`, `Anneau`), opérations booléennes **Ajouter / Creuser (`X`)** avec fusion chromatique douce **Soft Blend** (`smin`), gestes *Smear* et *Stamp*, ré-échantillonnage incrémental par briques spatiales SDF.
- **Paint Mode (`2`)** : Tracé de rubans 3D flottant dans l'espace ou aimantés sur les surfaces SDF (**Surface Snap `S`**), support de la pression stylet `PointerEvents`.
- **5 Noyaux de Rendu Hybrides** :
  1. *Gaussienne 3D* (ellipsoïde analytique EWA pur)
  2. *Pinceau Impasto* (touche d'huile texturée à relief)
  3. *Brin Effilé* (herbe, feuillage et fourrure directionnels)
  4. *Aplat Carré* (fleck architectural franc)
  5. *Éclaboussure* (amas impressionniste multi-lobes)
- **Guides & Thermomètre** : Symétrie *Miroir* (`M`), *Kaléidoscope* (`K`), *Undo/Redo* (`Ctrl+Z`), export JSON ultra-léger et **Thermomètre** temps réel avec tri de profondeur `O(N)` par *Counting Sort*.

### Phase 2 — Direction Artistique : *Coat*, *Style*, *Effects* GPU & *Sun & Sky*
- **Coat & Style Mode (`3`)** : Matériau continu **Cire (SSS) ↔ Métal** (diffusion sous-cutanée à contre-jour et réflexions spéculaires du ciel), *Rugosité*, *Glow*, et toupie **Colour Mixer** rotative.
- **Effects Mode (`4`)** : 5 animations procédurales 100 % GPU (*Wave*, *Boil*, *Flow*, *Evaporate*, *Throb*) + *Hue Cycle* et pause temporelle (`Espace`).
- **Gadget Sun & Sky · Fog** : Dôme céleste 3D dynamique, 4 ambiances (*Crépuscule*, *Aube Dorée*, *Zénith Clair*, *Biolum*), brouillard atmosphérique à diffusion solaire (*Mie*) et vent global.

### Phase 3 — *Assembly*, *Multi-Clone* Instancié & Mode *Play / Possess*
- **Assembly Mode (`5`)** : Catalogue d'Éléments pré-échantillonnés, déploiement de ponts et d'escaliers par **Multi-Clone** interpolé avec arche réglable et teinte par clone sans surcoût mémoire unique.
- **Mode Possession (`Tab`)** : Incarnez en 1 clic un **Puppet composé à 100 % de Gaussian Splats** avec collisions physiques sous-échantillonnées directement contre le champ SDF et les Multi-Clones (`ZQSD / WASD / Flèches`, `Espace` Saut & Double-Saut, `Shift` Sprint, caméra 3e personne et support `Gamepad API`).

## Démarrage Rapide

```bash
npm install
npm run dev
```

## Documentation & Feuille de Route
- [Catalogue des fonctionnalités originales de Dreams (PS4)](./docs/dreams-ps4-catalog.md)
- [Plan d'architecture global (Phases 1 à 5)](./docs/high-level-plan.md)
- [Spécifications techniques détaillées (Rendu hybride, Phases 1–3, Contrôles)](./docs/specifications-1-2-3.md)
- [Plan d'implémentation détaillé — Phases 4 (Gadgets, Fils & Audio) & 5 (Import/Export .ply/.splat)](./docs/roadmap-phases-4-5.md)
