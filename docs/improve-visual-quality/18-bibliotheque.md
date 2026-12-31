[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-18 · Composer une oasis avec une bibliothèque hors ligne

**Story à réaliser · P1 · Étape D · Web et iPad**
Prérequis fonctionnels — aucun

> Quand je pars de l’atelier vide, je veux composer un petit paysage harmonieux en quelques minutes, puis ouvrir chaque élément pour lui donner ma propre forme. Je veux le faire sur l’iPad, même sans connexion.

## Démonstration de sortie

Depuis **Nouveau projet → Atelier vide** sur un appareil sans création personnelle, placer un bassin, trois pierres de rive, un palmier, deux touffes de roseaux, un pilier abîmé et des éclats sur l’eau. Préserver une ouverture dans les roseaux vers le pilier. Dupliquer le palmier, changer la couronne de la copie, marcher entre les pierres, sauvegarder et rouvrir hors ligne.

Le [catalogue actuel](../../src/catalog/elements.ts) propose Dalle, Pilier, Rocher, Cristal, Buisson et Arche, ainsi que le support du studio. La [démo](../../src/catalog/scenes/pyramid.ts) contient déjà des éléments travaillés comme [les nervures des palmes](../../src/catalog/pyramid/oasis.ts). La première livraison met une sélection cohérente et modifiable à la portée de l’artiste depuis **Objets**.

## Contenu minimal proposé pour « Rives de l’oasis »

| Famille | Trois entrées distinctes | Contraintes de direction artistique |
| --- | --- | --- |
| Rive | Dalle érodée, bloc de grès fendu, petit galet plat | Silhouettes différentes en vue de dessus. Dessous et base crédibles sur une pente. |
| Végétation | Palmier incliné, touffe de roseaux, lotus ouvert | Hauteurs et masses différentes. Au moins trois verts dans le palmier. La brise garde la base fixe. |
| Ruines | Pilier ébréché, linteau gravé, fragment de muret | Modules compatibles sur une grille de 0,5 m. Arêtes usées sans répétition de la même ébréchure. |
| Eau et accents | Bassin peu profond, rides peintes, éclats sur l’eau | Le bassin offre un bord solide. Les accents sont décoratifs, sans collision, lampe automatique ou plaque d’ombre opaque. |

Préparer aussi **six matières** utilisables dans les brosses existantes. Le tableau donne une base de réglage à éprouver à midi et au crépuscule. La colonne de finition suit l’axe signé Cire, Argile, Métal. La lueur est nulle sauf mention.

| Matière | Pigment | Profil | Rugosité | Finition |
| --- | --- | --- | --- | --- |
| Grès chaud | `#c89360` | Gouache | 82 % | 0 |
| Calcaire clair | `#dfc7a0` | Velours | 74 % | 0 |
| Pierre mouillée | `#73665b` | Velours | 24 % | 0 |
| Feuille de rive | `#397954` | Brins | 53 % | −0,22 |
| Bronze ancien | `#996336` | Gouache | 38 % | +0,76 |
| Écume | `#baddd8` | Nuage | 62 % | −0,10 avec lueur 0,08 |

## Parcours et ergonomie

1. **Objets → Catalogue** conserve les entrées actuelles. Ajouter **Collections → Rives de l’oasis** et les filtres **Tout**, **Rive**, **Végétation**, **Ruines**, **Eau et accents**. Garder **Mes objets** distinct. Permettre une recherche insensible aux accents, par exemple « erodee ».
2. Chaque carte affiche le nom, une silhouette sur fond calme, la taille principale en mètres, le coût en points par exemplaire et les mentions utiles « Animé », « Décoratif ». Employer des noms accessibles et une action de sélection repérable sans couleur.
3. Afficher une fiche avec une vue rapprochée, le point d’appui, les dimensions et les matériaux. **Placer** active le geste existant sur sol, surface ou hauteur. Un toucher annulé ne laisse ni copie ni modèle inutilisé dans le document.
4. Placer deux palmiers. Choisir **Modifier → Créer une variante** sur le second. Ouvrir ses volumes et traits dans l’atelier de modèle. Réduire la couronne, changer le vert et terminer. Proposer de garder cette variante dans **Mes objets**. L’original intégré reste disponible.
5. Depuis **Matière → Rives de l’oasis**, choisir Pierre mouillée. Afficher les propriétés chargées dans la brosse. Conserver rayon, symétrie, pression, type de forme et mouvement. Une sélection de palette laisse les objets existants intacts jusqu’au geste.
6. Prévoir une sortie de recherche vide, **Effacer le filtre**, et conserver la catégorie au retour du placement. Rendre les mêmes entrées accessibles en profil Classique et Tablette.

## Production et budget initial

- Pour chaque entrée, livrer une source originale SplatShaper, des identifiants stables, l’échelle en mètres, le pivot au contact, les bornes au repos et en mouvement, les règles de collision et d’ombre, la graine, le nombre de points mesuré et une miniature locale. Une ressource réemployée de la démo doit rester indépendante de ses identifiants de scène.
- Utiliser [les outils du catalogue](../../src/catalog/marks.ts) et les sources éditables compatibles avec [l’atelier d’objets](../../src/editor/objectEditor.ts). Réserver le chargement de géométrie aux entrées utilisées. Partager une source entre copies et inclure sa définition dans le projet pour une ouverture autonome. Éviter de sérialiser tout le kit.
- Conserver l’ordre et les identifiants des anciens éléments. Adapter [le panneau d’assemblage](../../src/ui/assemblyPanel.ts), [les aperçus](../../src/ui/objectThumbnail.ts) et [la bibliothèque](../../src/ui/objectLibraryPanel.ts). Une modification ultérieure du kit ne doit pas changer la géométrie d’un projet sauvegardé.
- Viser 25 000 points au plus par palmier, 12 000 pour chaque autre modèle et 150 000 points supplémentaires au plus sur la démonstration avec les deux palmiers. Compter les points après placement et isoler le coût du sol. Proposer moins de 1 Mio pour les douze miniatures réunies. Vérifier la taille réelle du paquet iPad.
- Livrer les ressources avec l’atelier hors ligne. Aucun service distant au premier affichage. Une miniature indisponible laisse une carte textuelle utilisable. Une source illisible bloque seulement son placement et libère les ressources temporaires. Préserver la liste des [scènes de départ](../../src/editor/presets.ts).

## Critères d’acceptation

- [ ] **18-A · Inventaire.** Les douze modèles et les six matières sont présents, avec aperçus distincts. Les anciennes entrées, la pyramide et l’atelier vide restent accessibles aux mêmes emplacements logiques.
- [ ] **18-B · Création.** Sur iPad hors ligne, composer la scène proposée avec deux palmiers. Cible à tester avec une personne découvrant la collection, moins de cinq minutes de placement hors personnalisation.
- [ ] **18-C · Variante.** Modifier et supprimer la variante, annuler puis rouvrir le projet sur un stockage vierge. Le premier palmier et l’original du catalogue gardent leur couronne.
- [ ] **18-D · Jouabilité.** Le pantin rencontre le mur et la rive solide. Les rides et les éclats n’arrêtent pas sa course. Les ombres et les bornes des palmes suivent leur mouvement sans découpe.
- [ ] **18-E · Coût.** Ouvrir et fermer cinq fois la collection sans placement. Aucun point ajouté au projet ni génération répétée des douze modèles. Documenter taille du paquet, coût par pièce et coût de la scène finale.
- [ ] **18-F · Résilience.** Couper le réseau avant le lancement du paquet, simuler une miniature manquante puis un stockage personnel indisponible. La création et son export JSON demeurent utilisables.

**Tests à étendre** — [catalogue et démos](../../tests/demos.test.mjs), [pyramide](../../tests/pyramid.test.mjs), [objets](../../tests/objects.test.mjs), [placement](../../tests/browser/placement.spec.mjs), [bibliothèque](../../tests/browser/objects.spec.mjs) et [tablette](../../tests/browser/tablet.spec.mjs).
