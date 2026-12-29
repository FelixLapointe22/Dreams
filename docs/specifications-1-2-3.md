# Spécifications Techniques Détaillées — Points 1, 2 & 3

Ce document détaille les trois piliers techniques et ergonomiques de l'éditeur web inspiré de *Dreams*, avant l'implémentation immédiate de la **Phase 1 en mode hybride**.

---

## Point 1 — Modèle de Rendu Hybride : *Gaussian Splats* Analytiques & *Flecks* Picturaux

### 1.1. Structure de Données Unifiée d'un Splat
Plutôt que de séparer deux moteurs de rendu incompatibles, chaque particule de surface générée par une **Sculpture SDF** ou un **Ruban Paint 3D** partage une représentation compacte unifiée en mémoire GPU (buffers instanciés) :

$$\mathcal{S}_i = \big(\boldsymbol{\mu}_i,\ \mathbf{q}_i,\ \boldsymbol{\sigma}_i,\ \mathbf{c}_i,\ \alpha_i,\ \kappa_i,\ m_i\big)$$

| Attribut | Type / Taille | Rôle géométrique et visuel |
| :--- | :--- | :--- |
| **Position** $\boldsymbol{\mu}_i$ | `vec3` (float32) | Centre 3D du splat dans l'espace local de l'élément (projeté sur l'isosurface $f(\mathbf{p}) = 0$ ou le long d'une courbe 3D). |
| **Orientation** $\mathbf{q}_i$ | `quat` / normale + tangente | Repère local tangent alignant l'axe $Z$ du splat sur la normale SDF $\mathbf{n}_i = \frac{\nabla f(\boldsymbol{\mu}_i)}{\|\nabla f(\boldsymbol{\mu}_i)\|}$, enrichi d'une rotation aléatoire contrôlée (*Ruffle*). |
| **Échelle anisotrope** $\boldsymbol{\sigma}_i$ | `vec3` $(s_x, s_y, s_z)$ | Rayons principaux de l'ellipsoïde / disque tangent. Permet d'aplatir le splat sur une surface ou de l'étirer fortement ($s_y \gg s_x$) pour de l'herbe ou un coup de pinceau. |
| **Couleur & Opacité** $(\mathbf{c}_i, \alpha_i)$ | `vec4` (linéaire) | Albedo local issu de l'évaluation chromatique du SDF (mélange pondéré des primitives CSG) + variation organique par trait. |
| **Profil Hybride** $\kappa_i$ | `uint8` / `float` | Sélecteur de noyau analytique dans le *Fragment Shader* (du *Gaussian Splat* pur aux *Flecks* artistiques). |
| **Matériau** $m_i$ | `vec2` `(roughness, glow)` | Rugosité spéculaire et facteur d'auto-émission lumineuse (*Glow*). |

### 1.2. Les 5 Noyaux du Fragment Shader Hybride
Dans le repère local 2D normalisé $\mathbf{u} = (u, v) \in [-1, 1]^2$ du quad tangent orienté face caméra ou surface, l'opacité effective $\alpha(\mathbf{u})$ est évaluée analytiquement sans texture externe lourde :

1. **`0 — Pure 3D Gaussian` (Ellipsoïde Gaussien Analytique)**
   $$\alpha(\mathbf{u}) = \alpha_0 \cdot \exp\!\left(-\frac{1}{2} \cdot k_\sigma \|\mathbf{u}\|^2\right), \quad k_\sigma \approx 4.5$$
   Reproduit fidèlement la décroissance douce EWA du *3D Gaussian Splatting* : fusion volumétrique continue sans bords durs, idéale pour l'argile, la pierre douce, les nuages et terrains organiques.
2. **`1 — Impasto Brush` (Touche de Peinture à l'Huile / *Heavy Fleck*)**
   Combine une enveloppe super-elliptique légèrement asymétrique avec une micro-modulation de stries longitudinales $\sin(\omega u + \phi_i)$ et une normale perturbée simulant l'épaisseur de peinture (*Impasto*).
3. **`2 — Streaky Blade` (Brin Effilé / Herbe & Fourrure)**
   Forte anisotropie $(s_y \approx 3.5\, s_x)$ couplée à un profil effilé en pointe $w(v) = (1 - \frac{v+1}{2})^{1.4}$, permettant de peindre pelouses, feuillages ou poils en quelques gestes.
4. **`3 — Crisp Square` (Aplat Graphique / *Opaque Square*)**
   Super-quadrique $|u|^p + |v|^p \le 1$ ($p = 8$) à bord anti-crénelé (`fwidth`), idéale pour l'architecture stylisée, le pixel/voxel-art ou les vitraux.
5. **`4 — Stipple / Splat` (Éclaboussure Impressionniste)**
   Amas multi-lobes déterministe généré par somme de 3 sous-gaussiennes décalées par l'identifiant d'instance, donnant une texture aquarelle/pointilliste très proche du style *Impressionist* de *Dreams*.

### 1.3. Éclairage Dynamique Relightable
Contrairement aux scans 3DGS figés, chaque splat dispose de sa normale analytique $\mathbf{n}_i$ issue du gradient SDF :
* **Diffusion Half-Lambert + Wrap Subsurface (*Wax*)** : $L_d = \max(0, \frac{\mathbf{n}\cdot\mathbf{l} + w}{1 + w})$ adoucit les ombres propres comme de l'argile ou de la cire.
* **Spéculaire Blinn-Phong / GGX** modulé par `roughness` + éclairage hémisphérique Ciel/Sol (*Sun & Sky*) + auto-émission `glow`.

---

## Point 2 — Architecture Détaillée des Phases 1, 2 & 3

```mermaid
flowchart TB
    subgraph P1["Phase 1 — MVP Créatif (Implémentation Immédiate)"]
        P1A["Arbre CSG SDF\n(Sphère, Boîte, Cylindre, Capsule, Tore\nAdd/Subtract + Soft Blend smin)"]
        P1B["Projection Surface → Splats\n(Grille adaptative + Descente de gradient\n+ Jitter blue-noise + Mirror/Kaleidoscope)"]
        P1C["Paint 3D & Surface Snap\n(Rubans spatiaux + Raymarching SDF)"]
        P1D["Rendu Hybride Trié + Thermomètre\n(5 profils de splats + Undo/Redo)"]
        P1A --> P1B --> P1D
        P1C --> P1D
    end

    subgraph P2["Phase 2 — Direction Artistique & Shaders GPU"]
        P2A["Coat Mode\n(Colour Mixer tournant, Tint par instance,\naxes Shiny/Rough & Wax/Metal, Glow)"]
        P2B["Effects Mode (Vertex GPU)\n(Wave, Boil, Flow, Evaporate, Hue Cycle)"]
        P2C["Atmosphère Dynamique\n(Gadgets Sun & Sky + Fog volumétrique)"]
    end

    subgraph P3["Phase 3 — Assemblage & Mode Play ('Possession')"]
        P3A["Assembly & Multi-Clone\n(Groupes, répétition interpolée instanciée)"]
        P3B["Contrôleur Physique Puppet\n(Collisions Sphère/Capsule contre SDF f(p)\nGravité, Pentes, Saut, Bascule Tab 1-clic)"]
    end

    P1 --> P2 --> P3
```

### Détail de la Phase 1 (Socle Sculpt, Paint & Thermomètre)
1. **Évaluation CSG SDF Chromatique** :
   * Chaque opération *Sculpt* stocke `(type, transformInverse, params, op: 'add'|'sub', blendK, color, profile, looseness, ruffle, roughness, glow)`.
   * La fusion douce polynomiale d'Inigo Quilez (`smin`) combine simultanément **la distance signée** $d$ et **la couleur/matériau** selon le facteur d'interpolation $h \in [0, 1]$ : les couleurs de deux volumes d'argile fondent naturellement l'une dans l'autre à leur jonction !
   * Pour la soustraction lisse : $d_{\text{sub}}(a, b) = -s_{\min}(-a, b, k)$.
2. **Extraction Rapide d'Isosurface en Splats** :
   * Évaluation sur une grille spatiale bornée par l'AABB des primitives actives, à un pas $\Delta = \text{baseStep} \times \text{looseness}$.
   * Tout point candidat vérifiant $|f(\mathbf{p}_0)| < 0.9\,\Delta$ subit 2 à 3 itérations de projection de Newton sur la surface zéro :
     $$\mathbf{p}_{k+1} = \mathbf{p}_k - f(\mathbf{p}_k)\,\frac{\nabla f(\mathbf{p}_k)}{\|\nabla f(\mathbf{p}_k)\|^2 + \varepsilon}$$
   * Un décalage tangent pseudo-alatoire déterministe (*jitter*) brise tout motif cubique, et le rayon du splat est calibré à $\sigma_{xy} \approx 0.85\,\Delta$ pour garantir une couverture étanche sans trous.
3. **Peinture 3D (*Paint Mode*)** :
   * Chaque coup de pinceau échantillonne le pointeur à pas curviligne constant $\delta s$.
   * Si **Surface Snap** est actif, le rayon souris intersecte le SDF par *Sphere-Tracing* (jusqu'à 64 pas) et plaque le splat à $f(\mathbf{p}) + \epsilon$ orienté selon $\nabla f(\mathbf{p})$. Sinon, le ruban flotte librement en 3D sur un plan perpendiculaire à la caméra passant par le point focal.
4. **Tri de Profondeur & Transparence** :
   * Les splats étant semi-transparents (en particulier le noyau *Pure Gaussian*), un tri arrière-avant (*back-to-front* par *Counting / Radix Sort* sur la profondeur caméra $z_{\text{view}}$ en `TypedArray` pré-alloués) assure un alpha-blending propre à 60 FPS jusqu'à ~100 000 splats actifs.

### Détail de la Phase 2 (À suivre : *Coat*, *Style* avancé & *Effects* GPU)
* Les effets **Wave** (vent sinusoïdal spatial), **Boil** (oscillation temporelle d'opacité/échelle par hash d'instance), **Flow** (advection le long de la tangente avec fondu cyclique) et **Evaporate** (ascension verticale + dissipation) seront exécutés à 100 % dans le *Vertex Shader* via un simple attribut `effectMask` par splat — coût CPU nul.
* Le **Colour Mixer** permettra de déposer plusieurs pastilles de couleur en rotation continue pour varier organiquement la teinte au fil d'un même trait.

### Détail de la Phase 3 (À suivre : *Assembly*, *Multi-Clone* & *Possess*)
* **Multi-Clone** : Dupliquer un groupe de splats réutilise le même buffer géométrique local via une matrice d'instance $M_j$ et une surcharge de teinte `instanceTint`, respectant la règle d'or du *Thermomètre Graphique* de *Dreams*.
* **Possession Physique (*Play Mode*)** : Le personnage joueur est modélisé par une capsule verticale testée directement contre $f(\mathbf{p})$ à 60 Hz (4 à 6 sphères échantillonnées : pieds, torse, tête). Toute pénétration $f(\mathbf{p}) < r$ repousse instantanément le joueur le long de $\nabla f(\mathbf{p})$, offrant des collisions exactes sur n'importe quelle caverne creusée ou pont sculpté sans jamais calculer de maillage de collision triangulaire.

---

## Point 3 — Ergonomie Spatiale & Contrôles Multi-Périphériques

### 3.1. Schéma Principal Clavier + Souris (Desktop — Phase 1)
Conçu pour permettre d'alterner sculpture et mouvement de caméra d'une seule main sans aller-retour constant dans les menus :

| Action | Raccourci / Geste | Comportement inspiré de *Dreams* |
| :--- | :--- | :--- |
| **Utiliser l'outil (*Stamp / Smear / Paint*)** | `Clic Gauche` (clic ou glisser) | Applique la primitive SDF ou trace un ruban de splats sous le curseur 3D (*Ghost Brush*). |
| **Orbite Caméra (*Grabcam*)** | `Clic Droit` + glisser *(ou `Alt + Clic Gauche`)* | Fait pivoter la vue autour du point cible focal. |
| **Panoramique (*Pan*)** | `Clic Molette` + glisser *(ou `Shift + Clic Droit`)* | Translate latéralement la caméra dans le plan de vue. |
| **Zoom / Approche** | `Molette` | Rapproche ou éloigne la caméra avec amortissement fluide. |
| **Rayon de l'outil / Pinceau** | `[` et `]` *(ou `Shift + Molette`)* | Agrandit ou réduit en direct l'aperçu fantôme 3D du pinceau. |
| **Basculer Ajout / Soustraction** | `X` *(ou `Alt` maintenu temporairement en Sculpt)* | Passe instantanément le curseur de matière pleine (Ajout) à volume creusant (Soustraction). |
| **Changer de Mode** | `1` Sculpt · `2` Paint | Bascule directe entre sculpture volumétrique SDF et peinture de rubans 3D. |
| **Symétrie & Guides** | `M` Mirror · `K` Kaleidoscope · `G` Grille · `S` Surface Snap | Active/désactive les guides spatiaux en temps réel. |
| **Historique** | `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` (`Ctrl + Y`) | Annule ou rétablit de manière non-destructive les opérations CSG et traits 3D. |

### 3.2. Stylet & Pression (`PointerEvents` — Support natif dès la Phase 1)
L'éditeur écoute l'API standard `PointerEvent` (`pointerdown`, `pointermove`, `pointerup`) plutôt que `MouseEvent` :
* **Pression (`event.pressure`)** : Sur tablette graphique/écran tactile à stylet (`pointerType === 'pen'`), la pression module dynamiquement le rayon effectif ($r_{\text{eff}} = r_0 \cdot (0.35 + 0.65\,p)$) en *Smear* et *Paint*. Sur souris classique, un repli constant $p = 1$ est appliqué automatiquement.
* **Inclinaison (`tiltX`, `tiltY`)** : Préparée pour orienter l'angle de peignage des *Flecks* anisotropes (*Streaky / Impasto*).

### 3.3. Manette (`Gamepad API` — Prévu en Phase 3 *Play / Possess*)
* Lors du passage en mode *Play / Possess*, la boucle `navigator.getGamepads()` prendra automatiquement le relais si une manette DualSense / DualShock / Xbox est connectée (Stick gauche : déplacement analogique du *Puppet*, Stick droit : caméra 3e personne, Croix / `A` : saut, Cercle / `B` : *Unpossess* retour à l'édition).
