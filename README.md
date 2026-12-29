# SplatShaper

Modelez un paysage, peignez les surfaces et explorez votre création en 3D dans le navigateur. Le studio s’inspire des outils de création de **Dreams** sur PlayStation 4.

## Essayer le Jardin des orbes

Appuyez sur **Tab** puis avancez tout droit avec **↑** pour collecter les deux orbes. Le relais vert devient votre point de retour avec **R**. Le deuxième orbe fait descendre la colonne sous l’arche et change la lumière. À droite, une dalle monte et pivote au rythme de son horloge.

Revenez à l’édition avec **Tab**, puis appuyez sur **6** et **Tester**. Survolez le décor pour simuler la présence du personnage et suivre les signaux dans les fils. **Échap** arrête le test.

## Utiliser les fichiers et la galerie

Ouvrez **Fichiers** à côté du sélecteur de scène, ou appuyez sur **Ctrl + S** ou **⌘ + S** en mode édition.

- **Enregistrer** ajoute la scène à **Mes créations** avec une vignette. **Créer un remix** conserve l’original et donne un nouvel identifiant à la copie.
- **Scène JSON** exporte un projet modifiable avec les scans, les clones, les animations et les gadgets. Gardez une copie JSON pour changer d’appareil ou avant d’effacer les données du navigateur.
- **PLY** et **SPLAT** exportent la géométrie statique pour une visionneuse 3DGS. Vous pouvez intégrer la lumière du soleil et du ciel.
- Déposez un fichier **.ply** ou **.splat** dans la vue pour l’ajouter au catalogue **Objets**. Le premier clone est sélectionné. Appuyez sur **Tab** pour tester les collisions. Déposer un **.json** ouvre la scène qu’il contient.

## Outils du studio

| Touche | Outil | Geste |
| --- | --- | --- |
| 1 | Modeler | Tracez en continu ou posez une forme avec le tampon. **X** alterne entre ajouter et creuser. |
| 2 | Peindre | Dessinez un trait sur la surface ou dans l’air avec **S**. La pression du stylet ajuste sa taille. |
| 3 | Teinter | Choisissez les propriétés à modifier, puis passez sur une forme, un trait ou un objet. |
| 4 | Animer | Appliquez une brise, un frisson, un courant, de la vapeur ou une pulsation. **Espace** suspend le mouvement. |
| 5 | Objets | Cliquez pour placer une copie ou glissez pour en répartir plusieurs le long d’une courbe. |
| 6 | Logique | Placez les gadgets, reliez-les et testez le résultat. |

**Guides** regroupe le miroir (**M**), la rosace (**K**), le suivi de surface (**S**) et la grille (**G**). Ouvrez **Ciel** pour régler le soleil, la brume et le vent. La molette zoome et **Maj + molette** ajuste le pinceau. Utilisez **Ctrl/⌘ + Z** pour annuler.

En jeu, déplacez-vous avec les flèches, ZQSD ou WASD. **Espace** permet de sauter deux fois et **Maj** de courir. Une manette est aussi prise en charge.

### Capacité de la scène

Cliquez sur **Scène** en bas à gauche pour voir les splats utilisés par la sculpture, la peinture et les objets. La scène dispose de **500 000 splats**. Le personnage et ses particules ont leur propre réserve. La mémoire du rendu augmente par paliers au fil des besoins.

Chaque point d’un trait libre ajoute un splat par copie de symétrie. Changer la couleur ou le mouvement conserve le nombre de splats. La précision de la sculpture et la densité d’une texture peuvent le modifier. Pour garder les gestes fluides, le studio adapte la résolution de la vue 3D au nombre de splats et à leur superposition à l’écran. Les gros plans très denses peuvent donc paraître plus doux. Ce réglage conserve tous les points de la scène et ne modifie ni le projet ni les exports 3D.

### Phase 4 — Logique, animation et son spatial

- **Logique (`6`)** permet de placer sept types de gadgets, de les relier en 3D et de tester leur fonctionnement à 60 Hz. Les capteurs détectent le personnage ou les objets portant une étiquette.
- **Moteur et Keyframe** animent les clones et les réglages du ciel. Le personnage suit la translation et la rotation de son support jusqu’au saut.
- **Relais et orbes** mémorisent le point de retour et le score pendant la partie. Le signal *Tous les orbes* peut ouvrir une porte.
- **Son** synthétise les effets en Web Audio et les spatialise par rapport à la caméra. Le son peut être coupé pendant le test et le jeu.
- **JSON v4** et **Annuler / Rétablir** conservent le graphe et les poses enregistrées. L’export exclut les changements temporaires du jeu.

Le [guide de la phase 4](./docs/roadmap-phases-4-5.md#utiliser-le-mode-logic) détaille le câblage, les réglages et l’enregistrement d’une pose.

### Phase 5 — Scans 3DGS, fichiers et galerie locale

L’import accepte les PLY non compressés et le SPLAT de 32 octets par gaussienne. Par défaut, l’éditeur adapte le scan à une étendue de 2,4 m et le réduit si le budget est insuffisant. Décochez les options dans **Fichiers** pour conserver les coordonnées d’origine ou refuser une réduction. Les collisions reposent sur une grille de 32³ cellules. Les détails fins et les surfaces transparentes peuvent être traversés.

La galerie utilise IndexedDB et reste propre au navigateur et à l’adresse du site. Le [guide de la phase 5](./docs/roadmap-phases-4-5.md#utiliser-les-fichiers) décrit les formats, les limites du rendu et les métadonnées de remix.

## Démarrage Rapide

Le projet a été testé avec Node.js 24.

```bash
npm ci
npm run dev
```

## Vérifier une modification

`npm run check` lance les tests Node, vérifie TypeScript en mode strict et construit la version de production. Pour une vérification ciblée, utilisez `npm test` ou `npm run typecheck`.

Les tests Playwright ouvrent la version compilée dans un profil temporaire et utilisent les commandes visibles du studio. Installez Chromium une fois, puis lancez la suite.

```bash
npx playwright install chromium
npm run test:browser
```

Si Chrome est déjà installé, `PLAYWRIGHT_CHANNEL=chrome npm run test:browser` permet de l’utiliser sous macOS ou Linux. Le serveur de test utilise le port 4174 et laisse le serveur de développement disponible.

Pour mesurer la fluidité sur une machine avec accélération graphique, lancez séparément `PLAYWRIGHT_CHANNEL=chrome npm run test:performance`. Le test utilise une fenêtre de 1 440 × 900 en densités 1× et 2×. Il mesure le premier coup de pinceau après ouverture, les ajouts à 495 000 splats et les gestes qui restent disponibles à 500 000 splats. Les résultats dépendent du GPU, du navigateur et des autres applications en cours.

Le [guide de maintenance](./docs/architecture.md) indique où modifier un outil, ajouter une scène et faire évoluer le format des scans.

## Documentation & Feuille de Route
- [Architecture et maintenance](./docs/architecture.md)
- [Catalogue des fonctionnalités originales de Dreams (PS4)](./docs/dreams-ps4-catalog.md)
- [Plan d'architecture global (Phases 1 à 5)](./docs/high-level-plan.md)
- [Spécifications techniques détaillées (Rendu hybride, Phases 1–3, Contrôles)](./docs/specifications-1-2-3.md)
- [Plan d'implémentation détaillé — Phases 4 (Gadgets, Fils & Audio) & 5 (Import/Export .ply/.splat)](./docs/roadmap-phases-4-5.md)
