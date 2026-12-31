# La forêt des veilleuses

[SplatShaper sur iPad](../installation-ipad.md) · [Atlas interactif](../demos.html) · [Plan du sentier](images/plan.svg) · [Validation](#validation) · [Carnet de conception](#carnet-de-conception)

**Démo jouable · 24 × 32 m · 20 à 40 s en ligne directe · 1 à 2 min avec les détours**

![Sous les veilleuses, vue d’ouverture dans SplatShaper. Une arche de champignons rouge framboise, une allée de pierres et des crosses turquoise cadrent la pleine lune.](images/porche.webp)

Dans **Galerie → Démos**, ouvrez **La forêt des veilleuses**, puis touchez **Jouer**. Sur le serveur du studio, le chemin `/?scene=foret-des-veilleuses` mène directement à l’éditeur. Dans l’[atlas hors ligne](../demos.html), le bouton **Voir les cinq vues dans le moteur** permet de feuilleter les captures de cette page.

## Promenade

Depuis le porche, suivez les dalles. Le premier champignon éclaire le chemin. Avancez sous son chapeau pour allumer le suivant. Si vous vous arrêtez, le carillon vous laisse écouter la forêt. Sur le disque aux croissants, accordez un instant à la brume pour se lever.

Sur iPad, marchez avec le manche gauche et glissez à droite pour regarder. Vous pouvez tout parcourir sans sauter. Les trois orbes sont facultatifs. Leur reflet se retrouve dans les perles suspendues à l’arche du départ.

| Le détour de la souche | Le pont du retour |
| --- | --- |
| ![Des pousses roses étagées autour du puits de lumière de la souche.](images/souche.webp) | ![Le tronc moussu qui ramène vers le porche depuis la rive ouest.](images/tronc.webp) |
| Au premier chapeau, tournez à droite vers les petites pousses roses. Dans la souche, regardez à travers l’œil-de-bœuf avant de ressortir par le fond. | Devant l’étang, partez à gauche vers la cascade. Traversez le premier tronc, longez la rive puis repassez sur le second tronc pour retrouver l’arche. |

![Le belvédère serti de quatre croissants, la lune entre les branches, la cascade et ses reflets sur l’étang.](images/lune.webp)

<details>
<summary>Où trouver les trois orbes et comment réveiller la Fileuse de lune</summary>

1. Ramassez le premier orbe sur le sentier, à droite du pied du premier champignon. Le deuxième se trouve au centre de la souche, juste sous le puits de lumière.
2. Au sortir de la souche, tournez à gauche et rejoignez la clairière. Levez les yeux vers la lune, puis prenez le pont près de la cascade. Le fanion sur la berge marque le relais. Le dernier orbe se trouve sur la rive entre les deux ponts.
3. Revenez sur le disque. Vous pouvez faire demi-tour ou terminer la boucle par l’arche et remonter l’allée. Regardez le grand lotus à droite du reflet. La Fileuse de lune se déploie, s’élève et entrouvre la fleur dans sa lumière bleue.

![La Fileuse en vol au-dessus du lotus. Deux ailes turquoise et lilas bordées d’or portent quatre ocelles en croissant de lune.](images/fileuse.webp)

Les six ordres de collecte fonctionnent. Le bouton de relais conserve les orbes. Quittez la clairière puis revenez pour revoir l’envol. Pour recommencer la collecte, touchez **Éditer**, puis **Jouer**.

</details>

## Atelier

- **Retoucher les trois chapeaux.** Créez un remix depuis le menu du projet. Dans **Objets → Plusieurs → Liste → Veilleuses → A · Le porche**, sélectionnez le chapeau, puis **Modifier → Les 3 exemplaires**. Peignez une spirale crème sur le bord et terminez. Les trois exemplaires reprennent la spirale. Une seule annulation l’efface et préserve le circuit.
- **Visiter la maquette.** Dans **Tous les réglages → Caméra et gestes → Plans**, essayez **La vallée entière**, **Le miel des lamelles**, **Œil-de-bœuf** ou **La porte des trois orbes**. Deux des douze plans ont une mise au point rapprochée. **Rosée sur les crosses** isole la fougère et **Les ailes de la Fileuse** montre le papillon au repos.
- **Examiner l’envol.** Dans la même liste, ouvrez **Clairière → Étang de lune → La fileuse de lune**. Les ailes partagent un modèle. Dans **Logique**, retrouvez les deux horloges près de l’eau. L’une rythme les battements, l’autre fait planer le corps et les ailes ensemble. La lampe suit le corps. La fleur réagit au passage du papillon grâce à son étiquette.
- **Emporter la nuit.** Dans un autre projet, choisissez **Tous les réglages → Ciel et lumière → Ambiances → Nuit des veilleuses**. Le vent est facultatif. Les lampes, les brumes locales, les plans et le circuit de votre projet restent en place.

### Fabrication

La [scène](../../src/catalog/scenes/forest.ts) utilise **569 121 points** sur un objectif de 570 000. Ses 37 modèles alimentent 795 exemplaires répartis en 93 groupes. Le projet JSON v5 contient les formes, les touches, les effets et les connexions nécessaires pour le modifier hors ligne.

| Dans la scène | Comment la refaire |
| --- | --- |
| [Veilleuses](../../src/catalog/forest/lanterns.ts) et [fougères](../../src/catalog/forest/ferns.ts) | Sous chaque chapeau creusé, seize lamelles peintes en éventail captent la lumière. Le peigne oriente la matière du pied. Le vent agit sur les jeunes crosses et les spores montent sous les lamelles. |
| [Souche](../../src/catalog/forest/nursery.ts) et [bois](../../src/catalog/forest/woods.ts) | Les soustractions ouvrent deux portes, une fenêtre et un puits de lumière. Quatre étagères et le chemin d’approche se partagent les pousses roses. La roche se prolonge sous le plateau, dans une nappe de brume. |
| [Étang](../../src/catalog/forest/water.ts), [lune](../../src/catalog/forest/moon.ts) et [ruisseau](../../src/catalog/forest/stream.ts) | Une lune sphérique domine sept lotus. L’eau combine des reflets calculés sur le bassin, des touches mobiles et un ruban peint qui reste lisible quand la lune sort du cadre. Les joncs et les éclats viennent de la collection de rive. |
| [Air et lumière](../../src/catalog/forest/night.ts) | Six lampes, des ombres douces, un projecteur à motif de feuilles, quatre volumes de brume, le contact, le rebond, le halo et l’étalonnage composent la nuit. En édition, les lampes actives sont visibles à pleine puissance. En jeu, le circuit prend le relais. |
| [Papillon](../../src/catalog/forest/moth.ts) et [circuit](../../src/catalog/forest/lights.ts) | Les 38 gadgets de la forêt couvrent les huit types disponibles dans le studio. Le circuit compte 28 fils. Le signal **Tous les orbes** et la progression de la clairière commandent ensemble l’envol. Le dernier orbe peut ainsi se trouver loin de l’étang. |

## Validation

Les [essais du parcours](../../tests/forest.test.mjs) emploient le contrôleur du pantin, la caméra et le moteur de logique. Ils couvrent les trois chemins dans les deux sens, au pas et en courant, une promenade continue avec deux visites du disque et une sortie du ruisseau. Les [essais tactiles](../../tests/browser/forest.spec.mjs) ouvrent la démo depuis la Galerie, rappellent les plans, peignent le chapeau, annulent, rétablissent et réimportent le remix.

Le [contrôle du rendu](../../scripts/check-forest.mjs) mesure une oscillation de la caméra à trois endroits. Il vérifie ensuite 32 orientations dans chacun des 13 lieux. Les touches de peinture devant le pantin s’estompent en jeu quand elles masquent sa silhouette. Les murs solides limitent toujours le recul de la caméra.

Les commandes s’exécutent à la racine du dépôt. Le dernier argument de l’export limite les fichiers à la forêt.

```sh
npm run check
npm run test:browser -- forest.spec.mjs
npm run test:tablet -- forest.spec.mjs
npm run test:quality
npm run test:visibility
npm run test:forest
npm run scenes:ipad -- ./mes-scenes foret-des-veilleuses
```

Les mesures sur Mac et les gestes à confirmer sur appareil sont distingués dans le [carnet de validation iPad](../validation-ipad.md#foret-014).

## Carnet de conception

[Vue générale](images/ensemble.png) · [Plan coté](images/plan.svg) · [Profil](images/profil.svg) · [Trois points de vue](images/parcours.png) · [Objets](images/objets.png)

Les illustrations et les mesures qui suivent sont celles du projet initial. Elles aident à reconstruire la scène. Les captures ci-dessus et les fichiers du catalogue décrivent la version jouable.

Une arche de racines marque l’entrée de la vallée. Trois champignons éclairent tour à tour le chemin qui mène à l’étang. Le plus petit des champignons se découvre en quittant le sentier, dans une souche creuse où poussent les prochaines veilleuses.

![Toute la vallée vue du dessus, de l’arche au bassin lunaire. Les deux ponts sont à gauche et la souche se trouve à droite.](images/ensemble.png)

**Depuis l’arche**, on distingue le premier chapeau à gauche et la silhouette du dernier contre la lune. Les feuillages cachent l’eau. **Depuis la dalle**, le reflet révèle la taille du bassin. En se retournant, on reconnaît la même arche par le vide entre les racines. Le parcours complet se fait avec le seul manche de déplacement.

## Les trois chemins de la vallée

![Carte cotée de la forêt avec neuf repères, le sentier en S, la boucle dans la souche et le retour par les deux troncs.](images/plan.svg)

La grille couvre la scène entre X = −12 et +12, Z = −16 et +16. Chaque carreau mesure 2 m. Le sentier de pierre fait 2,05 m de large et les embranchements au moins 1,55 m. Garder tout le sol du parcours à Y = 0. Les longueurs ci-dessous suivent le milieu des chemins et excluent les petits écarts du joueur.

| Trajet | Repères et distance | Découverte |
| --- | --- | --- |
| Suivre les lampes | 1 → 2 → 3 → 4 → 5, environ 18,5 m | Sous A, B s’allume à droite. Sous B, le regard traverse les spores vers C. Les fougères s’écartent dans le dernier virage et la brume tombe sur l’étang. |
| Traverser la souche | 2 → 6 → sortie entre 3 et 4, environ 20,7 m pour cette branche | Au pied de A, une ligne de pousses roses part sur la droite. La lueur de B disparaît dès que l’on s’éloigne. La souche prend le relais, puis son ouverture cadre le chemin de C. |
| Rentrer au fil de l’eau | 5 → 7 → 8 → 9 → 1, environ 33,4 m | Le bruit de la cascade indique le premier pont. Depuis la rive opposée, on voit les trois pieds de profil. Au second pont, l’arche redevient le repère lumineux. |

### Trois autres moments à hauteur de pantin

![Dans la pépinière, sur la dalle face à la cascade puis au bord du pont qui rejoint les racines.](images/parcours.png)

| Vue, de haut en bas | Caméra de contrôle → cible en mètres | Composition et mouvement du joueur |
| --- | --- | --- |
| 6 · Dans la souche | `[6.15, 1.25, 5.6]` → `[7.2, 1.15, 2.4]` | Faire entrer le pantin dans une pénombre brève. Une ouverture au plafond éclaire les pousses, une seconde dans la paroi laisse voir le chapeau de B. Tourner à gauche après la sortie. |
| 5 · Au bord de l’étang | `[0, 1.35, -5.4]` → `[0.2, 1.35, -11.5]` | Avancer sur le disque, puis marquer un arrêt de 1,2 s. Une bande de lumière se découvre entre les nénuphars et rejoint la lune. La cascade reste dans le tiers gauche. |
| 9 · Face au retour | `[-9.1, 1.6, 2.5]` → `[-3.65, 0.8, 3.45]` | Le tronc mène de gauche à droite à travers l’eau. En quittant le pont, suivre la mousse vers les Z croissants. La silhouette des racines réapparaît en deux temps. |

Ces cadrages servent à contrôler les lignes de vue dans l’éditeur. Laisser le joueur diriger sa caméra, y compris dans la souche.

### Construire les bas-côtés

- **Pépinière, à l’est.** Guider le chemin par `[2.3, 0, 7.6]` et `[5.8, 0, 6.4]`. Centrer la souche en `[7, 0, 3.5]`, rayon extérieur 2,05 m, intérieur 1,36 m. Évider deux ouvertures opposées de 1,8 m de large et 2,6 m de haut. Former deux étagères de mousse hors du passage et y répartir trois tailles de pousses liées. Percer le toit en laissant un jour de 1,2 m.
- **Raccord avec le sentier.** Sortir au nord par `[6.7, 0, 0.45]`, tourner au point `[5.7, 0, -2.1]`, longer les fougères jusqu’à `[2.7, 0, -2.6]` et rejoindre `[0.48, 0, -2.5]`. Le pantin entre alors dans la zone de B qui commande C. Cette branche fonctionne même si l’on a contourné B.
- **Dalle et eau.** Inscrire le bassin de rayon 3,1 m autour de `[0.1, -0.09, -11]`. Peindre de petites stries ivoire sur l’eau, avec une trouée entre les nénuphars. C’est un reflet peint. Garder la pierre de rive au-dessus de l’eau et délimiter la zone accessible par des racines basses. Placer la chute vers `[-3, 0, -13]` sur trois rochers en retrait.
- **Ruisseau, à l’ouest.** Poser deux troncs de 4,4 × 1,56 m, centrés en `[-6, 0, -7.3]` et `[-6, 0, 3]`. Garder le dessus plat et sculpter la courbe par-dessous. Les faire dépasser sur chaque berge. Le sol de sécurité sous le ruisseau rejoint les bords en pente douce. Depuis `[-8.25, 0, -3.5]`, baisser les fougères à 70 cm pour voir les veilleuses. Après le second tronc, longer X = −3,65 puis rentrer par `[-2.35, 0, 8.4]`.

![Profil du sentier montrant l’arche, les trois lampes à 2,75 m, les bords à 2,8 m et le niveau de l’étang.](images/profil.svg)

Les pieds sont décalés latéralement. Leur alignement sur le profil permet de comparer les hauteurs. Réserver une ouverture de 2,06 m de large et 3,62 m de haut sous l’arche, puis un couloir libre derrière le départ pour la caméra. Les arbres périphériques montent au-dessus de la ligne des chapeaux, sauf dans l’axe de la lune.

## Le sentier vu depuis le premier virage

![Vue de nuit. Trois champignons ambrés ponctuent un chemin de pierres mauves entre des fougères turquoise.](images/vue.png)

**Référence vidéo.** Dans [Forest of Giant Mushrooms de Jhayceee, à 4 min 09](https://www.youtube.com/watch?v=LUSexsFZrJg&t=249s), le sentier se détache à contre-jour entre les silhouettes géantes. Garder cette caméra basse. Pour SplatShaper, transformer les chapeaux en repères qui réagissent au passage.

## 1. Tracer le sentier

Dans l’emprise de 24 × 32 m, installer un noyau continu de 14 × 26 m et raccorder les deux boucles à ses bords. Tracer une courbe en S avec des dalles affleurantes, puis occuper les bords avec des racines. La bande praticable mesure au moins 1,8 m de large. Garder un passage direct entre les trois stations même si on rate une dalle.

| Étape | Appui du pantin [X, Y, Z] en m | À voir et à faire |
| --- | --- | --- |
| Départ | `[0, 0, 10]` | Le premier chapeau déborde du coin supérieur gauche. Les deux suivants se détachent en silhouette. |
| A · Le porche | `[0, 0, 6]` | Passer à droite du pied A. Les lamelles de B prennent une couleur miel. |
| B · Le virage | `[1.2, 0, 0]` | Longer le pied B par la gauche. Une seconde lueur indique le retour vers la gauche. |
| C · La clairière | `[-0.6, 0, -6]` | Le dernier chapeau surplombe une grande dalle. La brume s’allège et dévoile la lune. |
| Belvédère | `[0, 0, -8]` | S’arrêter sur le disque de mousse de 3,6 m de diamètre. En se retournant, on retrouve le chemin. |

**Cadrage à essayer.** Placer le départ à `[0, 0.05, 10]`, la caméra de galerie à `[0, 1.65, 13]` et la cible à `[0.6, 1.65, 1]`, avec `far = 65`. Écarter les troncs derrière le départ jusqu’à Z = 16 pour le recul de la caméra en jeu. Aucune racine ne traverse la bande praticable.

## 2. Construire les modèles

![Un chapeau, un anneau de lamelles et un pied démontés, deux états d’éclairage, une pierre, une fougère et des spores.](images/objets.png)

| Groupe dans Objets | Pièces et méthode | Détail à préserver |
| --- | --- | --- |
| Veilleuses → A, B, C | Monter un pied évasé avec deux volumes fusionnés, un chapeau bombé creusé par dessous et un disque indépendant de 16 lamelles peintes en rosace. Réutiliser les trois modèles. | La forme du chapeau reste reconnaissable de profil. Les lamelles reçoivent la lumière et la teinte. |
| Chemin → Dalles et talus | Préparer deux pierres aplaties et 14 à 18 copies. Faire varier la rotation et la teinte. Enfoncer leur base dans le support continu. | Limiter le dépassement à 5 cm. Laisser le milieu des pierres clair et peindre la mousse sur les bords. |
| Sous-bois → Fougères et troncs | Façonner deux crosses turquoise et un tronc fourchu. Animer en **Brise** seulement les extrémités fines. Garder les gros troncs immobiles. | Dégager une fenêtre au-dessus de C. Les silhouettes les plus éloignées peuvent être peintes. |
| Clairière → Lune et spores | Peindre un disque ivoire distant entre les branches et trois petits nuages de points dorés en **Vapeur**. Garder le centre du chemin dégagé. | Les spores sont des traits animés, sans lampe individuelle. La lune ne doit jamais couper une branche au cadrage final. |

Placer les pieds A, B et C à `[-1.8, 0, 6]`, `[3, 0, 0]` et `[-2.4, 0, -6]`. Commencer avec un rayon de chapeau de 2,6 m et des lamelles à 3,2 m du sol. Préserver au moins 2,8 m sous chaque bord. Les trois exemplaires du chapeau partagent une seule source pour l’exercice de peinture.

## 3. Éclairer et câbler la promenade

Choisir le ciel `biolum`. Essayer une lumière ambiante à 22 %, une intensité de soleil de 0,18, une brume de 0,27 et un vent de 0,25. Réserver l’indigo `#242250` aux troncs, le turquoise `#26B6AD` aux crosses et l’ambre `#FFAE49` aux indices. La silhouette du prochain chapeau doit rester visible même éteint.

- Installer trois lampes ponctuelles sous les lamelles, décalées vers le chemin. Essayer `[-0.85, 2.75, 6]`, `[2.05, 2.75, 0]` et `[-1.45, 2.75, -6]`. Régler l’intensité à 3,6 et la portée à 4,8 m. Garder A allumée en permanence. Relier B et C aux zones ci-dessous.
- Ajouter un seul spot bleu pâle au-dessus du belvédère, orienté vers le sol avec le motif **Feuillage**. Commencer avec les ombres du spot uniquement. Ces quatre sources couvrent le sentier et le belvédère.
- Réserver une cinquième source à la pépinière, en `[7, 2.2, 3.5]`. Essayer une portée de 2,3 m et une intensité de 1,8 sans ombre. Laisser quelques points roses peints visibles quand la souche est vide.
- Dans **Logique**, choisir quatre zones **Boîte** qui détectent le personnage. Les centres et demi-axes sont exprimés en mètres. Le chevauchement des deux premières zones évite un passage entièrement sombre.

| Zone | Centre et demi-axes | Connexions et effet |
| --- | --- | --- |
| `passage-a` | `[0.6, 0.6, 3]` et `[2, 1.3, 3.5]`, atténuation 0,8 | Brancher directement la lampe B, une pose de teinte chaude sur les lamelles B et un carillon placé sous B. |
| `passage-b` | `[0.3, 0.6, -3.8]` et `[2.2, 1.3, 4.6]`, atténuation 0,8 | Brancher la lampe C, la teinte des lamelles C et un deuxième carillon à gauche sous C. |
| `clairiere` | `[0, 0.6, -7]` et `[2, 1.3, 1.7]`, atténuation 0 | Relier à une horloge **Croissant** de 1,2 s puis à une pose du ciel. Viser une brume de 0,10 et une ambiance à 32 %. |
| `pepiniere` | `[7, 0.6, 3.5]` et `[1.1, 1, 1.35]`, atténuation 0,45 | Alimenter la lampe de la souche et une pose de teinte des pousses du fond. Les deux effets retombent en quittant la souche. |

Les deux poses des lamelles sont réversibles, avec **Transition douce**. Les sons partent à l’entrée dans la zone. Régler le volume à 30 % pour qu’ils restent discrets. Laisser **Garder les changements** désactivé pour que le chemin réagisse aussi au retour. Si la lune est trop nette dès le départ, la reculer ou augmenter le contraste avec les branches avant d’ajouter du brouillard.

## 4. Produire et tester

| Étape de travail | Résultat vérifiable |
| --- | --- |
| 1 · Terrain et volumes simples | Marcher du départ au belvédère puis revenir, sans sauter. Corriger les bords qui accrochent le pantin. |
| 2 · Une veilleuse complète | Tester A → B avec deux modèles simples. On doit pouvoir désigner B en coupant le son. Dupliquer ensuite le montage pour C et vérifier les cibles des nouveaux fils. |
| 3 · Habillage et valeurs de nuit | Ajouter les fougères, la lune puis les spores. En mode Jouer, le ciel reste moins lumineux que les lamelles actives. |
| 4 · Boucles latérales | Fermer les deux itinéraires avant de densifier le sous-bois. Traverser la souche dans les deux sens et repasser les ponts au pas. |
| 5 · Galerie et remix | Vérifier les trois chapeaux dans la vignette au repos, puis les états successifs en jeu. Exporter le remix et vérifier les copies liées après import. |

**Budget de la vallée.** Viser **570 000 points**. Répartir 400 000 points entre les veilleuses (140 000), le sol et les pierres (100 000), la végétation (130 000) et les effets peints (30 000). Consacrer les 170 000 autres à la souche et aux pousses (65 000), à la cascade et au bassin (60 000), aux troncs et aux rives (45 000). Mesurer depuis A puis sur la rive 8 avec le sentier entier dans le champ. Alléger d’abord les troncs du fond et les couches de mousse superposées.

**Exercice dans l’éditeur.** Créer un remix. Entrer dans **Veilleuses → A**, sélectionner le chapeau et choisir **Modifier → Les 3 exemplaires**. Peindre une spirale crème sur le bord, toucher **Terminer** puis vérifier B et C. Annuler une fois doit retirer la spirale des trois chapeaux en conservant le circuit.

**Critères de fin vérifiés dans le studio et les essais automatisés**

- [x] Au départ, seule A éclaire le chemin. B s’allume avant le virage et C avant la disparition de B.
- [x] À l’arrêt sous un chapeau, le carillon ne se répète pas. En sortant complètement puis en revenant, il se déclenche à nouveau.
- [x] La clairière reste lisible avec le son coupé. Une marche arrière rend le ciel à son état initial.
- [x] Le pantin et la caméra passent entre les pieds en marchant et en courant. Aucune dalle ne nécessite de double saut.
- [x] Le modèle de chapeau, ses trois exemplaires et les lampes sont faciles à retrouver dans l’éditeur.
- [x] Au retour de la pépinière, la lampe de la souche s’éteint et C devient visible au raccord, sans repasser par le centre du virage.
- [x] La caméra passe sous l’arche, cadre l’étang depuis la dalle et retrouve son recul à la sortie de la souche.
- [x] Les deux ponts se franchissent dans les deux sens sans saut. Une sortie par la berge ramène au chemin sans réinitialiser la partie.

**Repères de réalisation.** [Peinture et distribution des points](../../src/catalog/marks.ts) · [Lumière et traits animés des braseros](../../src/catalog/pyramid/fire.ts) · [Transition du ciel dans la galerie de la pyramide](../../src/catalog/pyramid/gallery.ts)

---

[Retour aux quatre démos](../demos.md) · [Conventions et intégration](../demos.md#conventions-de-construction)

<details>
<summary>Consignes des illustrations réalisées avec ImageGen</summary>

La [planche initiale](../demos.png) a servi de référence au cadrage rapproché. Ce cadrage a guidé la planche des objets, la vue générale et les trois vues du parcours. Les deux schémas SVG reprennent les mesures du plan.

**Cadrage rapproché**

À partir de la planche de quatre concepts fournie, reprends uniquement la vignette en haut à gauche en une seule grande illustration horizontale 16:10, plein cadre, haute résolution. Conserve son cadrage, sa palette et sa lumière. La forêt indigo de nuit. Le petit pantin au pied du champignon géant de gauche, ses lamelles ambre rayonnantes, les fougères enroulées turquoise au premier plan, le sentier de dalles moussues sinueux menant à deux autres champignons de plus en plus éloignés, quelques spores d’or et la lune entre les arbres. Garde le style de sculptures arrondies en 3D aux petites touches de peinture mates, très lisible en miniature. Conserve un seul minuscule mannequin de dessin articulé ivoire, crâne ovoïde sans visage vu de dos. Aucun élément des trois autres scènes. Aucune bordure, grille, typographie, interface ou signature.

**Planche des objets**

Transforme la scène fournie en planche de référence pour sculpter les objets de la démo « La forêt des veilleuses ». Une grande composition horizontale 16:10. Conserve les couleurs, les volumes artisanaux en argile 3D et les touches de peinture du modèle. Vue d’atelier soignée de chaque pièce détachée, lumière douce, très légères ombres de contact, organisation aérée et régulière, toutes les silhouettes entières et distinctes. Sur la gauche, un grand champignon éclaté verticalement en trois parties bien séparées et alignées, son chapeau magenta taché de blanc, un disque de lamelles ambrées lumineuses démonté et son pied crème évasé. À droite, montrer la petite version entière de ce même champignon de nuit éteint puis allumé, en dessous une dalle lilas plate moussue, une fougère turquoise qui s’enroule et quelques spores dorées. Les objets lumineux gardent un soupçon de halo. Fond uni bleu nuit. Aucune scène d’arrière-plan, aucun personnage, aucun texte, chiffre, trait d’appel, flèche, bordure ou logo.

**Vue générale**

Utilise l’image fournie comme référence de style, matières et couleurs. Change complètement le point de vue. Réalise le PLAN GÉNÉRAL du niveau entier, comme une magnifique maquette de jeu d’aventure miniature photographiée de très haut en perspective axonométrique trois-quarts. Une seule grande vue aérienne horizontale 3:2, très haute définition. Le site ENTIER tient dans le cadre avec de la marge tout autour, incluant le départ en bas, la destination en haut, les chemins secondaires, les bords visibles et les abords. Aucun gros plan. La caméra recule énormément. Une petite vallée forestière de nuit en forme d’amande entièrement visible, ceinturée de rochers et de hauts arbres violets. Au bas de l’image une porte de racines arquées ouvre sur un chemin de larges dalles de mousse. Le sentier serpente en S vers le haut entre exactement TROIS champignons géants magenta aux lamelles orange, espacés, alternant gauche, droite, gauche, tous de taille similaire, sans cacher le chemin. Il aboutit en haut à une clairière avec un disque de pierre devant un étang bleu rond où la pleine lune se reflète. Une petite cascade sourd dans les rochers du fond. À GAUCHE l’eau forme un ruisseau sinueux turquoise bordé de mousses, traversé en deux endroits par des troncs-ponts, avec un chemin de retour longeant sa rive gauche. À DROITE un détour bien visible traverse une souche géante creuse, avec une entrée en arche, une pépinière de minuscules champignons lumineux et quelques crosses de fougère. Parsemer quelques points dorés. Le niveau est lisible en entier, les grands arbres uniquement sur la périphérie, sur fond de brume indigo. Peinture sur sculptures en argile, petites touches visibles et matériaux doux comme l’image de référence, silhouettes franches. Bien distinguer les lieux les uns des autres, lisibilité spatiale impeccable. Un seul minuscule mannequin de bois ivoire debout au départ, de la taille d’une fourmi. Sans interface, légende, texte, marqueurs, symboles, flèches, ni cadre.

**Trois points de vue**

Reprends les matières, les couleurs et la petite silhouette de l’image fournie pour créer une planche de trois AUTRES points de vue dans ce même monde. Feuille verticale de proportions 3:4 organisée en TROIS bandes horizontales panoramiques de même hauteur, superposées, séparées par deux très fins filets crème. Trois lieux complémentaires vus à hauteur du pantin en troisième personne, en petit personnage repère identique dans chaque bande. Uniquement le même petit mannequin de dessin articulé en bois ivoire sans visage. Même charme de maquette en argile peinte à la main en touches de gouache et mêmes formes simples. Haut : à l’intérieur d’une immense souche creuse, une pépinière de minuscules champignons aux chapeaux roses libère de la poussière d’or sous les yeux du pantin. L’arche latérale laisse deviner un grand champignon à droite dehors. Milieu : débouché de la clairière, de dos sur une dalle ronde gravée de croissants de lune, devant un petit étang bleu qui reflète la pleine lune. Une cascade fine à gauche, racines mauves et quelques nénuphars au fond. Bas : depuis la rive ouest, le pont est un tronc moussu couché au-dessus du ruisseau vif turquoise. Regarder en sens inverse vers la porte de racines de l’entrée et deux grands champignons lointains, entre des fougères turquoise. Soigner la profondeur, le chemin praticable et la lisibilité des silhouettes. Trois images en pleine largeur. Aucune inscription, aucun numéro, aucun symbole d'interface, aucune bordure extérieure.

</details>
