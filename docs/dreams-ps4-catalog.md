# Catalogue Complet des Fonctionnalités de *Dreams* (PS4 — Media Molecule)

Développé par **Media Molecule** et sorti en 2020 sur PlayStation 4 (compatible PS5 et PS VR), *Dreams* est à la fois un moteur de création complet (modélisation 3D, peinture spatiale, animation, logique visuelle, DAW musical) et un réseau social de partage et de remixage (*le Dreamiverse*).

---

## 1. Moteur de Rendu : « SDF + Flecks » vs *3D Gaussian Splatting*

> [!NOTE]
> Bien que le rendu de *Dreams* ressemble étonnamment au **3D Gaussian Splatting (3DGS)** popularisé en 2023, *Dreams* (dont l'architecture a été présentée par Alex Evans au SIGGRAPH 2015) repose sur un pipeline hybride **CSG / Signed Distance Fields (SDF) + Point-Cloud Splatting (« Flecks »)** sans aucun polygone ni texture UV traditionnelle.

| Dimension | Approche de *Dreams* (2015–2020) | *3D Gaussian Splatting* moderne (2023+) |
| :--- | :--- | :--- |
| **Géométrie sous-jacente** | **Sculptures** : arbre d'opérations booléennes CSG évalué en **SDF** volumétrique. **Peintures** : rubans 3D de points libres. | Nuage explicite d'ellipsoïdes gaussiens 3D (position $\mu$, covariance 3D $\Sigma$, opacité $\alpha$). |
| **Primitive de rendu** | **Flecks** : petites vignettes 2D texturées et semi-transparentes projetées (*splatted*) sur la surface du SDF selon la normale. | **Splats gaussiens** anisotropes projetés en 2D par rastérisation *tile-based* avec tri de profondeur rapide. |
| **Couleur & Lumière** | Éclairage dynamique temps réel (soleil, 64 spotlights, émission *glow*, brouillard, rugosité/métal/cire). | Harmoniques sphériques (SH) dépendantes de la vue (souvent figées, ou éclairage relightable via extensions récentes). |
| **Poids des fichiers** | Ultra-léger (**quelques Ko à Mo**) : seule la liste d'instructions CSG/traits est stockée et réévaluée au chargement. | Lourd (**dizaines à centaines de Mo**) : des centaines de milliers à millions de gaussiennes stockées explicitement. |
| **Éditabilité** | **Nativement constructive** : ajout/soustraction volumétrique doux (*soft blend*), peinture 3D, déformation et style en temps réel. | Historiquement issue de photogrammétrie/IA, mais de plus en plus hybridée avec des brosses 3D et cages de déformation. |

### Pourquoi cette architecture était révolutionnaire pour la création
* **Zéro topologie / zéro UV** : Le créateur n'a jamais à gérer de maillage triangulaire, de retopologie ou de dépliage UV.
* **Niveau de détail adaptatif (*Looseness* & *Sculpture Detail*)** : Réduire la densité d'un objet agrandit simplement ses *flecks*, lui donnant un aspect pictural impressionniste plutôt qu'un aspect « low-poly » anguleux.
* **Occlusion massive** : Les *Sculptures* ont une enveloppe interne opaque (ce qui permet d'éliminer le rendu de tout ce qui est caché derrière), tandis que les *Peintures* sont purement composées de *flecks* translucides superposés.

---

## 2. Architecture Produit & Taxonomie du *Dreamiverse*

L'application se divise en **6 sections principales** : **DreamSurfing** (découverte et jeu en streaming), **DreamShaping** (atelier de création et tutoriels interactifs), **Highlights**, **Profile**, **Community Jam** (concours thématiques récurrents) et **Homespace** (espace personnel 3D personnalisable).

Toutes les créations obéissent à une hiérarchie modulaire à **4 niveaux** :

```mermaid
flowchart TD
    E["🧩 Element (Asset réutilisable)\nPersonnage, Sculpture, Musique, Microchip, Effet..."]
    S["🏞️ Scene (Niveau / Environnement)\nJusqu'à ~16 384 objets, ~10 km², max 20 Doorways"]
    D["🌌 Dream (Jeu complet / Film)\nGraphe reliant jusqu'à 999 Scenes + variables persistantes"]
    C["📚 Collection\nPlaylist de jeux ou Kit thématique d'Elements"]

    E -->|Estampillé dans| E
    E -->|Estampillé dans| S
    S -->|Connecté via Doorways dans| D
    D -->|Imbriqué dans| D
    E & S & D -->|Organisés dans| C
```

---

## 3. Ergonomie Spatiale, Contrôles & le « Lutin » (*The Imp*)

* **Le Lutin (*Imp*)** : Curseur 3D diégétique et expressif flottant dans l'espace. Il sert à pointer l'interface, saisir/étirer/tourner des objets à n'importe quelle distance, et **posséder (*Possess*)** instantanément un personnage pour tester le gameplay sans temps de chargement.
* **Contrôles spatiaux (Gyroscope & 6DoF)** :
  * *DualShock 4 / DualSense* : Pointage gyroscopique précis + sticks analogiques (*Grabcam* pour saisir le monde et orbiter autour d'un point).
  * *Double PlayStation Move* : Création bimanuelle dans l'espace 3D (comme en sculpture VR), avec raccourcis gestuels physiques (ex. toucher la sphère d'un Move contre la base de l'autre pour inverser Ajout/Soustraction ou ouvrir le nuancier).
  * *PlayStation VR (PSVR)* : Édition 3D stéréoscopique à l'échelle 1:1 ou miniature, et création/publication de jeux VR natifs (avec étiquettes de confort VR).
* **Mécaniques d'édition transversales** :
  * **Scope-In / Scope-Out** : Navigation hiérarchique récursive permettant d'« entrer » dans un groupe, un pantin articulé, une sculpture, une puce électronique ou une image clé pour n'éditer que son contexte local.
  * **Clone & Multi-Clone** : Duplication à la volée avec répétition interpolée (entre l'original et la copie, ou prolongée au-delà) qui interpole position, échelle et rotation (créant escaliers en colimaçon, ponts ou forêts en un geste).
  * **Simulation physique assistée en pause/lecture** : Possibilité de lancer le temps (`R3`) pour laisser tomber des objets physiquement de façon naturelle, mettre en pause, les « toucher » pour figer leur nouvelle position initiale, puis désactiver leur physique.
  * **Guides intelligents** : Grille 3D adaptative (avec récupération de la grille locale de n'importe quel objet), *Precise Move* (verrouillage d'axes et angles), *Stay Upright*, *Surface Snap* & *Tentacle Snap*, symétrie *Mirror* (avec découpe *Clipped Mirror*) et répétition radiale *Kaleidoscope*, éclairage neutre *Studio Lighting*, signets de caméra (*Camera Bookmarks*) et **filtres de simulation de daltonisme** (Protanopie, Deutéranopie, Tritanopie, Achromatopsie).

---

## 4. Les 10 Modes de l'Éditeur (*Edit Mode*)

### 4.1. Assembly Mode (Assemblage & Scénographie)
Mode racine pour composer un niveau : recherche instantanée d'*Elements* dans le *Dreamiverse*, groupement hiérarchique, placement des gadgets logiques, câblage des fils et pose des connecteurs physiques.

### 4.2. Sculpt Mode (Modélisation Volumétrique SDF)
* **Primitives analytiques éditables** : Sphère, cube, cylindre, cône, pyramide, anneau/tore, courbe 3D (*Curve*), avec *Form Shaping* avant pose (extrusion, biseau, trou interne, section).
* **Deux modes d'application** :
  * *Stamp* (Tampon) : Pose discrète avec réglage du **Soft Blend / Hard Blend** (fusion organique douce entre deux volumes, idéale pour les visages ou terrains, ou arête franche).
  * *Smear* (Étirement) : Trace un volume continu dans l'espace en suivant le mouvement de la main.
* **Opérations booléennes** : *Add* (ajout de matière) et *Subtract* (creusement en temps réel, cavernes, fenêtres, entailles) — chaque opération reste un élément déplaçable, redimensionnable ou supprimable a posteriori dans l'historique du sculpt.
* **Outils internes au Sculpt** : *Spraypaint* (peinture volumétrique utilisant les mêmes formes 3D en masque pour colorer la sculpture), *Looseness* local, *Crop* (découpe), *Stretch* et *Sculpture Detail* (outil de réduction/augmentation de la finesse SDF objet par objet).

### 4.3. Paint Mode (Peinture 3D par Rubans de *Flecks*)
* Création de traits de pinceau flottant librement en 3D ou plaqués sur des surfaces (herbe, cheveux, nuages, éclaboussures, verre plat, effets spéciaux, croquis 3D).
* **Outils** : *Brush* (trait continu), *Stamp* (pose d'un *fleck* unique), *Draw Flecks* (étirement d'un *fleck* sur mesure), *Rule Flecks* (ligne droite).
* **Animation Flipbook intégrée** : Système *Frame-by-Frame* permettant de dessiner plusieurs images successives dans un même objet *Painting* pour créer des animations 2D/3D dessinées à la main (feu, éclairs, expressions faciales).
* **Physique de ruban** : Réactivité au vent, à la gravité, à la rigidité (*Floppiness*) et mode **Traînée (*Trail*)** lorsqu'attaché à un objet en mouvement (épée, réacteur).

### 4.4. Coat Mode (Couleurs, Matériaux & Émission)
* **Nuancier organique (*Colour Mixer*)** : Mélangeur physique où l'on jette des gouttes de couleurs qui fusionnent entre elles ; faire « tourner » le mélangeur fait varier la teinte dynamiquement pendant qu'on peint ou sculpte.
* **Outils** : *Tint* (teinte globale non-destructive — **cruciale car teinter un clone ne duplique pas sa mémoire graphique**), *Finish* et *Glow*.
* **Système de matériaux (*Finish*)** sur 2 axes continus :
  1. *Shinyness ↔ Roughness* : Taille et netteté du reflet spéculaire.
  2. *Waxyness ↔ Metalness* : Côté **Cire (*Wax*)**, simule la translucidité sous-cutanée (*Subsurface Scattering*, la lumière traverse l'objet) ; côté **Métal**, reflète le ciel et l'environnement.
* **Glow** : Émission lumineuse auto-éclairante capable d'illuminer les surfaces voisines et de teinter le brouillard volumétrique.

### 4.5. Style Mode (Direction Artistique des *Flecks*)
Contrôle l'apparence picturale des *flecks* composant une sculpture ou peinture :
* **17 types de *Flecks*** : *Heavy* (défaut), *Square*, *Circle*, *Triangle*, *Hexagon*, *Dots*, *Scribble*, *Veins*, *Splat*, *Straight*, *Hatching*, *Cubist*, *Impressionist*, *Expressive*, *Baroque*, *Streaky* (idéal pour l'herbe/poils) et *Opaque Square* (peinture plate sans texture).
* **Paramètres** : *Looseness* (taille/espacement des flecks), *Impasto* (épaisseur et relief 3D de la touche de peinture), *Ruffle* (inclinaison aléatoire 3D, ou motif tissé croisé à 90° en valeurs négatives), et outil **Peigne (*Comb / Apply Fleck*)** pour orienter le grain des coups de pinceau le long d'une direction.

### 4.6. Effects Mode (Animation Procédurale de Surface)
Anime les *flecks* sur GPU sans aucun coût de logique ni d'animation par images clés :
* **Boil** (apparition/disparition scintillante type croquis vivant), **Flow** (écoulement continu pour rivières, cascades, lave), **Wave** (ondulation périodique pour herbe, arbres, fourrure), **Evaporate** (élévation et dissipation pour fumée/flammes), **Throb** (pulsation respirante) et **Hue Cycle** (rotation chromatique).

### 4.7. Sound Mode (DAW & Audio Spatial Complet)
Une station audionumérique complète intégrée au moteur 3D :
* **Composition & Performance** : *Timeline* musicale multipiste, édition *Piano Roll* et vue libre, mode performance live à la manette ou aux *Moves* verrouillé sur une tonalité et une gamme musicale choisies (impossible de jouer une fausse note), arpégiateur et grilles d'accords.
* **Synthèse Granulaire & Slicing** : Chaque *Sound Gadget* peut découper un échantillon en tranches (*Slices*), moduler le grain, l'enveloppe ADSR, la distorsion, le filtre et le pitch.
* **Effect Fields** : Zones mobiles sur le séquenceur qui altèrent rythmiquement le son des instruments (stutter, bitcrush, filtres, reverse, panoramique).
* **Audio Spatial 3D & Mixage** : Positionnement 3D avec zones d'atténuation (*Falloff*), *Speaker*, bus **Master Mixer** (EQ, compresseur, sidechain/ducking automatique des musiques sous les dialogues, *Reverb*, *Delay*), enregistrement vocal au micro ou import web.

### 4.8. Test Mode, Update Mode & Photo Mode
* **Test Mode** : Jeu en direct avec visibilité des puces/fils en fonctionnement pour le débogage, et **Heatmaps de performance** (*Overdraw* de transparence, chevauchement des *Spotlights*, coût physique).
* **Update Mode** : Gestion des dépendances permettant de mettre à jour en un clic (ou d'épingler à une version précise) tous les *Elements* externes importés dans une scène lorsque leur auteur publie un correctif.
* **Photo Mode** : Prise de vue dédiée pour documenter ses scènes et générer les jaquettes de publication.

---

## 5. Logique Visuelle, Animation & Gameplay (« Gadgets & Fils »)

> [!TIP]
> L'idée de génie du système logique de *Dreams* est son **uniformité totale** : *absolument n'importe quel réglage* de n'importe quel objet (intensité d'une lumière, gravité, tempo musical, hauteur de saut, couleur du ciel, opacité d'un texte) possède un port d'entrée/sortie sur lequel on peut brancher un fil ou enregistrer une *Keyframe*.

### 5.1. Le Système de Câblage (*Wires*)
* **Fils fins (*Signal Wires*)** : Transportent un nombre flottant (souvent normalisé entre `0` et `1` pour alimenter en courant un gadget, mais pouvant aller jusqu'à $\pm 16\,777\,216$).
* **Fils épais (*Fat Wires*)** : Câbles tressés multicolores transportant des structures complexes (Couleur RGB, Transformation 3D position/rotation, Identité Joueur 1–4, Note/Accord musical) que l'on peut éclater ou recomposer avec les gadgets *Splitter* et *Combiner*.
* **Modes de fusion d'entrées (*Wire Blend Modes*)** : *Overwrite* (prend la valeur la plus éloignée de zéro — logique `OR`), *Modulate* (multiplie le réglage existant) et *Blend* (moyenne pondérée par l'alimentation des sources).

### 5.2. Catalogue des 8 Familles de Gadgets

| Catégorie | Gadgets principaux & Rôle |
| :--- | :--- |
| **1. Sensors & Input** | **Trigger Zone** (détection spatiale par sphère/cube/cône/scène), **Tag**, **Laser Scope** (raycasting), **Impact / Grab / Movement / Angle / Rotation Sensors**, **Look Cursor Sensor**, **Controller Sensor** (entrées manette & caméra joueur), **Wireless Transmitter / Receiver**, **Switch**, **Value Slider**, **Signal Generator**, **Time & Date**. |
| **2. Logic & Processing** | **Microchip** (fenêtre conteneur modulaire avec broches d'E/S **Node**), Portes **AND / OR / XOR / NOT**, **Selector** (machine à états finis), **Exclusive Gate** (priorité/mutex), **Counter**, **Timer**, **Randomiser**, **Signal Manipulator** (seuils, courbes, *edge trigger*, lissage), **Calculator** & **Wide Calculator**, **Variable** & **Variable Modifier** (sauvegarde persistante entre niveaux !). |
| **3. Movers & Outputs** | **Mover / Advanced Mover**, **Rotator / Look At Rotator / Rocket Rotator**, **Follower** (poursuite/IA simple), **Gyroscope**, **Teleporter**, **Force Applier** (vent/explosions), **Emitter** (instanciation dynamique d'objets/projectiles), **Destroyer**, **Health Manager / Modifier**, **Text / Dialogue / Subtitle / Number Displayers** (UI 2D écran ou panneaux 3D dans la scène), **Rumbler**. |
| **4. Gameplay Gear** | **Puppet** & **Puppet Interface** (squelette bipède pré-câblé avec animation procédurale de marche, course, saut, accroupissement et adaptation IK des pieds aux pentes), **Checkpoint**, **Doorway** (transition vers une autre *Scene*), **Score** & **Score Modifier** (tableaux des scores en ligne natifs), **Prize Bubble**, **Auto Guide**, **Global Settings**, **Head / Hand Trackers** (ancrage caméra ou mains VR). |
| **5. Cameras & Lighting** | **Camera** (cadrage cinématique, transitions par coupe ou fondu, focale et profondeur de champ bokeh), **Camera Pointer**, **Camera Shaker**, **Light** (Spotlight projetant des ombres ou lumière diffuse), **Sun & Sky** (position/taille du soleil, teinte atmosphérique, nuages procéduraux), **Fog**, **Grade & Effects** (étalonnage colorimétrique, contraste, bloom, vignettage, grain film, pixelisation rétro, distorsion optique), **Wiper**, **Ruler**. |
| **6. Connectors (Physique)** | **Ball Joint** (rotule avec limites coniques), **Bolt** (charnière), **Motor Bolt** (moteur rotatif), **Piston**, **Slider** (glissière), **String** (corde souple), **Elastic** (ressort) — utilisés pour portes, véhicules, ponts suspendus et *ragdolls*. |
| **7. Animation** | **Keyframe** (capture par démonstration : on active l'enregistrement, on déplace un bras ou un curseur de menu, et l'état différentiel est mémorisé ; supporte la conversion cinématique directe/inverse **FK ↔ IK** et s'applique proportionnellement à son pourcentage d'alimentation !), **Action Recorder** (enregistrement continu d'un mouvement manipulé en temps réel), **Possession Recorder** (capture d'une performance jouée avec un pantin), **Timeline** (séquenceur linéaire combinant images clés avec courbes d'interpolation, sons et logique). |
| **8. Sound** | **Sound** (instrument/effet/boucle), **Speaker**, **Effect Field**, **Master Mixer**, **Channel** & **Timeline** audio. |

---

## 6. Budgets Mémoire, Physique & Système de « Thermomètre »

Pour garantir des performances jouables (30 à 60 FPS sur PS4/PS4 Pro/PS5) et des téléchargements instantanés malgré la liberté totale laissée aux joueurs, *Dreams* expose un budget mémoire visuel en temps réel : **les 3 Thermomètres**.

* **Thermomètre Graphique (*Graphics Thermo*)** :
  * Mesure le coût d'évaluation SDF des **sculptures et peintures uniques**.
  * **Règle d'or de l'instanciation** : Cloner un rocher 500 fois en changeant son échelle, son orientation, son retournement (*Flip*) et sa teinte (*Coat Tint*) ne coûte **aucun** budget graphique supplémentaire. Seule une modification interne de sa sculpture ou peinture en fait un asset unique.
* **Thermomètre Gameplay (*Gameplay Thermo*)** :
  * Sous-divisé en nombre total d'objets/gadgets (*Things*, plafond d'environ **16 384 éléments** par scène), mémoire des fils & animations, limite de **256 Elements externes uniques** importés directement à la racine, et mémoire dynamique (objets créés par *Emitter* et supprimés par *Destroyer* en cours de partie).
  * **Physique par sphères SDF** : Les collisions des objets mobiles sont approximées automatiquement à partir du SDF via jusqu'à **65 536 sphères de collision**, avec étiquettes de filtrage (*Collision Labels* : Ami, Ennemi, Décor, Projectile, etc.) et propriétés physiques (friction, rebond, densité/masse).
* **Thermomètre Audio (*Audio Thermo*)** :
  * Contrôle la mémoire vive des échantillons prêts à être joués (*Sound Readiness*) et la charge DSP temps réel des effets et voix simultanées.

---

## 7. Écosystème Social, Remixage & Généalogie Collaborative

* **Niveaux de confidentialité et droits** :
  * *Local* (console uniquement, limite de 1 Go / 256 fichiers locaux) → *Private* (sauvegarde cloud privée et partage avec des collaborateurs invités) → *Playable* (public et jouable dans un *Dream*, mais code/scène non inspectable) → *Public / Remixable* (tout créateur peut ouvrir, étudier, modifier ou extraire des sous-éléments).
* **Arbre Généalogique & Attribution Automatique (*Genealogy & Credits*)** :
  * Le moteur trace cryptographiquement l'origine de chaque *Element* estampillé ou scène remixée. Lorsqu'un jeu complet est publié, **tous les contributeurs indirects** (le sculpteur d'un arbre, le compositeur d'une boucle, le programmeur d'une puce d'inventaire) apparaissent automatiquement au générique cliquable, et l'on peut naviguer visuellement dans l'arbre des ancêtres et des remixes dérivés.
* **Portail Web `indreams.me` & Événements** :
  * Navigation web synchronisée en direct avec la console (bouton *Play Later*, envoi d'éléments), outil web d'importation audio, *Community Jams* à vote communautaire anonyme, et cérémonie annuelle des *Impy Awards*.
